import { ShogunGame } from "../../ShogunGame";
import { SHOGUN_BIOMES, SHOGUN_SEG_LENGTH, buildShogunTrack } from "../../shogunRules";
import { SHOGUN_INPUT_BITS } from "../../types/ShogunTypes";
import { renderShogunWorld } from "../ShogunDrawers";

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
    fillText: (_text: string) => calls.push("fillText"),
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

describe("ShogunDrawers renderShogunWorld (ST-035 AC-01, AC-04, AC-05)", () => {
  it("renders all 4 biomes without mutating simulation state and meets frame budget", async () => {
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

    for (const biome of SHOGUN_BIOMES) {
      const { ctx, calls } = createMockCanvasContext();
      const testShogun = { ...shogun, playerZ: biome.startSeg * SHOGUN_SEG_LENGTH + 100 };
      const t0 = performance.now();
      renderShogunWorld(ctx, game.world, meta, testShogun, track, true, 1);
      const elapsedMs = performance.now() - t0;

      expect(calls.length).toBeGreaterThan(50);
      expect(calls).toContain("fillRect");
      expect(calls).toContain("fill");
      expect(elapsedMs).toBeLessThan(50); // Headless mocked ctx well under 16ms budget
    }

    expect(game.hash()).toBe(hashBefore);
  });
});
