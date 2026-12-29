import type { AppLifecycleAdapter } from "./AppLifecycle";
import type { HapticsAdapter, SemanticHapticCue } from "./HapticsAdapter";

/**
 * Default Web Vibration API pulse durations/patterns (milliseconds) per semantic cue.
 * @public
 */
export const DEFAULT_WEB_HAPTIC_PATTERNS: Readonly<Record<SemanticHapticCue, number | number[]>> = {
  tap: 8,
  ui_select: 6,
  pickup: 12,
  fire_light: 10,
  fire_heavy: 22,
  graze: 6,
  boost: [14, 18, 22],
  turbo: [14, 18, 22],
  impact_light: 12,
  impact_medium: 24,
  impact_heavy: 40,
  victory: [18, 30, 18, 30, 36],
  warning: [24, 24, 24],
};

interface DocumentLike {
  visibilityState?: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface WindowLike {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  matchMedia?(query: string): { matches: boolean };
}

interface NavigatorLike {
  vibrate?(pattern: number | number[]): boolean;
}

/**
 * Options allowing custom DOM globals for SSR or unit tests.
 * @public
 */
export interface WebAppLifecycleOptions {
  readonly document?: DocumentLike | null;
  readonly window?: WindowLike | null;
}

/**
 * Creates a Web {@link AppLifecycleAdapter} backed by `visibilitychange`, `blur`/`focus`,
 * and `prefers-reduced-motion` media query. Safe in SSR / headless Node environments.
 * @public
 */
export function createWebAppLifecycleAdapter(
  options: WebAppLifecycleOptions = {}
): AppLifecycleAdapter {
  const doc: DocumentLike | null =
    options.document !== undefined
      ? options.document
      : typeof globalThis !== "undefined" && "document" in globalThis
        ? ((globalThis as { document?: DocumentLike }).document ?? null)
        : null;

  const win: WindowLike | null =
    options.window !== undefined
      ? options.window
      : typeof globalThis !== "undefined" && "window" in globalThis
        ? ((globalThis as { window?: WindowLike }).window ?? null)
        : null;

  const bgListeners = new Set<() => void>();
  const fgListeners = new Set<() => void>();
  let isInBackground = false;

  const notifyBackground = () => {
    if (isInBackground) return;
    isInBackground = true;
    bgListeners.forEach((fn) => fn());
  };

  const notifyForeground = () => {
    if (!isInBackground) return;
    isInBackground = false;
    fgListeners.forEach((fn) => fn());
  };

  const handleVisibilityChange = () => {
    if (doc?.visibilityState === "hidden") {
      notifyBackground();
    } else if (doc?.visibilityState === "visible") {
      notifyForeground();
    }
  };

  const handleBlur = () => notifyBackground();
  const handleFocus = () => {
    if (!doc || doc.visibilityState !== "hidden") {
      notifyForeground();
    }
  };

  doc?.addEventListener("visibilitychange", handleVisibilityChange);
  win?.addEventListener("blur", handleBlur);
  win?.addEventListener("focus", handleFocus);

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
      try {
        return win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
      } catch {
        return false;
      }
    },
    dispose(): void {
      doc?.removeEventListener("visibilitychange", handleVisibilityChange);
      win?.removeEventListener("blur", handleBlur);
      win?.removeEventListener("focus", handleFocus);
      bgListeners.clear();
      fgListeners.clear();
    },
  };
}

/**
 * Options for {@link createWebHapticsAdapter}.
 * @public
 */
export interface WebHapticsAdapterOptions {
  readonly navigator?: NavigatorLike | null;
  readonly patterns?: Partial<Record<SemanticHapticCue, number | number[]>>;
  readonly enabled?: boolean;
}

/**
 * Creates a Web {@link HapticsAdapter} backed by `navigator.vibrate`.
 * Safe no-op on desktop browsers and SSR/headless Node environments.
 * @public
 */
export function createWebHapticsAdapter(
  options: WebHapticsAdapterOptions = {}
): HapticsAdapter {
  const nav: NavigatorLike | null =
    options.navigator !== undefined
      ? options.navigator
      : typeof globalThis !== "undefined" && "navigator" in globalThis
        ? ((globalThis as { navigator?: NavigatorLike }).navigator ?? null)
        : null;

  const patterns = { ...DEFAULT_WEB_HAPTIC_PATTERNS, ...options.patterns };
  let enabled = options.enabled ?? true;

  const supported = typeof nav?.vibrate === "function";

  return {
    trigger(cue: SemanticHapticCue): void {
      if (!enabled || !supported) return;
      try {
        nav!.vibrate!(patterns[cue]);
      } catch {
        // Ignore browser autoplay/user-gesture vibration rejections.
      }
    },
    setEnabled(nextEnabled: boolean): void {
      enabled = nextEnabled;
    },
    isSupported(): boolean {
      return supported;
    },
  };
}
