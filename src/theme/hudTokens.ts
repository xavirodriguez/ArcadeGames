/**
 * Canonical HUD design tokens.
 *
 * This module is the single source of truth for the HUD token defaults shared by
 * `GameThemeContext` and `GameThemeProvider`, plus the translucent surfaces and
 * accent chips consumed by the generic HUD components and app shells.
 *
 * It lives under `src/theme/`, the only application layer where raw color
 * literals are allowed by the color-literals guardrail, so every rgba/hex value
 * here is an intentional design token rather than an inline literal.
 */
import { colors, semanticColors } from "./colors";

export type HudProfile = "compact" | "regular";

export interface HudDesignTokens {
  spacing: { compact: number; regular: number };
  typography: {
    primary: { compact: number; regular: number };
    secondary: { compact: number; regular: number };
    micro: { compact: number; regular: number };
  };
  surfaces: {
    hudBackground: string;
    overlayBackground: string;
    criticalBackground: string;
  };
  interaction: {
    minimumHitTarget: number;
    minimumHitTargetSecondary: number;
  };
  criticalThreshold: number;
  maxVisibleIcons: number;
  iconSizes: { compact: number; regular: number };
  glow: {
    score: string;
    alert: string;
    warning: string;
  };
}

export const DEFAULT_HUD_TOKENS: HudDesignTokens = {
  spacing: { compact: 8, regular: 12 },
  typography: {
    primary: { compact: 18, regular: 22 },
    secondary: { compact: 12, regular: 14 },
    micro: { compact: 10, regular: 11 },
  },
  surfaces: {
    hudBackground: "rgba(10, 14, 39, 0.85)",
    overlayBackground: "rgba(0, 0, 0, 0.75)",
    criticalBackground: "rgba(255, 49, 91, 0.15)",
  },
  interaction: {
    minimumHitTarget: 44,
    minimumHitTargetSecondary: 28,
  },
  criticalThreshold: 0.25,
  maxVisibleIcons: 3,
  iconSizes: { compact: 16, regular: 20 },
  glow: {
    score: "rgba(0, 232, 210, 0.5)",
    alert: "rgba(255, 49, 91, 0.5)",
    warning: "rgba(246, 200, 95, 0.5)",
  },
};

/** Neutral scrims and translucent surfaces shared by HUD components. */
export const HUD_SURFACE_TOKENS = {
  /** 30% black scrim (pause buttons, secondary shells). */
  scrim30: "rgba(0,0,0,0.3)",
  /** 40% black scrim (attract-mode overlays). */
  scrim40: "rgba(0,0,0,0.4)",
  /** Notification card background (slightly stronger than hudBackground). */
  notificationBackground: "rgba(10, 14, 39, 0.92)",
  /** 6% white overlay (virtual joystick base fill). */
  overlayWhite06: "rgba(255,255,255,0.06)",
  /** 8% white overlay (critical/empty progress segments). */
  overlayWhite08: "rgba(255,255,255,0.08)",
  /** 10% white overlay (inactive tracks and segments). */
  overlayWhite10: "rgba(255,255,255,0.1)",
  /** Pure black used for shadows. */
  shadow: "#000",
  /** Secondary HUD text (#CCCCCC). */
  textSecondary: semanticColors.neutral[300],
  /** 35% danger flash used for life-loss feedback. */
  dangerFlash35: "rgba(255, 49, 91, 0.35)",
  /** 8% warning surface (dim threat segments). */
  warningSurface08: "rgba(246, 200, 95, 0.08)",
  /** 18% warning surface (inactive threat bar). */
  warningSurface18: "rgba(246, 200, 95, 0.18)",
  /** 40% warning border (threat panel). */
  warningBorder40: "rgba(246, 200, 95, 0.4)",
} as const;

/** Cyan/amber accent surfaces used by HUD controls and app shells. */
export const HUD_ACCENT_TOKENS = {
  /** 8% cyan surface (gear button background). */
  cyanSurface08: "rgba(0,243,255,0.08)",
  /** 10% cyan surface (secondary icon button). */
  cyanSurface10: "rgba(0,243,255,0.1)",
  /** 15% cyan surface (primary icon button). */
  cyanSurface15: "rgba(0,243,255,0.15)",
  /** 18% cyan surface (launch button rest state). */
  cyanSurface18: "rgba(0, 243, 255, 0.18)",
  /** 55% cyan surface (launch button pressed state). */
  cyanPressed55: "rgba(0, 243, 255, 0.55)",
  /** Pressed bottom border for the launch button. */
  cyanBorder90: "rgba(0, 180, 200, 0.9)",
  /** Web box-shadow glow for the launch button. */
  cyanGlow85: "rgba(0, 240, 255, 0.85)",
  /** 20% amber surface (selected theme option). */
  amberSoft20: "rgba(230, 184, 0, 0.2)",
  /** 20% neon-cyan overlay (unselected mode/visual chips). */
  cyanOverlay20: "rgba(0, 240, 255, 0.2)",
  /** 25% blue surface (player-one multiplayer swatch). */
  playerBlueSurface25: "rgba(80,80,255,0.25)",
  /** 25% red surface (player-two multiplayer swatch). */
  playerRedSurface25: "rgba(255,80,80,0.25)",
} as const;

/** Combo multiplier tier palette, ordered from lowest to highest multiplier. */
export const HUD_COMBO_TIER_COLORS = {
  low: colors.cyan,
  mid: colors.orange,
  high: colors.gold,
  max: colors.pink,
} as const;
