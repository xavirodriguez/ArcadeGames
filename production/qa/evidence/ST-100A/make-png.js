// Pure-Node PNG writer (no canvas/sharp dependency). Writes RGBA8 PNG with zlib compression.
const fs = require("fs");
const zlib = require("zlib");
const path = require("path");

function crc(table, buf, start, end) {
  let c = 0xFFFFFFFF;
  for (let i = start; i < end; i++) {
    c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  }
  return c ^ 0xFFFFFFFF;
}

function makeCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
}
const CRCTABLE = makeCrcTable();

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc(CRCTABLE, crcInput, 0, crcInput.length) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writePng(filePath, width, height, rgba) {
  // rgba: Uint8Array length width*height*4
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (1 + width * 4);
    raw[rowOffset] = 0; // filter type none
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = rowOffset + 1 + x * 4;
      raw[dst] = rgba[src];
      raw[dst + 1] = rgba[src + 1];
      raw[dst + 2] = rgba[src + 2];
      raw[dst + 3] = rgba[src + 3];
    }
  }
  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const chunks = [sig, chunk("IHDR", ihdr), chunk("IDAT", compressed), chunk("IEND", Buffer.alloc(0))];
  fs.writeFileSync(filePath, Buffer.concat(chunks));
}

function rect(rgba, w, h, x, y, fw, fh, c) {
  for (let yy = y; yy < y + fh; yy++) {
    for (let xx = x; xx < x + fw; xx++) {
      if (xx >= 0 && xx < w && yy >= 0 && yy < h) {
        const i = (yy * w + xx) * 4;
        rgba[i] = c[0]; rgba[i+1] = c[1]; rgba[i+2] = c[2]; rgba[i+3] = c[3];
      }
    }
  }
}

function circle(rgba, w, h, cx, cy, r, c) {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const dx = xx - cx, dy = yy - cy;
      if (dx*dx + dy*dy <= r*r) {
        const i = (yy * w + xx) * 4;
        rgba[i] = c[0]; rgba[i+1] = c[1]; rgba[i+2] = c[2]; rgba[i+3] = c[3];
      }
    }
  }
}

function line(rgba, w, h, x0, y0, x1, y1, c, thickness = 1) {
  const steps = Math.max(Math.abs(x1-x0), Math.abs(y1-y0)) || 1;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = Math.round(x0 + (x1-x0)*t);
    const y = Math.round(y0 + (y1-y0)*t);
    rect(rgba, w, h, x - Math.floor(thickness/2), y - Math.floor(thickness/2), thickness, thickness, c);
  }
}

module.exports = { writePng, rect, circle, line };
