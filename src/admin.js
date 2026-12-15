const { MessageMedia } = require("whatsapp-web.js");
const {
  isExportTemplate,
  buildMenuExportText,
  buildServiceExportText,
  buildProductExportText,
  buildCatalogExportText,
  importMenus,
  importServices,
  importProducts,
  importCatalogHierarchy,
} = require("./catalogSync");

const formatPrice = (price) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

const EXPORT_CONFIG = {
  "/katalog-export": {
    filename: "katalog.txt",
    caption: "Template & data katalog lengkap (edit lalu kirim balik ke bot).",
    build: buildCatalogExportText,
  },
  "/template-txt": {
    filename: "katalog.txt",
    caption: "Template & data katalog lengkap (edit lalu kirim balik ke bot).",
    build: buildCatalogExportText,
  },
  "/menu-export": {
    filename: "menu.txt",
    caption: "Template & data menu (edit lalu kirim balik ke bot).",
    build: buildMenuExportText,
  },
  "/layanan-export": {
    filename: "layanan.txt",
    caption: "Template & data layanan (edit lalu kirim balik ke bot).",
    build: buildServiceExportText,
  },
  "/produk-export": {
    filename: "produk.txt",
    caption: "Template & data produk (edit lalu kirim balik ke bot).",
    build: buildProductExportText,
  },
};

const IMPORT_CONFIG = {
  "/katalog-import": { label: "katalog", mode: "import", run: importCatalogHierarchy },
  "/katalog-sync": { label: "katalog", mode: "sync", run: importCatalogHierarchy },
  "/menu-import": { label: "menu", mode: "import", run: importMenus },
  "/menu-sync": { label: "menu", mode: "sync", run: importMenus },
  "/layanan-import": { label: "layanan", mode: "import", run: importServices },
  "/layanan-sync": { label: "layanan", mode: "sync", run: importServices },
  "/produk-import": { label: "produk", mode: "import", run: importProducts },
  "/produk-sync": { label: "produk", mode: "sync", run: importProducts },
};

function detectImportByFilename(filename) {
  const name = String(filename || "").trim().toLowerCase();
  if (!name.endsWith(".txt")) {
    return null;
  }
  if (/^katalog\b/.test(name)) return IMPORT_CONFIG["/katalog-import"];
  if (/^menu\b/.test(name)) return IMPORT_CONFIG["/menu-import"];
  if (/^layanan\b/.test(name)) return IMPORT_CONFIG["/layanan-import"];
  if (/^produk\b/.test(name)) return IMPORT_CONFIG["/produk-import"];
  return "unknown-txt";
}

async function showAdminMenu(message) {
  await message.reply(
    "*PANDUAN PERINTAH ADMIN WABOT*\n\n" +
      "*1) Kelola Menu*\n" +
      "• `/menu-list` — Lihat semua menu\n" +
      "• `/menu-tambah|Nama` — Tambah menu\n" +
      "• `/menu-ubah|ID|Nama` — Ubah nama menu\n" +
      "• `/menu-hapus|ID` — Hapus menu\n" +
      "Contoh: `/menu-tambah|Roblox`\n\n" +
      "*2) Kelola Layanan*\n" +
      "• `/layanan-list` — Lihat semua layanan\n" +
      "• `/layanan-tambah|Nama|ID Menu` — Tambah layanan\n" +
      "• `/layanan-ubah|ID|Nama Baru|ID Menu` — Ubah layanan\n" +
      "• `/layanan-hapus|ID` — Hapus layanan\n" +
      "Contoh: `/layanan-tambah|Visend|1`\n\n" +
      "*3) Kelola Produk*\n" +
      "• `/produk-list|ID Layanan` — Lihat produk\n" +
      "• `/produk-tambah|ID Layanan|Nama|Harga` — Tambah produk\n" +
      "• `/produk-ubah|ID Produk|Nama Baru|Harga` — Ubah produk\n" +
      "• `/produk-hapus|ID Produk` — Hapus produk\n" +
      "Contoh: `/produk-tambah|1|100 Robux|16000`\n\n" +
      "*4) CRUD Instan (.txt / Paste Chat)*\n" +
      "_Spasi di sekitar `|` bebas (`1|2 Robux|2` atau `1 | 2 Robux | 2` sama-sama bisa)._\n\n" +
      "*Export Template / Data (.txt):*\n" +
      "• `/katalog-export` — Seluruh katalog\n" +
      "• `/menu-export` — Daftar menu\n" +
      "• `/layanan-export` — Daftar layanan\n" +
      "• `/produk-export` — Daftar produk\n\n" +
      "*Import Aman (Tambah/Update, TIDAK hapus lama):*\n" +
      "• `/katalog-import`\n" +
      "• `/menu-import`\n" +
      "• `/layanan-import`\n" +
      "• `/produk-import`\n\n" +
      "Contoh paste di chat:\n" +
      "```\n" +
      "/produk-import\n" +
      "1|10 Robux|1300\n" +
      "1|20 Robux|2600\n" +
      "```\n" +
      "_Atau kirim file `.txt` dengan caption `/produk-import`._\n\n" +
      "*Sync Penuh (Sesuai file, hapus baris = hapus data):*\n" +
      "• `/katalog-sync` | `/menu-sync` | `/layanan-sync` | `/produk-sync`\n\n" +
      "*5) Reset Data*\n" +
      "• `/menu-reset|YA` — Hapus semua menu, layanan, produk\n" +
      "• `/layanan-reset|YA` — Hapus semua layanan & produk\n" +
      "• `/layanan-reset|YA|ID Menu` — Reset layanan per menu\n" +
      "• `/produk-reset|YA` — Hapus semua produk\n" +
      "• `/produk-reset|YA|ID Layanan` — Reset produk per layanan\n" +
      "• `/data-reset|YA` — Reset seluruh data ke awal"
  );
}

async function handleAdminCommand(message, command, store, sendMedia) {
  const data = store.readData();
  const rawBody = typeof message.body === "string" ? message.body : "";
  const firstNewline = rawBody.search(/\r?\n/);
  const firstLine = (firstNewline === -1 ? rawBody : rawBody.slice(0, firstNewline))
    .trim()
    .toLowerCase();
  const inlinePayload = firstNewline === -1 ? "" : rawBody.slice(firstNewline + 1).trim();

  if (EXPORT_CONFIG[command]) {
    const config = EXPORT_CONFIG[command];
    const textContent = config.build(data);
    const media = new MessageMedia(
      "text/plain",
      Buffer.from(textContent, "utf8").toString("base64"),
      config.filename
    );
    if (typeof sendMedia === "function") {
      await sendMedia(media, config.caption);
    } else {
      await message.reply(media, undefined, { caption: config.caption });
    }
    return true;
  }

  let importHandler = IMPORT_CONFIG[firstLine] || null;
  let importMode = importHandler?.mode || "import";
  let importText = "";

  if (!importHandler && !firstLine && message.hasMedia && message.type === "document") {
    const media = await message.downloadMedia();
    const detected = detectImportByFilename(media?.filename);
    if (detected === "unknown-txt") {
      await message.reply(
        "File .txt terdeteksi, tetapi nama file belum dikenali.\n" +
          "Kirim ulang dengan caption salah satu perintah berikut:\n" +
          "/katalog-import | /katalog-sync\n" +
          "/menu-import | /menu-sync\n" +
          "/layanan-import | /layanan-sync\n" +
          "/produk-import | /produk-sync"
      );
      return true;
    }
    if (detected && media?.data) {
      importHandler = detected;
      importText = Buffer.from(media.data, "base64").toString("utf8");
      importMode = isExportTemplate(importText) ? "sync" : "import";
    }
  } else if (importHandler) {
    if (message.hasMedia) {
      const media = await message.downloadMedia();
      const filename = String(media?.filename || "").toLowerCase();
      const mimetype = String(media?.mimetype || "").toLowerCase();
      if (!media?.data || (!mimetype.startsWith("text/") && !filename.endsWith(".txt"))) {
        await message.reply("Harap lampirkan file berformat .txt.");
        return true;
      }
      importText = Buffer.from(media.data, "base64").toString("utf8");
    } else if (inlinePayload) {
      importText = inlinePayload;
    } else {
      await message.reply(
        `Cara pakai ${firstLine}:\n` +
          `1. Kirim file .txt dengan caption ${firstLine}, ATAU\n` +
          `2. Paste isi data pada baris baru di bawah ${firstLine}.\n\n` +
          `Ketik /${importHandler.label}-export untuk mengambil template & data saat ini.`
      );
      return true;
    }
  }

  if (importHandler) {
    const result = importHandler.run(data, importText, { mode: importMode });
    if (!result.ok) {
      await message.reply(`Gagal memproses ${importHandler.label}:\n${result.error}`);
      return true;
    }
    store.writeData(result.data);
    await message.reply(result.summary);
    return true;
  }

  if (command === "/admin") {
    await showAdminMenu(message);
    return true;
  }

  if (command === "/menu-list") {
    if (!data.menuItems.length) {
      await message.reply("Belum ada item menu.");
    } else {
      await message.reply(
        data.menuItems
          .map((item) =>
            `- ${item.name} (ID: ${item.id}, tipe: ${item.type})`
          )
          .join("\n")
      );
    }
    return true;
  }

  if (command.startsWith("/menu-tambah|")) {
    const [, name] = message.body.split("|").map((item) => item.trim());
    if (!name) {
      await message.reply("Format: /menu-tambah|Nama");
      return true;
    }
    const id = store.nextId(data, "menuItems");
    data.menuItems.push({ id, name, type: "list" });
    store.writeData(data);
    await message.reply(`Menu ditambahkan: ${name} (ID: ${id})`);
    return true;
  }

  if (command.startsWith("/menu-ubah|")) {
    const [, idText, name] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    if (!id || !name) {
      await message.reply("Format: /menu-ubah|ID|Nama");
      return true;
    }
    const item = data.menuItems.find((menuItem) => menuItem.id === id);
    if (!item) {
      await message.reply("Item menu tidak ditemukan.");
      return true;
    }
    Object.assign(item, { name, type: "list" });
    store.writeData(data);
    await message.reply(`Menu diperbarui: ${name} (ID: ${id})`);
    return true;
  }

  if (command.startsWith("/menu-hapus|")) {
    const [, idText] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    if (!id) {
      await message.reply("Format: /menu-hapus|ID");
      return true;
    }
    if (!data.menuItems.some((item) => item.id === id)) {
      await message.reply("Item menu tidak ditemukan.");
      return true;
    }
    data.menuItems = data.menuItems.filter((item) => item.id !== id);
    store.writeData(data);
    await message.reply(`Item menu ${id} telah dihapus.`);
    return true;
  }

  if (command === "/layanan-list") {
    await message.reply(
      data.services.length
        ? data.services
            .map((item) =>
              `- ${item.name} (ID: ${item.id}, ID menu: ${item.menuId || "-"})`
            )
            .join("\n")
        : "Belum ada layanan."
    );
    return true;
  }

  if (command.startsWith("/layanan-tambah|")) {
    const [, name, menuIdText] = message.body.split("|").map((item) => item.trim());
    const menuId = Number(menuIdText);
    if (!name || !menuId) {
      await message.reply("Format: /layanan-tambah|Nama layanan|ID menu");
      return true;
    }
    if (!data.menuItems.some((item) => item.id === menuId && item.type === "list")) {
      await message.reply("ID menu tidak ditemukan atau menu bukan tipe list.");
      return true;
    }
    const id = store.nextId(data, "services");
    data.services.push({ id, menuId, name });
    store.writeData(data);
    await message.reply(`Layanan ditambahkan: ${name} (ID: ${id})`);
    return true;
  }

  if (command.startsWith("/layanan-ubah|")) {
    const [, idText, name, menuIdText] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    const menuId = Number(menuIdText);
    const service = data.services.find((item) => item.id === id);
    if (!id || !name || !menuId) {
      await message.reply("Format: /layanan-ubah|ID|Nama baru|ID menu");
    } else if (!data.menuItems.some((item) => item.id === menuId && item.type === "list")) {
      await message.reply("ID menu tidak ditemukan atau menu bukan tipe list.");
    } else if (!service) {
      await message.reply("Layanan tidak ditemukan.");
    } else {
      service.name = name;
      service.menuId = menuId;
      store.writeData(data);
      await message.reply(`Layanan diperbarui: ${name} (ID: ${id})`);
    }
    return true;
  }

  if (command.startsWith("/layanan-hapus|")) {
    const [, idText] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    if (!data.services.some((item) => item.id === id)) {
      await message.reply("Layanan tidak ditemukan.");
      return true;
    }
    data.services = data.services.filter((item) => item.id !== id);
    data.products = data.products.filter((item) => item.serviceId !== id);
    store.writeData(data);
    await message.reply(`Layanan ${id} beserta produknya telah dihapus.`);
    return true;
  }

  if (command.startsWith("/produk-list|")) {
    const [, serviceIdText] = message.body.split("|").map((item) => item.trim());
    const serviceId = Number(serviceIdText);
    const service = data.services.find((item) => item.id === serviceId);
    const products = data.products.filter((item) => item.serviceId === serviceId);
    if (!service) {
      await message.reply("Layanan tidak ditemukan.");
    } else if (!products.length) {
      await message.reply(`Belum ada produk untuk ${service.name}.`);
    } else {
      await message.reply(
        `${service.name}\n` +
          products
            .map((item) => `- ${item.name} - ${formatPrice(item.price)} (ID: ${item.id})`)
            .join("\n")
      );
    }
    return true;
  }

  if (command.startsWith("/produk-tambah|")) {
    const [, serviceIdText, name, priceText] = message.body.split("|").map((item) => item.trim());
    const serviceId = Number(serviceIdText);
    const price = Number(priceText);
    if (!serviceId || !name || !Number.isFinite(price)) {
      await message.reply("Format: /produk-tambah|ID layanan|Nama produk|Harga");
      return true;
    }
    if (!data.services.some((item) => item.id === serviceId)) {
      await message.reply("Layanan tidak ditemukan.");
      return true;
    }
    const id = store.nextId(data, "products");
    data.products.push({ id, serviceId, name, price });
    store.writeData(data);
    await message.reply(`Produk ditambahkan: ${name} (ID: ${id})`);
    return true;
  }

  if (command.startsWith("/produk-ubah|")) {
    const [, idText, name, priceText] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    const price = Number(priceText);
    const product = data.products.find((item) => item.id === id);
    if (!id || !name || !Number.isFinite(price)) {
      await message.reply("Format: /produk-ubah|ID produk|Nama baru|Harga baru");
    } else if (!product) {
      await message.reply("Produk tidak ditemukan.");
    } else {
      product.name = name;
      product.price = price;
      store.writeData(data);
      await message.reply(`Produk diperbarui: ${name} (ID: ${id})`);
    }
    return true;
  }

  if (command.startsWith("/produk-hapus|")) {
    const [, idText] = message.body.split("|").map((item) => item.trim());
    const id = Number(idText);
    if (!data.products.some((item) => item.id === id)) {
      await message.reply("Produk tidak ditemukan.");
    } else {
      data.products = data.products.filter((item) => item.id !== id);
      store.writeData(data);
      await message.reply(`Produk ${id} telah dihapus.`);
    }
    return true;
  }

  if (command.startsWith("/menu-reset|")) {
    const [, confirmation] = message.body.split("|").map((item) => item.trim());
    if (confirmation?.toLowerCase() !== "ya") {
      await message.reply("Format: /menu-reset|YA");
      return true;
    }
    data.menuItems = [];
    data.services = [];
    data.products = [];
    store.writeData(data);
    await message.reply("Data menu dan seluruh data relasinya telah direset.");
    return true;
  }

  if (command.startsWith("/layanan-reset|")) {
    const [, confirmation, menuIdText] = message.body.split("|").map((item) => item.trim());
    if (confirmation?.toLowerCase() !== "ya") {
      await message.reply("Format: /layanan-reset|YA|ID menu (opsional)");
      return true;
    }
    const menuId = Number(menuIdText);
    if (menuId) {
      const removed = data.services.filter((item) => item.menuId === menuId);
      const removedIds = new Set(removed.map((item) => item.id));
      data.services = data.services.filter((item) => item.menuId !== menuId);
      data.products = data.products.filter((item) => !removedIds.has(item.serviceId));
      await message.reply(`Layanan pada menu ${menuId} beserta produknya telah direset.`);
    } else {
      data.services = [];
      data.products = [];
      await message.reply("Seluruh layanan dan produk telah direset.");
    }
    store.writeData(data);
    return true;
  }

  if (command.startsWith("/produk-reset|")) {
    const [, confirmation, serviceIdText] = message.body.split("|").map((item) => item.trim());
    if (confirmation?.toLowerCase() !== "ya") {
      await message.reply("Format: /produk-reset|YA|ID layanan (opsional)");
      return true;
    }
    const serviceId = Number(serviceIdText);
    if (serviceId) {
      data.products = data.products.filter((item) => item.serviceId !== serviceId);
      await message.reply(`Seluruh produk pada layanan ${serviceId} telah direset.`);
    } else {
      data.products = [];
      await message.reply("Seluruh produk telah direset.");
    }
    store.writeData(data);
    return true;
  }

  if (command === "/data-reset|ya") {
    store.resetData();
    await message.reply("Data berhasil direset ke data awal.");
    return true;
  }

  return false;
}

module.exports = { handleAdminCommand };
