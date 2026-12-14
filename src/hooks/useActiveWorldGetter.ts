import { useCallback } from "react";

/**
 * ST-012 — memoized lazy World getter for renderer props.
 *
 * `BaseGame.restart()` swaps the World instance, so render-loop consumers
 * must not capture `game.getWorld()` by value: pass this getter as
 * `world={getActiveWorld}` and the renderer resolves the current world on
 * every frame. The callback identity is stable while `game` is, so renderer
 * effects subscribe once. Mirrors the canonical Hit & Run screen pattern.
 */
export function useActiveWorldGetter<TWorld>(
  game: { getWorld(): TWorld } | null | undefined,
  screenTag: string,
): () => TWorld {
  return useCallback(() => {
    if (!game) {
      throw new Error(`${screenTag} Attempted to render before game initialized.`);
    }
    return game.getWorld();
  }, [game, screenTag]);
}
