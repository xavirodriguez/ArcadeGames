/**
 * Pure scoring math for Vertical Shmup v2 scoring (Model B).
 * No ECS, no world mutation, deterministic, integer-only.
 * Identical inputs always produce identical outputs — safe during rollback
 * resimulation (ADR-001).
 *
 * All values are integers (whole points). Multipliers are expressed in basis
 * points (1000 = 1.0x) and the final score uses integer floor division so no
 * floats ever enter the score path.
 */

// --- Basis-point multiplier tiers (Model B) ---------------------------------------
// Thresholds are applied to the graze streak AFTER incrementing; the graze that
// crosses a tier earns at the new tier.

/**
 * Convert a graze streak to basis points:
 *   0–9  → 1000 (1.0x)
 *   10–29 → 1200 (1.2x)
 *   30–59 → 1500 (1.5x)
 *   60–99 → 1800 (1.8x)
 *   100+  → 2000 (2.0x)
 */
export function grazeMultiplierBP(streak: number): number {
  const s = Math.max(0, Math.floor(streak));
  if (s >= 100) return 2000;
  if (s >= 60) return 1800;
  if (s >= 30) return 1500;
  if (s >= 10) return 1200;
  return 1000;
}

/**
 * Score for a single graze event: floor(base * bp / 1000).
 * Default base is 100 per Model B.
 */
export function grazeScore(base: number, bp: number): number {
  return Math.floor((Math.max(0, Math.floor(base)) * Math.max(0, Math.floor(bp))) / 1000);
}

// --- Extend thresholds -----------------------------------------------------------

/**
 * Next extend threshold given how many extends have already been granted.
 * v1.0 slice: 500000 / 1200000 / 2500000, then every 3000000.
 */
export function nextExtendThreshold(grantedCount: number): number {
  const g = Math.max(0, Math.floor(grantedCount));
  const tiers = [500000, 1200000, 2500000];
  if (g < tiers.length) return tiers[g];
  return 2500000 + (g - tiers.length + 1) * 3000000;
}

// --- Formatting ------------------------------------------------------------------

/** Comma-grouped integer for HUD display. */
export function formatScore(value: number): string {
  return Math.max(0, Math.floor(value)).toLocaleString("en-US");
}

// --- Bonus pure functions (Model B) ----------------------------------------------

/** Boss phase clear bonus: 25000 × phase. */
export function phaseBonus(phase: number): number {
  return Math.max(0, Math.floor(phase)) * 25000;
}

/** No-miss bonus: 50000 × phase. */
export function noMissBonus(phases: number): number {
  return Math.max(0, Math.floor(phases)) * 50000;
}

/** No-bomb bonus: 25000 × phase. */
export function noBombBonus(phases: number): number {
  return Math.max(0, Math.floor(phases)) * 25000;
}

/** Time bonus: 250 × secondsRemaining. */
export function timeBonus(secondsRemaining: number): number {
  return Math.max(0, Math.floor(secondsRemaining)) * 250;
}

/** Stage clear bonus: 250000 if CAPTURED, 0 if TIMEOUT. */
export function stageClearBonus(result: "CAPTURED" | "TIMEOUT"): number {
  return result === "CAPTURED" ? 250000 : 0;
}
