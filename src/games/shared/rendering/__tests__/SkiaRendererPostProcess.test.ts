import { World, CoreComponentRegistry, RENDER_FRAME_STATS_RESOURCE } from "@arcadekernel/core";

jest.mock("@shopify/react-native-skia", () => {
  const makePaint = () => ({
    reset: jest.fn(),
    setStyle: jest.fn(),
    setColor: jest.fn(),
    setAlphaf: jest.fn(),
    setStrokeWidth: jest.fn(),
    setAntiAlias: jest.fn(),
    setBlendMode: jest.fn(),
    setImageFilter: jest.fn(),
    setShader: jest.fn(),
  });
  return {
    ClipOp: { Intersect: 0 },
    PaintStyle: { Fill: 0, Stroke: 1 },
    BlendMode: { SrcOver: 0, Plus: 1, Screen: 2 },
    Skia: {
      Paint: () => makePaint(),
      PaintStyle: { Fill: 0, Stroke: 1 },
      BlendMode: { SrcOver: 0, Plus: 1, Screen: 2 },
      Color: (value: string) => value,
      XYWHRect: (x: number, y: number, w: number, h: number) => ({ x, y, w, h }),
      Path: { Make: () => ({ moveTo: jest.fn(), lineTo: jest.fn(), close: jest.fn(), addArc: jest.fn() }) },
      ImageFilter: { MakeBlur: jest.fn(() => ({ blur: true })) },
      Shader: { MakeLinearGradient: jest.fn(() => ({ gradient: true })) },
      TileMode: { Clamp: 0 },
    },
  };
});

import { SkiaRenderer } from "@arcadekernel/renderer-skia";

function invokeRender(
  renderer: SkiaRenderer<CoreComponentRegistry>,
  world: World<CoreComponentRegistry>,
  skCanvas: object
): void {
  Reflect.apply(renderer.render, renderer, [world, skCanvas]);
}

describe("SkiaRenderer post-process & adaptive frame-time parity", () => {
  it("draws screen backgrounds after clear but before viewport transforms and clipping", () => {
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    const world = new World<CoreComponentRegistry>();
    world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600 });
    world.setResource("ScreenConfig", { width: 400, height: 600 });

    const callOrder: string[] = [];
    const skCanvas = {
      save: jest.fn(() => callOrder.push("save")),
      restore: jest.fn(() => callOrder.push("restore")),
      translate: jest.fn(() => callOrder.push("translate")),
      scale: jest.fn(() => callOrder.push("scale")),
      clipRect: jest.fn(() => callOrder.push("clip")),
      drawRect: jest.fn(() => callOrder.push("clear")),
      drawCircle: jest.fn(),
    };

    renderer.registerScreenBackgroundEffect("bleed", {
      draw: () => callOrder.push("screenBackground")
    });
    renderer.registerBackgroundEffect("viewport", {
      draw: () => callOrder.push("viewportBackground")
    });

    invokeRender(renderer, world, skCanvas);

    const clearIndex = callOrder.indexOf("clear");
    const screenBackgroundIndex = callOrder.indexOf("screenBackground");
    const transformIndex = callOrder.indexOf("translate");
    const clipIndex = callOrder.indexOf("clip");
    const viewportBackgroundIndex = callOrder.indexOf("viewportBackground");

    expect(screenBackgroundIndex).toBeGreaterThan(clearIndex);
    expect(screenBackgroundIndex).toBeLessThan(transformIndex);
    expect(screenBackgroundIndex).toBeLessThan(clipIndex);
    expect(viewportBackgroundIndex).toBeGreaterThan(clipIndex);
  });

  it("registers and executes post-process effects after camera/viewport restores", () => {
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    const world = new World<CoreComponentRegistry>();
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const callOrder: string[] = [];
    const skCanvas = {
      save: jest.fn(() => callOrder.push("save")),
      restore: jest.fn(() => callOrder.push("restore")),
      translate: jest.fn(),
      scale: jest.fn(),
      clipRect: jest.fn(),
      drawRect: jest.fn(),
      drawCircle: jest.fn(),
    };

    renderer.registerPostProcessEffect("bloom", {
      draw: () => {
        callOrder.push("postProcess");
      }
    });

    invokeRender(renderer, world, skCanvas);

    expect(callOrder).toEqual([
      "save",       // viewport
      "save",       // camera
      "restore",    // camera
      "restore",    // viewport
      "save",       // post-process guard
      "postProcess",
      "restore",    // post-process guard
    ]);
  });

  it("rejects invalid post-process drawers without crashing render()", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const traceSpy = jest.spyOn(console, "trace").mockImplementation(() => {});
    try {
      const renderer = new SkiaRenderer<CoreComponentRegistry>();
      const world = new World<CoreComponentRegistry>();
      world.setResource("ScreenConfig", { width: 800, height: 600 });

      const invalidDrawer = () => undefined;
      expect(() => Reflect.apply(renderer.registerScreenBackgroundEffect, renderer, ["bad_screen_bg", invalidDrawer])).not.toThrow();
      expect(() => Reflect.apply(renderer.registerPostProcessEffect, renderer, ["bad_pp", invalidDrawer])).not.toThrow();

      const skCanvas = {
        save: jest.fn(),
        restore: jest.fn(),
        translate: jest.fn(),
        scale: jest.fn(),
        clipRect: jest.fn(),
        drawRect: jest.fn(),
      };
      expect(() => invokeRender(renderer, world, skCanvas)).not.toThrow();
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Invalid screen background effect drawer "bad_screen_bg"'),
        invalidDrawer
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Invalid post-process effect drawer "bad_pp"'),
        invalidDrawer
      );
    } finally {
      errorSpy.mockRestore();
      traceSpy.mockRestore();
    }
  });

  it("records frame stats and publishes RenderFrameStats resource periodically", () => {
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    const world = new World<CoreComponentRegistry>();
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const skCanvas = {
      save: jest.fn(),
      restore: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      clipRect: jest.fn(),
      drawRect: jest.fn(),
    };

    for (let i = 0; i < 15; i++) {
      invokeRender(renderer, world, skCanvas);
    }

    const stats = renderer.getFrameTimeStats();
    expect(stats.count).toBe(15);
    expect(world.getResource(RENDER_FRAME_STATS_RESOURCE)).toBeDefined();
  });
});
