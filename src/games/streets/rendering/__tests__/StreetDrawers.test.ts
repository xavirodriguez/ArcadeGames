import { StreetsGame } from "../../StreetsGame";
import { getStreetStage } from "../../streetsStages";
import { findPlayerEntity } from "../../systems/StreetsSpawnUtils";
import { STREETS_INPUT_BITS } from "../../types/StreetsTypes";
import { renderStreetWorld } from "../StreetDrawers";

function createMockCanvasContext() {
  const calls: string[] = [];
  const ctx = {
    save: () => calls.push("save"),
    restore: () => calls.push("restore"),
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    clip: () => {},
    fill: () => calls.push("fill"),
    stroke: () => calls.push("stroke"),
    fillRect: () => calls.push("fillRect"),
    strokeRect: () => calls.push("strokeRect"),
    clearRect: () => {},
    fillText: () => calls.push("fillText"),
    strokeText: () => {},
    drawImage: () => calls.push("drawImage"),
    setLineDash: () => {},
    measureText: (t: string) => ({ width: t.length * 7 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    set fillStyle(_v: unknown) {},
    set strokeStyle(_v: unknown) {},
    set lineWidth(_v: number) {},
    set lineCap(_v: string) {},
    set lineJoin(_v: string) {},
    set globalAlpha(_v: number) {},
    set font(_v: string) {},
    set textAlign(_v: string) {},
    set textBaseline(_v: string) {},
    set shadowColor(_v: string) {},
    set shadowBlur(_v: number) {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe("StreetDrawers renderStreetWorld (ST-036 AC-01, AC-02, AC-04, AC-05)", () => {
  it("renders stages 1, 5, and 10 without mutating simulation state and meets frame budget", async () => {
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
      const t0 = performance.now();
      renderStreetWorld(ctx, game.world, meta, ss, playerId, true, stage);
      const elapsedMs = performance.now() - t0;

      expect(calls.length).toBeGreaterThan(40);
      expect(calls).toContain("fillRect");
      expect(calls).toContain("fill");
      expect(elapsedMs).toBeLessThan(50);
      expect(game.hash()).toBe(hashBefore);
    }
  });
});
