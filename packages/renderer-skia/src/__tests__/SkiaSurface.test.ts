const mockStats = {
  paintCalls: 0,
  pathCalls: 0,
  colorCalls: 0,
  recorderCalls: 0,
  pictureDisposes: 0,
  drawnCircles: 0,
  drawnPictures: 0,
};

jest.mock("@shopify/react-native-skia", () => {
  const PaintStyle = { Fill: 0, Stroke: 1 };
  const StrokeCap = { Butt: 0, Round: 1, Square: 2 };
  const StrokeJoin = { Miter: 0, Round: 1, Bevel: 2 };
  const BlendMode = { SrcOver: 3, Plus: 12, Multiply: 24 };
  const ClipOp = { Intersect: 1 };
  const TileMode = { Clamp: 0 };

  const createMockCanvas = () => ({
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    scale: jest.fn(),
    clipRect: jest.fn(),
    drawRect: jest.fn(),
    drawCircle: jest.fn(() => { mockStats.drawnCircles++; }),
    drawLine: jest.fn(),
    drawPath: jest.fn(),
    drawArc: jest.fn(),
    drawText: jest.fn(),
    drawPicture: jest.fn(() => { mockStats.drawnPictures++; }),
  });

  return {
    PaintStyle,
    StrokeCap,
    StrokeJoin,
    BlendMode,
    ClipOp,
    TileMode,
    Skia: {
      Paint: jest.fn(() => {
        mockStats.paintCalls++;
        return {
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
        };
      }),
      Path: {
        Make: jest.fn(() => {
          mockStats.pathCalls++;
          return {
            reset: jest.fn(),
            moveTo: jest.fn(),
            lineTo: jest.fn(),
            close: jest.fn(),
          };
        }),
      },
      Color: jest.fn((v: string) => {
        mockStats.colorCalls++;
        return `sk:${v}`;
      }),
      XYWHRect: jest.fn((x: number, y: number, w: number, h: number) => ({ x, y, w, h })),
      Point: jest.fn((x: number, y: number) => ({ x, y })),
      PathEffect: {
        MakeDash: jest.fn(() => ({})),
      },
      Shader: {
        MakeLinearGradient: jest.fn(() => ({})),
        MakeRadialGradient: jest.fn(() => ({})),
      },
      Font: jest.fn(() => ({
        measureText: jest.fn(() => ({ width: 40 })),
      })),
      PictureRecorder: jest.fn(() => {
        mockStats.recorderCalls++;
        return {
          beginRecording: jest.fn(() => createMockCanvas()),
          finishRecordingAsPicture: jest.fn(() => ({
            dispose: jest.fn(() => { mockStats.pictureDisposes++; }),
          })),
        };
      }),
    },
    __createMockCanvas: createMockCanvas,
  };
});

import { SeededRandom } from "@arcadekernel/core";
import { VisualFXController } from "@arcadekernel/renderer-2d";
import type { SkCanvas } from "@shopify/react-native-skia";
import { SkiaSurface } from "../SkiaSurface";

describe("SkiaSurface", () => {
  beforeEach(() => {
    mockStats.paintCalls = 0;
    mockStats.pathCalls = 0;
    mockStats.colorCalls = 0;
    mockStats.recorderCalls = 0;
    mockStats.pictureDisposes = 0;
    mockStats.drawnCircles = 0;
    mockStats.drawnPictures = 0;
  });

  it("reuses pooled SkPaint and SkPath across frames and caches SkPicture layers with dispose", () => {
    const skiaMock = jest.requireMock("@shopify/react-native-skia") as {
      __createMockCanvas: () => SkCanvas;
    };
    const canvas = skiaMock.__createMockCanvas();
    const surface = new SkiaSurface(canvas, { maxCachedLayers: 2 });

    // Only 2 SkPaint (fill+stroke) and 1 scratch SkPath allocated on construction
    expect(mockStats.paintCalls).toBe(2);
    expect(mockStats.pathCalls).toBe(1);

    const fx = new VisualFXController({ craterFillColor: "brown", craterRimColor: "orange" });
    const rng = new SeededRandom(123);
    fx.emitParticleBurst(10, 10, 5, rng, {
      minSpeed: 10,
      maxSpeed: 30,
      minLife: 0.5,
      maxLife: 1.0,
      minSize: 2,
      maxSize: 4,
      color: "yellow",
    });
    fx.emitCrater([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }]);
    fx.step(0.1);
    fx.render(surface);

    expect(mockStats.drawnCircles).toBe(5);
    expect(mockStats.paintCalls).toBe(2);
    expect(mockStats.pathCalls).toBe(1);

    // Cache hit & LRU eviction with dispose()
    surface.drawCachedLayer("arena:1", 200, 100, (s) => s.fillRect(0, 0, 200, 100));
    surface.drawCachedLayer("arena:1", 200, 100, (s) => s.fillRect(0, 0, 200, 100));
    surface.drawCachedLayer("arena:2", 200, 100, (s) => s.fillRect(0, 0, 200, 100));
    surface.drawCachedLayer("arena:3", 200, 100, (s) => s.fillRect(0, 0, 200, 100));

    expect(mockStats.recorderCalls).toBe(3);
    expect(mockStats.drawnPictures).toBe(4);
    expect(mockStats.pictureDisposes).toBe(1); // arena:1 evicted

    surface.dispose();
    expect(mockStats.pictureDisposes).toBe(3); // arena:2 and arena:3 disposed
  });
});
