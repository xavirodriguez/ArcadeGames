/**
 * Pure navigation decision helpers for single-game standalone builds
 * (`EXPO_PUBLIC_GAME_ID` active).
 *
 * Kept outside `src/app/` so Expo Router does not treat this module as a route,
 * and free of `registry.generated` imports so future Metro route pruning does
 * not pull all 19 game screens into a single-game bundle.
 */

export type StandaloneHardwareBackAction =
  | "allow-system-exit"
  | "pause-game"
  | "exit-to-title"
  | "delegate-router";

export interface StandaloneBackContext {
  isSingleGame: boolean;
  started: boolean;
  isReady: boolean;
  isPaused: boolean;
  isGameOver: boolean;
}

/**
 * Returns `true` when Metro inlined a non-empty `EXPO_PUBLIC_GAME_ID`.
 */
export function isStandaloneGameBuild(): boolean {
  const raw = process.env.EXPO_PUBLIC_GAME_ID;
  return typeof raw === "string" && raw.trim().length > 0;
}

/**
 * Returns whether the title screen should show the button that returns to
 * the multi-game Arcade Hub.
 */
export function shouldShowArcadeMenuButton(isSingleGame: boolean): boolean {
  return !isSingleGame;
}

/**
 * Resolves how an Android hardware Back press should behave on a game screen.
 */
export function resolveStandaloneHardwareBackAction(
  ctx: StandaloneBackContext
): StandaloneHardwareBackAction {
  if (!ctx.isSingleGame) {
    return "delegate-router";
  }
  if (!ctx.started) {
    return "allow-system-exit";
  }
  if (ctx.isReady && !ctx.isPaused && !ctx.isGameOver) {
    return "pause-game";
  }
  return "exit-to-title";
}
