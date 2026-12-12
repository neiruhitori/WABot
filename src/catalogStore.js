const fs = require("fs");
const path = require("path");

const dataDirectory = path.join(__dirname, "..", "data");
const dataPath = path.join(dataDirectory, "catalog.json");

const defaultData = {
  services: [],
  products: [],
  menuItems: [],
  _sequences: {
    menuItems: 0,
    services: 0,
    products: 0,
  },
};

function writeData(data) {
  fs.mkdirSync(dataDirectory, { recursive: true });
  fs.writeFileSync(dataPath, `${JSON.stringify(data, null, 2)}\n`);
}

function migrateId(value, prefix) {
  if (typeof value === "number") {
    return value;
  }
  const text = String(value || "");
  const match = text.match(/^(?:[sm p]*)(\d+)$/i);
  if (match) {
    return Number(match[1]);
  }
  if (text.startsWith(prefix)) {
    return Number(text.slice(prefix.length)) || null;
  }
  return null;
}

function normalizeData(data) {
  const normalized = {
    services: Array.isArray(data.services) ? data.services : [],
    products: Array.isArray(data.products) ? data.products : [],
    menuItems: Array.isArray(data.menuItems) ? data.menuItems : [],
    _sequences: {
      menuItems: Number(data._sequences?.menuItems) || 0,
      services: Number(data._sequences?.services) || 0,
      products: Number(data._sequences?.products) || 0,
    },
  };

  normalized.services = normalized.services.map((item, index) => ({
    id: migrateId(item.id, "s") || index + 1,
    menuId: migrateId(item.menuId, "m") || 1,
    name: item.name,
  }));

  const serviceIds = new Map();
  normalized.services.forEach((item, index) => {
    serviceIds.set(String(item.id), item.id);
  });

  normalized.products = normalized.products.map((item, index) => ({
    id: migrateId(item.id, "p") || index + 1,
    serviceId: migrateId(item.serviceId, "s") || null,
    name: item.name,
    price: Number(item.price) || 0,
  }));

  normalized.menuItems = normalized.menuItems.map((item, index) => {
    const normalizedItem = {
      id: migrateId(item.id, "m") || index + 1,
      name: item.name,
      type: item.type === "list" ? "list" : "text",
    };
    delete normalizedItem.content;
    return normalizedItem;
  });

  return normalized;
}

function ensureData() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  if (!fs.existsSync(dataPath)) {
    writeData(defaultData);
  } else {
    const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
    const normalized = normalizeData(data);
    writeData(normalized);
  }
  return readData();
}

function readData() {
  if (!fs.existsSync(dataPath)) {
    writeData(defaultData);
  }
  return normalizeData(JSON.parse(fs.readFileSync(dataPath, "utf8")));
}

function resetData() {
  writeData(defaultData);
  return readData();
}

function nextId(data, kind) {
  const usedIds = new Set(
    (data[kind] || []).map((item) => Number(item.id)).filter(Number.isInteger)
  );

  let id = 1;
  while (usedIds.has(id)) {
    id += 1;
  }
  return id;
}

module.exports = {
  dataPath,
  defaultData,
  ensureData,
  readData,
  writeData,
  resetData,
  nextId,
};
