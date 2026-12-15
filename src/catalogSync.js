function stripBom(text) {
  return String(text || "").replace(/^\uFEFF/, "");
}

function parsePriceText(rawPrice) {
  const cleaned = String(rawPrice || "")
    .trim()
    .replace(/^rp\s*/i, "")
    .replace(/\./g, "")
    .replace(/\s+/g, "");

  if (!/^\d+$/.test(cleaned)) {
    return null;
  }

  const price = Number(cleaned);
  return Number.isSafeInteger(price) && price >= 0 ? price : null;
}

function parseIdPrefix(rawText) {
  const text = String(rawText || "").trim();
  const match = text.match(/^(\d+)\s*:\s*(.+)$/);
  if (match) {
    return {
      id: Number(match[1]),
      name: match[2].trim(),
    };
  }
  return {
    id: null,
    name: text,
  };
}

function allocateNextId(usedIds) {
  let id = 1;
  while (usedIds.has(id)) {
    id += 1;
  }
  usedIds.add(id);
  return id;
}

function buildMenuExportText(data) {
  const lines = [
    "# TEMPLATE MENU WABOT",
    "# Format baris: Nama Menu",
    "# Urutan pengisian dibaca dari paling atas ke bawah (tanpa perlu ID / BARU).",
    "# Cara pakai:",
    "# - /menu-import : Tambah menu baru berdasarkan nama persis (TIDAK menghapus menu lama).",
    "# - /menu-sync   : Samakan penuh dengan isi file (menu yang dihapus di file ikut terhapus).",
    "# - Baris kosong atau diawali # diabaikan sistem.",
    "",
  ];

  if (!data.menuItems.length) {
    lines.push("# Contoh isi (hapus tanda # untuk mengaktifkan):");
    lines.push("# Roblox");
    lines.push("# Mobile Legends");
  } else {
    data.menuItems.forEach((item) => {
      lines.push(item.name);
    });
  }

  return `${lines.join("\n")}\n`;
}

function buildServiceExportText(data) {
  const menuById = new Map(data.menuItems.map((item) => [item.id, item.name]));
  const lines = [
    "# TEMPLATE LAYANAN WABOT",
    "# Format baris: ID Menu | Nama Layanan",
    "# Urutan pengisian dibaca dari paling atas ke bawah (tanpa perlu ID layanan / BARU).",
    "# Referensi ID Menu aktif:",
  ];

  if (!data.menuItems.length) {
    lines.push("#   (Belum ada menu. Buat menu dulu di /menu-export atau /menu-tambah)");
  } else {
    data.menuItems.forEach((item) => {
      lines.push(`#   ${item.id} = ${item.name}`);
    });
  }

  lines.push(
    "# Spasi di sekitar tanda | bebas (1|Visend atau 1 | Visend sama-sama valid).",
    "# Cara pakai:",
    "# - /layanan-import : Tambah layanan berdasarkan nama persis (TIDAK menghapus layanan lama).",
    "# - /layanan-sync   : Samakan penuh dengan isi file (layanan yang dihapus di file ikut terhapus).",
    "# - Baris kosong atau diawali # diabaikan sistem.",
    ""
  );

  if (!data.services.length) {
    lines.push("# Contoh isi (hapus tanda # untuk mengaktifkan):");
    lines.push("# 1 | Visend");
  } else {
    data.services.forEach((item) => {
      const menuLabel = menuById.get(item.menuId);
      const comment = menuLabel ? "" : " # (ID menu belum ada)";
      lines.push(`${item.menuId} | ${item.name}${comment}`);
    });
  }

  return `${lines.join("\n")}\n`;
}

function buildProductExportText(data) {
  const menuById = new Map(data.menuItems.map((item) => [item.id, item.name]));
  const lines = [
    "# TEMPLATE PRODUK WABOT",
    "# Format baris: ID Layanan | Nama Produk | Harga",
    "# Urutan pengisian dibaca dari paling atas ke bawah (tanpa perlu ID produk / BARU).",
    "# Referensi ID Layanan aktif:",
  ];

  if (!data.services.length) {
    lines.push("#   (Belum ada layanan. Buat layanan dulu di /layanan-export atau /layanan-tambah)");
  } else {
    data.services.forEach((service) => {
      const menuName = menuById.get(service.menuId) || "-";
      lines.push(`#   ${service.id} = ${service.name} (Menu: ${menuName})`);
    });
  }

  lines.push(
    "# Spasi di sekitar tanda | bebas (1|10 Robux|1300 atau 1 | 10 Robux | 1300 sama-sama valid).",
    "# Cara pakai:",
    "# - /produk-import : Tambah/update harga berdasarkan nama persis (TIDAK menghapus produk lama).",
    "# - /produk-sync   : Samakan penuh dengan isi file (produk yang dihapus di file ikut terhapus).",
    "# - Baris kosong atau diawali # diabaikan sistem.",
    ""
  );

  if (!data.products.length) {
    lines.push("# Contoh isi (hapus tanda # untuk mengaktifkan):");
    lines.push("# 1 | 10 Robux | 1300");
    lines.push("# 1 | 20 Robux | 2600");
  } else {
    data.products.forEach((item) => {
      lines.push(`${item.serviceId} | ${item.name} | ${item.price}`);
    });
  }

  return `${lines.join("\n")}\n`;
}

function buildCatalogExportText(data) {
  const lines = [
    "# TEMPLATE KATALOG LENGKAP WABOT (HIERARKI)",
    "# Format:",
    "#   [Nama Menu]",
    "#   > Nama Layanan",
    "#   - Nama Produk | Harga",
    "#",
    "# Urutan pengisian dibaca dari paling atas ke bawah (tanpa perlu ID).",
    "# Cara pakai:",
    "# - /katalog-import : Tambah/update berdasarkan nama persis (TIDAK menghapus data lama).",
    "# - /katalog-sync   : Samakan penuh dengan isi file (baris yang dihapus di file ikut terhapus).",
    "# - Baris kosong atau diawali # diabaikan sistem.",
    "",
  ];

  if (!data.menuItems.length) {
    lines.push("# Contoh isi (hapus tanda # untuk mengaktifkan):");
    lines.push("# [Roblox]");
    lines.push("# > Visend");
    lines.push("# - 10 Robux | 1300");
    lines.push("# - 20 Robux | 2600");
    return `${lines.join("\n")}\n`;
  }

  data.menuItems.forEach((menu, index) => {
    if (index > 0) {
      lines.push("");
    }
    lines.push(`[${menu.name}]`);

    const menuServices = data.services.filter(
      (service) => Number(service.menuId) === Number(menu.id)
    );
    menuServices.forEach((service) => {
      lines.push(`> ${service.name}`);
      const serviceProducts = data.products.filter(
        (product) => Number(product.serviceId) === Number(service.id)
      );
      serviceProducts.forEach((product) => {
        lines.push(`- ${product.name} | ${product.price}`);
      });
    });
  });

  return `${lines.join("\n")}\n`;
}

function getDataLines(rawText) {
  return stripBom(rawText)
    .split(/\r?\n/)
    .map((line, index) => ({ lineNumber: index + 1, raw: line.trim() }))
    .filter(({ raw }) => raw && !raw.startsWith("#"));
}

function isExportTemplate(rawText) {
  const firstLine = stripBom(rawText).split(/\r?\n/, 1)[0] || "";
  return /^#\s*TEMPLATE\s+(MENU|LAYANAN|PRODUK|KATALOG LENGKAP)\s+WABOT/i.test(
    firstLine.trim()
  );
}

function importMenus(data, rawText, options = {}) {
  const mode = options.mode === "sync" ? "sync" : "import";
  const entries = getDataLines(rawText);
  if (!entries.length) {
    return {
      ok: false,
      error: "Tidak ada data menu yang terbaca. Gunakan /menu-reset|YA jika memang ingin mengosongkan semua menu.",
    };
  }

  const existingById = new Map(data.menuItems.map((item) => [item.id, item]));
  const existingByName = new Map(data.menuItems.map((item) => [item.name, item]));
  const seenSyncIds = new Set();
  const parsedRows = [];

  for (const { lineNumber, raw } of entries) {
    const parts = raw.split("|").map((part) => part.trim());
    let id = null;
    let name = "";

    if (parts.length === 1) {
      name = parts[0];
    } else if (parts.length === 2) {
      const idToken = parts[0];
      name = parts[1];
      if (!/^baru$/i.test(idToken) && idToken !== "") {
        id = Number(idToken);
        if (!Number.isInteger(id) || id <= 0) {
          return {
            ok: false,
            error: `Baris ${lineNumber}: Kolom pertama "${idToken}" tidak valid. Cukup tulis "Nama Menu" langsung.`,
          };
        }
      }
    } else {
      return {
        ok: false,
        error: `Baris ${lineNumber}: Format menu cukup tulis "Nama Menu".`,
      };
    }

    if (!name) {
      return { ok: false, error: `Baris ${lineNumber}: Nama menu tidak boleh kosong.` };
    }

    parsedRows.push({ id, name });
  }

  if (mode === "import") {
    const nextMenuItems = data.menuItems.map((item) => ({ ...item }));
    const usedIds = new Set(nextMenuItems.map((item) => item.id));
    const exactMap = new Map(nextMenuItems.map((item) => [item.name, item]));

    let added = 0;
    let skipped = 0;

    for (const row of parsedRows) {
      if (exactMap.has(row.name)) {
        skipped += 1;
        continue;
      }
      const newId = allocateNextId(usedIds);
      const newItem = { id: newId, name: row.name, type: "list" };
      nextMenuItems.push(newItem);
      exactMap.set(row.name, newItem);
      added += 1;
    }

    return {
      ok: true,
      data: {
        ...data,
        menuItems: nextMenuItems,
      },
      summary:
        "Import menu selesai (data lama tetap dipertahankan).\n" +
        `- Ditambah: ${added}\n` +
        `- Sudah ada (nama sama): ${skipped}\n` +
        `- Total menu sekarang: ${nextMenuItems.length}`,
    };
  }

  const usedIds = new Set();
  for (const row of parsedRows) {
    if (row.id !== null && existingById.has(row.id) && !seenSyncIds.has(row.id)) {
      seenSyncIds.add(row.id);
      usedIds.add(row.id);
    } else if (row.id === null && existingByName.has(row.name)) {
      const matched = existingByName.get(row.name);
      if (!seenSyncIds.has(matched.id)) {
        seenSyncIds.add(matched.id);
        usedIds.add(matched.id);
        row.resolvedExistingId = matched.id;
      }
    }
  }

  const nextMenuItems = [];
  const seenNamesInSync = new Set();
  let added = 0;
  let edited = 0;

  for (const row of parsedRows) {
    if (seenNamesInSync.has(row.name)) {
      continue;
    }
    seenNamesInSync.add(row.name);

    const targetId =
      row.id !== null && seenSyncIds.has(row.id)
        ? row.id
        : row.resolvedExistingId || null;

    if (targetId !== null) {
      const previous = existingById.get(targetId);
      if (previous.name !== row.name) {
        edited += 1;
      }
      nextMenuItems.push({ id: targetId, name: row.name, type: "list" });
    } else {
      const newId = allocateNextId(usedIds);
      added += 1;
      nextMenuItems.push({ id: newId, name: row.name, type: "list" });
    }
  }

  const deleted = data.menuItems.filter((item) => !seenSyncIds.has(item.id)).length;
  const nextServices = data.services.filter((service) => seenSyncIds.has(service.menuId));
  const keptServiceIds = new Set(nextServices.map((service) => service.id));
  const nextProducts = data.products.filter((product) => keptServiceIds.has(product.serviceId));

  return {
    ok: true,
    data: {
      ...data,
      menuItems: nextMenuItems,
      services: nextServices,
      products: nextProducts,
    },
    summary: `Sync menu selesai.\n- Ditambah: ${added}\n- Diedit: ${edited}\n- Dihapus: ${deleted}`,
  };
}

function importServices(data, rawText, options = {}) {
  const mode = options.mode === "sync" ? "sync" : "import";
  const entries = getDataLines(rawText);
  if (!entries.length) {
    return {
      ok: false,
      error: "Tidak ada data layanan yang terbaca. Gunakan /layanan-reset|YA jika ingin mengosongkan semua layanan.",
    };
  }

  const validMenuIds = new Set(data.menuItems.map((item) => item.id));
  const existingById = new Map(data.services.map((item) => [item.id, item]));
  const existingByKey = new Map(
    data.services.map((item) => [`${item.menuId}\u0000${item.name}`, item])
  );
  const parsedRows = [];

  for (const { lineNumber, raw } of entries) {
    const parts = raw.split("|").map((part) => part.trim());
    let idToken = "";
    let menuIdText = "";
    let name = "";

    if (parts.length === 2) {
      [menuIdText, name] = parts;
    } else if (parts.length === 3) {
      [idToken, menuIdText, name] = parts;
    } else {
      return {
        ok: false,
        error: `Baris ${lineNumber}: Format layanan harus "ID Menu | Nama Layanan".`,
      };
    }

    let id = null;
    if (idToken && !/^baru$/i.test(idToken)) {
      id = Number(idToken);
      if (!Number.isInteger(id) || id <= 0) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Kolom ID "${idToken}" tidak valid. Cukup tulis "ID Menu | Nama Layanan".`,
        };
      }
    }

    const menuId = Number(menuIdText);
    if (!Number.isInteger(menuId) || !validMenuIds.has(menuId)) {
      return {
        ok: false,
        error: `Baris ${lineNumber}: ID menu "${menuIdText}" tidak ditemukan.`,
      };
    }
    if (!name) {
      return { ok: false, error: `Baris ${lineNumber}: Nama layanan tidak boleh kosong.` };
    }

    parsedRows.push({ id, menuId, name });
  }

  if (mode === "import") {
    const nextServices = data.services.map((item) => ({ ...item }));
    const usedIds = new Set(nextServices.map((item) => item.id));
    const exactMap = new Map(
      nextServices.map((item) => [`${item.menuId}\u0000${item.name}`, item])
    );

    let added = 0;
    let skipped = 0;

    for (const row of parsedRows) {
      const key = `${row.menuId}\u0000${row.name}`;
      if (exactMap.has(key)) {
        skipped += 1;
        continue;
      }
      const newId = allocateNextId(usedIds);
      const newItem = { id: newId, menuId: row.menuId, name: row.name };
      nextServices.push(newItem);
      exactMap.set(key, newItem);
      added += 1;
    }

    return {
      ok: true,
      data: {
        ...data,
        services: nextServices,
      },
      summary:
        "Import layanan selesai (data lama tetap dipertahankan).\n" +
        `- Ditambah: ${added}\n` +
        `- Sudah ada (nama sama): ${skipped}\n` +
        `- Total layanan sekarang: ${nextServices.length}`,
    };
  }

  const seenSyncIds = new Set();
  const usedIds = new Set();

  for (const row of parsedRows) {
    if (row.id !== null && existingById.has(row.id) && !seenSyncIds.has(row.id)) {
      seenSyncIds.add(row.id);
      usedIds.add(row.id);
    } else if (row.id === null) {
      const matched = existingByKey.get(`${row.menuId}\u0000${row.name}`);
      if (matched && !seenSyncIds.has(matched.id)) {
        seenSyncIds.add(matched.id);
        usedIds.add(matched.id);
        row.resolvedExistingId = matched.id;
      }
    }
  }

  const nextServices = [];
  const seenKeysInSync = new Set();
  let added = 0;
  let edited = 0;

  for (const row of parsedRows) {
    const key = `${row.menuId}\u0000${row.name}`;
    if (seenKeysInSync.has(key)) {
      continue;
    }
    seenKeysInSync.add(key);

    const targetId =
      row.id !== null && seenSyncIds.has(row.id)
        ? row.id
        : row.resolvedExistingId || null;

    if (targetId !== null) {
      const previous = existingById.get(targetId);
      if (previous.name !== row.name || previous.menuId !== row.menuId) {
        edited += 1;
      }
      nextServices.push({ id: targetId, menuId: row.menuId, name: row.name });
    } else {
      const newId = allocateNextId(usedIds);
      added += 1;
      nextServices.push({ id: newId, menuId: row.menuId, name: row.name });
    }
  }

  const deleted = data.services.filter((item) => !seenSyncIds.has(item.id)).length;
  const nextProducts = data.products.filter((product) => seenSyncIds.has(product.serviceId));

  return {
    ok: true,
    data: {
      ...data,
      services: nextServices,
      products: nextProducts,
    },
    summary: `Sync layanan selesai.\n- Ditambah: ${added}\n- Diedit: ${edited}\n- Dihapus: ${deleted}`,
  };
}

function importProducts(data, rawText, options = {}) {
  const mode = options.mode === "sync" ? "sync" : "import";
  const entries = getDataLines(rawText);
  if (!entries.length) {
    return {
      ok: false,
      error: "Tidak ada data produk yang terbaca. Gunakan /produk-reset|YA jika ingin mengosongkan semua produk.",
    };
  }

  const validServiceIds = new Set(data.services.map((item) => item.id));
  const existingById = new Map(data.products.map((item) => [item.id, item]));
  const existingByKey = new Map(
    data.products.map((item) => [`${item.serviceId}\u0000${item.name}`, item])
  );
  const parsedRows = [];

  for (const { lineNumber, raw } of entries) {
    const parts = raw.split("|").map((part) => part.trim());
    let idToken = "";
    let serviceIdText = "";
    let name = "";
    let priceText = "";

    if (parts.length === 3) {
      [serviceIdText, name, priceText] = parts;
    } else if (parts.length === 4) {
      [idToken, serviceIdText, name, priceText] = parts;
    } else {
      return {
        ok: false,
        error: `Baris ${lineNumber}: Format produk harus "ID Layanan | Nama Produk | Harga".`,
      };
    }

    let id = null;
    if (idToken && !/^baru$/i.test(idToken)) {
      id = Number(idToken);
      if (!Number.isInteger(id) || id <= 0) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Kolom ID "${idToken}" tidak valid. Cukup tulis "ID Layanan | Nama Produk | Harga".`,
        };
      }
    }

    const serviceId = Number(serviceIdText);
    if (!Number.isInteger(serviceId) || !validServiceIds.has(serviceId)) {
      return {
        ok: false,
        error: `Baris ${lineNumber}: ID layanan "${serviceIdText}" tidak ditemukan.`,
      };
    }
    if (!name) {
      return { ok: false, error: `Baris ${lineNumber}: Nama produk tidak boleh kosong.` };
    }

    const price = parsePriceText(priceText);
    if (price === null) {
      return {
        ok: false,
        error: `Baris ${lineNumber}: Harga "${priceText}" tidak valid (gunakan angka, contoh 16000).`,
      };
    }

    parsedRows.push({ id, serviceId, name, price });
  }

  if (mode === "import") {
    const nextProducts = data.products.map((item) => ({ ...item }));
    const usedIds = new Set(nextProducts.map((item) => item.id));
    const exactMap = new Map(
      nextProducts.map((item) => [`${item.serviceId}\u0000${item.name}`, item])
    );

    let added = 0;
    let edited = 0;
    let skipped = 0;

    for (const row of parsedRows) {
      const key = `${row.serviceId}\u0000${row.name}`;
      const existing = exactMap.get(key);
      if (existing) {
        if (existing.price !== row.price) {
          existing.price = row.price;
          edited += 1;
        } else {
          skipped += 1;
        }
        continue;
      }

      const newId = allocateNextId(usedIds);
      const newItem = {
        id: newId,
        serviceId: row.serviceId,
        name: row.name,
        price: row.price,
      };
      nextProducts.push(newItem);
      exactMap.set(key, newItem);
      added += 1;
    }

    return {
      ok: true,
      data: {
        ...data,
        products: nextProducts,
      },
      summary:
        "Import produk selesai (data lama tetap dipertahankan).\n" +
        `- Ditambah: ${added}\n` +
        `- Diperbarui (nama sama, harga berubah): ${edited}\n` +
        `- Sudah ada (sama persis): ${skipped}\n` +
        `- Total produk sekarang: ${nextProducts.length}`,
    };
  }

  const seenSyncIds = new Set();
  const usedIds = new Set();

  for (const row of parsedRows) {
    if (row.id !== null && existingById.has(row.id) && !seenSyncIds.has(row.id)) {
      seenSyncIds.add(row.id);
      usedIds.add(row.id);
    } else if (row.id === null) {
      const matched = existingByKey.get(`${row.serviceId}\u0000${row.name}`);
      if (matched && !seenSyncIds.has(matched.id)) {
        seenSyncIds.add(matched.id);
        usedIds.add(matched.id);
        row.resolvedExistingId = matched.id;
      }
    }
  }

  const nextProducts = [];
  const seenKeysInSync = new Set();
  let added = 0;
  let edited = 0;

  for (const row of parsedRows) {
    const key = `${row.serviceId}\u0000${row.name}`;
    if (seenKeysInSync.has(key)) {
      continue;
    }
    seenKeysInSync.add(key);

    const targetId =
      row.id !== null && seenSyncIds.has(row.id)
        ? row.id
        : row.resolvedExistingId || null;

    if (targetId !== null) {
      const previous = existingById.get(targetId);
      if (
        previous.name !== row.name ||
        previous.serviceId !== row.serviceId ||
        previous.price !== row.price
      ) {
        edited += 1;
      }
      nextProducts.push({
        id: targetId,
        serviceId: row.serviceId,
        name: row.name,
        price: row.price,
      });
    } else {
      const newId = allocateNextId(usedIds);
      added += 1;
      nextProducts.push({
        id: newId,
        serviceId: row.serviceId,
        name: row.name,
        price: row.price,
      });
    }
  }

  const deleted = data.products.filter((item) => !seenSyncIds.has(item.id)).length;

  return {
    ok: true,
    data: {
      ...data,
      products: nextProducts,
    },
    summary: `Sync produk selesai.\n- Ditambah: ${added}\n- Diedit: ${edited}\n- Dihapus: ${deleted}`,
  };
}

function importCatalogHierarchy(data, rawText, options = {}) {
  const mode = options.mode === "sync" ? "sync" : "import";
  const entries = getDataLines(rawText);
  if (!entries.length) {
    return {
      ok: false,
      error: "Tidak ada data katalog yang terbaca. Gunakan /menu-reset|YA jika ingin mengosongkan seluruh katalog.",
    };
  }

  const existingMenus = new Map(data.menuItems.map((item) => [item.id, item]));
  const existingMenusByName = new Map(data.menuItems.map((item) => [item.name, item]));
  const existingServices = new Map(data.services.map((item) => [item.id, item]));
  const existingServicesByKey = new Map(
    data.services.map((item) => [`${item.menuId}\u0000${item.name}`, item])
  );
  const existingProducts = new Map(data.products.map((item) => [item.id, item]));
  const existingProductsByKey = new Map(
    data.products.map((item) => [`${item.serviceId}\u0000${item.name}`, item])
  );

  const parsedMenus = [];
  const parsedServices = [];
  const parsedProducts = [];

  let currentMenuIndex = -1;
  let currentServiceIndex = -1;

  for (const { lineNumber, raw } of entries) {
    if (raw.startsWith("[") && raw.endsWith("]")) {
      const inner = raw.slice(1, -1).trim();
      const { id, name } = parseIdPrefix(inner);
      if (!name) {
        return { ok: false, error: `Baris ${lineNumber}: Nama menu tidak boleh kosong.` };
      }
      currentMenuIndex = parsedMenus.length;
      currentServiceIndex = -1;
      parsedMenus.push({ id, name });
      continue;
    }

    if (raw.startsWith(">")) {
      if (currentMenuIndex === -1) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Layanan harus ditulis di bawah [Menu].`,
        };
      }
      const { id, name } = parseIdPrefix(raw.slice(1));
      if (!name) {
        return { ok: false, error: `Baris ${lineNumber}: Nama layanan tidak boleh kosong.` };
      }
      currentServiceIndex = parsedServices.length;
      parsedServices.push({ id, name, menuIndex: currentMenuIndex });
      continue;
    }

    if (raw.startsWith("-")) {
      if (currentServiceIndex === -1) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Produk harus ditulis di bawah "> Layanan".`,
        };
      }
      const body = raw.slice(1).trim();
      const separatorIndex = body.lastIndexOf("|");
      if (separatorIndex === -1) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Format produk harus "- Nama Produk | Harga".`,
        };
      }
      const left = body.slice(0, separatorIndex).trim();
      const priceText = body.slice(separatorIndex + 1).trim();
      const { id, name } = parseIdPrefix(left);
      if (!name) {
        return { ok: false, error: `Baris ${lineNumber}: Nama produk tidak boleh kosong.` };
      }
      const price = parsePriceText(priceText);
      if (price === null) {
        return {
          ok: false,
          error: `Baris ${lineNumber}: Harga "${priceText}" tidak valid (contoh: 16000).`,
        };
      }
      parsedProducts.push({ id, name, price, serviceIndex: currentServiceIndex });
      continue;
    }

    return {
      ok: false,
      error: `Baris ${lineNumber}: Format tidak dikenali ("${raw}"). Awali dengan [Menu], "> Layanan", atau "- Produk | Harga".`,
    };
  }

  if (mode === "import") {
    const nextMenus = data.menuItems.map((item) => ({ ...item }));
    const nextServices = data.services.map((item) => ({ ...item }));
    const nextProducts = data.products.map((item) => ({ ...item }));

    const usedMenuIds = new Set(nextMenus.map((item) => item.id));
    const usedServiceIds = new Set(nextServices.map((item) => item.id));
    const usedProductIds = new Set(nextProducts.map((item) => item.id));

    const menuByName = new Map(nextMenus.map((item) => [item.name, item]));
    const serviceByKey = new Map(
      nextServices.map((item) => [`${item.menuId}\u0000${item.name}`, item])
    );
    const productByKey = new Map(
      nextProducts.map((item) => [`${item.serviceId}\u0000${item.name}`, item])
    );

    const stats = {
      menu: { added: 0 },
      service: { added: 0 },
      product: { added: 0, edited: 0 },
    };

    const resolvedMenus = [];
    for (const menu of parsedMenus) {
      let existing = menuByName.get(menu.name);
      if (!existing) {
        existing = {
          id: allocateNextId(usedMenuIds),
          name: menu.name,
          type: "list",
        };
        nextMenus.push(existing);
        menuByName.set(menu.name, existing);
        stats.menu.added += 1;
      }
      resolvedMenus.push(existing);
    }

    const resolvedServices = [];
    for (const service of parsedServices) {
      const parentMenuId = resolvedMenus[service.menuIndex].id;
      const key = `${parentMenuId}\u0000${service.name}`;
      let existing = serviceByKey.get(key);
      if (!existing) {
        existing = {
          id: allocateNextId(usedServiceIds),
          menuId: parentMenuId,
          name: service.name,
        };
        nextServices.push(existing);
        serviceByKey.set(key, existing);
        stats.service.added += 1;
      }
      resolvedServices.push(existing);
    }

    for (const product of parsedProducts) {
      const parentServiceId = resolvedServices[product.serviceIndex].id;
      const key = `${parentServiceId}\u0000${product.name}`;
      const existing = productByKey.get(key);
      if (existing) {
        if (existing.price !== product.price) {
          existing.price = product.price;
          stats.product.edited += 1;
        }
      } else {
        const newProduct = {
          id: allocateNextId(usedProductIds),
          serviceId: parentServiceId,
          name: product.name,
          price: product.price,
        };
        nextProducts.push(newProduct);
        productByKey.set(key, newProduct);
        stats.product.added += 1;
      }
    }

    return {
      ok: true,
      data: {
        ...data,
        menuItems: nextMenus,
        services: nextServices,
        products: nextProducts,
      },
      summary:
        "Import katalog selesai (data lama tetap dipertahankan).\n" +
        `Menu    : +${stats.menu.added} ditambah (total ${nextMenus.length})\n` +
        `Layanan : +${stats.service.added} ditambah (total ${nextServices.length})\n` +
        `Produk  : +${stats.product.added} ditambah, ~${stats.product.edited} harga diperbarui (total ${nextProducts.length})`,
    };
  }

  const seenMenuIds = new Set();
  const seenServiceIds = new Set();
  const seenProductIds = new Set();
  const usedMenuIds = new Set();
  const usedServiceIds = new Set();
  const usedProductIds = new Set();

  for (const menu of parsedMenus) {
    if (menu.id !== null && existingMenus.has(menu.id) && !seenMenuIds.has(menu.id)) {
      seenMenuIds.add(menu.id);
      usedMenuIds.add(menu.id);
    } else if (menu.id === null) {
      const matched = existingMenusByName.get(menu.name);
      if (matched && !seenMenuIds.has(matched.id)) {
        seenMenuIds.add(matched.id);
        usedMenuIds.add(matched.id);
        menu.resolvedExistingId = matched.id;
      }
    }
  }

  const nextMenus = [];
  const stats = {
    menu: { added: 0, edited: 0, deleted: 0 },
    service: { added: 0, edited: 0, deleted: 0 },
    product: { added: 0, edited: 0, deleted: 0 },
  };

  for (const menu of parsedMenus) {
    const targetId =
      menu.id !== null && seenMenuIds.has(menu.id)
        ? menu.id
        : menu.resolvedExistingId || null;

    if (targetId !== null) {
      const prev = existingMenus.get(targetId);
      if (prev.name !== menu.name) {
        stats.menu.edited += 1;
      }
      nextMenus.push({ id: targetId, name: menu.name, type: "list" });
    } else {
      stats.menu.added += 1;
      nextMenus.push({
        id: allocateNextId(usedMenuIds),
        name: menu.name,
        type: "list",
      });
    }
  }

  for (const service of parsedServices) {
    const parentMenuId = nextMenus[service.menuIndex].id;
    if (
      service.id !== null &&
      existingServices.has(service.id) &&
      !seenServiceIds.has(service.id)
    ) {
      seenServiceIds.add(service.id);
      usedServiceIds.add(service.id);
    } else if (service.id === null) {
      const matched = existingServicesByKey.get(`${parentMenuId}\u0000${service.name}`);
      if (matched && !seenServiceIds.has(matched.id)) {
        seenServiceIds.add(matched.id);
        usedServiceIds.add(matched.id);
        service.resolvedExistingId = matched.id;
      }
    }
  }

  const nextServices = [];
  for (const service of parsedServices) {
    const parentMenuId = nextMenus[service.menuIndex].id;
    const targetId =
      service.id !== null && seenServiceIds.has(service.id)
        ? service.id
        : service.resolvedExistingId || null;

    if (targetId !== null) {
      const prev = existingServices.get(targetId);
      if (prev.name !== service.name || prev.menuId !== parentMenuId) {
        stats.service.edited += 1;
      }
      nextServices.push({
        id: targetId,
        menuId: parentMenuId,
        name: service.name,
      });
    } else {
      stats.service.added += 1;
      nextServices.push({
        id: allocateNextId(usedServiceIds),
        menuId: parentMenuId,
        name: service.name,
      });
    }
  }

  for (const product of parsedProducts) {
    const parentServiceId = nextServices[product.serviceIndex].id;
    if (
      product.id !== null &&
      existingProducts.has(product.id) &&
      !seenProductIds.has(product.id)
    ) {
      seenProductIds.add(product.id);
      usedProductIds.add(product.id);
    } else if (product.id === null) {
      const matched = existingProductsByKey.get(`${parentServiceId}\u0000${product.name}`);
      if (matched && !seenProductIds.has(matched.id)) {
        seenProductIds.add(matched.id);
        usedProductIds.add(matched.id);
        product.resolvedExistingId = matched.id;
      }
    }
  }

  const nextProducts = [];
  for (const product of parsedProducts) {
    const parentServiceId = nextServices[product.serviceIndex].id;
    const targetId =
      product.id !== null && seenProductIds.has(product.id)
        ? product.id
        : product.resolvedExistingId || null;

    if (targetId !== null) {
      const prev = existingProducts.get(targetId);
      if (
        prev.name !== product.name ||
        prev.price !== product.price ||
        prev.serviceId !== parentServiceId
      ) {
        stats.product.edited += 1;
      }
      nextProducts.push({
        id: targetId,
        serviceId: parentServiceId,
        name: product.name,
        price: product.price,
      });
    } else {
      stats.product.added += 1;
      nextProducts.push({
        id: allocateNextId(usedProductIds),
        serviceId: parentServiceId,
        name: product.name,
        price: product.price,
      });
    }
  }

  stats.menu.deleted = data.menuItems.filter((item) => !seenMenuIds.has(item.id)).length;
  stats.service.deleted = data.services.filter((item) => !seenServiceIds.has(item.id)).length;
  stats.product.deleted = data.products.filter((item) => !seenProductIds.has(item.id)).length;

  return {
    ok: true,
    data: {
      ...data,
      menuItems: nextMenus,
      services: nextServices,
      products: nextProducts,
    },
    summary:
      "Sync katalog lengkap selesai.\n" +
      `Menu    : +${stats.menu.added} ditambah, ~${stats.menu.edited} diedit, -${stats.menu.deleted} dihapus\n` +
      `Layanan : +${stats.service.added} ditambah, ~${stats.service.edited} diedit, -${stats.service.deleted} dihapus\n` +
      `Produk  : +${stats.product.added} ditambah, ~${stats.product.edited} diedit, -${stats.product.deleted} dihapus`,
  };
}

module.exports = {
  isExportTemplate,
  buildMenuExportText,
  buildServiceExportText,
  buildProductExportText,
  buildCatalogExportText,
  importMenus,
  importServices,
  importProducts,
  importCatalogHierarchy,
};
