import type { World } from "@arcadekernel/core";
import type { OutrunLandscapeId, OutrunLandscapeResource } from "../types/OutrunLandscapeTypes";
import type { OutrunVisualPaletteResource } from "../types/OutrunVisualTypes";
import type { OutrunConfig } from "../types/OutrunConfigSchema";
import type { OutrunComponentRegistry, RaceStateComponent } from "../types/OutrunTypes";

export interface HorizonMistVeil {
  readonly topY: number;
  readonly height: number;
  readonly color: string;
  readonly alpha: number;
}

export interface MistWispLayout {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  readonly color: string;
  readonly alpha: number;
}

export interface RainStreakLayout {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly alpha: number;
}

export interface HorizonMoteLayout {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
}

export interface WheelWakeParticle {
  readonly dx: number;
  readonly dy: number;
  readonly radius: number;
  readonly alpha: number;
}

export interface OutrunAtmosphereLayout {
  readonly horizonVeil: HorizonMistVeil;
  readonly mistWisps: readonly MistWispLayout[];
  readonly rainStreaks: readonly RainStreakLayout[];
  readonly horizonMotes: readonly HorizonMoteLayout[];
  readonly rainColor: string;
  readonly moteColor: string;
}

const RAIN_COUNT = 36;
const RAIN_SEEDS = Array.from({ length: RAIN_COUNT }, (_, i) => ({
  x: ((i * 197 + 41) % 1000) / 1000,
  y: ((i * 353 + 19) % 1000) / 1000,
  spd: 0.8 + ((i * 71) % 100) / 220,
  len: 14 + ((i * 29) % 20),
}));

const MOTE_COUNT = 16;
const MOTE_SEEDS = Array.from({ length: MOTE_COUNT }, (_, i) => ({
  x: ((i * 281 + 17) % 1000) / 1000,
  y: ((i * 419 + 53) % 1000) / 1000,
  phase: i * 1.37,
  radius: 1.3 + (i % 3) * 0.45,
}));

function wrap(value: number, period: number): number {
  if (period <= 0) return 0;
  return ((value % period) + period) % period;
}

function supportsMistWisps(id: OutrunLandscapeId): boolean {
  return (
    id === "forest.humid" ||
    id === "forest.autumn" ||
    id === "sierra.alpine" ||
    id === "coast.default" ||
    id === "coast.tropical"
  );
}

/**
 * Computes deterministic, zero-GC atmospheric depth layers (horizon mist veil,
 * drifting mist wisps, humid-forest rain, and night/urban horizon motes).
 */
export function buildOutrunAtmosphereLayout(
  state: Pick<RaceStateComponent, "lapTime" | "speed">,
  config: Pick<OutrunConfig, "WIDTH" | "HEIGHT" | "maxSpeed">,
  visualPalette: OutrunVisualPaletteResource,
  landscapeId: OutrunLandscapeId,
  horizonY: number,
  farOffsetX: number
): OutrunAtmosphereLayout {
  const screenW = config.WIDTH;
  const screenH = config.HEIGHT;
  const highQuality = visualPalette.quality === "high";
  const elapsed = state.lapTime;
  const speedRatio = config.maxSpeed > 0 ? Math.max(0, Math.min(1, state.speed / config.maxSpeed)) : 0;

  const isNightLike = visualPalette.hour === "night" || visualPalette.hour === "twilight";
  const veilHalf = Math.max(10, screenH * 0.045);
  const horizonVeil: HorizonMistVeil = {
    topY: horizonY - veilHalf,
    height: veilHalf * 2,
    color: visualPalette.tokens.horizon,
    alpha: landscapeId === "forest.humid" ? 0.36 : isNightLike ? 0.18 : 0.26,
  };

  const mistWisps: MistWispLayout[] = [];
  if (highQuality && supportsMistWisps(landscapeId)) {
    const wispColor = isNightLike ? visualPalette.tokens.skyLow : visualPalette.shared.cream;
    const wispAlpha = landscapeId === "forest.humid" ? 0.14 : 0.09;
    const span = screenW + 240;
    for (let i = 0; i < 3; i++) {
      const cx = wrap(i * (span / 3) - farOffsetX * 0.45 - elapsed * 6.5, span) - 120;
      mistWisps.push({
        x: cx,
        y: horizonY - screenH * (0.04 + (i % 2) * 0.055),
        rx: screenW * 0.17,
        ry: screenH * 0.032,
        color: wispColor,
        alpha: wispAlpha,
      });
    }
  }

  const rainStreaks: RainStreakLayout[] = [];
  if (highQuality && landscapeId === "forest.humid") {
    const slantX = -6 - speedRatio * 8;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const seed = RAIN_SEEDS[i]!;
      const ry = ((seed.y + elapsed * seed.spd * (1.2 + speedRatio * 0.4)) % 1) * (screenH + 30) - 15;
      const rx = wrap(seed.x * screenW - elapsed * 45, screenW);
      rainStreaks.push({
        x1: rx,
        y1: ry,
        x2: rx + slantX,
        y2: ry + seed.len,
        alpha: 0.2,
      });
    }
  }

  const horizonMotes: HorizonMoteLayout[] = [];
  if (highQuality && (visualPalette.hour === "night" || landscapeId === "urban.default")) {
    const baseAlpha = visualPalette.hour === "night" ? 0.48 : 0.22;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const seed = MOTE_SEEDS[i]!;
      const mx = wrap(seed.x * screenW + Math.sin(elapsed * 0.8 + seed.phase) * 18, screenW);
      const my = horizonY - screenH * 0.12 + seed.y * screenH * 0.14 + Math.cos(elapsed * 1.1 + seed.phase) * 6;
      const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + seed.phase));
      horizonMotes.push({
        x: mx,
        y: my,
        radius: seed.radius,
        alpha: baseAlpha * pulse,
      });
    }
  }

  return {
    horizonVeil,
    mistWisps,
    rainStreaks,
    horizonMotes,
    rainColor: visualPalette.shared.cream,
    moteColor: visualPalette.tokens.sun,
  };
}

/**
 * Computes flat high-speed wheel wake/spray puffs behind the player car
 * on humid or desert surfaces without consuming gameplay RNG.
 */
export function computeHighSpeedWheelWake(
  lapTime: number,
  speedRatio: number,
  landscapeId: OutrunLandscapeId
): WheelWakeParticle[] {
  if (speedRatio < 0.78) return [];
  if (landscapeId !== "forest.humid" && landscapeId !== "desert.default" && landscapeId !== "desert.canyon") {
    return [];
  }
  const intensity = (speedRatio - 0.78) / 0.22;
  const particles: WheelWakeParticle[] = [];
  for (let i = 0; i < 4; i++) {
    const cyc = (lapTime * (5 + speedRatio * 4) + i * 0.25) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    particles.push({
      dx: side * (16 + cyc * 14),
      dy: 2 - cyc * 10,
      radius: 2 + cyc * 3.5,
      alpha: (1 - cyc) * 0.28 * intensity,
    });
  }
  return particles;
}

/** Shared world-lookup helper for Canvas and Skia high-speed wheel wake rendering. */
export function resolveHighSpeedWheelWakeParams(
  world: World<OutrunComponentRegistry>,
  lapTime: number,
  speedRatio: number
): { color: string; particles: WheelWakeParticle[] } | null {
  if (speedRatio <= 0.78) return null;
  const landscape = world.getResource<OutrunLandscapeResource>("LandscapeResource");
  const visualPalette = world.getResource<OutrunVisualPaletteResource>("VisualPalette");
  if (!landscape || !visualPalette) return null;
  const particles = computeHighSpeedWheelWake(lapTime, speedRatio, landscape.landscapeId);
  if (particles.length === 0) return null;
  return { color: visualPalette.shared.cream, particles };
}
