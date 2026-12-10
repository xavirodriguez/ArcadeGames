import type { PlatformerThemeModule } from "../types";
import { DEFAULT_ECHO_PALETTE } from "../../../shared/rendering/PlatformerSharedVisualUtils";
import { colors } from "../../../../theme/colors";

/** Default platformer aesthetic (shared palette, independent registry). */
export const classicTheme: PlatformerThemeModule = {
  id: "classic",
  displayName: "Platformer Classic",
  tokens: DEFAULT_ECHO_PALETTE,
  hud: {
    panelBackground: "rgba(10, 10, 20, 0.85)",
    panelBorder: colors.borderDark,
    panelText: colors.white,
    panelMutedText: colors.textMuted,
    progressTrack: colors.borderDark,
    progressFill: colors.green,
    skipBackground: "rgba(10, 10, 20, 0.78)",
    skipBorder: colors.gold,
    skipText: colors.gold,
    accentPrimary: colors.cyan,
    accentDanger: colors.danger,
    timingZoneFill: "rgba(34, 197, 94, 0.35)",
    timingZoneBorder: colors.green,
    modalScrim: "rgba(6, 9, 19, 0.85)",
    modalSurface: colors.surface,
    modalBorder: colors.cyan,
    modalFrameAccent: colors.gold,
    touchSurface: "rgba(30, 41, 59, 0.75)",
    touchBorder: colors.cyan,
    touchText: colors.white
  }
};
