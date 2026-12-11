import type { PlatformerThemeModule } from "../types";
import { DEFAULT_ECHO_PALETTE } from "../../../shared/rendering/PlatformerSharedVisualUtils";
import { hexToRgba } from "../../../shared/rendering/CosmicPalette";
import { SUMI_E_SEMANTIC_TOKENS } from "../../../../theme/sumi-e";

/**
 * Independent Sumi-e Parchment theme mod for the Platformer.
 * Uses canonical Art Bible semantic tokens without modifying `classic`.
 */
export const sumiETheme: PlatformerThemeModule = {
  id: "sumi-e",
  displayName: "Sumi-e Parchment",
  tokens: DEFAULT_ECHO_PALETTE,
  hud: {
    panelBackground: SUMI_E_SEMANTIC_TOKENS.surface.paper,
    panelBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    panelText: SUMI_E_SEMANTIC_TOKENS.text.primary,
    panelMutedText: SUMI_E_SEMANTIC_TOKENS.text.secondary,
    progressTrack: SUMI_E_SEMANTIC_TOKENS.landscape.mist,
    progressFill: SUMI_E_SEMANTIC_TOKENS.landscape.foliage,
    skipBackground: SUMI_E_SEMANTIC_TOKENS.surface.paper,
    skipBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    skipText: SUMI_E_SEMANTIC_TOKENS.text.primary,
    accentPrimary: SUMI_E_SEMANTIC_TOKENS.landscape.water,
    accentDanger: SUMI_E_SEMANTIC_TOKENS.ui.seal,
    dangerText: SUMI_E_SEMANTIC_TOKENS.text.primary,
    timingZoneFill: SUMI_E_SEMANTIC_TOKENS.landscape.safeGround,
    timingZoneBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    modalScrim: hexToRgba(SUMI_E_SEMANTIC_TOKENS.text.primary, 0.72),
    modalSurface: SUMI_E_SEMANTIC_TOKENS.surface.paperLight,
    modalBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    modalFrameAccent: SUMI_E_SEMANTIC_TOKENS.ui.frame,
    touchSurface: SUMI_E_SEMANTIC_TOKENS.surface.paper,
    touchBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    touchText: SUMI_E_SEMANTIC_TOKENS.text.primary
  }
};
