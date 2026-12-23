import { createMockCanvasContext } from "../../../shared/testing/mockCanvasContext";
import { StreetsGame } from "../../StreetsGame";
import { getStreetStage } from "../../streetsStages";
import { findPlayerEntity } from "../../systems/StreetsSpawnUtils";
import { STREETS_INPUT_BITS } from "../../types/StreetsTypes";
import { renderStreetWorld } from "../StreetDrawers";

describe("StreetDrawers renderStreetWorld (ST-036 AC-01, AC-02, AC-04, AC-05)", () => {
  it("renders stages 1, 5, and 10 without mutating simulation state and within draw-call budget", async () => {
    for (const startStage of [1, 5, 10]) {
      const game = new StreetsGame({
        seed: 1992,
        headless: true,
        gameOptions: { startStage },
      });
      await game.init();
      game.start();
      for (let t = 0; t < 15; t++) {
        game.step({ t, b: STREETS_INPUT_BITS.RIGHT | (t === 10 ? STREETS_INPUT_BITS.ATTACK : 0) });
      }

      const hashBefore = game.hash();
      const meta = game.world.getSingleton("MetaState")!;
      const ss = game.world.getSingleton("StreetState")!;
      const playerId = findPlayerEntity(game.world)!;
      const stage = getStreetStage(ss.stageIndex);

      const { ctx, calls } = createMockCanvasContext();
      renderStreetWorld(ctx, game.world, meta, ss, playerId, true, stage);

      expect(calls.length).toBeGreaterThan(40);
      expect(calls.length).toBeLessThan(3500);
      expect(calls).toContain("fillRect");
      expect(calls).toContain("fill");
      expect(game.hash()).toBe(hashBefore);
    }
  });
});
