import { World } from "@arcadekernel/core";
import { createFroggerE2EDebugApi, type FroggerE2EDebugGame } from "../debug/FroggerE2EDebug";
import type { FroggerComponentRegistry } from "../types/FroggerTypes";

/**
 * ST-012 (AC-03): the debug API must resolve the game's current world per
 * call. Capturing `game.getWorld()` once at creation meant that after
 * `BaseGame.restart()` swapped the instance, E2E controls read/wrote the
 * torn-down world.
 */
describe("ST-012 createFroggerE2EDebugApi world resolution", () => {
  function worldWithScore(score: number): World<FroggerComponentRegistry> {
    const world = new World<FroggerComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "FroggerState",
      level: 1,
      score,
      lives: 3,
      isGameOver: false,
      isWin: false,
      occupiedLilyPads: 0,
      totalLilyPads: 0,
      respawnTimer: 0,
      timeRemaining: 0,
      trafficSpeedScale: 1,
      riverSpeedScale: 1,
      extraLivesAwarded: 0,
    });
    return world;
  }

  it("getState follows the world swap after restart", () => {
    let current = worldWithScore(100);
    const game: FroggerE2EDebugGame = {
      getWorld: () => current,
      getSeed: () => 42,
      pause: () => {},
      resume: () => {},
      isPausedState: () => false,
    };

    const api = createFroggerE2EDebugApi(game, { setSeed: () => {} });
    expect(api.getState().score).toBe(100);

    current = worldWithScore(250); // BaseGame.restart() swap
    expect(api.getState().score).toBe(250);
  });
});
