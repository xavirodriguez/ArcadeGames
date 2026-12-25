/**
 * Pure AppState pause/resume state machine used by `useGame`.
 *
 * Kept free of React Native / Expo imports so it can be unit-tested in Node
 * without pulling native modules, matching `useGameAudioOwnership.ts`.
 * This module is intentionally not re-exported from the package index.
 */

/** Minimal pause/resume surface needed by {@link createAppStatePauseHandler}. */
export interface AppStatePauseTarget {
  isPausedState(): boolean;
  pause(): void;
  resume(): void;
}

/**
 * Coordinates automatic game pause/resume across React Native `AppState` transitions
 * without overriding a pause triggered manually by the player.
 */
export function createAppStatePauseHandler(game: AppStatePauseTarget): {
  handleStateChange: (nextAppState: string) => void;
  dispose: () => void;
} {
  let autoPausedByAppState = false;

  return {
    handleStateChange(nextAppState: string): void {
      if (nextAppState === "background" || nextAppState === "inactive") {
        if (!game.isPausedState()) {
          autoPausedByAppState = true;
          game.pause();
        }
      } else if (nextAppState === "active") {
        if (autoPausedByAppState) {
          autoPausedByAppState = false;
          if (game.isPausedState()) {
            game.resume();
          }
        }
      }
    },
    dispose(): void {
      autoPausedByAppState = false;
    },
  };
}
