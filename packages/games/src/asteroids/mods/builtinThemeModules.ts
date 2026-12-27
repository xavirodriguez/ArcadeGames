import type { Theme } from "@arcadekernel/core";
import { ICEBERG_PALETTE } from "./iceberg/IcebergPalette";

/**
 * Theme modules built-in de simulación (solo `createTheme`, sin drawers).
 *
 * La app registra sus theme modules completos (con drawers Canvas/Skia) vía
 * el resolver `AsteroidsVisualModResolver`. Estos built-ins garantizan que
 * el fallback headless (sin resolver) produzca exactamente el mismo recurso
 * `Theme` que producía la app para classic (identidad) e iceberg (merge de
 * paleta): paridad de simulación sin importar presentación.
 */
export interface BuiltinThemeModule {
  readonly id: string;
  createTheme(baseTheme: Theme): Theme;
}

export const classicBuiltinThemeModule: BuiltinThemeModule = {
  id: "classic",
  createTheme(baseTheme: Theme): Theme {
    return baseTheme;
  },
};

/** Borealis presentation palette/theming (createTheme idéntico al de la app). */
export const icebergBuiltinThemeModule: BuiltinThemeModule = {
  id: "iceberg",

  createTheme(baseTheme: Theme): Theme {
    return {
      ...baseTheme,
      colorMap: {
        ...baseTheme.colorMap,
        primary: ICEBERG_PALETTE.shipHull,
        secondary: ICEBERG_PALETTE.thermalBeam,
        accent: ICEBERG_PALETTE.hazardAlert,
        player: ICEBERG_PALETTE.shipHull,
        "player-ship": ICEBERG_PALETTE.shipHull,
        bullet: ICEBERG_PALETTE.thermalBeam,
        "player-bullet": ICEBERG_PALETTE.thermalBeam,
        enemy: ICEBERG_PALETTE.iceMid,
        asteroid: ICEBERG_PALETTE.iceMid,
        "asteroid-large": ICEBERG_PALETTE.iceLight,
        "asteroid-medium": ICEBERG_PALETTE.iceMid,
        "asteroid-small": ICEBERG_PALETTE.iceDark,
        boss: ICEBERG_PALETTE.hazardAlert,
        shield: ICEBERG_PALETTE.thermalBeam
      },
      effects: {
        ...baseTheme.effects,
        ambientGlow: 0.15,
        scanlineColor: "rgba(0, 0, 0, 0.08)",
        vignetteOuterColor: "rgba(14, 22, 40, 0.85)"
      },
      vfxProfile: {
        ...baseTheme.vfxProfile,
        starDensity: 0.2,
        starSpeed: 0.2,
        ambientGlow: 0.12,
        particleShape: "shard",
        backgroundLayers: ["polar_ocean", "geometric_aurora"]
      },
      lore: {
        ...baseTheme.lore,
        title: "BOREALIS",
        subtitle: "Rompehielos · Cristal Glaciar"
      },
      conceptPack: {
        id: "iceberg",
        name: "Borealis — Cristal Glaciar",
        roleLabels: {
          player: "ROMPEHIELOS",
          asteroid: "ICEBERG",
          "asteroid-large": "GLACIAR COLOSAL",
          "asteroid-medium": "MEDANO GLACIAR",
          "asteroid-small": "SERAF"
        }
      }
    };
  },
};

const BUILTIN_THEME_MODULES: Record<string, BuiltinThemeModule> = {
  classic: classicBuiltinThemeModule,
  iceberg: icebergBuiltinThemeModule,
};

export function resolveBuiltinThemeModule(modId: string | undefined): BuiltinThemeModule {
  return (modId ? BUILTIN_THEME_MODULES[modId] : undefined) ?? classicBuiltinThemeModule;
}
