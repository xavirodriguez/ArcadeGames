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

  /**
   * Optional extended analog axes quantized as signed 16-bit integers (`[-32767, 32767]`)
   * for games exceeding 4 axes (e.g. analog triggers alongside twin-stick).
   */
  axes?: readonly number[];
}

function sameAxisPair(
  left?: readonly [number, number],
  right?: readonly [number, number]
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return left[0] === right[0] && left[1] === right[1];
}

function sameAxesArray(left?: readonly number[], right?: readonly number[]): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function sameDiscreteRecord(
  left?: Readonly<Record<string, number | string>>,
  right?: Readonly<Record<string, number | string>>
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  const keysA = Object.keys(left);
  const keysB = Object.keys(right);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (left[k] !== right[k]) return false;
  }
  return true;
}

function cloneCompactFrame(frame: CompactInputFrame, tickOverride?: number): CompactInputFrame {
  return {
    t: tickOverride ?? frame.t,
    b: frame.b,
    ...(frame.a ? { a: [frame.a[0], frame.a[1]] as [number, number] } : {}),
    ...(frame.a2 ? { a2: [frame.a2[0], frame.a2[1]] as [number, number] } : {}),
    ...(frame.d ? { d: { ...frame.d } } : {}),
    ...(frame.axes ? { axes: frame.axes.slice() } : {}),
  };
}

/**
 * Compresses a contiguous tick-ordered array of {@link CompactInputFrame} using RLE/delta filtering:
 * keeps the first frame and any frame whose payload differs from the immediately preceding contiguous tick.
 * @public
 */
export function encodeInputFramesDelta(frames: readonly CompactInputFrame[]): CompactInputFrame[] {
  if (frames.length === 0) return [];
  const encoded: CompactInputFrame[] = [cloneCompactFrame(frames[0])];

  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1];
    const curr = frames[i];
    const isContiguous = curr.t === prev.t + 1;
    const isIdenticalPayload =
      curr.b === prev.b &&
      sameAxisPair(curr.a, prev.a) &&
      sameAxisPair(curr.a2, prev.a2) &&
      sameAxesArray(curr.axes, prev.axes) &&
      sameDiscreteRecord(curr.d, prev.d);

    if (!isContiguous || !isIdenticalPayload) {
      encoded.push(cloneCompactFrame(curr));
    }
  }
  return encoded;
}

/**
 * Expands a delta/RLE-encoded {@link CompactInputFrame} stream back into dense tick-by-tick frames.
 * If `totalTicks` exceeds `lastFrame.t + 1`, repeats the final input state up to `totalTicks - 1`.
 * @public
 */
export function decodeInputFramesDelta(
  deltaFrames: readonly CompactInputFrame[],
  totalTicks?: number
): CompactInputFrame[] {
  if (deltaFrames.length === 0) return [];
  const decoded: CompactInputFrame[] = [];

  for (let i = 0; i < deltaFrames.length; i++) {
    const curr = deltaFrames[i];
    if (i > 0) {
      const prev = deltaFrames[i - 1];
      for (let t = prev.t + 1; t < curr.t; t++) {
        decoded.push(cloneCompactFrame(prev, t));
      }
    }
    decoded.push(cloneCompactFrame(curr));
  }

  if (totalTicks !== undefined && Number.isInteger(totalTicks)) {
    const last = deltaFrames[deltaFrames.length - 1];
    for (let t = last.t + 1; t < totalTicks; t++) {
      decoded.push(cloneCompactFrame(last, t));
    }
  }

  return decoded;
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
