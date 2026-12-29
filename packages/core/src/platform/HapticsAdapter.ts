import type { IHapticDevice } from "../audio/IHapticDevice";

/**
 * Semantic gameplay haptic feedback cues shared across Web and React Native.
 * @public
 */
export type SemanticHapticCue =
  | "tap"
  | "ui_select"
  | "pickup"
  | "fire_light"
  | "fire_heavy"
  | "graze"
  | "boost"
  | "turbo"
  | "impact_light"
  | "impact_medium"
  | "impact_heavy"
  | "victory"
  | "warning";

/**
 * Platform-agnostic semantic haptics contract.
 * @public
 */
export interface HapticsAdapter {
  /** Triggers a semantic haptic cue (no-op when disabled or unsupported). */
  trigger(cue: SemanticHapticCue): void;
  /** Enables or disables haptic feedback at runtime. */
  setEnabled?(enabled: boolean): void;
  /** Reports whether haptic hardware/API is available in the current runtime. */
  isSupported(): boolean;
}

/**
 * Default mapping from {@link SemanticHapticCue} to legacy {@link IHapticDevice} pattern strings.
 * @public
 */
export const DEFAULT_HAPTIC_DEVICE_PATTERNS: Readonly<Record<SemanticHapticCue, string>> = {
  tap: "light",
  ui_select: "light",
  pickup: "light",
  fire_light: "light",
  fire_heavy: "medium",
  graze: "light",
  boost: "medium",
  turbo: "medium",
  impact_light: "light",
  impact_medium: "medium",
  impact_heavy: "heavy",
  victory: "success",
  warning: "warning",
};

/**
 * Adapts an existing {@link IHapticDevice} to the semantic {@link HapticsAdapter} contract.
 * @public
 */
export function createHapticsAdapterFromDevice(
  device: IHapticDevice,
  enabledInitially = true
): HapticsAdapter {
  let enabled = enabledInitially;
  return {
    trigger(cue: SemanticHapticCue): void {
      if (!enabled) return;
      device.vibrate(DEFAULT_HAPTIC_DEVICE_PATTERNS[cue]);
    },
    setEnabled(nextEnabled: boolean): void {
      enabled = nextEnabled;
    },
    isSupported(): boolean {
      return true;
    },
  };
}

/**
 * Safe no-op {@link HapticsAdapter} for headless servers, desktop browsers, and tests.
 * @public
 */
export class NullHapticsAdapter implements HapticsAdapter {
  public trigger(_cue: SemanticHapticCue): void {}
  public setEnabled(_enabled: boolean): void {}
  public isSupported(): boolean {
    return false;
  }
}
