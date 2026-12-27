import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { createMockCanvasContext } from "../../../shared/testing/mockCanvasContext";
import { ShogunGame } from "../../ShogunGame";
import { SHOGUN_INPUT_BITS, type ShogunComponentRegistry } from "../../types/ShogunTypes";

describe("ShogunRenderComposition (CanvasRenderer + ShogunGame)", () => {
  it("renders non-empty world and HUD geometry through CanvasRenderer without mutating simulation", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();
    game.start();
    for (let t = 0; t < 20; t++) {
      game.step({ t, b: SHOGUN_INPUT_BITS.ACCELERATE });
    }

    const renderer = new CanvasRenderer<ShogunComponentRegistry>();
    game.initializeRenderer(renderer);

    const hashBefore = game.hash();
    const { ctx, calls, texts } = createMockCanvasContext(800, 540);
    renderer.render(game.world, ctx);

    expect(calls.length).toBeGreaterThan(50);
    expect(calls).toContain("fillRect");
    expect(calls).toContain("fill");
    expect(texts).toContain("馬力 KM/H");
    expect(game.hash()).toBe(hashBefore);
  });

  it("applies Camera2D VisualOffset shake to shogun_world while keeping shogun_hud unshaken", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();
    game.start();

    const renderer = new CanvasRenderer<ShogunComponentRegistry>();
    game.initializeRenderer(renderer);

    for (const camId of game.world.query("Camera2D")) {
      const cam = game.world.getComponent(camId, "Camera2D");
      if (cam?.isMain) {
        game.world.addComponent(camId, {
          type: "VisualOffset",
          offsetX: 10,
          offsetY: -6,
        });
        break;
      }
    }

    const { ctx, rects } = createMockCanvasContext(800, 540);
    renderer.render(game.world, ctx);

    // Shogun world sky fillRect (0, 0, 800, ...) is shifted by (-10, +6)
    expect(rects.some((r) => r.x === -10 && r.y === 6)).toBe(true);
    // Shogun HUD hanko rank plaque fillRect (20, 20, 152, 58) stays unshaken at (20, 20)
    expect(rects.some((r) => r.x === 20 && r.y === 20 && r.w === 152)).toBe(true);
  });

  it("disposes presentation session cleanly on restart() so rendering an old world is a safe no-op", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();
    game.start();

    const renderer = new CanvasRenderer<ShogunComponentRegistry>();
    game.initializeRenderer(renderer);

    const oldWorld = game.world;
    await game.restart();

    const { ctx, texts } = createMockCanvasContext(800, 540);
    expect(() => renderer.render(oldWorld, ctx)).not.toThrow();
    expect(texts).not.toContain("馬力 KM/H");

    const fresh = createMockCanvasContext(800, 540);
    renderer.render(game.world, fresh.ctx);
    expect(fresh.texts).toContain("馬力 KM/H");
  });
});
