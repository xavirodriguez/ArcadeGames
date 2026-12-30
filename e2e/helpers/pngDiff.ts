import * as zlib from "node:zlib";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export interface DecodedPng {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array; // RGBA, 4 bytes per pixel
}

export interface PngDiffBoundingBox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface PngDiffResult {
  readonly dimensionMismatch: boolean;
  readonly expectedWidth: number;
  readonly expectedHeight: number;
  readonly actualWidth: number;
  readonly actualHeight: number;
  readonly totalPixels: number;
  readonly changedPixels: number;
  readonly changedRatio: number;
  readonly maxChannelDelta: number;
  readonly boundingBox: PngDiffBoundingBox | null;
  readonly diffPng: Buffer | null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterScanlines(
  raw: Uint8Array,
  width: number,
  height: number,
  bpp: number
): Uint8Array {
  const stride = width * bpp;
  const pixels = new Uint8Array(height * stride);
  const rowLen = stride + 1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLen;
    const filterType = raw[rowStart];
    const outStart = y * stride;
    const prevStart = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + 1 + x];
      const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
      const b = y > 0 ? pixels[prevStart + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[prevStart + x - bpp] : 0;

      let recon = val;
      if (filterType === 1) {
        recon = (val + a) & 0xff;
      } else if (filterType === 2) {
        recon = (val + b) & 0xff;
      } else if (filterType === 3) {
        recon = (val + ((a + b) >> 1)) & 0xff;
      } else if (filterType === 4) {
        recon = (val + paethPredictor(a, b, c)) & 0xff;
      } else if (filterType !== 0) {
        throw new Error(`Unsupported PNG scanline filter type: ${filterType}`);
      }
      pixels[outStart + x] = recon;
    }
  }

  return pixels;
}

/** Decodes an 8-bit non-interlaced RGB or RGBA PNG buffer into RGBA pixel bytes. */
export function decodePng(buffer: Buffer): DecodedPng {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature.");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks: Buffer[] = [];

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) {
      throw new Error(`Truncated PNG chunk "${type}".`);
    }

    const chunkData = buffer.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
      interlace = chunkData[12];
    } else if (type === "IDAT") {
      idatChunks.push(chunkData);
    } else if (type === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0) {
    throw new Error("PNG missing valid IHDR dimensions.");
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(
      `Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}).`
    );
  }

  const bpp = colorType === 6 ? 4 : 3;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const expectedLength = height * (width * bpp + 1);
  if (inflated.length < expectedLength) {
    throw new Error(`Inflated PNG data too short (${inflated.length} < ${expectedLength}).`);
  }

  const unpacked = unfilterScanlines(inflated, width, height, bpp);
  if (bpp === 4) {
    return { width, height, data: unpacked };
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < unpacked.length; i += 3, j += 4) {
    rgba[j] = unpacked[i];
    rgba[j + 1] = unpacked[i + 1];
    rgba[j + 2] = unpacked[i + 2];
    rgba[j + 3] = 255;
  }
  return { width, height, data: rgba };
}

function makeCrc32Table(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrc32Table();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Encodes RGBA pixel bytes into a valid 8-bit RGBA PNG buffer. */
export function encodePngRgba(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const rawRow = y * (stride + 1);
    raw[rawRow] = 0; // filter None
    const srcStart = y * stride;
    raw.set(rgba.subarray(srcStart, srcStart + stride), rawRow + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // non-interlaced

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Compares two PNG buffers and produces pixel diff metrics plus a diagnostic diff PNG
 * highlighting changed pixels in magenta over a dimmed grayscale background.
 */
export function diffPngBuffers(expectedBuf: Buffer, actualBuf: Buffer): PngDiffResult {
  const expected = decodePng(expectedBuf);
  const actual = decodePng(actualBuf);

  if (expected.width !== actual.width || expected.height !== actual.height) {
    return {
      dimensionMismatch: true,
      expectedWidth: expected.width,
      expectedHeight: expected.height,
      actualWidth: actual.width,
      actualHeight: actual.height,
      totalPixels: expected.width * expected.height,
      changedPixels: expected.width * expected.height,
      changedRatio: 1,
      maxChannelDelta: 255,
      boundingBox: null,
      diffPng: null,
    };
  }

  const { width, height } = expected;
  const totalPixels = width * height;
  const diffRgba = new Uint8Array(totalPixels * 4);
  let changedPixels = 0;
  let maxChannelDelta = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dr = Math.abs(expected.data[idx] - actual.data[idx]);
      const dg = Math.abs(expected.data[idx + 1] - actual.data[idx + 1]);
      const db = Math.abs(expected.data[idx + 2] - actual.data[idx + 2]);
      const da = Math.abs(expected.data[idx + 3] - actual.data[idx + 3]);
      const pixelDelta = Math.max(dr, dg, db, da);

      if (pixelDelta > 0) {
        changedPixels++;
        if (pixelDelta > maxChannelDelta) maxChannelDelta = pixelDelta;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        // Highlight changed pixel in bright magenta (#ff2a6d)
        diffRgba[idx] = 255;
        diffRgba[idx + 1] = 42;
        diffRgba[idx + 2] = 109;
        diffRgba[idx + 3] = 255;
      } else {
        // Dimmed grayscale context for unchanged pixels
        const luma = Math.round(
          (actual.data[idx] * 0.299 + actual.data[idx + 1] * 0.587 + actual.data[idx + 2] * 0.114) * 0.25
        );
        diffRgba[idx] = luma;
        diffRgba[idx + 1] = luma;
        diffRgba[idx + 2] = luma;
        diffRgba[idx + 3] = 255;
      }
    }
  }

  return {
    dimensionMismatch: false,
    expectedWidth: width,
    expectedHeight: height,
    actualWidth: actual.width,
    actualHeight: actual.height,
    totalPixels,
    changedPixels,
    changedRatio: totalPixels > 0 ? changedPixels / totalPixels : 0,
    maxChannelDelta,
    boundingBox: changedPixels > 0 ? { minX, minY, maxX, maxY } : null,
    diffPng: changedPixels > 0 ? encodePngRgba(width, height, diffRgba) : null,
  };
}
