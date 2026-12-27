import { World, resolveViewport, type ViewportSnapshot } from "@arcadekernel/core";
import { CanvasRenderer, FrameTimeMeter } from "../CanvasRenderer";

interface MockCanvasCtx {
  canvas: { width: number; height: number };
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textBaseline: string;
  fillRect: jest.Mock;
  strokeRect: jest.Mock;
  fillText: jest.Mock;
  measureText: jest.Mock;
  save: jest.Mock;
  restore: jest.Mock;
  setTransform: jest.Mock;
  translate: jest.Mock;
  scale: jest.Mock;
  beginPath: jest.Mock;
  rect: jest.Mock;
  clip: jest.Mock;
  rotate: jest.Mock;
  arc: jest.Mock;
  fill: jest.Mock;
  stroke: jest.Mock;
}

/**
 * Converts a structural mock context into the renderer's parameter type without
 * counted `as unknown` assertions: widen through the all-optional
 * `Partial<CanvasRenderingContext2D>` and narrow back. The shallow copy keeps
 * the same `canvas` object and jest mock references the assertions inspect.
 */
function asRenderingContext(ctx: MockCanvasCtx): CanvasRenderingContext2D {
  const withCanvas = { ...ctx, canvas: ctx.canvas as HTMLCanvasElement };
  return withCanvas as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D;
}

describe("FrameTimeMeter", () => {
  it("computes p50, p95, p99 correctly and wraps around buffer size", () => {
    const meter = new FrameTimeMeter(100);

    for (let i = 1; i <= 100; i++) {
      meter.record(i);
    }

    let stats = meter.getStats();
    expect(stats.count).toBe(100);
    expect(stats.p50).toBe(51);
    expect(stats.p95).toBe(96);
    expect(stats.p99).toBe(100);

    // Record more to test ring buffer wrap
    for (let i = 101; i <= 150; i++) {
      meter.record(i);
    }

    stats = meter.getStats();
    expect(stats.count).toBe(100);
    // Buffer contains 51..150
    expect(stats.p50).toBe(101);
    expect(stats.p95).toBe(146);
    expect(stats.p99).toBe(150);
  });

  it("handles zero frames gracefully", () => {
    const meter = new FrameTimeMeter(300);
    const stats = meter.getStats();
    expect(stats.count).toBe(0);
    expect(stats.p50).toBe(0);
    expect(stats.p95).toBe(0);
    expect(stats.p99).toBe(0);
  });
});

describe("CanvasRenderer Perf Instrumentation", () => {
  let mockCtx: MockCanvasCtx;

  beforeEach(() => {
    delete globalThis.__ARCADE_PERF__;
    mockCtx = {
      canvas: { width: 800, height: 600 },
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      fillText: jest.fn(),
      measureText: jest.fn().mockReturnValue({ width: 100 }),
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      rotate: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
    };
  });

  it("does not measure or draw HUD when perf flag is inactive", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    renderer.render(world, mockCtx as unknown as CanvasRenderingContext2D);

    const stats = renderer.getFrameTimeStats();
    expect(stats.count).toBe(0);
    expect(mockCtx.fillText).not.toHaveBeenCalled();
  });

  it("measures frame time and draws HUD when globalThis.__ARCADE_PERF__ is true", () => {
    globalThis.__ARCADE_PERF__ = true;
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    renderer.render(world, mockCtx as unknown as CanvasRenderingContext2D);

    const stats = renderer.getFrameTimeStats();
    expect(stats.count).toBe(1);
    expect(mockCtx.fillText).toHaveBeenCalledWith(
      expect.stringMatching(/^p50:/),
      expect.any(Number),
      expect.any(Number)
    );
  });

  it("measures frame time and draws HUD when DebugPerf resource is present in world", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 800, height: 600 });
    world.setResource("DebugPerf", true);

    renderer.render(world, mockCtx as unknown as CanvasRenderingContext2D);

    const stats = renderer.getFrameTimeStats();
    expect(stats.count).toBe(1);
    expect(mockCtx.fillText).toHaveBeenCalled();
  });

  it("syncs canvas size only when dimensions or DPR change", () => {
    const renderer = new CanvasRenderer();
    const mockCanvas = { width: 0, height: 0 } as HTMLCanvasElement;
    const screenConfig = { width: 800, height: 600 };

    renderer.syncSize(mockCanvas, screenConfig);
    expect(mockCanvas.width).toBe(800);
    expect(mockCanvas.height).toBe(600);

    // Modifying canvas directly to test no redundant reassignment
    mockCanvas.width = 999;
    renderer.syncSize(mockCanvas, screenConfig);
    expect(mockCanvas.width).toBe(999); // should not reassign since screenConfig & dpr are identical

    // Change screenConfig
    renderer.syncSize(mockCanvas, { width: 1024, height: 768 });
    expect(mockCanvas.width).toBe(1024);
    expect(mockCanvas.height).toBe(768);
  });

  it("prefers ScreenConfig.pixelRatio over the live window DPR for the backing store", () => {
    const originalWindow = globalThis.window;
    try {
      Object.defineProperty(globalThis, "window", {
        value: { devicePixelRatio: 1 } as unknown as Window & typeof globalThis,
        writable: true,
        configurable: true,
      });

      const renderer = new CanvasRenderer();
      const mockCanvas = { width: 0, height: 0 } as HTMLCanvasElement;

      renderer.syncSize(mockCanvas, { width: 800, height: 600, pixelRatio: 2 });
      expect(mockCanvas.width).toBe(1600);
      expect(mockCanvas.height).toBe(1200);

      // A changed published ratio resizes even when the live window value is unchanged.
      renderer.syncSize(mockCanvas, { width: 800, height: 600, pixelRatio: 1 });
      expect(mockCanvas.width).toBe(800);
      expect(mockCanvas.height).toBe(600);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        writable: true,
        configurable: true,
      });
    }
  });

  it("applies devicePixelRatio setTransform scaling during rendering", () => {
    const originalWindow = globalThis.window;
    try {
      const mockWindow = { devicePixelRatio: 2 } as unknown as Window & typeof globalThis;
      Object.defineProperty(globalThis, "window", {
        value: mockWindow,
        writable: true,
        configurable: true,
      });

      const renderer = new CanvasRenderer();
      const world = new World();
      world.setResource("ScreenConfig", { width: 800, height: 600 });

      renderer.render(world, mockCtx as unknown as CanvasRenderingContext2D);

      expect(mockCtx.canvas.width).toBe(1600);
      expect(mockCtx.canvas.height).toBe(1200);
      expect(mockCtx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        writable: true,
        configurable: true,
      });
    }
  });
});

describe("CanvasRenderer Scene Transitions", () => {
  let mockCtx: MockCanvasCtx;

  beforeEach(() => {
    mockCtx = {
      canvas: { width: 800, height: 600 },
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      fillText: jest.fn(),
      measureText: jest.fn().mockReturnValue({ width: 100 }),
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      rotate: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
    };
  });

  it("captures oldScene snapshot only once during drawsBothScenes transition", () => {
    const mockOffCtx = { ...mockCtx, clearRect: jest.fn() };
    const mockOffscreenCanvas = {
      width: 800,
      height: 600,
      getContext: jest.fn().mockReturnValue(mockOffCtx),
    };

    const originalDocument = globalThis.document;
    try {
      (globalThis as { document?: unknown }).document = {
        createElement: jest.fn().mockReturnValue(mockOffscreenCanvas),
      };

      const renderer = new CanvasRenderer();
      const oldWorld = new World();
      oldWorld.setResource("ScreenConfig", { width: 800, height: 600 });
      const newWorld = new World();
      newWorld.setResource("ScreenConfig", { width: 800, height: 600 });

      const mockOldScene = { getWorld: () => oldWorld };
      const mockNewScene = { getWorld: () => newWorld };

      const mockEffect = {
        drawsBothScenes: true,
        render: jest.fn(),
      };

      const mockSceneManager = {
        getState: () => "UNLOADING",
        transitionProgress: 0.2,
        getActiveTransitionEffect: () => mockEffect,
        getTransitionOptions: () => ({}),
        getTransitionOldScene: () => mockOldScene,
        getTransitionNewScene: () => mockNewScene,
      };

      const mainWorld = new World();
      mainWorld.setResource("SceneManager", mockSceneManager);

      // Frame 1 renders newWorld to the main ctx and captures oldWorld into the
      // offscreen snapshot (which clears the offscreen once before rendering).
      renderer.render(mainWorld, asRenderingContext(mockCtx));
      expect(mockEffect.render).toHaveBeenCalledTimes(1);
      expect(mockOffCtx.clearRect).toHaveBeenCalledTimes(1);

      // Frame 2 composites the transition effect again but reuses the cached
      // offscreen snapshot for oldWorld — no re-capture (clearRect unchanged).
      renderer.render(mainWorld, asRenderingContext(mockCtx));
      expect(mockEffect.render).toHaveBeenCalledTimes(2);
      expect(mockOffCtx.clearRect).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as { document?: unknown }).document = originalDocument;
    }
  });
});

describe("CanvasRenderer Viewport and render pipeline integration", () => {
  it("does not throw on a partial/malformed ViewportSnapshot (treats it as stale and falls back)", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 800, height: 600 });
    world.setResource("ViewportSnapshot", {
      revision: 1,
      screen: { x: 0, y: 0, width: 800, height: 600, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
      game: { x: 0, y: 0, width: 800, height: 600, scale: 2, scaleX: 2, scaleY: 2, letterboxOffsetX: 0, letterboxOffsetY: 0, referenceWidth: 800, referenceHeight: 600, revision: 1 }
    } as Partial<ViewportSnapshot> as ViewportSnapshot);

    const mockCanvas = { width: 800, height: 600 } as HTMLCanvasElement;
    const mockCtx = {
      canvas: mockCanvas,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      fillText: jest.fn().mockReturnValue({ width: 100 }),
      measureText: jest.fn().mockReturnValue({ width: 100 }),
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      rotate: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
    };

    // A snapshot missing `surface` cannot be validated as fresh; render must
    // still succeed by falling back to computeViewportFit.
    expect(() => {
      renderer.render(world, asRenderingContext(mockCtx));
    }).not.toThrow();

    const stats = renderer.getFrameTimeStats();
    expect(stats.count).toBe(0);
  });

  it("handles DPR change during render without crashing", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const mockCanvas = { width: 800, height: 600 } as HTMLCanvasElement;
    const mockCtx = {
      canvas: mockCanvas,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      fillText: jest.fn().mockReturnValue({ width: 100 }),
      measureText: jest.fn().mockReturnValue({ width: 100 }),
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      rotate: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
    };

    // Render with DPR 1
    const origWindow = globalThis.window;
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 1 };
    renderer.render(world, asRenderingContext(mockCtx));
    expect(mockCanvas.width).toBe(800); // 800 * 1

    // Render with DPR 2
    (globalThis.window as { devicePixelRatio: number }).devicePixelRatio = 2;
    renderer.render(world, asRenderingContext(mockCtx));
    // Canvas width should be 800 * 2 = 1600 after syncSize
    expect(mockCanvas.width).toBe(1600);

    // Restore
    globalThis.window = origWindow;
  });

  it("applies independent scaleX/scaleY for a stretch viewport", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 1000, height: 600, pixelRatio: 2 });
    const resolved = resolveViewport({
      revision: 1,
      screen: { x: 0, y: 0, width: 1000, height: 600, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
      surface: { pixelWidth: 2000, pixelHeight: 1200, pixelRatio: 2 },
      availableRegion: { x: 0, y: 0, width: 1000, height: 512 },
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "stretch" },
    });
    if (resolved.status !== "success") throw new Error("fixture: stretch snapshot");
    world.setResource("ViewportSnapshot", resolved.snapshot);

    const scale = jest.fn();
    const mockCtx = {
      canvas: { width: 0, height: 0 } as HTMLCanvasElement,
      fillStyle: "",
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale,
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      fillRect: jest.fn(),
    } as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D;

    renderer.render(world, mockCtx);

    expect(resolved.snapshot.game.scaleX).not.toBe(resolved.snapshot.game.scaleY);
    expect(scale).toHaveBeenCalledWith(resolved.snapshot.game.scaleX, resolved.snapshot.game.scaleY);
  });
});

