const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");

const profileDirectory = path.join(__dirname, "..", ".roblox_chromium");

async function main() {
  fs.mkdirSync(profileDirectory, { recursive: true });

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: profileDirectory,
    defaultViewport: { width: 1280, height: 800 },
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  browser.on("disconnected", () => {
    process.exit(0);
  });

  const pages = await browser.pages();
  const page = pages[0] || await browser.newPage();
  await page.goto("https://www.roblox.com/login", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });

  console.log("Chromium Roblox terbuka.");
  console.log("Login atau switch akun secara manual pada jendela ini.");
  console.log("Tutup jendela Chromium setelah selesai.");
}

main().catch((error) => {
  console.error(`Gagal membuka Chromium Roblox: ${error.message}`);
  process.exit(1);
});
