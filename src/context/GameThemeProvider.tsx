import React, { useState, useMemo } from 'react';
import { GameThemeContext } from './GameThemeContext';
import type { GameThemeContextType, HudDesignTokens, HudProfile } from './GameThemeContext';
import { getGameAccentColors } from '../theme/gameAccents';
import type { GameKey } from '../theme/gameAccents';
import { colors, semanticColors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { radius } from '../theme/radius';
import { effects } from '../theme/effects';
import { LAYER_ELEVATION } from '../theme/layers';
import type { AestheticThemeConfig } from '../games/shared/rendering/sumi-e/AestheticTheme';
import type { PresentationThemeTokens } from '../games/shared/presentation/PresentationContracts';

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

export interface GameThemeProviderProps {
  gameKey?: GameKey;
  /** Optional visual configuration; omitted preserves the legacy game theme. */
  aestheticTheme?: AestheticThemeConfig | null;
  /** Tokens resolved by the active presentation session; omitted preserves legacy UI tokens. */
  presentationTokens?: PresentationThemeTokens<object> | null;
  initialHighContrast?: boolean;
  initialReduceMotion?: boolean;
  /** Initial HUD profile (compact/regular) - typically set by GameLayoutShell */
  initialHudProfile?: HudProfile;
  children: React.ReactNode;
}

export function GameThemeProvider({
  gameKey = 'campaign',
  aestheticTheme = null,
  presentationTokens = null,
  initialHighContrast = false,
  initialReduceMotion = false,
  initialHudProfile = "regular",
  children,
}: GameThemeProviderProps) {
  const [highContrast, setHighContrast] = useState(initialHighContrast);
  const [reduceMotion, setReduceMotion] = useState(initialReduceMotion);
  const [hudProfile, setHudProfile] = useState<HudProfile>(initialHudProfile);

  const contextValue = useMemo<GameThemeContextType>(() => {
    const accentColors = getGameAccentColors(gameKey);

    return {
      gameKey,
      accentColors,
      aestheticTheme,
      presentationTokens,
      highContrast,
      reduceMotion,
      setHighContrast,
      setReduceMotion,
      hudProfile,
      setHudProfile,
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
  }, [gameKey, aestheticTheme, presentationTokens, highContrast, reduceMotion, hudProfile]);

  return (
    <GameThemeContext.Provider value={contextValue}>
      {children}
    </GameThemeContext.Provider>
  );
}
