/**
 * ST-102A — Score formatting helpers for the Vertical Shmup HUD.
 *
 * Pure, deterministic formatting read only from sim-produced values. No
 * simulation state is touched here — presentation side only.
 */

/** Formats a score with thousand separators (commas), e.g. 1,234,567. */
export function formatScoreWithCommas(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  return safe.toLocaleString("en-US");
}

/** Pads a score to at least 6 digits with leading zeros, with commas. */
export function formatScorePadded(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  return String(safe).padStart(6, "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Clamps lives for icon display (max 5 shown per GDD). */
export function clampLivesIcons(lives: number): number {
  return Math.max(0, Math.min(5, Math.floor(lives)));
}

/** Clamps bombs for icon display (max 3 shown per GDD). */
export function clampBombsIcons(bombs: number): number {
  return Math.max(0, Math.min(3, Math.floor(bombs)));
}
