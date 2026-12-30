interface MockPaintState {
  color: string;
  blendMode: number;
  strokeWidth: number;
  alphaf: number;
}

const paintStates = new WeakMap<object, MockPaintState>();

jest.mock("@shopify/react-native-skia", () => {
  const PaintStyle = { Fill: 0, Stroke: 1 };
  const StrokeCap = { Butt: 0, Round: 1, Square: 2 };
  const BlendMode = { SrcOver: 3, Plus: 12 };

  return {
    PaintStyle,
    StrokeCap,
    BlendMode,
    ClipOp: { Intersect: 1 },
    Skia: {
      Paint: jest.fn(() => {
        const state: MockPaintState = {
          color: "",
          blendMode: BlendMode.SrcOver,
          strokeWidth: 1,
          alphaf: 1,
        };
        const paintObj = {
          setStyle: jest.fn(),
          setStrokeCap: jest.fn(),
          setAntiAlias: jest.fn(),
          setColor: jest.fn((v: string) => { state.color = v; }),
          setBlendMode: jest.fn((v: number) => { state.blendMode = v; }),
          setStrokeWidth: jest.fn((v: number) => { state.strokeWidth = v; }),
          setAlphaf: jest.fn((v: number) => { state.alphaf = v; }),
        };
        paintStates.set(paintObj, state);
        return paintObj;
      }),
      Color: jest.fn((value: string | number) => `skia:${String(value)}`),
      XYWHRect: jest.fn((x: number, y: number, w: number, h: number) => ({ x, y, w, h })),
    },
  };
});

import { createTrailComponent } from "@arcadekernel/core";
import { drawTrailRibbon } from "@arcadekernel/renderer-canvas";
import { BlendMode, type SkCanvas, type SkPaint } from "@shopify/react-native-skia";
import { drawSkiaTrailRibbon, resetSharedTrailPaintForTests } from "@arcadekernel/renderer-skia";

interface ParitySegment {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  width: number;
  alpha: number;
  additive: boolean;
}

describe("Canvas vs Skia trail ribbon parity", () => {
  beforeEach(() => {
    resetSharedTrailPaintForTests();
  });

  it("emits identical segment geometry, widths, alphas, pass order, and blend state across backends", () => {
    const trail = createTrailComponent({
      maxLength: 5,
      width: 6,
      color: "cyan",
      innerColor: "white",
      hotBlend: true,
    });
    trail.points[0] = { x: 40, y: 10 };
    trail.points[1] = { x: 10, y: 0 };
    trail.points[2] = { x: 20, y: 4 };
    trail.points[3] = { x: 30, y: 8 };
    trail.currentIndex = 0;
    trail.count = 4;

    const canvasSegments: ParitySegment[] = [];
    let curX = 0;
    let curY = 0;
    const ctx: Partial<CanvasRenderingContext2D> = {
      strokeStyle: "black",
      lineWidth: 1,
      lineCap: "butt",
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      save: jest.fn(),
      restore: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn((x: number, y: number) => {
        curX = x;
        curY = y;
      }),
      lineTo: jest.fn((x: number, y: number) => {
        canvasSegments.push({
          fromX: curX,
          fromY: curY,
          toX: x,
          toY: y,
          color: String(ctx.strokeStyle),
          width: ctx.lineWidth ?? 1,
          alpha: ctx.globalAlpha ?? 1,
          additive: ctx.globalCompositeOperation === "lighter",
        });
        curX = x;
        curY = y;
      }),
      stroke: jest.fn(),
    };

    const skiaSegments: ParitySegment[] = [];
    const skiaCanvas: Partial<SkCanvas> = {
      drawLine: jest.fn((x0: number, y0: number, x1: number, y1: number, paint: SkPaint) => {
        const state = paintStates.get(paint);
        if (!state) throw new Error("Missing SkPaint state");
        skiaSegments.push({
          fromX: x0,
          fromY: y0,
          toX: x1,
          toY: y1,
          color: state.color.replace(/^skia:/, ""),
          width: state.strokeWidth,
          alpha: state.alphaf,
          additive: state.blendMode === BlendMode.Plus,
        });
      }),
    };

    drawTrailRibbon(ctx as CanvasRenderingContext2D, trail, { headX: 50, headY: 14 });
    drawSkiaTrailRibbon(skiaCanvas as SkCanvas, trail, { headX: 50, headY: 14 });

    expect(skiaSegments).toEqual(canvasSegments);
  });
});
