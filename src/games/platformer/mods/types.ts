import type { ThemeModuleDescriptor } from "../../shared/presentation/AestheticModules";
import { DEFAULT_ECHO_PALETTE } from "../../shared/rendering/PlatformerSharedVisualUtils";

export type PlatformerThemeId = "classic" | "sumi-e";

/**
 * Theme-driven visual tokens for the Platformer Onboarding HUD, hints, and modals.
 * Each theme mod owns its own palette so no existing aesthetic is ever overwritten.
 */
export interface PlatformerOnboardingHudTokens {
  readonly panelBackground: string;
  readonly panelBorder: string;
  readonly panelText: string;
  readonly panelMutedText: string;
  readonly progressTrack: string;
  readonly progressFill: string;
  readonly skipBackground: string;
  readonly skipBorder: string;
  readonly skipText: string;
  readonly accentPrimary: string;
  readonly accentDanger: string;
  readonly dangerText: string;
  readonly timingZoneFill: string;
  readonly timingZoneBorder: string;
  readonly modalScrim: string;
  readonly modalSurface: string;
  readonly modalBorder: string;
  readonly modalFrameAccent: string;
  readonly touchSurface: string;
  readonly touchBorder: string;
  readonly touchText: string;
}

/**
 * Presentation-only. Same shared palette defaults as Echo Runner for `classic`,
 * registered only under the platformer game — no import of echorunner/*.
 */
export interface PlatformerThemeModule extends ThemeModuleDescriptor {
  readonly id: PlatformerThemeId;
  readonly tokens: typeof DEFAULT_ECHO_PALETTE;
  readonly hud: PlatformerOnboardingHudTokens;
}
