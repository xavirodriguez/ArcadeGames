import type { PlatformerThemeModule } from "../types";
import { DEFAULT_ECHO_PALETTE } from "../../../shared/rendering/PlatformerSharedVisualUtils";
import { hexToRgba } from "../../../shared/rendering/CosmicPalette";
import { SUMI_E_SEMANTIC_TOKENS } from "../../../../theme/sumi-e";
import { colors } from "../../../../theme/colors";

/**
 * Independent Sumi-e Parchment theme mod for the Platformer.
 * Uses canonical Art Bible semantic tokens without modifying `classic`.
 *
 * The `tokens` field provides a Sumi-e-aligned fallback palette (same shape as
 * `DEFAULT_ECHO_PALETTE`) so the theme never leaks Echo Runner neon aesthetics.
 * All onboarding HUD colors resolve via `SUMI_E_SEMANTIC_TOKENS` through
 * `resolveOnboardingHudTokens()`.
 */
export const SUMI_E_PALETTE = {
  restorationCyan: SUMI_E_SEMANTIC_TOKENS.player.trail,
  restorationCyanGlow: hexToRgba(SUMI_E_SEMANTIC_TOKENS.player.trail, 0.4),
  restorationCyanFade: hexToRgba(SUMI_E_SEMANTIC_TOKENS.player.trail, 0.08),
  restorationGold: SUMI_E_SEMANTIC_TOKENS.reward.primary,
  restorationGoldGlow: hexToRgba(SUMI_E_SEMANTIC_TOKENS.reward.primary, 0.5),
  restorationWhite: colors.white,
  corruptionCrimson: SUMI_E_SEMANTIC_TOKENS.ui.seal,
  corruptionCrimsonGlow: hexToRgba(SUMI_E_SEMANTIC_TOKENS.ui.seal, 0.4),
  corruptionAmber: SUMI_E_SEMANTIC_TOKENS.reward.primary,
  corruptionPurple: SUMI_E_SEMANTIC_TOKENS.landscape.mountain,
  corruptionPurpleGlow: hexToRgba(SUMI_E_SEMANTIC_TOKENS.landscape.mountain, 0.4),
  archiveVoidDark: colors.surface,
  archiveSlate: SUMI_E_SEMANTIC_TOKENS.text.secondary,
  archiveBorderDark: SUMI_E_SEMANTIC_TOKENS.text.primary,
  archiveBorderLight: SUMI_E_SEMANTIC_TOKENS.landscape.mist,
  archiveGridLine: hexToRgba(SUMI_E_SEMANTIC_TOKENS.text.primary, 0.05),
  archiveGridLineSecondary: hexToRgba(SUMI_E_SEMANTIC_TOKENS.text.secondary, 0.03),
  archiveDataStream: hexToRgba(SUMI_E_SEMANTIC_TOKENS.player.trail, 0.06),
  archiveNodeActive: SUMI_E_SEMANTIC_TOKENS.player.trail,
  archiveNodeInactive: SUMI_E_SEMANTIC_TOKENS.text.secondary,
  watcher: SUMI_E_SEMANTIC_TOKENS.player.trail,
  shadowColor: hexToRgba(SUMI_E_SEMANTIC_TOKENS.text.primary, 0.4)
} as const;

/**
 * Sumi-e Parchment theme mod for the Platformer.
 * Uses canonical Art Bible semantic tokens without modifying `classic`.
 */
export const sumiETheme: PlatformerThemeModule = {
  id: "sumi-e",
  displayName: "Sumi-e Parchment",
  tokens: SUMI_E_PALETTE as unknown as typeof DEFAULT_ECHO_PALETTE,
  hud: {
    panelBackground: SUMI_E_SEMANTIC_TOKENS.surface.paper,
    panelBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    panelText: SUMI_E_SEMANTIC_TOKENS.text.primary,
    panelMutedText: SUMI_E_SEMANTIC_TOKENS.text.secondary,
    progressTrack: SUMI_E_SEMANTIC_TOKENS.landscape.mist,
    progressFill: SUMI_E_SEMANTIC_TOKENS.text.secondary,
    skipBackground: SUMI_E_SEMANTIC_TOKENS.surface.paper,
    skipBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
    skipText: SUMI_E_SEMANTIC_TOKENS.text.primary,
    accentPrimary: SUMI_E_SEMANTIC_TOKENS.text.secondary,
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
