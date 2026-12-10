import type {
  PlatformerOnboardingHudTokens,
  PlatformerThemeModule
} from "../../games/platformer/mods/types";
import type { OnboardingHintKind } from "../../games/platformer/systems/OnboardingSegmentSystem";
import { colors, semanticColors } from "../../theme/colors";
import { SUMI_E_SEMANTIC_TOKENS } from "../../theme/sumi-e";

export type OnboardingInputMethod = "touch" | "keyboard" | "gamepad";
export type OnboardingModalState = "none" | "pause" | "skip";

export interface OnboardingControlLabels {
  readonly move: string;
  readonly jump: string;
  readonly dash: string;
  readonly slide: string;
  readonly spaceKey?: string;
}

export interface OnboardingControlItem {
  readonly id: string;
  readonly glyph: string;
  readonly label: string;
  readonly isPulsing: boolean;
}

export const HIGH_CONTRAST_ONBOARDING_HUD_TOKENS: PlatformerOnboardingHudTokens = {
  panelBackground: colors.white,
  panelBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
  panelText: SUMI_E_SEMANTIC_TOKENS.text.primary,
  panelMutedText: SUMI_E_SEMANTIC_TOKENS.text.primary,
  progressTrack: semanticColors.neutral[200],
  progressFill: SUMI_E_SEMANTIC_TOKENS.text.primary,
  skipBackground: colors.white,
  skipBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
  skipText: SUMI_E_SEMANTIC_TOKENS.text.primary,
  accentPrimary: SUMI_E_SEMANTIC_TOKENS.text.primary,
  accentDanger: SUMI_E_SEMANTIC_TOKENS.text.primary,
  dangerText: SUMI_E_SEMANTIC_TOKENS.text.primary,
  timingZoneFill: colors.white,
  timingZoneBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
  modalScrim: colors.overlay,
  modalSurface: colors.white,
  modalBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
  modalFrameAccent: SUMI_E_SEMANTIC_TOKENS.text.primary,
  touchSurface: colors.white,
  touchBorder: SUMI_E_SEMANTIC_TOKENS.text.primary,
  touchText: SUMI_E_SEMANTIC_TOKENS.text.primary
};

/**
 * Resolves the HUD palette strictly from the active theme mod (never hardcoding a game aesthetic),
 * or returns the >= 7:1 High-Contrast override when requested.
 */
export function resolveOnboardingHudTokens(
  theme: PlatformerThemeModule,
  highContrast = false
): PlatformerOnboardingHudTokens {
  return highContrast ? HIGH_CONTRAST_ONBOARDING_HUD_TOKENS : theme.hud;
}

/**
 * Enforces Zona 4 modal priority:
 * - If Skip modal is open, back/Esc cancels Skip modal (returns to gameplay) rather than opening Pause.
 * - If Pause modal is open, back/Esc closes Pause and resumes gameplay.
 * - During gameplay, back/Esc opens Pause.
 */
export function resolveOnboardingBackAction(
  currentModal: OnboardingModalState
): "close_skip" | "close_pause" | "open_pause" {
  if (currentModal === "skip") return "close_skip";
  if (currentModal === "pause") return "close_pause";
  return "open_pause";
}

/**
 * Maps a segment ID to the input action that should pulse when `key_pulse` hint is active.
 */
export function resolveKeyPulseTargetAction(segmentId?: string | null): string | null {
  switch (segmentId) {
    case "first_steps":
      return "move";
    case "the_gap":
    case "coyote_practice":
    case "the_wall":
    case "stomp_practice":
      return "jump";
    case "the_dash":
    case "enemies":
      return "dash";
    default:
      return null;
  }
}

/**
 * Formats only the inputs currently unlocked by `SEGMENT_INPUT_GATES[currentSegment]`
 * for the active deliberate input method, flagging the target item when `key_pulse` is active.
 */
export function formatOnboardingControlsItems(
  allowedInputs: readonly string[] | undefined,
  inputMethod: OnboardingInputMethod,
  labels: OnboardingControlLabels,
  activeHint?: { readonly type: OnboardingHintKind; readonly segmentId: string } | null
): OnboardingControlItem[] {
  const effectiveInputs =
    allowedInputs && allowedInputs.length > 0
      ? allowedInputs
      : ["moveLeft", "moveRight", "jump"];

  const pulseAction =
    activeHint?.type === "key_pulse" ? resolveKeyPulseTargetAction(activeHint.segmentId) : null;

  const items: OnboardingControlItem[] = [];
  const hasMove = effectiveInputs.includes("moveLeft") || effectiveInputs.includes("moveRight");

  if (hasMove) {
    const glyph =
      inputMethod === "gamepad"
        ? "D-Pad / L"
        : inputMethod === "touch"
          ? "◀ ▶"
          : "← →";
    items.push({
      id: "move",
      glyph,
      label: labels.move,
      isPulsing: pulseAction === "move"
    });
  }

  if (effectiveInputs.includes("jump")) {
    const spaceKey = labels.spaceKey?.trim() || "Space";
    const glyph =
      inputMethod === "gamepad"
        ? "A"
        : inputMethod === "touch"
          ? labels.jump.toUpperCase()
          : `↑ / ${spaceKey}`;
    items.push({
      id: "jump",
      glyph,
      label: labels.jump,
      isPulsing: pulseAction === "jump"
    });
  }

  if (effectiveInputs.includes("dash")) {
    const glyph =
      inputMethod === "gamepad"
        ? "X"
        : inputMethod === "touch"
          ? labels.dash.toUpperCase()
          : "Shift / K";
    items.push({
      id: "dash",
      glyph,
      label: labels.dash,
      isPulsing: pulseAction === "dash"
    });
  }

  if (effectiveInputs.includes("slide")) {
    const glyph =
      inputMethod === "gamepad"
        ? "B"
        : inputMethod === "touch"
          ? labels.slide.toUpperCase()
          : "↓ / S";
    items.push({
      id: "slide",
      glyph,
      label: labels.slide,
      isPulsing: pulseAction === "slide"
    });
  }

  return items;
}

/**
 * Determines whether a touch action button should be visible during onboarding.
 * Outside onboarding, all buttons are shown.
 */
export function isTouchControlAllowed(
  allowedInputs: readonly string[] | undefined,
  buttonName: "jump" | "dash" | "slide",
  isOnboardingActive: boolean
): boolean {
  if (!isOnboardingActive) return true;
  if (!allowedInputs || allowedInputs.length === 0) {
    return buttonName === "jump";
  }
  return allowedInputs.includes(buttonName);
}

/**
 * Formats the Zona 1 progress label with graceful null/missing mechanic fallback.
 */
export function formatOnboardingProgressLabel(
  template: string,
  segmentIndex: number | undefined,
  totalSegments: number | undefined,
  mechanicLabel: string | undefined
): string {
  const safeCurrent = Math.max(1, (segmentIndex ?? 0) + 1);
  const safeTotal = Math.max(1, totalSegments ?? 10);
  const base = template
    .replace("{current}", String(safeCurrent))
    .replace("{total}", String(safeTotal));
  const cleanMechanic = mechanicLabel?.trim();
  return cleanMechanic ? `${base} · ${cleanMechanic}` : base;
}

/**
 * Wraps modal focus index across `count` interactive buttons (used by Tab/Shift+Tab,
 * Arrow keys, and Gamepad D-pad / Left Stick).
 */
export function cycleOnboardingModalFocusIndex(
  currentIndex: number,
  delta: -1 | 1,
  count: number
): number {
  if (count <= 0) return 0;
  return (currentIndex + delta + count) % count;
}

/**
 * Formats a localized, non-raw screen reader hint announcement.
 */
export function formatOnboardingHintAnnouncement(prefix: string, hintText: string): string {
  const cleanPrefix = prefix.trim();
  const cleanText = hintText.trim();
  if (!cleanText) return cleanPrefix;
  return cleanPrefix ? `${cleanPrefix}: ${cleanText}` : cleanText;
}

/**
 * Formats an aggregated screen reader summary for the Zona 3 controls reminder.
 */
export function formatOnboardingControlsSummary(
  prefix: string,
  items: readonly OnboardingControlItem[]
): string {
  const parts = items.map((item) => `${item.label} (${item.glyph})`);
  const joined = parts.join(", ");
  const cleanPrefix = prefix.trim();
  return cleanPrefix ? `${cleanPrefix}: ${joined}` : joined;
}
