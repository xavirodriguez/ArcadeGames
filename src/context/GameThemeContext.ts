import { createContext, useContext } from 'react';
import type { GameKey } from '../theme/gameAccents';
import { colors, semanticColors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { radius } from '../theme/radius';
import { effects } from '../theme/effects';
import { LAYER_ELEVATION } from '../theme/layers';
import type { AestheticThemeConfig } from '../games/shared/rendering/sumi-e/AestheticTheme';
import type { PresentationThemeTokens } from '../games/shared/presentation/PresentationContracts';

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

export interface ThemeTokens {
  colors: typeof colors;
  semantic: typeof semanticColors;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  effects: typeof effects;
  layers: typeof LAYER_ELEVATION;
  hud: HudDesignTokens;
}

export interface GameThemeContextType {
  gameKey: GameKey;
  accentColors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  /** Explicitly selected visual aesthetic; null preserves the legacy game theme. */
  aestheticTheme: AestheticThemeConfig | null;
  /** Normalized tokens resolved from the same presentation session as the renderer. */
  presentationTokens: PresentationThemeTokens<object> | null;
  highContrast: boolean;
  reduceMotion: boolean;
  setHighContrast: (value: boolean) => void;
  setReduceMotion: (value: boolean) => void;
  /** Current HUD profile (compact/regular) based on fieldRect height */
  hudProfile: HudProfile;
  /** Setter for HUD profile - typically managed by GameLayoutShell */
  setHudProfile: (profile: HudProfile) => void;
  tokens: ThemeTokens;
}

export const GameThemeContext = createContext<GameThemeContextType | null>(null);

const DEFAULT_HUD_TOKENS: HudDesignTokens = {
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

const DEFAULT_GAME_THEME: GameThemeContextType = {
  gameKey: 'space-invaders',
  accentColors: {
    primary: colors.cyan,
    secondary: colors.pink,
    accent: colors.amber,
  },
  aestheticTheme: null,
  presentationTokens: null,
  highContrast: false,
  reduceMotion: false,
  setHighContrast: () => {},
  setReduceMotion: () => {},
  hudProfile: "regular",
  setHudProfile: () => {},
  tokens: {
    colors,
    semantic: semanticColors,
    typography,
    spacing,
    radius,
    effects,
    layers: LAYER_ELEVATION,
    hud: DEFAULT_HUD_TOKENS,
  },
};

/**
 * Access the active game theme context (accent colors, aesthetic, accessibility flags and tokens).
 * Falls back to default ODISEA-7 theme tokens if called outside <GameThemeProvider>.
 */
export function useGameTheme(): GameThemeContextType {
  const ctx = useContext(GameThemeContext);
  return ctx ?? DEFAULT_GAME_THEME;
}

/**
 * Hook alias for accessing design system tokens and theme state.
 */
export function useTheme(): GameThemeContextType {
  return useGameTheme();
}

/**
 * Hook to access the current HUD profile (compact/regular).
 * Reads from GameThemeProvider context which is updated by GameLayoutShell.
 */
export function useHudProfile(): HudProfile {
  const { hudProfile } = useGameTheme();
  return hudProfile;
}

/**
 * Hook to access the reduce motion accessibility setting.
 * Reads from GameThemeProvider context.
 */
export function useReduceMotion(): boolean {
  const { reduceMotion } = useGameTheme();
  return reduceMotion;
}
