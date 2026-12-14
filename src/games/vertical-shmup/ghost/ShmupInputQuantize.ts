/**
 * ST-098A / ADR-012 — Input quantization for ghost/replay storage.
 *
 * The resolved per-tick frame from `ShmupInputSystem` (normalized axes in
 * [-1,1] on the 1/1024 grid per arbitration.ts, plus buttons) is stored
 * compactly: axes are kept as floats already quantized to the 1/1024 grid so
 * that `quantize(dequantize(q)) === q` holds exactly (bit-identical replay);
 * buttons are stored as a bitmask.
 *
 * The same quantizer is used live and in playback, guaranteeing round-trip
 * stability.
 */

import { ResolvedInputFrame, quantizeAxis } from "../input/arbitration";

/** Axis quantization grid: matches `AXIS_QUANTUM` in arbitration.ts (1/1024). */
export const AXIS_QUANTUM = 1 / 1024;

/** int8 range used only as the storage type hint (values are stored as floats
 * on the 1/1024 grid to avoid clamping lossy int8 mapping). */
export const INT8_MIN = -127;
export const INT8_MAX = 127;

/** Buttons bitmask: bit0 shoot, bit1 bomb, bit2 focus. Pause is not simulated. */
export const BTN_SHOOT = 1 << 0;
export const BTN_BOMB = 1 << 1;
export const BTN_FOCUS = 1 << 2;

/** Persisted frame shape. Axes stored as float on the 1/1024 grid. */
export interface ShmupQuantizedInputFrame {
  t: number;
  b: number;
  a: [number, number];
}

/** Quantize a normalized axis in [-1,1] to the stable 1/1024 grid. Delegates to
 * `quantizeAxis` in arbitration.ts (same grid) to avoid code duplication. */
export function quantizeAxisToInt8(value: number): number {
  return quantizeAxis(value);
}

/** Dequantize: axes are already on the grid, so this is a no-op pass-through. */
export function dequantizeAxisFromInt8(q: number): number {
  return q;
}

/** Round-trip identity: quantize(dequantize(q)) === q for the stable grid. */
export function quantizeRoundTrip(q: number): boolean {
  return quantizeAxisToInt8(dequantizeAxisFromInt8(q)) === q;
}

/** Build buttons bitmask from resolved frame. */
export function encodeButtons(frame: ResolvedInputFrame): number {
  let b = 0;
  if (frame.focus) b |= BTN_FOCUS;
  if (frame.bomb) b |= BTN_BOMB;
  return b;
}

/** Decode buttons bitmask back into a resolved-touch subset. */
export function decodeButtons(b: number): { focus: boolean; bomb: boolean } {
  return { focus: (b & BTN_FOCUS) !== 0, bomb: (b & BTN_BOMB) !== 0 };
}

/**
 * Quantize a resolved input frame for storage.
 * Shooting is not a field of `ResolvedInputFrame` (auto-fire derives it), so
 * the caller passes `shoot` separately when the tick has a shot.
 */
export function quantizeFrame(frame: ResolvedInputFrame, shoot: boolean): ShmupQuantizedInputFrame {
  return {
    t: frame.tick,
    b: encodeButtons(frame) | (shoot ? BTN_SHOOT : 0),
    a: [quantizeAxisToInt8(frame.moveX), quantizeAxisToInt8(frame.moveY)]
  };
}

/**
 * Dequantize a stored frame back into a resolved-input shape suitable for
 * re-feeding into the simulation input path (tick-quantized axes).
 */
export function dequantizeFrame(
  frame: ShmupQuantizedInputFrame,
  tick: number
): ResolvedInputFrame {
  const { focus, bomb } = decodeButtons(frame.b);
  return {
    tick,
    moveX: dequantizeAxisFromInt8(frame.a[0]),
    moveY: dequantizeAxisFromInt8(frame.a[1]),
    focus,
    bomb,
    bombPressed: false, // edge not reproducible from bitmask; set by caller
    pause: false
  };
}
