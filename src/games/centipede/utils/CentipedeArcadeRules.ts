/**
 * Centipede arcade-faithful rules derived from the original Atari 6502 source
 * (historicalsource/centipede revision 4, `CENTI4.MAC` + `136001.407`) and the
 * operator manual. Every function here is pure and deterministic — safe for
 * rollback netcode (no Math.random, no timers).
 */

import { CentipedeConfig } from "../types/CentipedeConfigSchema";

export interface WaveComposition {
  /** Length of the main centipede chain (1–12). */
  chainLength: number;
  /** Number of independent heads that join the wave (0–11). */
  looseHeads: number;
  /** Chain speed: 1 = slow (1 px/frame), 2 = fast (2 px/frame). */
  speed: 1 | 2;
}

/**
 * Arcade wave progression (rev4 ROM, CENTPC + SHOOT):
 * - 12 compositions: (12,0), (11,1), (10,2) … (1,11).
 * - While score < 40000 each composition is played TWICE:
 *     first pass = slow (speed 1), second pass = fast (speed 2).
 *   Wave 1 is the exception: INITSC starts it fast (CENTIS = 2).
 * - At score >= 40000 every composition is played ONCE, always fast.
 * - After the last composition the cycle restarts at (12,0).
 *
 * `waveIndex` is 1-based (wave 1 = the first wave the player sees).
 */
export function resolveWaveComposition(waveIndex: number, score: number): WaveComposition {
  const isFastPhase = score >= 40000;
  const wavesPerComposition = isFastPhase ? 1 : 2;
  const compositionIndex = Math.floor((waveIndex - 1) / wavesPerComposition) % 12;
  const isSecondPass = !isFastPhase && (waveIndex - 1) % 2 === 1;

  const chainLength = 12 - compositionIndex; // 12 … 1
  const looseHeads = compositionIndex; //       0 … 11
  const speed: 1 | 2 = waveIndex === 1 || isSecondPass || isFastPhase ? 2 : 1;

  return { chainLength, looseHeads, speed };
}

/** Total waves per cycle: 22 in the slow phase (11 compositions × 2 passes), 12 in the fast phase. */
export function getWavesPerCycle(score: number): number {
  return score >= 40000 ? 12 : 22;
}

/**
 * Flea (ant) spawn threshold — maximum number of mushrooms allowed in the
 * lower band (rows 1..11 from the bottom) before a flea may appear (ANTMV):
 *   score < 20000        -> 5
 *   20000 <= score <120k -> 9
 *   score >= 120000      -> 6 + floor(score / 20000)
 */
export function resolveFleaThreshold(score: number): number {
  if (score < 20000) return 5;
  if (score < 120000) return 9;
  return 6 + Math.floor(score / 20000);
}

/** Flea descent speed in px/frame: base 2 (3 at 60k+); the first hit taken -> 4. */
export function resolveFleaSpeedPxPerFrame(hits: number, score: number): number {
  let speed = score >= 60000 ? 3 : 2;
  if (hits >= 1) speed = 4;
  return speed;
}

export type SpiderScoreBand = "far" | "mid" | "close";

/**
 * Spider score band by vertical distance in CELLS between spider and player:
 *   dy >= midCells   -> "far"  (300 pts)
 *   dy >= closeCells -> "mid"  (600 pts)
 *   otherwise        -> "close"(900 pts)
 */
export function resolveSpiderScoreBand(dyCells: number, closeCells = 2, midCells = 5): SpiderScoreBand {
  if (dyCells >= midCells) return "far";
  if (dyCells >= closeCells) return "mid";
  return "close";
}

/** Spider upper bound in rows measured from the bottom (12 -> 7 between 60k and 180k). */
export function resolveSpiderUpperBoundRows(score: number): number {
  if (score < 60000) return 12;
  if (score > 180000) return 7;
  return Math.floor(12 - ((score - 60000) / 120000) * 5);
}

/** Spider speed in px/frame: 1 until the score threshold (5000 easy / 1000 hard), then 2. */
export function resolveSpiderSpeedPxPerFrame(score: number, hardMode = false): number {
  const threshold = hardMode ? 1000 : 5000;
  return score >= threshold ? 2 : 1;
}

/** Scorpion may appear only when the main chain is at most 10 segments (CENTIN <= 10). */
export function shouldSpawnScorpion(chainLength: number): boolean {
  return chainLength <= 10;
}

/** Scorpion speed in px/frame: 1; at 20k+ there is a 75% chance of 2 (top 2 bits of the RNG byte != 0). */
export function resolveScorpionSpeedPxPerFrame(score: number, rngByte: number): number {
  if (score < 20000) return 1;
  return (rngByte & 0xc0) !== 0 ? 2 : 1;
}

/**
 * Loose-head spawn delay (NEWHD), in frames @ 60 Hz:
 *   start at 192, minus 8 per head already spawned (floor 96),
 *   minus 2 per 10,000 points (floor 48).
 */
export function resolveLooseHeadDelayFrames(
  headsAlreadySpawned: number,
  score: number,
  config?: Pick<
    CentipedeConfig,
    | "LOOSE_HEAD_INITIAL_DELAY_FRAMES"
    | "LOOSE_HEAD_MIN_DELAY_FRAMES"
    | "LOOSE_HEAD_DELAY_DECREMENT_FRAMES"
    | "LOOSE_HEAD_SCORE_STEP"
    | "LOOSE_HEAD_SCORE_DECREMENT_FRAMES"
  >
): number {
  const initial = config?.LOOSE_HEAD_INITIAL_DELAY_FRAMES ?? 192;
  const minDelay = config?.LOOSE_HEAD_MIN_DELAY_FRAMES ?? 96;
  const perHead = config?.LOOSE_HEAD_DELAY_DECREMENT_FRAMES ?? 8;
  const scoreStep = config?.LOOSE_HEAD_SCORE_STEP ?? 10000;
  const perStep = config?.LOOSE_HEAD_SCORE_DECREMENT_FRAMES ?? 2;

  let delay = initial - headsAlreadySpawned * perHead;
  delay = Math.max(delay, minDelay);
  delay -= Math.floor(score / scoreStep) * perStep;
  return Math.max(delay, 48);
}

/**
 * Convert an arcade speed expressed in px/frame (60 Hz, 8 px tiles on the
 * original 240×256 playfield) to px/s in our world, where one cell is
 * `cellSize` px wide. Pure scaling, no rounding surprises.
 */
export function arcadePxPerFrameToPxPerSec(pxPerFrame: number, cellSize: number): number {
  return pxPerFrame * 60 * (cellSize / 8);
}

/** Bonus-life DIP options (SW1 D4–D5); default 12000. */
export const BONUS_LIFE_OPTIONS = [10000, 12000, 15000, 20000] as const;
export type BonusLifeThreshold = (typeof BONUS_LIFE_OPTIONS)[number];

/** Maximum lives the arcade allows (the life counter is capped at 6). */
export const MAX_LIVES = 6;

/**
 * Initial mushroom field (INITSC): two mushrooms per row in rows 2..27
 * measured from the bottom, i.e. rows 4..29 top-down on our 32-row grid.
 * Rows 30–31 (the player's own row and the bottom edge) stay clear.
 */
export const INITIAL_MUSHROOM_ROWS = { firstRowFromBottom: 2, lastRowFromBottom: 27, perRow: 2 } as const;
