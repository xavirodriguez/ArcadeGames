import type { GameLoop } from "@arcadekernel/core";

/**
 * A world supplied either as a value or as a lazy getter. ST-012:
 * `BaseGame.restart()` swaps the World instance, so render-loop consumers
 * must receive a getter (`() => game.getWorld()`) and resolve it per frame;
 * a captured value keeps rendering the torn-down world after a restart.
 */
export type WorldProp<TWorld> = TWorld | (() => TWorld);

/** Resolves a {@link WorldProp} value-or-getter to the current world. */
export function resolveWorldProp<TWorld>(world: WorldProp<TWorld>): TWorld {
  return typeof world === "function" ? (world as () => TWorld)() : world;
}

/** Shared contract for adapters that turn ECS render ticks into backend frames. */
export function subscribeRenderFrames<TWorld>(
  gameLoop: Pick<GameLoop, "subscribeRender">,
  getWorld: () => TWorld,
  renderFrame: (world: TWorld, alpha: number) => void
): () => void {
  return gameLoop.subscribeRender((alpha) => {
    renderFrame(getWorld(), alpha);
  });
}
