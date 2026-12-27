import { World, createTrailComponent, type CoreComponentRegistry } from "@arcadekernel/core";
import { CanvasTrailWorldEffect, drawTrailRibbon } from "../CanvasTrailDrawer";

interface RecordedSegment {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  strokeStyle: string;
  lineWidth: number;
  globalAlpha: number;
  compositeOp: string;
}

interface MockRibbonCtx {
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  segments: RecordedSegment[];
  save: jest.Mock;
  restore: jest.Mock;
  beginPath: jest.Mock;
  moveTo: jest.Mock;
  lineTo: jest.Mock;
  stroke: jest.Mock;
}

function createMockRibbonCtx(): MockRibbonCtx {
  const stack: Array<{
    strokeStyle: string;
    lineWidth: number;
    lineCap: CanvasLineCap;
    globalAlpha: number;
    globalCompositeOperation: GlobalCompositeOperation;
  }> = [];
  const segments: RecordedSegment[] = [];
  let curX = 0;
  let curY = 0;

  const ctx: MockRibbonCtx = {
    strokeStyle: "black",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    segments,
    save: jest.fn(() => {
      stack.push({
        strokeStyle: ctx.strokeStyle,
        lineWidth: ctx.lineWidth,
        lineCap: ctx.lineCap,
        globalAlpha: ctx.globalAlpha,
        globalCompositeOperation: ctx.globalCompositeOperation
      });
    }),
    restore: jest.fn(() => {
      const prev = stack.pop();
      if (prev) {
        ctx.strokeStyle = prev.strokeStyle;
        ctx.lineWidth = prev.lineWidth;
        ctx.lineCap = prev.lineCap;
        ctx.globalAlpha = prev.globalAlpha;
        ctx.globalCompositeOperation = prev.globalCompositeOperation;
      }
    }),
    beginPath: jest.fn(),
    moveTo: jest.fn((x: number, y: number) => {
      curX = x;
      curY = y;
    }),
    lineTo: jest.fn((x: number, y: number) => {
      segments.push({
        fromX: curX,
        fromY: curY,
        toX: x,
        toY: y,
        strokeStyle: ctx.strokeStyle,
        lineWidth: ctx.lineWidth,
        globalAlpha: ctx.globalAlpha,
        compositeOp: ctx.globalCompositeOperation
      });
      curX = x;
      curY = y;
    }),
    stroke: jest.fn()
  };

  return ctx;
}

function asRenderingContext(ctx: MockRibbonCtx): CanvasRenderingContext2D {
  return ctx as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D;
}

describe("CanvasTrailDrawer", () => {
  it("is a no-op for 0 or 1 recorded points", () => {
    const ctx = createMockRibbonCtx();
    const emptyTrail = createTrailComponent({ maxLength: 6 });
    drawTrailRibbon(asRenderingContext(ctx), emptyTrail);
    expect(ctx.stroke).not.toHaveBeenCalled();

    emptyTrail.points[0] = { x: 10, y: 20 };
    emptyTrail.currentIndex = 0;
    emptyTrail.count = 1;
    drawTrailRibbon(asRenderingContext(ctx), emptyTrail);
    expect(ctx.stroke).not.toHaveBeenCalled();
  });

  it("draws chronological segments across ring buffer wraparound without allocating arrays", () => {
    const ctx = createMockRibbonCtx();
    const trail = createTrailComponent({
      maxLength: 4,
      width: 4,
      color: "cyan",
      hotBlend: false
    });

    // Simulate 6 writes into a 4-slot ring buffer: chronological order is (30,0)->(40,0)->(50,0)->(60,0)
    trail.points[0] = { x: 50, y: 0 };
    trail.points[1] = { x: 60, y: 0 };
    trail.points[2] = { x: 30, y: 0 };
    trail.points[3] = { x: 40, y: 0 };
    trail.currentIndex = 1;
    trail.count = 4;

    drawTrailRibbon(asRenderingContext(ctx), trail);

    expect(ctx.segments.map((s) => [s.fromX, s.toX])).toEqual([
      [30, 40],
      [40, 50],
      [50, 60]
    ]);
    expect(ctx.segments[0].lineWidth).toBeLessThan(ctx.segments[2].lineWidth);
    expect(ctx.segments[0].globalAlpha).toBeLessThan(ctx.segments[2].globalAlpha);
  });

  it("skips discontinuity jumps exceeding maxDiscontinuitySq", () => {
    const ctx = createMockRibbonCtx();
    const trail = createTrailComponent({
      maxLength: 4,
      maxDiscontinuitySq: 100,
      hotBlend: false
    });
    trail.points[0] = { x: 0, y: 0 };
    trail.points[1] = { x: 5, y: 0 };
    trail.points[2] = { x: 500, y: 0 };
    trail.points[3] = { x: 506, y: 0 };
    trail.currentIndex = 3;
    trail.count = 4;

    drawTrailRibbon(asRenderingContext(ctx), trail);

    expect(ctx.segments.map((s) => [s.fromX, s.toX])).toEqual([
      [0, 5],
      [500, 506]
    ]);
  });

  it("applies additive hotBlend core and restores globalCompositeOperation cleanly", () => {
    const ctx = createMockRibbonCtx();
    const trail = createTrailComponent({
      maxLength: 4,
      width: 4,
      color: "cyan",
      innerColor: "white",
      hotBlend: true
    });
    trail.points[0] = { x: 0, y: 0 };
    trail.points[1] = { x: 10, y: 0 };
    trail.points[2] = { x: 20, y: 0 };
    trail.currentIndex = 2;
    trail.count = 3;

    drawTrailRibbon(asRenderingContext(ctx), trail);

    expect(ctx.segments).toHaveLength(4);
    expect(ctx.segments.slice(0, 2).every((s) => s.compositeOp === "source-over" && s.strokeStyle === "cyan")).toBe(true);
    expect(ctx.segments.slice(2, 4).every((s) => s.compositeOp === "lighter" && s.strokeStyle === "white")).toBe(true);
    expect(ctx.globalCompositeOperation).toBe("source-over");
    expect(ctx.globalAlpha).toBe(1);
    expect(ctx.save).toHaveBeenCalledTimes(1);
    expect(ctx.restore).toHaveBeenCalledTimes(1);
  });

  it("draws visible entity trails via CanvasTrailWorldEffect", () => {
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
      dirty: false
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
      hitFlashFrames: 0
    });
    const trail = createTrailComponent({ maxLength: 4, width: 3, hotBlend: false });
    trail.points[0] = { x: 0, y: 0 };
    trail.points[1] = { x: 15, y: 0 };
    trail.currentIndex = 1;
    trail.count = 2;
    world.addComponent(entity, trail);

    const ctx = createMockRibbonCtx();
    CanvasTrailWorldEffect.draw(asRenderingContext(ctx), world);

    // 1 recorded segment + 1 head bridge from (15,0) to (35,0)
    expect(ctx.segments.map((s) => [s.fromX, s.toX])).toEqual([
      [0, 15],
      [15, 35]
    ]);
  });
});
