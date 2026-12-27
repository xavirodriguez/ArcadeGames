import {
  World,
  CoreComponentRegistry,
  resolveViewport,
  computeViewportFit,
  type AspectRatioPolicy,
  type ViewportSnapshot,
} from "@arcadekernel/core";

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
    },
  };
});

import { SkiaRenderer } from "@arcadekernel/renderer-skia";

function createMockSkCanvas() {
  return {
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    rotate: jest.fn(),
    clipRect: jest.fn(),
    drawRect: jest.fn(),
    drawCircle: jest.fn(),
    drawLine: jest.fn(),
    drawPath: jest.fn(),
  };
}

function invokeRender(
  renderer: SkiaRenderer<CoreComponentRegistry>,
  world: World<CoreComponentRegistry>,
  skCanvas: ReturnType<typeof createMockSkCanvas>
): void {
  Reflect.apply(renderer.render, renderer, [world, skCanvas]);
}

function buildSnapshot(
  screenWidth: number,
  screenHeight: number,
  pixelRatio: number,
  policy: AspectRatioPolicy = "contain"
): ViewportSnapshot {
  const result = resolveViewport({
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
    availableRegion: { x: 0, y: 0, width: screenWidth, height: screenHeight },
    gameConfig: {
      referenceWidth: 800,
      referenceHeight: 600,
      aspectRatioPolicy: policy,
    },
  });
  if (result.status !== "success") {
    throw new Error("fixture: snapshot must resolve");
  }
  return result.snapshot;
}

describe("SkiaRenderer viewport fit parity", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it("uses screenConfig.pixelRatio instead of window.devicePixelRatio when checking snapshot freshness", () => {
    (globalThis as { window?: unknown }).window = { devicePixelRatio: 3 };
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    const world = new World<CoreComponentRegistry>();
    // Native Skia PictureRecorder publishes pixelRatio: 1 even if a global window exists.
    world.setResource("ScreenConfig", { width: 1000, height: 600, pixelRatio: 1 });
    world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600, aspectRatioPolicy: "stretch" });
    const snapshot = buildSnapshot(1000, 600, 1, "stretch");
    world.setResource("ViewportSnapshot", snapshot);

    const skCanvas = createMockSkCanvas();
    invokeRender(renderer, world, skCanvas);

    expect(skCanvas.translate).toHaveBeenCalledWith(0, 0);
    expect(skCanvas.scale).toHaveBeenCalledWith(snapshot.game.scaleX, snapshot.game.scaleY);
    expect(snapshot.game.scaleX).toBeCloseTo(1.25);
    expect(snapshot.game.scaleY).toBeCloseTo(1.0);
  });

  it("honors GameConfig.aspectRatioPolicy when ViewportSnapshot is absent or stale", () => {
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    const world = new World<CoreComponentRegistry>();
    world.setResource("ScreenConfig", { width: 1000, height: 600, pixelRatio: 1 });
    world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600, aspectRatioPolicy: "cover" });
    world.setResource("ViewportSnapshot", buildSnapshot(900, 600, 1, "contain"));

    const skCanvas = createMockSkCanvas();
    invokeRender(renderer, world, skCanvas);

    const expected = computeViewportFit({ width: 1000, height: 600 }, 800, 600, "cover");
    expect(skCanvas.translate).toHaveBeenCalledWith(expected.offsetX, expected.offsetY);
    expect(skCanvas.scale).toHaveBeenCalledWith(expected.scaleX, expected.scaleY);
  });
});
