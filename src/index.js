const fs = require("fs");
const path = require("path");
const {
  Client,
  LocalAuth,
  MessageMedia,
} = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const qrcodeImage = require("qrcode");

const catalogStore = require("./catalogStore");
const adminNumbers = require("./admins");
const { handleAdminCommand } = require("./admin");

const qrImagePath = path.join(__dirname, "..", "whatsapp-qr.png");
const qrisImagePath = path.join(__dirname, "..", "qris.jpeg");
const customerStates = new Map();
const processedMessageIds = new Set();

const normalizedAdminIds = new Set(
  adminNumbers.phones.map((number) => {
    const digits = String(number).replace(/\D/g, "");
    const nationalNumber = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
    return `${nationalNumber}@c.us`;
  })
);
const adminLidIds = new Set(
  (adminNumbers.lidAliases || []).map((lid) => `${String(lid).replace(/\D/g, "")}@lid`)
);

catalogStore.ensureData();

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    protocolTimeout: 300000,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ],
  },
});

let connectedOwnerId = null;

client.on("qr", (qr) => {
  qrcodeImage
    .toFile(qrImagePath, qr, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: "M",
    })
    .then(() => {
      console.clear();
      console.log("QR Code WhatsApp:");
      console.log(qrImagePath);
      qrcode.generate(qr, { small: false });
    });
});

client.on("authenticated", () => {
  console.log("Autentikasi berhasil. Menyiapkan bot...");
});

client.on("ready", () => {
  connectedOwnerId = client.info?.wid?._serialized || null;
  console.log("Bot sudah siap.");
  console.log(`Akun terhubung: ${connectedOwnerId || "-"}`);
  if (connectedOwnerId) {
    client
      .sendMessage(connectedOwnerId, "Bot aktif dan siap menerima perintah /menu")
      .then(() => console.log("Pesan uji keluar berhasil dikirim"))
      .catch((error) => console.error("Pesan uji keluar gagal:", error));
  }
});

client.on("disconnected", (reason) => {
  console.warn(`Koneksi WhatsApp terputus: ${reason}`);
});

function formatPrice(price) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);
}

function getChatId(message) {
  if (message.fromMe && message.from === message.to && connectedOwnerId) {
    return connectedOwnerId;
  }
  if (message.fromMe && connectedOwnerId) {
    return connectedOwnerId;
  }
  return message._getChatId
    ? message._getChatId()
    : (message.fromMe ? message.to : message.from);
}

async function showMainMenu(message) {
  const data = catalogStore.readData();
  const chatId = getChatId(message);
  customerStates.delete(chatId);

  if (!data.menuItems.length) {
    await message.reply("Belum ada menu.");
    return;
  }

  const text =
    "Menu Pembelian\n\n" +
    data.menuItems.map((item) => `${item.id}. ${item.name}`).join("\n") +
    "\n\nBalas dengan nomor menu.";

  customerStates.set(chatId, { step: "menu" });
  try {
    await client.sendMessage(chatId, text);
    console.log(`Menu dikirim ke ${chatId}`);
  } catch (error) {
    console.error(`Gagal mengirim menu ke ${message.from}:`, error);
  }
}

async function showServices(message, menuId) {
  const data = catalogStore.readData();
  const chatId = getChatId(message);
  const services = data.services.filter(
    (service) => Number(service.menuId) === Number(menuId)
  );

  if (!services.length) {
    await client.sendMessage(
      chatId,
      "Belum ada layanan pada menu ini.\n\n" +
        "0. Kembali ke halaman sebelumnya\n" +
        "00. Kembali ke menu awal"
    );
    customerStates.set(chatId, { step: "service", menuId });
    return;
  }

  const selectable = [];
  const descriptions = [];

  services.forEach((service) => {
    const hasProducts = data.products.some(
      (product) => Number(product.serviceId) === Number(service.id)
    );
    if (hasProducts) {
      selectable.push(service);
    } else {
      descriptions.push(service);
    }
  });

  const sections = [];
  if (selectable.length) {
    sections.push(
      "Layanan Tersedia\n\n" +
        selectable.map((service) => `${service.id}. ${service.name}`).join("\n")
    );
  }
  if (descriptions.length) {
    sections.push(
      "Informasi Layanan\n\n" +
        descriptions.map((service) => service.name).join("\n\n")
    );
  }

  await client.sendMessage(
    chatId,
    sections.join("\n\n") +
      "\n\n0. Kembali ke halaman sebelumnya\n" +
      "00. Kembali ke menu awal"
  );

  customerStates.set(chatId, {
    step: "service",
    menuId,
    selectableServiceIds: selectable.map((service) => service.id),
  });
}

async function showProducts(message, serviceId) {
  const data = catalogStore.readData();
  const chatId = getChatId(message);
  const service = data.services.find(
    (item) => Number(item.id) === Number(serviceId)
  );
  const products = data.products.filter(
    (item) => Number(item.serviceId) === Number(serviceId)
  );

  if (!service) {
    await message.reply("Layanan tidak ditemukan.");
    return;
  }

  if (!products.length) {
    await client.sendMessage(
      chatId,
      `${service.name}\n\nBelum ada produk pada layanan ini.\n\n` +
        "0. Kembali ke halaman sebelumnya\n" +
        "00. Kembali ke menu awal"
    );
    customerStates.set(chatId, {
      step: "service",
      menuId: service.menuId,
      selectableServiceIds: [],
    });
    return;
  }

  await client.sendMessage(
    chatId,
    `${service.name}\n\nDaftar Produk\n\n` +
      products
        .map(
          (product) =>
            `${product.id}. ${product.name} - ${formatPrice(product.price)}`
        )
        .join("\n") +
      "\n\n0. Kembali ke halaman sebelumnya\n" +
      "00. Kembali ke menu awal"
  );

  customerStates.set(chatId, {
    step: "product",
    menuId: service.menuId,
    serviceId: service.id,
  });
}

async function handleMessage(message) {
  if (!message.body) {
    return;
  }
  console.log(`Pesan masuk: ${message.from} | ${message.body}`);

  const messageId = message.id?._serialized;
  if (messageId) {
    if (processedMessageIds.has(messageId)) {
      return;
    }
    processedMessageIds.add(messageId);
  }

  const command = message.body.trim();
  const normalizedCommand = command.toLowerCase();
  if (message.fromMe && connectedOwnerId && message.from === connectedOwnerId) {
    message.to = connectedOwnerId;
  }
  let senderId = getChatId(message);
  if (message.fromMe) {
    console.log(`Pesan admin keluar: from=${message.from} | to=${message.to} | chat=${senderId}`);
  }
  let senderNumber = "";
  try {
    const contact = await message.getContact();
    senderNumber =
      String(contact?.number || "")
        .replace(/\D/g, "");
  } catch (error) {
    senderNumber = "";
  }

  if (senderNumber.startsWith("0")) {
    senderNumber = `62${senderNumber.slice(1)}`;
  }

  const fromAdmin =
    message.fromMe === true ||
    normalizedAdminIds.has(senderId) ||
    adminLidIds.has(senderId) ||
    (senderNumber && normalizedAdminIds.has(`${senderNumber}@c.us`)) ||
    senderId === connectedOwnerId;
  if (senderNumber) {
    console.log(`Nomor pengirim terdeteksi: ${senderNumber}`);
  }

  if (fromAdmin) {
    if (message.fromMe && message.from === message.to && connectedOwnerId) {
      message.to = connectedOwnerId;
    }
    const handled = await handleAdminCommand(
      message,
      normalizedCommand,
      catalogStore
    );
    if (handled) {
      return;
    }
  }

  const state = customerStates.get(senderId);
  console.log(`State pelanggan ${senderId}: ${state?.step || "tidak ada"}`);

  if (normalizedCommand === "/menu" || normalizedCommand === "menu") {
    await showMainMenu(message);
    return;
  }

  if (normalizedCommand === "00") {
    await showMainMenu(message);
    return;
  }

  if (normalizedCommand === "0" && state) {
    if (state.step === "product") {
      await showServices(message, state.menuId);
      return;
    }
    if (state.step === "service") {
      await showMainMenu(message);
      return;
    }
  }

  if (state?.step === "menu" && /^\d+$/.test(normalizedCommand)) {
    const data = catalogStore.readData();
    const menuId = Number(normalizedCommand);
    const menu = data.menuItems.find((item) => item.id === menuId);

    if (!menu) {
      await message.reply("Menu tidak ditemukan.");
      return;
    }

    await showServices(message, menu.id);
    return;
  }

  if (state?.step === "service" && /^\d+$/.test(normalizedCommand)) {
    const data = catalogStore.readData();
    const selectableIds = state.selectableServiceIds || [];
    const serviceId = Number(normalizedCommand);
    const service = data.services.find(
      (item) =>
        Number(item.id) === serviceId &&
        selectableIds.includes(item.id) &&
        Number(item.menuId) === Number(state.menuId)
    );

    if (!service) {
      await message.reply(
        "Nomor layanan tersebut tidak tersedia.\n\n" +
          "0. Kembali ke halaman sebelumnya\n" +
          "00. Kembali ke menu awal"
      );
      return;
    }

    await showProducts(message, service.id);
    return;
  }

  if (state?.step === "product" && /^\d+$/.test(normalizedCommand)) {
    const data = catalogStore.readData();
    const productId = Number(normalizedCommand);
    const product = data.products.find(
      (item) =>
        item.id === productId &&
        item.serviceId === state.serviceId
    );

    if (!product) {
      await message.reply("Nomor produk tidak tersedia.");
      return;
    }

    customerStates.set(senderId, {
      step: "username",
      menuId: state.menuId,
      serviceId: state.serviceId,
      productId: product.id,
    });
    await client.sendMessage(
      senderId,
      `Produk dipilih: ${product.name}\n` +
        `Harga: ${formatPrice(product.price)}\n\n` +
        "Masukkan username:"
    );
    return;
  }

  if (state?.step === "username") {
    customerStates.set(senderId, {
      ...state,
      step: "displayName",
      username: command,
    });
    await client.sendMessage(senderId, "Masukkan display name:");
    return;
  }

  if (state?.step === "displayName") {
    const data = catalogStore.readData();
    const service = data.services.find(
      (item) => item.id === state.serviceId
    );
    const product = data.products.find(
      (item) => item.id === state.productId
    );

    customerStates.delete(senderId);

    await client.sendMessage(
      senderId,
      "Konfirmasi pesanan:\n\n" +
        `Layanan: ${service?.name || "-"}\n` +
        `Produk: ${product?.name || "-"}\n` +
        `Harga: ${formatPrice(product?.price)}\n` +
        `Username: ${state.username}\n` +
        `Display Name: ${command}\n\n` +
        "Silakan lakukan pembayaran melalui QRIS."
    );

    if (fs.existsSync(qrisImagePath)) {
      const media = MessageMedia.fromFilePath(qrisImagePath);
      await client.sendMessage(senderId, media, {
        caption: "QRIS Pembayaran",
      });
    } else {
      await message.reply("Gambar qris.jpeg belum tersedia.");
    }
    return;
  }

  if (normalizedCommand === "/ping") {
    await message.reply("Pong!");
    return;
  }

  if (normalizedCommand === "/batal") {
    customerStates.delete(senderId);
    await message.reply("Pesanan dibatalkan.");
  }
}

client.on("message", handleMessage);
client.on("message_create", (message) => {
  if (!message.fromMe || !message.body) {
    return;
  }

  const text = message.body.trim();
  const state = customerStates.get(connectedOwnerId);
  const botResponsePrefixes = [
    "Menu Pembelian",
    "Daftar Layanan",
    "Layanan Tersedia",
    "Informasi Layanan",
    "Produk dipilih:",
    "Masukkan username:",
    "Masukkan display name:",
    "Konfirmasi pesanan:",
  ];
  const isBotResponse = botResponsePrefixes.some((prefix) => text.startsWith(prefix));

  if (!isBotResponse && (text.startsWith("/") || /^\d+$/.test(text) || state)) {
    handleMessage(message).catch((error) => {
      console.error("Gagal memproses pesan admin keluar:", error);
    });
  }
});
client.on("message_create", (message) => {
  if (message.fromMe && message.body && message.body.trim().startsWith("/")) {
    handleMessage(message).catch((error) => {
      console.error("Gagal memproses perintah chat admin:", error);
    });
  }
});
client.on("auth_failure", (error) => {
  console.error("Autentikasi WhatsApp gagal:", error);
});

client.initialize();
