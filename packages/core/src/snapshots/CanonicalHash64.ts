/**
 * Deterministic 64-bit canonical hashing utilities for both ECS and non-ECS domain snapshots.
 * Uses dual-lane 32-bit FNV-1a (no BigInt required, fast and portable across Hermes/Web/Node).
 * @packageDocumentation
 */

const FNV_OFFSET_A = 0x811c9dc5;
const FNV_OFFSET_B = 0x01000193 ^ 0x9e3779b9;
const FNV_PRIME_A = 0x01000193;
const FNV_PRIME_B = 0x85ebca6b;

function mixByte(hash: number, byte: number, prime: number): number {
  return Math.imul(hash ^ (byte & 0xff), prime) >>> 0;
}

/**
 * Computes a deterministic 16-character hexadecimal 64-bit dual-lane FNV-1a hash of a string.
 * @public
 */
export function hashCanonicalString64(input: string): string {
  let hA = FNV_OFFSET_A >>> 0;
  let hB = FNV_OFFSET_B >>> 0;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    hA = mixByte(hA, code & 0xff, FNV_PRIME_A);
    hA = mixByte(hA, (code >>> 8) & 0xff, FNV_PRIME_A);
    hB = mixByte(hB, (code >>> 8) & 0xff, FNV_PRIME_B);
    hB = mixByte(hB, code & 0xff, FNV_PRIME_B);
  }
  return hA.toString(16).padStart(8, "0") + hB.toString(16).padStart(8, "0");
}

function compareKeys(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Serializes any acyclic JS value into a canonical deterministic string representation.
 * Handles sorted object keys, `NaN`, `-0`, `bigint`, `Date`, `Map`, `Set`, `ArrayBuffer`, and TypedArrays.
 * @public
 */
export function canonicalSerialize(value: unknown, ancestors = new WeakSet<object>()): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";

  const type = typeof value;
  if (type === "string") return JSON.stringify(value);
  if (type === "boolean") return value ? "true" : "false";
  if (type === "number") {
    const num = value as number;
    if (Number.isNaN(num)) return "number:NaN";
    if (Object.is(num, -0)) return "number:-0";
    if (!Number.isFinite(num)) return num > 0 ? "number:+Inf" : "number:-Inf";
    return `number:${String(num)}`;
  }
  if (type === "bigint") return `bigint:${String(value)}`;
  if (type !== "object") return `${type}:${String(value)}`;

  const obj = value as object;
  if (ancestors.has(obj)) {
    throw new Error("Canonical hashing requires acyclic data.");
  }
  ancestors.add(obj);
  try {
    if (value instanceof Date) return `date:${value.getTime()}`;
    if (value instanceof Map) {
      const entries = Array.from(value.entries(), ([k, v]) => [
        canonicalSerialize(k, ancestors),
        canonicalSerialize(v, ancestors),
      ] as const).sort((l, r) => compareKeys(l[0], r[0]) || compareKeys(l[1], r[1]));
      return `map:{${entries.map(([k, v]) => `${k}=>${v}`).join("|")}}`;
    }
    if (value instanceof Set) {
      const entries = Array.from(value, (v) => canonicalSerialize(v, ancestors)).sort(compareKeys);
      return `set:{${entries.join("|")}}`;
    }
    if (value instanceof ArrayBuffer) {
      const view = new Uint8Array(value);
      return `ab:${Array.from(view, (b) => b.toString(16).padStart(2, "0")).join("")}`;
    }
    if (ArrayBuffer.isView(value)) {
      const name = (value as { constructor: { name: string } }).constructor.name;
      const view = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      return `view:${name}:${Array.from(view, (b) => b.toString(16).padStart(2, "0")).join("")}`;
    }
    if (Array.isArray(value)) {
      return `[${value.map((item) => canonicalSerialize(item, ancestors)).join(",")}]`;
    }
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort(compareKeys);
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalSerialize(record[k], ancestors)}`).join(",")}}`;
  } finally {
    ancestors.delete(obj);
  }
}

/**
 * Zero-allocation streaming 64-bit dual-lane FNV-1a hasher for hot per-tick domain hashing.
 * Produces the exact 16-char hexadecimal digest format used by {@link hashCanonicalString64}.
 * @public
 */
export class CanonicalHasher64 {
  private hA = FNV_OFFSET_A >>> 0;
  private hB = FNV_OFFSET_B >>> 0;

  /** Resets both 32-bit FNV-1a lanes to their initial offset basis. */
  public reset(): this {
    this.hA = FNV_OFFSET_A >>> 0;
    this.hB = FNV_OFFSET_B >>> 0;
    return this;
  }

  /** Feeds a single byte (`0..255`) into both lanes. */
  public pushByte(byte: number): this {
    const b = byte & 0xff;
    this.hA = mixByte(this.hA, b, FNV_PRIME_A);
    this.hB = mixByte(this.hB, b, FNV_PRIME_B);
    return this;
  }

  /** Feeds an unsigned 32-bit integer in little-endian byte order. */
  public pushUint32(value: number): this {
    const u = value >>> 0;
    this.pushByte(u & 0xff);
    this.pushByte((u >>> 8) & 0xff);
    this.pushByte((u >>> 16) & 0xff);
    this.pushByte((u >>> 24) & 0xff);
    return this;
  }

  /** Feeds a signed 32-bit integer. */
  public pushInt32(value: number): this {
    return this.pushUint32(value | 0);
  }

  /** Feeds a boolean value as a tagged byte. */
  public pushBool(value: boolean): this {
    return this.pushByte(value ? 1 : 0);
  }

  /**
   * Feeds a quantized floating-point number (default scale `1000`) with explicit tags for
   * `NaN`, `+Inf`, `-Inf`, and `-0` to prevent platform float formatting drift.
   */
  public pushFloatQuantized(value: number, scale = 1000): this {
    if (Number.isNaN(value)) {
      this.pushByte(0xf1);
      return this;
    }
    if (!Number.isFinite(value)) {
      this.pushByte(value > 0 ? 0xf2 : 0xf3);
      return this;
    }
    if (Object.is(value, -0)) {
      this.pushByte(0xf4);
      return this;
    }
    this.pushByte(0x01);
    const quantized = Math.round(value * scale);
    const hi = Math.floor(quantized / 0x100000000);
    const lo = quantized >>> 0;
    this.pushInt32(hi);
    this.pushUint32(lo);
    return this;
  }

  /** Feeds a length-prefixed UTF-16 string to avoid boundary ambiguity (`"ab"+"c"` vs `"a"+"bc"`). */
  public pushString(value: string): this {
    this.pushUint32(value.length);
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      this.hA = mixByte(this.hA, code & 0xff, FNV_PRIME_A);
      this.hA = mixByte(this.hA, (code >>> 8) & 0xff, FNV_PRIME_A);
      this.hB = mixByte(this.hB, (code >>> 8) & 0xff, FNV_PRIME_B);
      this.hB = mixByte(this.hB, code & 0xff, FNV_PRIME_B);
    }
    return this;
  }

  /** Feeds all words of a `SeededRandom.getState()` snapshot (`Uint32Array` or `number[]`). */
  public pushRngState(state: Uint32Array | readonly number[]): this {
    this.pushUint32(state.length);
    for (let i = 0; i < state.length; i++) {
      this.pushUint32(state[i]);
    }
    return this;
  }

  /** Returns the current 16-character hexadecimal 64-bit digest. */
  public digest(): string {
    return (
      this.hA.toString(16).padStart(8, "0") +
      this.hB.toString(16).padStart(8, "0")
    );
  }
}

/**
 * Computes a deterministic 64-bit canonical hash for any domain snapshot value,
 * optionally mixing in the 4-word `SeededRandom` state (`Uint32Array`).
 * @public
 */
export function hashCanonicalValue64(
  value: unknown,
  options?: { readonly rngState?: Uint32Array | readonly number[] }
): string {
  const payload = options?.rngState
    ? { value, rngState: Array.from(options.rngState) }
    : value;
  return hashCanonicalString64(canonicalSerialize(payload));
}
