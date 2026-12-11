import type { PlatformerThemeModule } from "../types";
import { DEFAULT_ECHO_PALETTE } from "../../../shared/rendering/PlatformerSharedVisualUtils";
import { hexToRgba } from "../../../shared/rendering/CosmicPalette";
import { colors } from "../../../../theme/colors";

/** Default platformer aesthetic (shared palette, independent registry). */
export const classicTheme: PlatformerThemeModule = {
  id: "classic",
  displayName: "Platformer Classic",
  tokens: DEFAULT_ECHO_PALETTE,
  hud: {
    panelBackground: colors.panelStrong,
    panelBorder: colors.borderDark,
    panelText: colors.white,
    panelMutedText: colors.textMuted,
    progressTrack: colors.borderDark,
    progressFill: colors.green,
    skipBackground: colors.panel,
    skipBorder: colors.borderDark,
    skipText: colors.textMuted,
    accentPrimary: colors.cyan,
    accentDanger: colors.danger,
    dangerText: colors.white,
    timingZoneFill: hexToRgba(colors.green, 0.35),
    timingZoneBorder: colors.green,
    modalScrim: colors.overlay,
    modalSurface: colors.surface,
    modalBorder: colors.cyan,
    modalFrameAccent: colors.gold,
    touchSurface: hexToRgba(colors.borderDark, 0.75),
    touchBorder: colors.cyan,
    touchText: colors.white
  }
};
