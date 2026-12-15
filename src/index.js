// const fs = require("fs");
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
const { searchRobloxProfile } = require("./robloxProfile");
const { generateDynamicQrisBuffer } = require("./qris");

const qrImagePath = path.join(__dirname, "..", "whatsapp-qr.png");
// Metode lama (QRIS statis dari file qris.jpeg):
// const qrisImagePath = path.join(__dirname, "..", "qris.jpeg");
const customerStates = new Map();
const processedMessageIds = new Set();
const CONFIRMATION_TIMEOUT_MS = 5 * 60 * 1000;
const NAVIGATION_FOOTER =
  "[0] Kembali ke halaman sebelumnya\n" +
  "[00] Kembali ke menu awal";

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

function clearOrderTimer(state) {
  if (state?.timeout) {
    clearTimeout(state.timeout);
  }
}

async function sendChatMessage(chatId, content, options = {}) {
  try {
    return await client.sendMessage(chatId, content, options);
  } catch (error) {
    console.warn(
      `sendMessage gagal ke ${chatId} (${error.message}), mencoba ulang tanpa sendSeen...`
    );
    return await client.sendMessage(chatId, content, {
      ...options,
      sendSeen: false,
    });
  }
}

async function cancelOrder(chatId, reason) {
  const state = customerStates.get(chatId);
  clearOrderTimer(state);
  customerStates.delete(chatId);
  await client.sendMessage(
    chatId,
    `${reason}\n\nPesanan dibatalkan.\nSilakan mulai lagi dengan ketik /menu.`
  );
}

async function confirmPayment(chatId, state) {
  clearOrderTimer(state);
  customerStates.delete(chatId);
  await client.sendMessage(
    chatId,
    "Pembayaran berhasil dikonfirmasi.\n\n" +
      `Produk: ${state.productName || "-"}\n` +
      `Harga: ${formatPrice(state.productPrice)}\n` +
      "Status: Pembayaran diterima\n\n" +
      "Pesanan sedang diproses. Untuk pesanan baru, ketik /menu."
  );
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
  clearOrderTimer(customerStates.get(chatId));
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
      `Belum ada layanan pada menu ini.\n\n${NAVIGATION_FOOTER}`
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
    `${sections.join("\n\n")}\n\n${NAVIGATION_FOOTER}`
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
      `${service.name}\n\nBelum ada produk pada layanan ini.\n\n${NAVIGATION_FOOTER}`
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
      `\n\n${NAVIGATION_FOOTER}`
  );

  customerStates.set(chatId, {
    step: "product",
    menuId: service.menuId,
    serviceId: service.id,
  });
}

async function handleMessage(message) {
  const body = typeof message.body === "string" ? message.body : "";
  console.log(`Pesan masuk: ${message.from} | ${body || "[media]"}`);

  const messageId = message.id?._serialized;
  if (messageId) {
    if (processedMessageIds.has(messageId)) {
      return;
    }
    processedMessageIds.add(messageId);
  }

  const command = body.trim();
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

  if (state?.step === "awaitingPayment") {
    if (message.fromMe) {
      return;
    }
    if (normalizedCommand === "2" || normalizedCommand === "/batal") {
      await cancelOrder(senderId, "Pesanan dibatalkan melalui pilihan pelanggan.");
      return;
    }
    const isBuyerImage =
      message.type === "image" ||
      (
        message.hasMedia &&
        String(message._data?.mimeType || "").toLowerCase().startsWith("image/")
      );
    if (isBuyerImage) {
      await confirmPayment(senderId, state);
      return;
    }
    // Jangan membalas teks biasa saat menunggu bukti: pesan spam akan
    // mengganggu alur dan hanya bukti gambar atau pembatalan yang diproses.
    return;
  }

  if (normalizedCommand === "/menu" || normalizedCommand === "menu") {
    await showMainMenu(message);
    return;
  }

  if (normalizedCommand === "00" || normalizedCommand === "[00]") {
    await showMainMenu(message);
    return;
  }

  if ((normalizedCommand === "0" || normalizedCommand === "[0]") && state) {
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
        `Nomor layanan tersebut tidak tersedia.\n\n${NAVIGATION_FOOTER}`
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
    const product = data.products.find(
      (item) => item.id === state.productId
    );

    const rawUsername = String(state.username || "").trim();
    const username = rawUsername.replace(/^@+/, "").trim();
    console.log(`[displayName] Mengecek profil Roblox @${username} untuk ${senderId}...`);
    const profileResult = await searchRobloxProfile(username);
    console.log(`[displayName] Hasil profil Roblox @${username}:`, profileResult);
    const profileText = profileResult.found
      ? profileResult.url
      : `Tidak ditemukan${profileResult.reason ? ` (${profileResult.reason})` : ""}`;

    const confirmationText =
      "KONFIRMASI ORDER ROBUX\n\n" +
      `Display Name : ${command}\n` +
      `Username Roblox : @${username}\n` +
      `Profil : ${profileText}\n` +
      `Produk : ${product?.name || "-"}\n` +
      `Harga : ${formatPrice(product?.price)}\n\n` +
      "1 — Silakan lakukan pembayaran melalui QRIS.\n" +
      "2 — Batalkan orderan\n\n" +
      "Ketik angka 2 untuk batalkan pesanan.\n" +
      "Lakukan pembayaran dan upload bukti gambar untuk konfirmasi pesanan.\n" +
      "Batas waktu konfirmasi hanya 5 menit.";

    try {
      await sendChatMessage(senderId, confirmationText);
      console.log(`[displayName] Teks konfirmasi dikirim ke ${senderId}`);
    } catch (error) {
      console.error(`[displayName] Gagal mengirim konfirmasi ke ${senderId}:`, error);
      await message.reply("Gagal mengirim konfirmasi pesanan. Silakan coba ketik ulang display name.");
      return;
    }

    const awaitingState = {
      step: "awaitingPayment",
      productName: product?.name || "-",
      productPrice: product?.price || 0,
      username,
      displayName: command,
    };
    awaitingState.timeout = setTimeout(() => {
      cancelOrder(
        senderId,
        "Waktu konfirmasi pembayaran telah habis (5 menit)."
      ).catch((error) =>
        console.error(`Gagal membatalkan pesanan ${senderId}:`, error)
      );
    }, CONFIRMATION_TIMEOUT_MS);
    customerStates.set(senderId, awaitingState);

    // Metode lama (QRIS statis dari qris.jpeg) dinonaktifkan sementara untuk uji QRIS dinamis:
    // if (fs.existsSync(qrisImagePath)) {
    //   const media = MessageMedia.fromFilePath(qrisImagePath);
    //   await client.sendMessage(senderId, media, {
    //     caption: "QRIS Pembayaran",
    //   });
    // } else {
    //   await message.reply("Gambar qris.jpeg belum tersedia.");
    // }

    try {
      const qrisBuffer = await generateDynamicQrisBuffer(product?.price);
      const media = new MessageMedia(
        "image/png",
        qrisBuffer.toString("base64"),
        "qris-dinamis.png"
      );
      await sendChatMessage(senderId, media, {
        caption: `QRIS Pembayaran (${formatPrice(product?.price)})`,
      });
      console.log(`[displayName] QRIS dinamis dikirim ke ${senderId}`);
    } catch (error) {
      console.error("Gagal membuat atau mengirim QRIS dinamis:", error);
      await sendChatMessage(senderId, "Gagal membuat QRIS pembayaran otomatis.").catch(() => null);
    }
    return;
  }

  if (normalizedCommand === "/ping") {
    await message.reply("Pong!");
    return;
  }

  if (normalizedCommand === "/batal") {
    clearOrderTimer(customerStates.get(senderId));
    customerStates.delete(senderId);
    await message.reply(
      "Pesanan dibatalkan.\nSilakan mulai lagi dengan ketik /menu."
    );
  }
}

client.on("message", (message) => {
  handleMessage(message).catch((error) => {
    console.error("Gagal memproses pesan masuk:", error);
  });
});
client.on("auth_failure", (error) => {
  console.error("Autentikasi WhatsApp gagal:", error);
});

client.initialize();
