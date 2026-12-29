/**
 * Platform-agnostic application lifecycle contract for pausing simulation,
 * clearing held inputs on background, and honoring reduced-motion preferences.
 * @public
 */
export interface AppLifecycleAdapter {
  /** Subscribes to transitions into background / hidden / unfocused state. */
  onBackground(listener: () => void): () => void;
  /** Subscribes to transitions back into foreground / active / visible state. */
  onForeground(listener: () => void): () => void;
  /** Returns whether the user/platform requests reduced motion. */
  prefersReducedMotion(): boolean;
  /** Optionally releases underlying platform event listeners. */
  dispose?(): void;
}

/**
 * Minimal pause/resume surface for binding an {@link AppLifecycleAdapter}
 * to a `GameLoop` or game runtime without importing concrete loop internals.
 * @public
 */
export interface LifecyclePauseTarget {
  pause(): void;
  resume(): void;
  /** Optional hook to avoid overriding a pause triggered manually by the player. */
  isPaused?(): boolean;
}

/**
 * Options for {@link bindLifecycleToLoop}.
 * @public
 */
export interface BindLifecycleOptions {
  /**
   * Automatically resume on foreground only when this binding caused the pause
   * (defaults to `true`).
   */
  readonly autoResume?: boolean;
  /**
   * Callback invoked on background transition (e.g. `() => touchState.reset()`)
   * to prevent stuck directional/button inputs after app switches.
   */
  readonly onResetInput?: () => void;
}

/**
 * Connects an {@link AppLifecycleAdapter} to a {@link LifecyclePauseTarget} so
 * backgrounding auto-pauses and clears held input without clobbering manual pauses.
 * @public
 */
export function bindLifecycleToLoop(
  lifecycle: AppLifecycleAdapter,
  target: LifecyclePauseTarget,
  options: BindLifecycleOptions = {}
): () => void {
  const autoResume = options.autoResume ?? true;
  let pausedByLifecycle = false;

  const offBackground = lifecycle.onBackground(() => {
    options.onResetInput?.();
    const alreadyPaused = target.isPaused ? target.isPaused() : false;
    if (!alreadyPaused) {
      pausedByLifecycle = true;
      target.pause();
    }
  });

  const offForeground = lifecycle.onForeground(() => {
    if (!autoResume || !pausedByLifecycle) return;
    pausedByLifecycle = false;
    const stillPaused = target.isPaused ? target.isPaused() : true;
    if (stillPaused) {
      target.resume();
    }
  });

  return () => {
    pausedByLifecycle = false;
    offBackground();
    offForeground();
  };
}
