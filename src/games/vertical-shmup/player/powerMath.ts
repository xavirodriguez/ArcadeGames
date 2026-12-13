/**
 * Pure Type-A player power/focus/lives math (ST-092A).
 * No ECS, no world mutation, no randomness: identical inputs always produce
 * identical outputs, including during rollback resimulation (ADR-001).
 * ECS application lives in EntityFactory (`grantPlayerPower` /
 * `applyPlayerPowerLoss`); ST-097A consumes `applyPowerLoss` for the miss
 * pipeline, ST-096A owns scoring/extends beyond the overflow hook here.
 */
import type { ShmupPowerLevel } from "../types/ShmupTypes";

export interface ShmupPowerThresholds {
  /** Power count at which level 2 starts. */
  level2: number;
  /** Power count at which level 3 starts. */
  level3: number;
  /** Power count at which level 4 starts (also the power count cap). */
  level4: number;
}

/** Locked slice thresholds (design/vertical-slice-v1.md §3, M0 decisions). */
export const DEFAULT_POWER_THRESHOLDS: ShmupPowerThresholds = { level2: 8, level3: 24, level4: 38 };

/** Score granted per excess power point beyond the L4 cap. Provisional seam for ST-096A scoring v2. */
export const DEFAULT_POWER_OVERFLOW_SCORE = 1000;

export const DEFAULT_PLAYER_START_LIVES = 3;
export const DEFAULT_PLAYER_MAX_LIVES = 5;
export const DEFAULT_RESPAWN_IFRAME_SECONDS = 2;
export const DEFAULT_PLAYER_FOCUS_SPEED = 100;
export const DEFAULT_PLAYER_HITBOX_VISUAL_RADIUS = 2;

export interface ShmupShotDensity {
  /** Main-shot streams fired per volley. */
  mainStreams: number;
  /** Streams fired per option per volley (0 = options do not fire at this level). */
  optionStreamsPerOption: number;
  /** Fixed ticks between option volleys. */
  optionCooldownTicks: number;
}

/**
 * Locked default shot-density table (ST-092A). L1 keeps options silent
 * (streams = 0) so the established L1 cadence contract is unchanged; option
 * density scales from L2 upward.
 */
export const DEFAULT_SHOT_DENSITY_TABLE: Record<ShmupPowerLevel, ShmupShotDensity> = {
  1: { mainStreams: 1, optionStreamsPerOption: 0, optionCooldownTicks: 12 },
  2: { mainStreams: 2, optionStreamsPerOption: 1, optionCooldownTicks: 10 },
  3: { mainStreams: 3, optionStreamsPerOption: 2, optionCooldownTicks: 10 },
  4: { mainStreams: 5, optionStreamsPerOption: 2, optionCooldownTicks: 8 }
};

export interface ShmupShotDensityConfigLike {
  POWER_L1_MAIN_STREAMS?: number;
  POWER_L1_OPTION_STREAMS?: number;
  POWER_L1_OPTION_COOLDOWN_TICKS?: number;
  POWER_L2_MAIN_STREAMS?: number;
  POWER_L2_OPTION_STREAMS?: number;
  POWER_L2_OPTION_COOLDOWN_TICKS?: number;
  POWER_L3_MAIN_STREAMS?: number;
  POWER_L3_OPTION_STREAMS?: number;
  POWER_L3_OPTION_COOLDOWN_TICKS?: number;
  POWER_L4_MAIN_STREAMS?: number;
  POWER_L4_OPTION_STREAMS?: number;
  POWER_L4_OPTION_COOLDOWN_TICKS?: number;
}

function nonNegativeInt(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

/** Shot-density table entry for a level, with typed config overriding defaults. */
export function getShotDensity(level: ShmupPowerLevel, config?: ShmupShotDensityConfigLike): ShmupShotDensity {
  const defaults = DEFAULT_SHOT_DENSITY_TABLE[level];
  if (!config) return { ...defaults };
  return {
    mainStreams: nonNegativeInt(config[`POWER_L${level}_MAIN_STREAMS`], defaults.mainStreams),
    optionStreamsPerOption: nonNegativeInt(config[`POWER_L${level}_OPTION_STREAMS`], defaults.optionStreamsPerOption),
    optionCooldownTicks: nonNegativeInt(config[`POWER_L${level}_OPTION_COOLDOWN_TICKS`], defaults.optionCooldownTicks)
  };
}

export interface MainStreamLayout {
  offsetX: number;
  /** Deviation from straight up, in radians (positive = rightward). */
  angleRadians: number;
}

/** Lateral offsets / aim angles for a main-shot volley of `streams` bullets. */
export function mainStreamLayout(streams: number): MainStreamLayout[] {
  const count = Math.max(0, Math.floor(streams));
  if (count <= 0) return [];
  if (count === 1) return [{ offsetX: 0, angleRadians: 0 }];
  if (count === 2) return [{ offsetX: -7, angleRadians: 0 }, { offsetX: 7, angleRadians: 0 }];
  if (count === 3) return [
    { offsetX: 0, angleRadians: 0 },
    { offsetX: -11, angleRadians: -0.14 },
    { offsetX: 11, angleRadians: 0.14 }
  ];
  if (count === 4) return [
    { offsetX: -7, angleRadians: 0 },
    { offsetX: 7, angleRadians: 0 },
    { offsetX: -13, angleRadians: -0.16 },
    { offsetX: 13, angleRadians: 0.16 }
  ];
  return [
    { offsetX: 0, angleRadians: 0 },
    { offsetX: -8, angleRadians: 0 },
    { offsetX: 8, angleRadians: 0 },
    { offsetX: -16, angleRadians: -0.16 },
    { offsetX: 16, angleRadians: 0.16 }
  ];
}

/** Total option bullets fired in `ticks` fixed ticks by one option (volley on tick 1, then every cooldown). */
export function optionBulletsFiredInTicks(level: ShmupPowerLevel, ticks: number, config?: ShmupShotDensityConfigLike): number {
  const density = getShotDensity(level, config);
  if (density.optionStreamsPerOption <= 0 || density.optionCooldownTicks <= 0 || ticks <= 0) return 0;
  const volleys = 1 + Math.floor((Math.floor(ticks) - 1) / density.optionCooldownTicks);
  return volleys * density.optionStreamsPerOption;
}

function sanitizedThresholds(thresholds?: ShmupPowerThresholds): ShmupPowerThresholds {
  const t = thresholds ?? DEFAULT_POWER_THRESHOLDS;
  const level2 = Math.max(1, Math.floor(t.level2));
  const level3 = Math.max(level2 + 1, Math.floor(t.level3));
  const level4 = Math.max(level3 + 1, Math.floor(t.level4));
  return { level2, level3, level4 };
}

/** Level derived from a power count: L1 below 8, L2 from 8, L3 from 24, L4 from 38. */
export function derivePowerLevel(powerCount: number, thresholds?: ShmupPowerThresholds): ShmupPowerLevel {
  const t = sanitizedThresholds(thresholds);
  const count = Math.max(0, Math.floor(powerCount));
  if (count >= t.level4) return 4;
  if (count >= t.level3) return 3;
  if (count >= t.level2) return 2;
  return 1;
}

/** Power count at the start of a level (L1 = 0). */
export function powerCountForLevel(level: ShmupPowerLevel, thresholds?: ShmupPowerThresholds): number {
  const t = sanitizedThresholds(thresholds);
  if (level >= 4) return t.level4;
  if (level === 3) return t.level3;
  if (level === 2) return t.level2;
  return 0;
}

export interface PowerPickupResult {
  powerCount: number;
  level: ShmupPowerLevel;
  /** Power points beyond the L4 cap; they never raise the level further. */
  overflowPoints: number;
  /** Score value of the overflow points (applied to ShmupGameState.score by the ECS seam). */
  overflowScore: number;
}

/**
 * Adds power pickups. The count is capped at the L4 threshold; every excess
 * point converts to score instead of changing the level.
 */
export function applyPowerPickup(
  currentPowerCount: number,
  amount: number,
  options?: { thresholds?: ShmupPowerThresholds; overflowScorePerPoint?: number }
): PowerPickupResult {
  const t = sanitizedThresholds(options?.thresholds);
  const granted = Math.max(0, Math.floor(amount));
  const sum = Math.max(0, Math.floor(currentPowerCount)) + granted;
  const overflowPoints = Math.max(0, sum - t.level4);
  const perPoint = Math.max(0, Math.floor(options?.overflowScorePerPoint ?? DEFAULT_POWER_OVERFLOW_SCORE));
  const powerCount = Math.min(sum, t.level4);
  return {
    powerCount,
    level: derivePowerLevel(powerCount, t),
    overflowPoints,
    overflowScore: overflowPoints * perPoint
  };
}

export interface PowerLossResult {
  powerCount: number;
  level: ShmupPowerLevel;
  previousLevel: ShmupPowerLevel;
}

/**
 * Miss power loss (level transition only; the full miss pipeline is ST-097A):
 * drops one level, flooring at L2 — a loss at L2 leaves the player at the L2
 * threshold (still L2), and a loss at L1 is a no-op (loss never lowers below
 * L2, and never raises L1 either).
 */
export function applyPowerLoss(currentPowerCount: number, thresholds?: ShmupPowerThresholds): PowerLossResult {
  const t = sanitizedThresholds(thresholds);
  const count = Math.max(0, Math.floor(currentPowerCount));
  const previousLevel = derivePowerLevel(count, t);
  if (previousLevel === 1) {
    return { powerCount: count, level: 1, previousLevel };
  }
  const targetLevel = (Math.max(2, previousLevel - 1)) as ShmupPowerLevel;
  const powerCount = powerCountForLevel(targetLevel, t);
  return { powerCount, level: targetLevel, previousLevel };
}

/** Adds lives, clamped to `max`. Overflow is forfeited, never banked (mirrors grantBombs). */
export function grantLives(current: number, amount: number, max: number): number {
  const limit = max > 0 ? Math.floor(max) : DEFAULT_PLAYER_MAX_LIVES;
  const base = Math.max(0, Math.floor(current));
  const reward = Math.max(0, Math.floor(amount));
  return Math.min(limit, base + reward);
}

/** Movement speed for the current focus state: 300 px/s unfocused, 100 px/s focused (config-overridable). */
export function playerSpeedForFocus(focused: boolean, normalSpeed: number, focusSpeed: number): number {
  return focused ? focusSpeed : normalSpeed;
}

/**
 * Orbit offset of option `index` after `tick` fixed ticks. Deterministic trig
 * on the tick counter stored in the option component — no accumulated dt.
 */
export function optionOrbitOffset(
  tick: number,
  index: number,
  orbitRadius: number,
  anglePerTick: number
): { x: number; y: number } {
  const angle = Math.PI * index + tick * anglePerTick;
  return { x: Math.cos(angle) * orbitRadius, y: Math.sin(angle) * orbitRadius };
}
