import {
  World,
  SceneState,
  resolveViewport,
  computeViewportFit,
  type ViewportResolveInput,
  type ViewportSnapshot,
} from "@arcadekernel/core";
import { CanvasRenderer } from "../CanvasRenderer";

/**
 * Regression tests for the viewport-snapshot freshness guard and the
 * transition offscreen capture (TECHNICAL_AUDIT_REPORT.md → Fallo #1/#2).
 */

interface MockContext {
  canvas: { width: number; height: number };
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textBaseline: string;
  globalAlpha: number;
  fillRect: jest.Mock;
  strokeRect: jest.Mock;
  fillText: jest.Mock;
  measureText: jest.Mock;
  save: jest.Mock;
  restore: jest.Mock;
  setTransform: jest.Mock;
  translate: jest.Mock;
  scale: jest.Mock;
  rotate: jest.Mock;
  beginPath: jest.Mock;
  rect: jest.Mock;
  clip: jest.Mock;
  arc: jest.Mock;
  fill: jest.Mock;
  stroke: jest.Mock;
  clearRect: jest.Mock;
}

function createMockContext(canvas: { width: number; height: number } = { width: 1000, height: 600 }): MockContext {
  return {
    canvas,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textBaseline: "",
    globalAlpha: 1,
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    fillText: jest.fn(),
    measureText: jest.fn().mockReturnValue({ width: 100 }),
    save: jest.fn(),
    restore: jest.fn(),
    setTransform: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    rotate: jest.fn(),
    beginPath: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    stroke: jest.fn(),
    clearRect: jest.fn(),
  };
}

/**
 * Converts the mock context into the renderer's parameter type without counted
 * `as unknown` assertions: widen through `Partial<CanvasRenderingContext2D>`
 * (every member optional, so the structural mock is comparable) and narrow back.
 */
function asRenderingContext(mock: MockContext): CanvasRenderingContext2D {
  const withCanvas = { ...mock, canvas: mock.canvas as HTMLCanvasElement };
  return withCanvas as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D;
}

function snapshotFor(
  screenWidth: number,
  screenHeight: number,
  pixelRatio: number
): ViewportSnapshot {
  const input: ViewportResolveInput = {
    revision: 1,
    screen: {
      x: 0,
      y: 0,
      width: screenWidth,
      height: screenHeight,
      safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    surface: {
      pixelWidth: screenWidth * pixelRatio,
      pixelHeight: screenHeight * pixelRatio,
      pixelRatio,
    },
    availableRegion: { x: 0, y: 44, width: screenWidth, height: screenHeight - 88 },
    gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "contain" },
  };
  const result = resolveViewport(input);
  if (result.status !== "success") throw new Error("fixture: snapshot must resolve");
  return result.snapshot;
}

describe("CanvasRenderer viewport snapshot freshness", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    // Node test environment: provide the DPR source renderWorld reads.
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 2 };
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it("honors a fresh snapshot's scale and letterbox offsets", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 1000, height: 600 });
    const snapshot = snapshotFor(1000, 600, 2);
    world.setResource("ViewportSnapshot", snapshot);
    const ctx = createMockContext({ width: 1000, height: 600 });

    renderer.render(world, asRenderingContext(ctx));

    expect(ctx.translate).toHaveBeenCalled();
    const [tx, ty] = ctx.translate.mock.calls[0];
    expect(tx).toBeCloseTo(snapshot.game.letterboxOffsetX);
    expect(ty).toBeCloseTo(snapshot.game.letterboxOffsetY);
    const [sx] = ctx.scale.mock.calls[0];
    expect(sx).toBeCloseTo(snapshot.game.scale);
  });

  it("falls back to computeViewportFit when the snapshot screen size is stale (resize)", () => {
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 1000, height: 600 });
    // Snapshot resolved for an older 960x600 surface; its 960-based offsets
    // would shift the game rect and crop it against the 1000px canvas.
    const stale = snapshotFor(960, 600, 2);
    world.setResource("ViewportSnapshot", stale);
    const ctx = createMockContext({ width: 1000, height: 600 });

    renderer.render(world, asRenderingContext(ctx));

    // Plan viewport dims come from the snapshot reference (800x600):
    // contain(fit 1000x600 → 800x600) = scale 1, offsetX 100, offsetY 0.
    const expected = computeViewportFit({ width: 1000, height: 600 }, 800, 600);
    const [tx, ty] = ctx.translate.mock.calls[0];
    expect(tx).toBeCloseTo(expected.offsetX);
    expect(ty).toBeCloseTo(expected.offsetY);
    const [sx] = ctx.scale.mock.calls[0];
    expect(sx).toBeCloseTo(expected.scale);
    // Must not reuse the stale snapshot offsets.
    expect(tx).not.toBeCloseTo(stale.game.letterboxOffsetX);
  });

  it("falls back when the snapshot DPR no longer matches the live devicePixelRatio", () => {
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 1 };
    const renderer = new CanvasRenderer();
    const world = new World();
    world.setResource("ScreenConfig", { width: 1000, height: 600 });
    // Snapshot carries pixelRatio 2 but the renderer now runs at DPR 1.
    world.setResource("ViewportSnapshot", snapshotFor(1000, 600, 2));
    const ctx = createMockContext({ width: 1000, height: 600 });

    renderer.render(world, asRenderingContext(ctx));

    const expected = computeViewportFit({ width: 1000, height: 600 }, 800, 600);
    const [tx, ty] = ctx.translate.mock.calls[0];
    expect(tx).toBeCloseTo(expected.offsetX);
    expect(ty).toBeCloseTo(expected.offsetY);
    const [sx] = ctx.scale.mock.calls[0];
    expect(sx).toBeCloseTo(expected.scale);
  });
});

describe("CanvasRenderer transition offscreen capture", () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 1 };
  });

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = originalDocument;
    }
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it("captures the old scene at the main canvas size even when the old world has a different ScreenConfig", () => {
    const mainCanvas = { width: 1000, height: 600 };
    const offscreenCanvas = { width: 0, height: 0 };
    const offctx = createMockContext(offscreenCanvas);
    (offscreenCanvas as { getContext?: unknown }).getContext = () => offctx;
    (globalThis as { document?: unknown }).document = {
      createElement: () => offscreenCanvas,
    };

    const oldWorld = new World();
    // Stale/other size on the outgoing world: without suspension this resizes
    // the offscreen canvas to 400x300 during capture.
    oldWorld.setResource("ScreenConfig", { width: 400, height: 300 });
    // `Scene` is abstract; the renderer only calls getWorld() on transition scenes.
    const oldScene = { getWorld: () => oldWorld };
    const newWorld = new World();
    const newScene = { getWorld: () => newWorld };

    const effect = {
      drawsBothScenes: true,
      render: jest.fn(),
    };
    const sceneManager = {
      getState: () => SceneState.LOADING,
      getActiveTransitionEffect: () => effect,
      getTransitionOptions: () => ({}),
      getTransitionOldScene: () => oldScene,
      getTransitionNewScene: () => newScene,
      transitionProgress: 0.5,
    };

    const world = new World();
    world.setResource("ScreenConfig", { width: 1000, height: 600 });
    world.setResource("SceneManager", sceneManager);

    const renderer = new CanvasRenderer();
    const mainCtx = createMockContext(mainCanvas);

    renderer.render(world, asRenderingContext(mainCtx));

    // Offscreen mirrored the main canvas and was not resized by the old
    // world's ScreenConfig.
    expect(offscreenCanvas.width).toBe(1000);
    expect(offscreenCanvas.height).toBe(600);
    expect(effect.render).toHaveBeenCalledTimes(1);
    expect(offctx.clearRect).toHaveBeenCalledTimes(1);

    // Second frame with unchanged state must reuse the captured snapshot
    // (no per-frame re-capture).
    renderer.render(world, asRenderingContext(mainCtx));
    expect(effect.render).toHaveBeenCalledTimes(2);
    expect(offctx.clearRect).toHaveBeenCalledTimes(1);
    expect(offscreenCanvas.width).toBe(1000);
    expect(offscreenCanvas.height).toBe(600);
  });
});
