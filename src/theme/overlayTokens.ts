/**
 * Translucent surface tokens shared by the full-screen overlays
 * (continue, dialogue, game over, intermission, level up, ready).
 *
 * Declared under `src/theme/` so these values are canonical design tokens
 * instead of inline barriers/panels literals in overlay components.
 */
export const OVERLAY_TOKENS = {
  /** Continue overlay backdrop. */
  continueBackdrop: "rgba(0, 5, 5, 0.9)",
  /** Dialogue / game-over panel background. */
  panelStrong95: "rgba(10, 14, 39, 0.95)",
  /** Full-screen neutral scrim. */
  scrim70: "rgba(0, 0, 0, 0.7)",
  /** Danger-tinted border/panel (34% red). */
  dangerBorder34: "rgba(255, 49, 91, 0.34)",
  /** 30% danger surface (restart button background). */
  dangerSurface30: "rgba(255, 49, 91, 0.3)",
  /** 20% danger surface (continue button). */
  dangerSurface20: "rgba(255, 49, 91, 0.2)",
  /** 6% danger surface (subtle panel tint). */
  dangerSurface06: "rgba(255, 49, 91, 0.06)",
  /** 15% gold surface (new-record badge). */
  goldSurface15: "rgba(255, 215, 0, 0.15)",
  /** Intermission/ready top and bottom scrim. */
  shellScrim56: "rgba(0, 6, 6, 0.56)",
  /** Intermission/ready mid scrim. */
  shellScrim72: "rgba(0, 5, 5, 0.72)",
  /** Card panel over the ready/intermission shell. */
  shellPanel80: "rgba(1, 12, 12, 0.8)",
  /** Soft divider line (#F3F7F6 at 8%). */
  dividerSoft08: "rgba(243, 247, 246, 0.08)",
  /** 30% success border. */
  successBorder30: "rgba(103, 247, 167, 0.3)",
  /** 32% success surface. */
  successSurface32: "rgba(103, 247, 167, 0.32)",
  /** 50% success bar. */
  successBar50: "rgba(103, 247, 167, 0.5)",
  /** 30% accent border. */
  accentBorder30: "rgba(0, 232, 210, 0.3)",
  /** 40% accent border. */
  accentBorder40: "rgba(0, 232, 210, 0.4)",
  /** 22% accent surface. */
  accentSurface22: "rgba(0, 232, 210, 0.22)",
  /** 18% accent surface. */
  accentSurface18: "rgba(0, 232, 210, 0.18)",
  /** 16% accent surface. */
  accentSurface16: "rgba(0, 232, 210, 0.16)",
  /** 8% accent surface. */
  accentSurface08: "rgba(0, 232, 210, 0.08)",
  /** 6% accent surface. */
  accentSurface06: "rgba(0, 232, 210, 0.06)",
} as const;
