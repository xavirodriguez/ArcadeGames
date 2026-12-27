import { VerticalShmupGame } from "../VerticalShmupGame";
import { Renderer } from "@arcadekernel/core";
import { ShmupComponentRegistry } from "../types/ShmupTypes";

/**
 * Every value passed to a renderer registration hook must satisfy the drawer
 * contract. A bare function is truthy but has no `.draw`, which used to crash
 * the render loop with `B.draw is not a function` on the first explosion.
 */
function expectDrawerContract(drawers: Map<string, unknown>): void {
  for (const [name, drawer] of drawers) {
    expect({
      name,
      hasDraw: typeof (drawer as { draw?: unknown } | null | undefined)?.draw === "function",
    }).toEqual({ name, hasDraw: true });
  }
}

describe("VerticalShmup Rendering & Parity", () => {
  it("registers both Canvas and Skia shapes and background effects correctly", async () => {
    const game = new VerticalShmupGame();
    await game.init();

    const canvasShapes = new Map<string, unknown>();
    const skiaShapes = new Map<string, unknown>();
    const canvasEffects = new Map<string, unknown>();
    const skiaEffects = new Map<string, unknown>();
    const canvasForeground = new Map<string, unknown>();
    const skiaForeground = new Map<string, unknown>();
    const canvasPostProcess = new Map<string, unknown>();
    const skiaPostProcess = new Map<string, unknown>();

    const mockCanvasRenderer = {
      type: "canvas",
      registerShape: (name: string, drawer: unknown) => canvasShapes.set(name, drawer),
      registerBackgroundEffect: (name: string, drawer: unknown) => canvasEffects.set(name, drawer),
      registerForegroundEffect: (name: string, drawer: unknown) => canvasForeground.set(name, drawer),
      registerPostProcessEffect: (name: string, drawer: unknown) => canvasPostProcess.set(name, drawer)
    } as unknown as Renderer<ShmupComponentRegistry, unknown>;

    const mockSkiaRenderer = {
      type: "skia",
      registerShape: (name: string, drawer: unknown) => skiaShapes.set(name, drawer),
      registerBackgroundEffect: (name: string, drawer: unknown) => skiaEffects.set(name, drawer),
      registerForegroundEffect: (name: string, drawer: unknown) => skiaForeground.set(name, drawer),
      registerPostProcessEffect: (name: string, drawer: unknown) => skiaPostProcess.set(name, drawer)
    } as unknown as Renderer<ShmupComponentRegistry, unknown>;

    game.initializeRenderer(mockCanvasRenderer);
    game.initializeRenderer(mockSkiaRenderer);

    expect(canvasShapes.has("shmup_player")).toBe(true);
    expect(canvasShapes.has("shmup_enemy")).toBe(true);
    expect(canvasShapes.has("shmup_player_bullet")).toBe(true);
    expect(canvasShapes.has("shmup_enemy_bullet")).toBe(true);
    expect(canvasShapes.has("particle")).toBe(true);
    expect(canvasEffects.has("shmup_starfield")).toBe(true);
    expect(canvasForeground.has("shmup_wave_announcement")).toBe(true);

    expect(skiaShapes.has("shmup_player")).toBe(true);
    expect(skiaShapes.has("shmup_enemy")).toBe(true);
    expect(skiaShapes.has("shmup_player_bullet")).toBe(true);
    expect(skiaShapes.has("shmup_enemy_bullet")).toBe(true);
    expect(skiaShapes.has("particle")).toBe(true);
    expect(skiaEffects.has("shmup_starfield")).toBe(true);
    expect(skiaForeground.has("shmup_wave_announcement")).toBe(true);
    expect(skiaPostProcess.has("shmup_bloom")).toBe(true);
    expect(skiaPostProcess.has("shmup_damage_vignette")).toBe(true);

    expectDrawerContract(canvasShapes);
    expectDrawerContract(skiaShapes);
    expectDrawerContract(canvasEffects);
    expectDrawerContract(skiaEffects);
    expectDrawerContract(canvasForeground);
    expectDrawerContract(skiaForeground);
    expectDrawerContract(canvasPostProcess);
    expectDrawerContract(skiaPostProcess);

    // The foreground hook is optional: renderers without it must still load.
    Reflect.deleteProperty(mockCanvasRenderer, "registerForegroundEffect");
    expect(() => game.initializeRenderer(mockCanvasRenderer)).not.toThrow();

    game.destroy();
  });
});
