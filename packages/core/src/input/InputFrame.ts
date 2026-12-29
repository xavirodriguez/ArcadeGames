/**
 * Represents a strongly-typed, compressed input frame for a single tick.
 * @public
 */
export interface CompactInputFrame {
  /**
   * The tick index this input frame is associated with.
   */
  t: number;

  /**
   * A 32-bit buttons bitmask representing keyboard/controller action presses.
   */
  b: number;

  /**
   * Optional primary analog axes pair (e.g. movement stick, throttle/steer, or mouse aim).
   */
  a?: [number, number];

  /**
   * Optional secondary analog axes pair for twin-stick games (e.g. independent aim/turret stick).
   */
  a2?: [number, number];

  /**
   * Optional discrete out-of-physics decisions associated with this tick (e.g. route/draft choices).
   */
  d?: Readonly<Record<string, number | string>>;
}

/**
 * Quantizes a normalized axis value in `[-1, 1]` to a deterministic signed 16-bit integer (`[-32767, 32767]`).
 * @public
 */
export function quantizeAxisInt16(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(-1, Math.min(1, value));
  return Math.round(clamped * 32767);
}

/**
 * Dequantizes a signed 16-bit integer back into a normalized axis value in `[-1, 1]`.
 * @public
 */
export function dequantizeAxisInt16(quantized: number): number {
  if (!Number.isFinite(quantized)) return 0;
  const clamped = Math.max(-32767, Math.min(32767, Math.round(quantized)));
  return clamped / 32767;
}

/**
 * Interface for reading inputs during simulation playback.
 * @public
 */
export interface InputSource<TFrame = CompactInputFrame> {
  /**
   * Retrieves the input frame for the specified tick.
   */
  nextInput(tick: number): TFrame;
}
