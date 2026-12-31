const mockSkiaDraws = {
  drawRectCount: 0,
  radialGradientCount: 0,
};

jest.mock("@shopify/react-native-skia", () => {
  const PaintStyle = { Fill: 0, Stroke: 1 };
  const StrokeCap = { Butt: 0, Round: 1, Square: 2 };
  const StrokeJoin = { Miter: 0, Round: 1, Bevel: 2 };
  const BlendMode = { SrcOver: 3, Plus: 12, Multiply: 24 };
  const ClipOp = { Intersect: 1 };
  const TileMode = { Clamp: 0 };

  return {
    PaintStyle,
    StrokeCap,
    StrokeJoin,
    BlendMode,
    ClipOp,
    TileMode,
    Skia: {
      Paint: jest.fn(() => ({
        reset: jest.fn(),
        setStyle: jest.fn(),
        setStrokeCap: jest.fn(),
        setStrokeJoin: jest.fn(),
        setAntiAlias: jest.fn(),
        setColor: jest.fn(),
        setAlphaf: jest.fn(),
        setBlendMode: jest.fn(),
        setShader: jest.fn(),
        setStrokeWidth: jest.fn(),
        setPathEffect: jest.fn(),
      })),
      Path: {
        Make: jest.fn(() => ({
          reset: jest.fn(),
          moveTo: jest.fn(),
          lineTo: jest.fn(),
          close: jest.fn(),
        })),
      },
      Color: jest.fn((v: string) => v),
      XYWHRect: jest.fn((x: number, y: number, w: number, h: number) => ({ x, y, w, h })),
      Point: jest.fn((x: number, y: number) => ({ x, y })),
      PathEffect: { MakeDash: jest.fn(() => ({})) },
      Shader: {
        MakeLinearGradient: jest.fn(() => ({})),
        MakeRadialGradient: jest.fn(() => {
          mockSkiaDraws.radialGradientCount++;
          return {};
        }),
      },
      Font: jest.fn(() => ({ measureText: jest.fn(() => ({ width: 40 })) })),
      PictureRecorder: jest.fn(() => ({
        beginRecording: jest.fn(),
        finishRecordingAsPicture: jest.fn(() => ({ dispose: jest.fn() })),
      })),
    },
  };
});

import { World, type CoreComponentRegistry } from "@arcadekernel/core";
import { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import type { SkCanvas } from "@shopify/react-native-skia";
import {
  SkiaRenderer,
  SkiaVignettePass,
  SkiaScreenFlashPass,
  SkiaSelectiveBloomPass,
} from "../index";

describe("SkiaRenderer Phase P2 post-process & layer toggles", () => {
  beforeEach(() => {
    mockSkiaDraws.drawRectCount = 0;
    mockSkiaDraws.radialGradientCount = 0;
  });

  it("executes SkiaVignettePass, SkiaScreenFlashPass, and toggleable SkiaSelectiveBloomPass", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource("ScreenConfig", { width: 400, height: 300, pixelRatio: 1 });
    world.setResource("ScreenFlash", { color: "#ffffff", alpha: 0.4, decayPerSec: 3 });

    const registry = new RenderLayerToggleRegistry();
    const renderer = new SkiaRenderer<CoreComponentRegistry>();
    renderer.setLayerRegistry(registry);

    renderer.registerLayer("post:vignette", {
      pass: "postProcess",
      drawer: new SkiaVignettePass(registry),
      costTier: "low",
    });
    renderer.registerLayer("post:flash", {
      pass: "postProcess",
      drawer: new SkiaScreenFlashPass(registry),
      costTier: "low",
    });
    renderer.registerLayer("post:bloom", {
      pass: "postProcess",
      drawer: new SkiaSelectiveBloomPass(registry),
      costTier: "high",
      autoDisableOnSlowFrame: true,
    });

    const mockCanvas = {
      save: jest.fn(),
      restore: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      clipRect: jest.fn(),
      drawRect: jest.fn(() => {
        mockSkiaDraws.drawRectCount++;
      }),
      drawCircle: jest.fn(),
    } as Partial<SkCanvas> as SkCanvas;

    renderer.render(world, mockCanvas);
    expect(mockSkiaDraws.radialGradientCount).toBe(1);
    // 1 background clear + 3 post-process drawRects
    expect(mockSkiaDraws.drawRectCount).toBe(4);

    mockSkiaDraws.drawRectCount = 0;
    registry.setEnabled("post:bloom", false);
    renderer.render(world, mockCanvas);
    expect(mockSkiaDraws.drawRectCount).toBe(3);
  });
});
