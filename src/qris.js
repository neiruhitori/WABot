const qrcode = require("qrcode");

const STATIC_QRIS =
  "00020101021126570011ID.DANA.WWW011893600915300076209002090007620900303UMI51440014ID.CO.QRIS.WWW0215ID10264832958570303UMI5204594553033605802ID5909Veluna ID6011Kota Malang6105651416304ED31";

/**
 * Compute EMVCo / QRIS CRC16-CCITT checksum (poly 0x1021, init 0xFFFF).
 */
function computeCrc16(payload) {
  const bytes = Buffer.from(payload, "utf8");
  let crc = 0xffff;

  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function parseTlv(payload) {
  const tags = [];
  let index = 0;

  while (index < payload.length) {
    if (index + 4 > payload.length) {
      throw new Error("Format QRIS tidak valid: header tag terpotong.");
    }

    const tag = payload.slice(index, index + 2);
    const lengthText = payload.slice(index + 2, index + 4);
    const length = Number(lengthText);

    if (!/^\d{2}$/.test(lengthText) || index + 4 + length > payload.length) {
      throw new Error(`Format QRIS tidak valid pada tag ${tag}.`);
    }

    const value = payload.slice(index + 4, index + 4 + length);
    tags.push({ tag, value });
    index += 4 + length;
  }

  return tags;
}

function formatTlv(tags) {
  return tags
    .map(({ tag, value }) => {
      const text = String(value);
      const length = String(text.length).padStart(2, "0");
      return `${tag}${length}${text}`;
    })
    .join("");
}

/**
 * Convert a static EMVCo QRIS payload into a dynamic QRIS payload with amount.
 */
function createDynamicQrisPayload(amount, staticQris = STATIC_QRIS) {
  const numericAmount = Math.round(Number(amount));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error("Nominal pembayaran QRIS harus lebih besar dari 0.");
  }

  const basePayload = String(staticQris || "").trim();
  const parsedTags = parseTlv(basePayload).filter(
    ({ tag }) => tag !== "54" && tag !== "63"
  );

  const initiationTag = parsedTags.find(({ tag }) => tag === "01");
  if (initiationTag) {
    initiationTag.value = "12";
  } else {
    parsedTags.splice(1, 0, { tag: "01", value: "12" });
  }

  const amountEntry = { tag: "54", value: String(numericAmount) };
  const currencyIndex = parsedTags.findIndex(({ tag }) => tag === "53");
  const countryIndex = parsedTags.findIndex(({ tag }) => tag === "58");

  if (currencyIndex !== -1) {
    parsedTags.splice(currencyIndex + 1, 0, amountEntry);
  } else if (countryIndex !== -1) {
    parsedTags.splice(countryIndex, 0, amountEntry);
  } else {
    parsedTags.push(amountEntry);
  }

  const unsignedPayload = `${formatTlv(parsedTags)}6304`;
  return `${unsignedPayload}${computeCrc16(unsignedPayload)}`;
}

async function generateDynamicQrisBuffer(amount, staticQris = STATIC_QRIS) {
  const payload = createDynamicQrisPayload(amount, staticQris);
  return qrcode.toBuffer(payload, {
    type: "png",
    width: 600,
    margin: 2,
    errorCorrectionLevel: "M",
  });
}

module.exports = {
  STATIC_QRIS,
  computeCrc16,
  parseTlv,
  createDynamicQrisPayload,
  generateDynamicQrisBuffer,
};
