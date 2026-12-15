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

async function searchRobloxProfile(username, options = {}) {
  const excludedIds = new Set(
    [
      ...(Array.isArray(options.excludeIds) ? options.excludeIds : []),
      ...(options.excludeId ? [options.excludeId] : []),
    ]
      .filter(Boolean)
      .map((id) => String(id))
  );
  const maxAttempts = Math.max(1, Number(options.maxAttempts) || 3);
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
    const excludedList = Array.from(excludedIds);

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      await page.goto(searchUrl, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      }).catch(() => null);
      await delay(attempt === 1 ? 2500 : 1500);

      const result = await page.evaluate(async (keyword, excluded) => {
        const excludedSet = new Set(excluded || []);
        const fetchJson = async (url, fetchOptions = {}) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 10000);
          try {
            const response = await fetch(url, {
              ...fetchOptions,
              signal: controller.signal,
            });
            if (!response.ok) {
              return null;
            }
            return await response.json();
          } catch (error) {
            return null;
          } finally {
            clearTimeout(timer);
          }
        };

        const exactLookup = await fetchJson("https://users.roblox.com/v1/usernames/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usernames: [keyword],
            excludeBannedUsers: false,
          }),
        });

        const exactFromLookup = (exactLookup?.data || []).find(
          (user) =>
            String(user.name || "").toLowerCase() === keyword.toLowerCase() &&
            !excludedSet.has(String(user.id))
        );
        if (exactFromLookup) {
          return {
            found: true,
            id: String(exactFromLookup.id),
            username: String(exactFromLookup.name),
            displayName: String(exactFromLookup.displayName || ""),
            url: `https://www.roblox.com/users/${exactFromLookup.id}/profile`,
          };
        }

        const searchData = await fetchJson(
          `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(keyword)}&limit=100`
        );
        const exactFromSearch = (searchData?.data || []).find(
          (user) =>
            String(user.name || "").toLowerCase() === keyword.toLowerCase() &&
            !excludedSet.has(String(user.id))
        );

        if (!exactFromSearch) {
          return { found: false };
        }

        return {
          found: true,
          id: String(exactFromSearch.id),
          username: String(exactFromSearch.name),
          displayName: String(exactFromSearch.displayName || ""),
          url: `https://www.roblox.com/users/${exactFromSearch.id}/profile`,
        };
      }, normalizedUsername, excludedList);

      if (!result?.found) {
        console.log(`[Roblox] Percobaan ${attempt}/${maxAttempts}: username tidak ditemukan.`);
        continue;
      }

      await page.goto(result.url, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      }).catch(() => null);
      await delay(1500);

      const finalUrl = page.url();
      const profileMatch = finalUrl.match(/\/users\/(\d+)\/profile/i);
      if (!profileMatch || profileMatch[1] !== result.id) {
        console.log(`[Roblox] Percobaan ${attempt}/${maxAttempts}: URL profil tidak sesuai.`);
        continue;
      }

      const profileVerification = await page.evaluate(async (expectedUsername, expectedId) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
          const response = await fetch(
            `https://users.roblox.com/v1/users/${encodeURIComponent(expectedId)}`,
            { signal: controller.signal }
          );
          if (!response.ok) {
            return { matched: false };
          }
          const data = await response.json();
          const matched = String(data.name || "").toLowerCase() === expectedUsername.toLowerCase();
          const domDisplayName =
            document.querySelector('[data-testid="profile-header-title"], .profile-name, h1')
              ?.textContent?.trim() || "";
          return {
            matched,
            username: String(data.name || expectedUsername),
            displayName: String(data.displayName || domDisplayName || ""),
          };
        } catch (error) {
          return { matched: false };
        } finally {
          clearTimeout(timer);
        }
      }, normalizedUsername, result.id);

      if (!profileVerification?.matched) {
        console.log(`[Roblox] Percobaan ${attempt}/${maxAttempts}: nama profil tidak cocok.`);
        continue;
      }

      const finalDisplayName =
        profileVerification.displayName ||
        result.displayName ||
        profileVerification.username ||
        normalizedUsername;

      console.log(
        `[Roblox] Profil ditemukan (percobaan ${attempt}/${maxAttempts}): ${result.url} | Display Name: ${finalDisplayName}`
      );
      return {
        found: true,
        id: result.id,
        username: profileVerification.username || result.username || normalizedUsername,
        displayName: finalDisplayName,
        url: `https://www.roblox.com/users/${result.id}/profile`,
      };
    }

    return {
      found: false,
      reason: "Akun yang cocok tidak ditemukan",
    };
  } catch (error) {
    return {
      found: false,
      reason: `Chromium gagal membuka Roblox: ${error.message}`,
    };
  }
}

module.exports = { searchRobloxProfile };
