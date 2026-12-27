import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { createMockCanvasContext } from "../../../shared/testing/mockCanvasContext";
import { StreetsGame } from "../../StreetsGame";
import { STREETS_INPUT_BITS, type StreetsComponentRegistry } from "../../types/StreetsTypes";

describe("StreetsRenderComposition (CanvasRenderer + StreetsGame)", () => {
  it("renders non-empty world, stage, and HUD geometry through CanvasRenderer without mutating simulation", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();
    for (let t = 0; t < 20; t++) {
      game.step({ t, b: STREETS_INPUT_BITS.RIGHT });
    }

    const renderer = new CanvasRenderer<StreetsComponentRegistry>();
    game.initializeRenderer(renderer);

    const hashBefore = game.hash();
    const { ctx, calls, texts } = createMockCanvasContext(800, 540);
    renderer.render(game.world, ctx);

    expect(calls.length).toBeGreaterThan(40);
    expect(calls).toContain("fillRect");
    expect(calls).toContain("fill");
    expect(texts).toContain("AXEL");
    expect(game.hash()).toBe(hashBefore);
  });

  it("shifts world-stage geometry and entities by Camera2D + VisualOffset shake", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();

    const renderer = new CanvasRenderer<StreetsComponentRegistry>();
    game.initializeRenderer(renderer);

    const base = createMockCanvasContext(800, 540);
    renderer.render(game.world, base.ctx);
    const baseOrigins = base.origins.slice();

    // Apply VisualOffset shake on main Camera2D
    for (const camId of game.world.query("Camera2D")) {
      const cam = game.world.getComponent(camId, "Camera2D");
      if (cam?.isMain) {
        game.world.addComponent(camId, {
          type: "VisualOffset",
          offsetX: 12,
          offsetY: -8,
        });
        break;
      }
    }

    const shaken = createMockCanvasContext(800, 540);
    renderer.render(game.world, shaken.ctx);

    expect(shaken.origins.length).toBe(baseOrigins.length);
    const shifted = shaken.origins.some((o, idx) => o.x !== baseOrigins[idx]!.x || o.y !== baseOrigins[idx]!.y);
    expect(shifted).toBe(true);
  });

  it("disposes presentation session cleanly on restart() so rendering an old world is a safe no-op", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();

    const renderer = new CanvasRenderer<StreetsComponentRegistry>();
    game.initializeRenderer(renderer);

    const oldWorld = game.world;
    await game.restart();

    const { ctx, texts } = createMockCanvasContext(800, 540);
    expect(() => renderer.render(oldWorld, ctx)).not.toThrow();
    expect(texts).not.toContain("AXEL");

    const fresh = createMockCanvasContext(800, 540);
    renderer.render(game.world, fresh.ctx);
    expect(fresh.texts).toContain("AXEL");
  });
});
