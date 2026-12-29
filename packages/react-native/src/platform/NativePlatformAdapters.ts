import type {
  AppLifecycleAdapter,
  AsyncKeyValueStorageAdapter,
  HapticsAdapter,
  SemanticHapticCue,
} from "@arcadekernel/core";

/**
 * Minimal subset of React Native `AsyncStorage` (or compatible native KV module).
 * Kept structural so `@arcadekernel/react-native` does not impose a hard dependency.
 * @public
 */
export interface AsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Adapts an `AsyncStorage`-compatible backend into an {@link AsyncKeyValueStorageAdapter}.
 * @public
 */
export function createAsyncStorageAdapter(
  storage: AsyncStorageLike
): AsyncKeyValueStorageAdapter {
  return {
    kind: "async",
    getItem(key: string): Promise<string | null> {
      return storage.getItem(key);
    },
    setItem(key: string, value: string): Promise<void> {
      return storage.setItem(key, value);
    },
    removeItem(key: string): Promise<void> {
      return storage.removeItem(key);
    },
  };
}

/** Minimal subscription handle returned by React Native `addEventListener`. */
export interface NativeEventSubscription {
  remove(): void;
}

/** Minimal subset of React Native `AppState`. */
export interface AppStateLike {
  readonly currentState?: string;
  addEventListener(
    type: "change",
    listener: (nextState: string) => void
  ): NativeEventSubscription;
}

/** Minimal subset of React Native `AccessibilityInfo`. */
export interface AccessibilityInfoLike {
  isReduceMotionEnabled(): Promise<boolean>;
  addEventListener?(
    eventName: "reduceMotionChanged",
    listener: (enabled: boolean) => void
  ): NativeEventSubscription;
}

/**
 * Options for {@link createNativeAppLifecycleAdapter}.
 * @public
 */
export interface NativeAppLifecycleOptions {
  readonly appState: AppStateLike;
  readonly accessibilityInfo?: AccessibilityInfoLike;
  /** Optional initial value until `isReduceMotionEnabled()` resolves. */
  readonly initialReducedMotion?: boolean;
}

/**
 * Creates an {@link AppLifecycleAdapter} backed by React Native `AppState` and
 * optional `AccessibilityInfo` reduced-motion tracking.
 * @public
 */
export function createNativeAppLifecycleAdapter(
  options: NativeAppLifecycleOptions
): AppLifecycleAdapter {
  const { appState, accessibilityInfo } = options;
  const bgListeners = new Set<() => void>();
  const fgListeners = new Set<() => void>();
  let reducedMotion = options.initialReducedMotion ?? false;
  let isInBackground =
    appState.currentState === "background" || appState.currentState === "inactive";
  let disposed = false;

  const appStateSub = appState.addEventListener("change", (nextState: string) => {
    if (nextState === "background" || nextState === "inactive") {
      if (!isInBackground) {
        isInBackground = true;
        bgListeners.forEach((fn) => fn());
      }
    } else if (nextState === "active") {
      if (isInBackground) {
        isInBackground = false;
        fgListeners.forEach((fn) => fn());
      }
    }
  });

  if (accessibilityInfo) {
    accessibilityInfo
      .isReduceMotionEnabled()
      .then((enabled) => {
        if (!disposed) reducedMotion = enabled;
      })
      .catch(() => {
        // Keep last known reduced-motion state if query fails.
      });
  }

  const reduceMotionSub = accessibilityInfo?.addEventListener?.(
    "reduceMotionChanged",
    (enabled: boolean) => {
      reducedMotion = enabled;
    }
  );

  return {
    onBackground(listener: () => void): () => void {
      bgListeners.add(listener);
      return () => bgListeners.delete(listener);
    },
    onForeground(listener: () => void): () => void {
      fgListeners.add(listener);
      return () => fgListeners.delete(listener);
    },
    prefersReducedMotion(): boolean {
      return reducedMotion;
    },
    dispose(): void {
      disposed = true;
      appStateSub.remove();
      reduceMotionSub?.remove();
      bgListeners.clear();
      fgListeners.clear();
    },
  };
}

/**
 * Minimal structural subset of `expo-haptics` so consumers can pass the module
 * directly without forcing `expo-haptics` as a mandatory peer dependency.
 * @public
 */
export interface ExpoHapticsLike {
  ImpactFeedbackStyle?: {
    Light: string;
    Medium: string;
    Heavy: string;
  };
  NotificationFeedbackType?: {
    Success: string;
    Warning: string;
    Error: string;
  };
  selectionAsync?(): Promise<void>;
  impactAsync?(style?: unknown): Promise<void>;
  notificationAsync?(type?: unknown): Promise<void>;
}

/**
 * Creates a {@link HapticsAdapter} backed by an `expo-haptics`-compatible driver.
 * @public
 */
export function createNativeHapticsAdapter(
  haptics: ExpoHapticsLike | null | undefined,
  enabledInitially = true
): HapticsAdapter {
  let enabled = enabledInitially;
  const supported = Boolean(
    haptics &&
      (typeof haptics.impactAsync === "function" ||
        typeof haptics.notificationAsync === "function" ||
        typeof haptics.selectionAsync === "function")
  );

  return {
    trigger(cue: SemanticHapticCue): void {
      if (!enabled || !supported || !haptics) return;
      const impact = haptics.ImpactFeedbackStyle;
      const notify = haptics.NotificationFeedbackType;
      let task: Promise<void> | undefined;

      switch (cue) {
        case "tap":
        case "ui_select":
          task = haptics.selectionAsync?.();
          break;
        case "pickup":
        case "fire_light":
        case "graze":
        case "impact_light":
          task = haptics.impactAsync?.(impact?.Light ?? "light");
          break;
        case "fire_heavy":
        case "boost":
        case "turbo":
        case "impact_medium":
          task = haptics.impactAsync?.(impact?.Medium ?? "medium");
          break;
        case "impact_heavy":
          task = haptics.impactAsync?.(impact?.Heavy ?? "heavy");
          break;
        case "victory":
          task = haptics.notificationAsync?.(notify?.Success ?? "success");
          break;
        case "warning":
          task = haptics.notificationAsync?.(notify?.Warning ?? "warning");
          break;
      }

      task?.catch(() => {
        // Ignore transient native haptic hardware errors.
      });
    },
    setEnabled(nextEnabled: boolean): void {
      enabled = nextEnabled;
    },
    isSupported(): boolean {
      return supported;
    },
  };
}
