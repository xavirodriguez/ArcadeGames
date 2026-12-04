import { Platform } from "react-native";

let HapticsModule: typeof import("expo-haptics") | null = null;
if (Platform.OS !== "web") {
  try {
    HapticsModule = require("expo-haptics");
  } catch (_e) {
    // Optional native module fallback for web/jest
  }
}

/**
 * Trigger a light impact haptic feedback (e.g. standard shot, light tap).
 * Web: vibrates for 15ms pattern
 */
export function hapticImpactLight(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([15]);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.impactAsync(HapticsModule.ImpactFeedbackStyle.Light);
  } catch (_e) {}
}

/**
 * Trigger a medium impact haptic feedback (e.g. melee attack, jump, weapon fire).
 * Web: vibrates for 30ms pattern
 */
export function hapticImpactMedium(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([30]);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.impactAsync(HapticsModule.ImpactFeedbackStyle.Medium);
  } catch (_e) {}
}

/**
 * Trigger a heavy impact haptic feedback (e.g. collision, boost, explosion).
 * Web: vibrates for 50ms pattern
 */
export function hapticImpactHeavy(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([50]);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.impactAsync(HapticsModule.ImpactFeedbackStyle.Heavy);
  } catch (_e) {}
}

/**
 * Trigger a light impact haptic feedback when shooting.
 */
export function hapticShoot(): void {
  hapticImpactLight();
}

/**
 * Trigger a warning notification haptic feedback when taking damage.
 * Web: double short vibration pattern
 */
export function hapticDamage(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([20, 50, 20]);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.notificationAsync(HapticsModule.NotificationFeedbackType.Warning);
  } catch (_e) {}
}

/**
 * Trigger an error notification haptic feedback when the player dies.
 * Web: long vibration
 */
export function hapticDeath(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([100, 50, 100]);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.notificationAsync(HapticsModule.NotificationFeedbackType.Error);
  } catch (_e) {}
}

/**
 * Trigger a heavy impact haptic feedback for hyperspace.
 * Web: long vibration
 */
export function hapticHyperspace(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([80]);
    }
    return;
  }
  hapticImpactHeavy();
}

/**
 * Trigger continuous low-intensity feedback for thrust.
 * Web: no continuous support (battery)
 */
export function hapticThrust(active: boolean): void {
  if (Platform.OS === "web") return;
  if (!HapticsModule) return;
  if (active) {
    try {
      HapticsModule.impactAsync(HapticsModule.ImpactFeedbackStyle.Light);
    } catch (_e) {}
  }
}

/**
 * Trigger a light selection haptic feedback for UI interactions.
 */
export function hapticSelection(): void {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(10);
    }
    return;
  }
  if (!HapticsModule) return;
  try {
    HapticsModule.selectionAsync();
  } catch (_e) {}
}
