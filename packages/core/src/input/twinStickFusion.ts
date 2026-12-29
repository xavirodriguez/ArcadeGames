import { applyDeadzone2D, clamp } from "./TouchInputUtils";
import { quantizeAxisInt16, dequantizeAxisInt16 } from "./InputFrame";

/**
 * Raw twin-stick input sample from a single device source (keyboard, gamepad, or touch).
 * @public
 */
export interface TwinStickSourceInput {
  readonly moveX?: number;
  readonly moveY?: number;
  readonly aimX?: number;
  readonly aimY?: number;
  readonly fire?: boolean;
  readonly buttonsMask?: number;
}

/**
 * Configuration for {@link resolveTwinStickInput}.
 * @public
 */
export interface TwinStickConfig {
  /** Radial deadzone applied to the movement stick (defaults to `0.15`). */
  readonly moveDeadzone?: number;
  /** Radial deadzone applied to the aim stick (defaults to `0.18`). */
  readonly aimDeadzone?: number;
  /** Aim stick magnitude threshold that automatically engages firing (defaults to `0.22`). */
  readonly autoFireThreshold?: number;
  /** When true, quantizes resolved axes through signed 16-bit precision for replay determinism. */
  readonly quantize?: boolean;
}

/**
 * Deterministic fused twin-stick input state.
 * @public
 */
export interface TwinStickResolvedInput {
  readonly moveX: number;
  readonly moveY: number;
  readonly aimX: number;
  readonly aimY: number;
  readonly fire: boolean;
  readonly buttonsMask: number;
}

/**
 * Clamps a 2D stick vector to maximum length `maxLen` (defaults to `1.0`).
 * Returns `{ x: 0, y: 0 }` for non-finite inputs.
 * @public
 */
export function clampStickVector(
  x: number,
  y: number,
  maxLen = 1
): { x: number; y: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(maxLen) || maxLen <= 0) {
    return { x: 0, y: 0 };
  }
  const lenSq = x * x + y * y;
  if (lenSq <= maxLen * maxLen) {
    return { x, y };
  }
  const len = Math.sqrt(lenSq);
  const scale = maxLen / len;
  return { x: x * scale, y: y * scale };
}

function quantizeIfNeeded(value: number, enabled: boolean): number {
  const clamped = clamp(Number.isFinite(value) ? value : 0, -1, 1);
  return enabled ? dequantizeAxisInt16(quantizeAxisInt16(clamped)) : clamped;
}

/**
 * Deterministically fuses multiple twin-stick input sources (e.g. keyboard + touch + gamepad)
 * using radial deadzones, magnitude-preserving priority, auto-fire threshold, and optional Int16 quantization.
 * @public
 */
export function resolveTwinStickInput(
  sources: readonly TwinStickSourceInput[],
  config: TwinStickConfig = {}
): TwinStickResolvedInput {
  const moveDeadzone = config.moveDeadzone ?? 0.15;
  const aimDeadzone = config.aimDeadzone ?? 0.18;
  const autoFireThreshold = config.autoFireThreshold ?? 0.22;
  const quantize = config.quantize ?? false;

  let bestMoveX = 0;
  let bestMoveY = 0;
  let bestMoveLenSq = 0;

  let bestAimX = 0;
  let bestAimY = 0;
  let bestAimLenSq = 0;

  let fire = false;
  let buttonsMask = 0;

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    if (src.fire) fire = true;
    if (src.buttonsMask) buttonsMask |= src.buttonsMask;

    const rawMove = clampStickVector(src.moveX ?? 0, src.moveY ?? 0, 1);
    const move = applyDeadzone2D(rawMove.x, rawMove.y, moveDeadzone);
    const moveLenSq = move.x * move.x + move.y * move.y;
    if (moveLenSq > bestMoveLenSq) {
      bestMoveX = move.x;
      bestMoveY = move.y;
      bestMoveLenSq = moveLenSq;
    }

    const rawAim = clampStickVector(src.aimX ?? 0, src.aimY ?? 0, 1);
    const aim = applyDeadzone2D(rawAim.x, rawAim.y, aimDeadzone);
    const aimLenSq = aim.x * aim.x + aim.y * aim.y;
    if (aimLenSq > bestAimLenSq) {
      bestAimX = aim.x;
      bestAimY = aim.y;
      bestAimLenSq = aimLenSq;
    }
  }

  if (bestAimLenSq >= autoFireThreshold * autoFireThreshold) {
    fire = true;
  }

  return {
    moveX: quantizeIfNeeded(bestMoveX, quantize),
    moveY: quantizeIfNeeded(bestMoveY, quantize),
    aimX: quantizeIfNeeded(bestAimX, quantize),
    aimY: quantizeIfNeeded(bestAimY, quantize),
    fire,
    buttonsMask,
  };
}
