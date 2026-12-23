import { createMockCanvasContext } from "../../../shared/testing/mockCanvasContext";
import { ShogunGame } from "../../ShogunGame";
import { SHOGUN_BIOMES, SHOGUN_SEG_LENGTH, buildShogunTrack } from "../../shogunRules";
import { SHOGUN_INPUT_BITS } from "../../types/ShogunTypes";
import { renderShogunWorld } from "../ShogunDrawers";

describe("ShogunDrawers renderShogunWorld (ST-035 AC-01, AC-04, AC-05)", () => {
  it("renders all 4 biomes without mutating simulation state within deterministic draw-call budget", async () => {
    const track = buildShogunTrack();
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();
    game.start();
    for (let t = 0; t < 20; t++) {
      game.step({ t, b: SHOGUN_INPUT_BITS.ACCELERATE });
    }

    const hashBefore = game.hash();
    const meta = game.world.getSingleton("MetaState")!;
    const shogun = game.world.getSingleton("ShogunState")!;

    // Warm up JIT / cache paths before measuring
    const warmup = createMockCanvasContext();
    renderShogunWorld(warmup.ctx, game.world, meta, shogun, track, true, 1);

    for (const biome of SHOGUN_BIOMES) {
      const { ctx, calls } = createMockCanvasContext();
      const testShogun = { ...shogun, playerZ: biome.startSeg * SHOGUN_SEG_LENGTH + 100 };
      renderShogunWorld(ctx, game.world, meta, testShogun, track, true, 1);

      expect(calls.length).toBeGreaterThan(50);
      expect(calls.length).toBeLessThan(3500);
      expect(calls).toContain("fillRect");
      expect(calls).toContain("fill");
    }

    expect(game.hash()).toBe(hashBefore);
  });
});
