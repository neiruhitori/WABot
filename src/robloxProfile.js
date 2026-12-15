const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");

const profileDirectory = path.join(__dirname, "..", ".roblox_chromium");
let browserPromise = null;

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function getBrowser() {
  fs.mkdirSync(profileDirectory, { recursive: true });
  if (browserPromise) {
    try {
      const existingBrowser = await browserPromise;
      if (existingBrowser?.connected) {
        return existingBrowser;
      }
    } catch (error) {
      // Abaikan dan luncurkan ulang browser jika sesi sebelumnya gagal.
    }
    browserPromise = null;
  }

  browserPromise = puppeteer
    .launch({
      headless: false,
      userDataDir: profileDirectory,
      defaultViewport: { width: 1280, height: 800 },
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    })
    .then((browser) => {
      browser.on("disconnected", () => {
        browserPromise = null;
      });
      return browser;
    })
    .catch((error) => {
      browserPromise = null;
      throw error;
    });

  return browserPromise;
}

async function searchRobloxProfile(username) {
  const normalizedUsername = String(username || "")
    .trim()
    .replace(/^@+/, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");

  if (!normalizedUsername) {
    return { found: false, reason: "Username kosong" };
  }

  try {
    console.log(`[Roblox] Mencari profil untuk username: ${normalizedUsername}`);
    const browser = await getBrowser();
    const pages = await browser.pages();
    const page = pages.find((item) => item.url().includes("roblox.com")) || await browser.newPage();

    await page.goto("https://www.roblox.com/login", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    }).catch(() => null);

    const loginDeadline = Date.now() + 60000;
    while (Date.now() < loginDeadline) {
      const cookies = await browser.cookies("https://www.roblox.com");
      const loggedIn =
        cookies.some((cookie) => cookie.name === ".ROBLOSECURITY") ||
        !page.url().includes("/login");
      if (loggedIn) {
        break;
      }
      await delay(2000);
    }

    const searchUrl =
      "https://www.roblox.com/search/users?keyword=" +
      encodeURIComponent(normalizedUsername);
    await page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    }).catch(() => null);
    await delay(2500);

    const result = await page.evaluate(async (keyword) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(
          `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(keyword)}&limit=100`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          return { found: false };
        }

        const data = await response.json();
        const exact = (data.data || []).find(
          (user) =>
            String(user.name || "").toLowerCase() === keyword.toLowerCase()
        );

        if (!exact) {
          return { found: false };
        }

        return {
          found: true,
          id: String(exact.id),
          username: String(exact.name),
          url: `https://www.roblox.com/users/${exact.id}/profile`,
        };
      } catch (error) {
        return { found: false };
      } finally {
        clearTimeout(timer);
      }
    }, normalizedUsername);

    if (!result?.found) {
      return { found: false, reason: "Username tidak ditemukan" };
    }

    await page.goto(result.url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    }).catch(() => null);
    await delay(1500);

    const finalUrl = page.url();
    const profileMatch = finalUrl.match(/\/users\/(\d+)\/profile/i);
    if (!profileMatch || profileMatch[1] !== result.id) {
      return {
        found: false,
        reason: "Profil hasil pencarian tidak sesuai username",
      };
    }

    const verified = await page.evaluate(async (expectedUsername, expectedId) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(
          `https://users.roblox.com/v1/users/${encodeURIComponent(expectedId)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          return false;
        }
        const data = await response.json();
        return String(data.name || "").toLowerCase() === expectedUsername.toLowerCase();
      } catch (error) {
        return false;
      } finally {
        clearTimeout(timer);
      }
    }, normalizedUsername, result.id);

    if (!verified) {
      return {
        found: false,
        reason: "Nama pengguna pada profil tidak cocok",
      };
    }

    console.log(`[Roblox] Profil ditemukan: ${result.url}`);
    return {
      found: true,
      url: `https://www.roblox.com/users/${result.id}/profile`,
    };
  } catch (error) {
    return {
      found: false,
      reason: `Chromium gagal membuka Roblox: ${error.message}`,
    };
  }
}

module.exports = { searchRobloxProfile };
