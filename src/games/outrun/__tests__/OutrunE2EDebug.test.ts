import { createOutrunE2EDebugApi, type OutrunE2EDebugGame } from "../debug/OutrunE2EDebug";
import type { RaceStateComponent } from "../types/OutrunTypes";

/**
 * ST-012 (AC-03): the debug API must resolve the game's current world per
 * call. Capturing `game.getWorld()` once at creation meant that after
 * `BaseGame.restart()` swapped the instance, E2E controls read/wrote the
 * torn-down world.
 */
describe("ST-012 createOutrunE2EDebugApi world resolution", () => {
  function raceState(playerZ: number): RaceStateComponent {
    return {
      type: "RaceState",
      playerZ,
      playerX: 0,
      speed: 0,
      lapTime: 0,
      isGameOver: false,
      position: 1,
      currentSegment: 0,
    };
  }

  it("getState and setters follow the world swap after restart", () => {
    const before = raceState(111);
    const after = raceState(222);
    let currentState = before;

    const game: OutrunE2EDebugGame = {
      getWorld: () => ({
        getSingleton: () => currentState,
        mutateSingleton: (_type, mutate) => {
          mutate(currentState);
        },
        getResource: () => undefined,
      }),
      getSeed: () => 7,
      pause: () => {},
      resume: () => {},
      isPausedState: () => false,
    };

    const api = createOutrunE2EDebugApi(game, { setSeed: () => {} });
    expect(api.getState().playerZ).toBe(111);

    currentState = after; // BaseGame.restart() swap
    expect(api.getState().playerZ).toBe(222);

    api.setPlayerZ(999);
    expect(after.playerZ).toBe(999);
    expect(before.playerZ).toBe(111);
  });
});
