/**
 * Pure JavaScript UTF-8 and Base64URL codecs portable across Browser, Node, and Hermes
 * without relying on `Buffer`, `btoa`/`atob`, or `TextEncoder`/`TextDecoder`.
 * @packageDocumentation
 */

const BASE64_URL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const BASE64_URL_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_URL_ALPHABET.length; i++) {
  BASE64_URL_LOOKUP[BASE64_URL_ALPHABET.charCodeAt(i)] = i;
}
// Accept standard Base64 '+' and '/' transparently when decoding.
BASE64_URL_LOOKUP["+".charCodeAt(0)] = 62;
BASE64_URL_LOOKUP["/".charCodeAt(0)] = 63;

/**
 * Encodes a JavaScript string into UTF-8 bytes.
 * @public
 */
export function encodeUtf8(input: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);

    if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }

    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return Uint8Array.from(bytes);
}

/**
 * Decodes UTF-8 bytes into a JavaScript string.
 * @throws Error when encountering truncated or invalid UTF-8 sequences.
 * @public
 */
export function decodeUtf8(bytes: Uint8Array): string {
  const chars: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 <= 0x7f) {
      chars.push(String.fromCharCode(b0));
    } else if ((b0 & 0xe0) === 0xc0) {
      if (i >= bytes.length) throw new Error("Invalid UTF-8: truncated 2-byte sequence.");
      const b1 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80) throw new Error("Invalid UTF-8: bad continuation byte.");
      chars.push(String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f)));
    } else if ((b0 & 0xf0) === 0xe0) {
      if (i + 1 >= bytes.length) throw new Error("Invalid UTF-8: truncated 3-byte sequence.");
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) {
        throw new Error("Invalid UTF-8: bad continuation byte.");
      }
      chars.push(String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)));
    } else if ((b0 & 0xf8) === 0xf0) {
      if (i + 2 >= bytes.length) throw new Error("Invalid UTF-8: truncated 4-byte sequence.");
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {
        throw new Error("Invalid UTF-8: bad continuation byte.");
      }
      const code =
        ((b0 & 0x07) << 18) |
        ((b1 & 0x3f) << 12) |
        ((b2 & 0x3f) << 6) |
        (b3 & 0x3f);
      const offset = code - 0x10000;
      chars.push(String.fromCharCode(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff)));
    } else {
      throw new Error(`Invalid UTF-8 lead byte: 0x${b0.toString(16)}`);
    }
  }
  return chars.join("");
}

/**
 * Encodes raw bytes to unpadded Base64URL string (`A-Z a-z 0-9 - _`).
 * @public
 */
export function encodeBase64Url(bytes: Uint8Array): string {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += BASE64_URL_ALPHABET[b0 >> 2];
    out += BASE64_URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    if (has1) {
      out += BASE64_URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    }
    if (has2) {
      out += BASE64_URL_ALPHABET[b2 & 0x3f];
    }
  }
  return out;
}

/**
 * Decodes a Base64URL (or standard Base64, padded or unpadded) string into raw bytes.
 * @throws Error on invalid characters or malformed length.
 * @public
 */
export function decodeBase64Url(input: string): Uint8Array {
  const cleaned = input.replace(/=+$/, "");
  if (cleaned.length % 4 === 1) {
    throw new Error("Invalid Base64URL string length.");
  }

  const outLen = Math.floor((cleaned.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const v0 = c0 < 128 ? BASE64_URL_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? BASE64_URL_LOOKUP[c1] : -1;
    if (v0 < 0 || v1 < 0) throw new Error("Invalid Base64URL character.");

    const has2 = i + 2 < cleaned.length;
    const has3 = i + 3 < cleaned.length;
    const c2 = has2 ? cleaned.charCodeAt(i + 2) : 0;
    const c3 = has3 ? cleaned.charCodeAt(i + 3) : 0;
    const v2 = has2 ? (c2 < 128 ? BASE64_URL_LOOKUP[c2] : -1) : 0;
    const v3 = has3 ? (c3 < 128 ? BASE64_URL_LOOKUP[c3] : -1) : 0;
    if ((has2 && v2 < 0) || (has3 && v3 < 0)) {
      throw new Error("Invalid Base64URL character.");
    }

    out[outIdx++] = (v0 << 2) | (v1 >> 4);
    if (has2) {
      out[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >> 2);
    }
    if (has3) {
      out[outIdx++] = ((v2 & 0x03) << 6) | v3;
    }
  }
  return out;
}
