const mockPaintCalls = { count: 0 };
const mockColorCalls = { count: 0 };

interface MockPaintState {
  style: number;
  strokeCap: number;
  antiAlias: boolean;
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
        mockPaintCalls.count++;
        const state: MockPaintState = {
          style: 0,
          strokeCap: 0,
          antiAlias: false,
          color: "",
          blendMode: BlendMode.SrcOver,
          strokeWidth: 1,
          alphaf: 1,
        };
        const paintObj = {
          setStyle: jest.fn((v: number) => { state.style = v; }),
          setStrokeCap: jest.fn((v: number) => { state.strokeCap = v; }),
          setAntiAlias: jest.fn((v: boolean) => { state.antiAlias = v; }),
          setColor: jest.fn((v: string) => { state.color = v; }),
          setBlendMode: jest.fn((v: number) => { state.blendMode = v; }),
          setStrokeWidth: jest.fn((v: number) => { state.strokeWidth = v; }),
          setAlphaf: jest.fn((v: number) => { state.alphaf = v; }),
        };
        paintStates.set(paintObj, state);
        return paintObj;
      }),
      Color: jest.fn((value: string | number) => {
        mockColorCalls.count++;
        return `skia:${String(value)}`;
      }),
      XYWHRect: jest.fn((x: number, y: number, w: number, h: number) => ({ x, y, w, h })),
    },
  };
});

import {
  World,
  buildTrailRibbonGeometry,
  createTrailComponent,
  type CoreComponentRegistry,
  type TrailRibbonSegment,
} from "@arcadekernel/core";
import { BlendMode, Skia, type SkCanvas, type SkPaint } from "@shopify/react-native-skia";
import {
  SkiaTrailWorldEffect,
  drawSkiaTrailRibbon,
  resetSharedTrailPaintForTests,
} from "../SkiaTrailDrawer";

interface RecordedSkiaSegment {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  width: number;
  alpha: number;
  blendMode: number;
}

function createMockSkiaCanvas(): { canvas: SkCanvas; segments: RecordedSkiaSegment[] } {
  const segments: RecordedSkiaSegment[] = [];
  const canvas: Partial<SkCanvas> = {
    drawLine: jest.fn((x0: number, y0: number, x1: number, y1: number, paint: SkPaint) => {
      const state = paintStates.get(paint);
      if (!state) throw new Error("Expected mock SkPaint registered in paintStates");
      segments.push({
        fromX: x0,
        fromY: y0,
        toX: x1,
        toY: y1,
        color: state.color,
        width: state.strokeWidth,
        alpha: state.alphaf,
        blendMode: state.blendMode,
      });
    }),
  };
  return {
    canvas: canvas as SkCanvas,
    segments,
  };
}

describe("SkiaTrailDrawer", () => {
  beforeEach(() => {
    resetSharedTrailPaintForTests();
    mockPaintCalls.count = 0;
    mockColorCalls.count = 0;
    jest.clearAllMocks();
  });

  it("reuses a single SkPaint and cached SkColor across 1000 ribbon draws (zero steady-state allocations)", () => {
    const { canvas, segments } = createMockSkiaCanvas();
    const trail = createTrailComponent({
      maxLength: 8,
      width: 5,
      color: "#00f0ff",
      innerColor: "#ffffff",
      hotBlend: true,
    });
    trail.points[0] = { x: 0, y: 0 };
    trail.points[1] = { x: 10, y: 5 };
    trail.points[2] = { x: 20, y: 10 };
    trail.currentIndex = 2;
    trail.count = 3;

    for (let i = 0; i < 1000; i++) {
      drawSkiaTrailRibbon(canvas, trail);
    }

    expect(Skia.Paint).toHaveBeenCalledTimes(1);
    expect(mockPaintCalls.count).toBe(1);
    expect(mockColorCalls.count).toBe(2); // outerColor + innerColor cached
    expect(segments).toHaveLength(4000);
  });

  it("matches shared buildTrailRibbonGeometry segments, pass ordering, and hotBlend state", () => {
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

    const expected: TrailRibbonSegment[] = [];
    const expectedCount = buildTrailRibbonGeometry(
      trail,
      { headX: 50, headY: 14, includeCorePass: true },
      expected
    );

    const skiaOut = createMockSkiaCanvas();
    drawSkiaTrailRibbon(skiaOut.canvas, trail, { headX: 50, headY: 14 });

    const orderedExpected = [
      ...expected.slice(0, expectedCount).filter((s) => !s.isCore),
      ...expected.slice(0, expectedCount).filter((s) => s.isCore),
    ];

    expect(skiaOut.segments).toHaveLength(orderedExpected.length);
    for (let i = 0; i < orderedExpected.length; i++) {
      const exp = orderedExpected[i];
      const s = skiaOut.segments[i];
      expect(s.fromX).toBeCloseTo(exp.x0, 6);
      expect(s.fromY).toBeCloseTo(exp.y0, 6);
      expect(s.toX).toBeCloseTo(exp.x1, 6);
      expect(s.toY).toBeCloseTo(exp.y1, 6);
      expect(s.width).toBeCloseTo(exp.width, 6);
      expect(s.alpha).toBeCloseTo(exp.alpha, 6);
      expect(s.color).toBe(exp.isCore ? "skia:white" : "skia:cyan");
      expect(s.blendMode).toBe(exp.isCore ? BlendMode.Plus : BlendMode.SrcOver);
    }
  });

  it("draws visible trails via SkiaTrailWorldEffect and restores neutral paint state", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 35,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 35,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(entity, {
      type: "Render",
      shape: "ship",
      size: 10,
      color: "cyan",
      rotation: 0,
      angularVelocity: 0,
      opacity: 1,
      visible: true,
      order: 1,
      hitFlashFrames: 0,
    });
    const trail = createTrailComponent({ maxLength: 4, width: 3, hotBlend: true });
    trail.points[0] = { x: 0, y: 0 };
    trail.points[1] = { x: 15, y: 0 };
    trail.currentIndex = 1;
    trail.count = 2;
    world.addComponent(entity, trail);

    const { canvas, segments } = createMockSkiaCanvas();
    SkiaTrailWorldEffect.draw(canvas, world);

    // 2 outer segments + 2 core segments
    expect(segments).toHaveLength(4);
    expect(segments[0].fromX).toBe(0);
    expect(segments[1].toX).toBe(35);
    const sharedPaint = (Skia.Paint as jest.Mock).mock.results[0].value;
    expect(sharedPaint.setBlendMode).toHaveBeenLastCalledWith(BlendMode.SrcOver);
    expect(sharedPaint.setAlphaf).toHaveBeenLastCalledWith(1);
  });
});
