import { World, type CoreComponentRegistry } from "@arcadekernel/core";
import { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import {
  CanvasRenderer,
  CanvasSelectiveBloomPass,
  CanvasVignettePass,
  CanvasScreenFlashPass,
  CanvasProceduralTextureCache,
  triggerScreenFlash,
} from "../index";

function createMockCtx(width = 320, height = 180) {
  const ops: string[] = [];
  const ctxObj: Partial<CanvasRenderingContext2D> & {
    canvas: HTMLCanvasElement;
    createRadialGradient: jest.Mock;
    createImageData: jest.Mock;
    putImageData: jest.Mock;
    createPattern: jest.Mock;
    drawImage: jest.Mock;
  } = {
    canvas: {} as Partial<HTMLCanvasElement> as HTMLCanvasElement,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    filter: "none",
    save: jest.fn(() => ops.push("save")),
    restore: jest.fn(() => ops.push("restore")),
    setTransform: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    scale: jest.fn(),
    beginPath: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    clearRect: jest.fn(),
    fillRect: jest.fn(() => ops.push("fillRect")),
    strokeRect: jest.fn(),
    drawImage: jest.fn(() => ops.push("drawImage")),
    createRadialGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
    createImageData: jest.fn(
      (w: number, h: number): ImageData => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
        colorSpace: "srgb",
      })
    ) as CanvasRenderingContext2D["createImageData"] & jest.Mock,
    putImageData: jest.fn(),
    createPattern: jest.fn(() => ({} as CanvasPattern)),
  };

  const canvas = {
    width,
    height,
    getContext: jest.fn().mockReturnValue(ctxObj),
  } as Partial<HTMLCanvasElement> as HTMLCanvasElement;
  ctxObj.canvas = canvas;

  const ctx = ctxObj as CanvasRenderingContext2D;
  return { ctx, ops };
}

describe("CanvasRenderer Phase P2 post-process, layer toggles & procedural textures", () => {
  it("runs Vignette, ScreenFlash, and toggleable Bloom through CanvasRenderer.registerLayer", () => {
    const world = new World<CoreComponentRegistry>();
    const registry = new RenderLayerToggleRegistry();
    const renderer = new CanvasRenderer<CoreComponentRegistry>();
    renderer.setLayerRegistry(registry);

    const vignette = new CanvasVignettePass<CoreComponentRegistry>(registry);
    const flash = new CanvasScreenFlashPass<CoreComponentRegistry>(registry);
    const bloom = new CanvasSelectiveBloomPass<CoreComponentRegistry>(registry, {
      blurPx: 6,
      intensity: 0.4,
    });

    renderer.registerLayer("post:vignette", {
      pass: "postProcess",
      drawer: vignette,
      costTier: "low",
    });
    renderer.registerLayer("post:flash", {
      pass: "postProcess",
      drawer: flash,
      costTier: "low",
    });
    renderer.registerLayer("post:bloom", {
      pass: "postProcess",
      drawer: bloom,
      costTier: "high",
      autoDisableOnSlowFrame: true,
    });

    triggerScreenFlash(world, "#ffffff", 0.5, 6.0);
    const { ctx } = createMockCtx();

    // Mock document.createElement for bloom offscreen canvas in Node
    const origDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          clearRect: jest.fn(),
          drawImage: jest.fn(),
        }),
      }),
    };

    try {
      renderer.render(world, ctx);
      expect(ctx.createRadialGradient).toHaveBeenCalled();
      expect(ctx.drawImage).toHaveBeenCalled();

      // Disable bloom via registry -> drawImage stops running on subsequent render
      (ctx.drawImage as jest.Mock).mockClear();
      registry.setEnabled("post:bloom", false);
      renderer.render(world, ctx);
      expect(ctx.drawImage).not.toHaveBeenCalled();
    } finally {
      (globalThis as { document?: unknown }).document = origDoc;
      bloom.dispose();
    }
  });

  it("caches procedural textures and CanvasPatterns cleanly", () => {
    const cache = new CanvasProceduralTextureCache();
    const { ctx } = createMockCtx();

    const origDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ctx,
      }),
    };

    try {
      const pat1 = cache.getPattern(ctx, "stone_wall", {
        width: 32,
        height: 32,
        baseRgb: [160, 140, 110],
        pattern: "stone",
      });
      const pat2 = cache.getPattern(ctx, "stone_wall", {
        width: 32,
        height: 32,
        baseRgb: [160, 140, 110],
        pattern: "stone",
      });
      expect(pat1).toBe(pat2);
      expect(ctx.createPattern).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as { document?: unknown }).document = origDoc;
      cache.dispose();
    }
  });
});
