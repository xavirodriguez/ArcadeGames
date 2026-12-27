import { useEffect } from "react";
import type { TouchInputState, World } from "@arcadekernel/core";

/**
 * ST-012 — registers the screen-owned `TouchInputState` on the game's current
 * `World`.
 *
 * `BaseGame.restart()` swaps the World instance. The previous inline pattern
 * (`useEffect(() => { game.getWorld().setResource("TouchInputState", …) }, [game])`)
 * ran only once — `game` identity never changes — so after a restart the new
 * world never received the resource and touch input silently died (input
 * systems tolerate a missing `TouchInputState`). Deriving `world` during
 * render and depending on its identity re-runs the registration exactly when
 * the world is swapped.
 */
export function syncTouchInputStateResource(
  getWorld: () => World<any> | null | undefined,
  touchState: TouchInputState | null,
): boolean {
  const world = getWorld();
  if (!world || !touchState) {
    return false;
  }
  world.setResource("TouchInputState", touchState);
  return true;
}

export function useTouchInputStateResource(
  game: { getWorld(): World<any> } | null | undefined,
  touchStateRef: { readonly current: TouchInputState | null },
): void {
  const world = game?.getWorld();
  useEffect(() => {
    syncTouchInputStateResource(() => world, touchStateRef.current);
  }, [world, touchStateRef]);
}
