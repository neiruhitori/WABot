const formatPrice = (price) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

async function showAdminMenu(message) {
  await message.reply(
    "Perintah Admin:\n\n" +
      "/menu-list\n" +
      "/menu-tambah|Nama\n" +
      "/menu-ubah|ID|Nama\n" +
      "/menu-hapus|ID\n\n" +
      "/layanan-list\n" +
      "/layanan-tambah|Nama layanan|ID menu\n" +
      "/layanan-ubah|ID|Nama baru|ID menu\n" +
      "/layanan-hapus|ID\n\n" +
      "/produk-list|ID layanan\n" +
      "/produk-tambah|ID layanan|Nama produk|Harga\n" +
      "/produk-ubah|ID produk|Nama baru|Harga baru\n" +
      "/produk-hapus|ID produk\n\n" +
      "/menu-reset|YA\n" +
      "/layanan-reset|YA|ID menu (opsional)\n" +
      "/produk-reset|YA|ID layanan (opsional)\n" +
      "/data-reset|YA"
  );
}

async function handleAdminCommand(message, command, store) {
  const data = store.readData();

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
