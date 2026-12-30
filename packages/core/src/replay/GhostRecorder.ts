/**
 * Lightweight positional/angular ghost recording and zero-allocation interpolation.
 * @packageDocumentation
 */

import { shortestAngleDifference } from "../input/TouchInputUtils";

/**
 * Single sampled ghost frame capturing visual transform state at a simulation tick.
 * @public
 */
export interface GhostSample {
  readonly tick: number;
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  /** Optional independent aim/turret rotation in radians (for twin-stick ghosts). */
  readonly aimRotation?: number;
  readonly flags?: number;
  /** Optional compact metadata associated with this sample (e.g. chassis/weapon identifiers). */
  readonly meta?: Readonly<Record<string, number | string | boolean>>;
}

/**
 * Mutable output buffer populated by {@link sampleGhostAtTick} to avoid per-frame allocations.
 * @public
 */
export interface GhostSampleOutput {
  x: number;
  y: number;
  rotation: number;
  aimRotation?: number;
  flags: number;
}

/**
 * Records ghost samples at a fixed tick interval without cloning full simulation state.
 * @public
 */
export class GhostRecorder {
  private readonly sampleIntervalTicks: number;
  private samples: GhostSample[] = [];
  private lastRecordedTick = -Infinity;

  constructor(sampleIntervalTicks = 3) {
    if (!Number.isInteger(sampleIntervalTicks) || sampleIntervalTicks < 1) {
      throw new RangeError(`GhostRecorder sampleIntervalTicks must be an integer >= 1 (got ${sampleIntervalTicks}).`);
    }
    this.sampleIntervalTicks = sampleIntervalTicks;
  }

  /** Clears recorded samples. */
  public reset(): void {
    this.samples = [];
    this.lastRecordedTick = -Infinity;
  }

  /** Records a sample when `tick` matches the sampling interval or `force` is true. */
  public record(
    tick: number,
    x: number,
    y: number,
    rotation: number,
    flags = 0,
    force = false,
    aimRotation?: number,
    meta?: Readonly<Record<string, number | string | boolean>>
  ): boolean {
    if (!force && tick - this.lastRecordedTick < this.sampleIntervalTicks) {
      return false;
    }
    this.samples.push({
      tick,
      x,
      y,
      rotation,
      flags,
      ...(aimRotation !== undefined ? { aimRotation } : {}),
      ...(meta !== undefined ? { meta } : {}),
    });
    this.lastRecordedTick = tick;
    return true;
  }

  /** Returns a shallow snapshot copy of all recorded ghost samples. */
  public compile(): GhostSample[] {
    return this.samples.slice();
  }
}

/**
 * Samples a sorted ghost sample array at fractional or integer `tick` using binary search,
 * linear position interpolation, and shortest-arc angular interpolation.
 * Returns `false` when `samples` is empty.
 * @public
 */
export function sampleGhostAtTick(
  samples: readonly GhostSample[],
  tick: number,
  out: GhostSampleOutput
): boolean {
  const len = samples.length;
  if (len === 0) return false;

  const first = samples[0];
  if (tick <= first.tick || len === 1) {
    out.x = first.x;
    out.y = first.y;
    out.rotation = first.rotation;
    out.aimRotation = first.aimRotation ?? 0;
    out.flags = first.flags ?? 0;
    return true;
  }

  const last = samples[len - 1];
  if (tick >= last.tick) {
    out.x = last.x;
    out.y = last.y;
    out.rotation = last.rotation;
    out.aimRotation = last.aimRotation ?? 0;
    out.flags = last.flags ?? 0;
    return true;
  }

  let lo = 0;
  let hi = len - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].tick <= tick) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.tick - a.tick;
  const t = span > 0 ? (tick - a.tick) / span : 0;

  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.rotation = a.rotation + shortestAngleDifference(a.rotation, b.rotation) * t;
  const aimA = a.aimRotation ?? 0;
  const aimB = b.aimRotation ?? 0;
  out.aimRotation = aimA + shortestAngleDifference(aimA, aimB) * t;
  out.flags = t < 0.5 ? (a.flags ?? 0) : (b.flags ?? 0);
  return true;
}
