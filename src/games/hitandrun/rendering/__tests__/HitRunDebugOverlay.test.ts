import { World, CoreComponentRegistry, ShapeDrawer } from "@arcadekernel/core";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import {
  drawHitRunDebugOverlay,
  drawHitRunDebugWorldOverlay,
  HIT_RUN_DEBUG_OVERLAY_RESOURCE
} from "../HitRunDebugOverlay";

describe("HitRunDebugOverlay", () => {
  let world: World<CoreComponentRegistry>;
  let ctx: CanvasRenderingContext2D;

  beforeEach(() => {
    world = new World<CoreComponentRegistry>();
    ctx = {
      save: jest.fn(),
      restore: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      stroke: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      fillText: jest.fn(),
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      setLineDash: jest.fn()
    } as unknown as CanvasRenderingContext2D;
  });

  it("does nothing if debug overlay resource is not enabled", () => {
    drawHitRunDebugOverlay.draw(ctx, world);
    drawHitRunDebugWorldOverlay.draw(ctx, world);
    expect(ctx.save).not.toHaveBeenCalled();
  });

  it("screen-space drawer only draws the metrics HUD text", () => {
    world.setResource(HIT_RUN_DEBUG_OVERLAY_RESOURCE, true);

    drawHitRunDebugOverlay.draw(ctx, world);

    expect(ctx.fillText).toHaveBeenCalledWith(
      expect.stringContaining("spawns/tick"),
      10,
      20
    );
    expect(ctx.fillText).not.toHaveBeenCalledWith(
      expect.stringContaining("depthMin"),
      expect.any(Number),
      expect.any(Number)
    );
    expect(ctx.arc).not.toHaveBeenCalled();
  });

  it("world-space drawer draws depth boundary lines and entity gizmos", () => {
    world.setResource(HIT_RUN_DEBUG_OVERLAY_RESOURCE, true);

    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 100,
      y: 350,
      worldX: 100,
      worldY: 350,
      rotation: 0,
      worldRotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    world.addComponent(entity, {
      type: "BeltElevation",
      z: 20,
      vz: 0,
      grounded: false
    });
    world.addComponent(entity, {
      type: "Collider2D",
      shape: { type: "aabb", halfWidth: 10, halfHeight: 15 },
      layer: 1,
      mask: 0xffff,
      offsetX: 0,
      offsetY: 0,
      isTrigger: false,
      enabled: true
    });

    drawHitRunDebugWorldOverlay.draw(ctx, world);

    expect(ctx.save).toHaveBeenCalled();
    expect(ctx.fillText).toHaveBeenCalledWith("depthMin: 280", expect.any(Number), expect.any(Number));
    expect(ctx.fillText).toHaveBeenCalledWith("depthMax: 520", expect.any(Number), expect.any(Number));
    expect(ctx.fillText).toHaveBeenCalledWith("y:350 z:20", expect.any(Number), expect.any(Number));
    expect(ctx.restore).toHaveBeenCalled();
  });
});

/**
 * Composition guard: world-space debug markers must land at the same screen
 * position as the entity itself under camera scroll AND camera VisualOffset.
 * The old background-effect overlay drew raw world coordinates before the
 * camera transform, so markers drifted away from actors as the camera moved.
 */
describe("HitRunDebugOverlay camera alignment (composed renderer)", () => {
  class MatrixTracker {
    public a = 1; public b = 0; public c = 0; public d = 1; public e = 0; public f = 0;
    private stack: Array<[number, number, number, number, number, number]> = [];
    public arcs: Array<{ x: number; y: number }> = [];
    public rects: Array<{ x: number; y: number; w: number; h: number }> = [];

    public save(): void { this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]); }
    public restore(): void {
      const m = this.stack.pop();
      if (m) [this.a, this.b, this.c, this.d, this.e, this.f] = m;
    }
    public translate(x: number, y: number): void {
      this.e += this.a * x + this.c * y;
      this.f += this.b * x + this.d * y;
    }
    public scale(x: number, y: number): void {
      this.a *= x; this.b *= x; this.c *= y; this.d *= y;
    }
    public recordArc(x: number, y: number): void {
      this.arcs.push({ x: this.e + this.a * x, y: this.f + this.d * y });
    }
    public recordRect(x: number, y: number, w: number, h: number): void {
      this.rects.push({ x: this.e + this.a * x, y: this.f + this.d * y, w: this.a * w, h: this.d * h });
    }
  }

  function createMockCtx(tracker: MatrixTracker): CanvasRenderingContext2D {
    const noop = () => undefined;
    return Object.assign(Object.create(null), {
      canvas: { width: 800, height: 600 },
      globalAlpha: 1,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      save: () => tracker.save(),
      restore: () => tracker.restore(),
      translate: (x: number, y: number) => tracker.translate(x, y),
      scale: (x: number, y: number) => tracker.scale(x, y),
      rotate: noop,
      setTransform: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      rect: noop,
      clip: noop,
      ellipse: noop,
      arc: (x: number, y: number) => tracker.recordArc(x, y),
      fill: noop,
      stroke: noop,
      fillRect: (x: number, y: number, w: number, h: number) => {
        if (x === 0 && y === 0 && w === 800 && h === 600) return;
        tracker.recordRect(x, y, w, h);
      },
      strokeRect: (x: number, y: number, w: number, h: number) => tracker.recordRect(x, y, w, h),
      fillText: noop,
      clearRect: noop,
      setLineDash: noop,
      measureText: () => ({ width: 10 })
    });
  }

  it.each([false, true])(
    "feet gizmo coincides with the entity draw origin (shake=%s)",
    (shake) => {
      const world = new World<CoreComponentRegistry>();
      world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600 });
      world.setResource("ScreenConfig", { width: 800, height: 600 });
      world.setResource(HIT_RUN_DEBUG_OVERLAY_RESOURCE, true);

      const camera = world.createEntity();
      world.addComponent(camera, {
        type: "Camera2D",
        x: 300,
        y: 0,
        zoom: 1,
        isMain: true,
        targetX: 300,
        targetY: 0
      });
      if (shake) {
        world.addComponent(camera, { type: "VisualOffset", offsetX: 6, offsetY: -9 });
      }

      const entity = world.createEntity();
      world.addComponent(entity, {
        type: "Transform",
        x: 600,
        y: 400,
        worldX: 600,
        worldY: 400,
        rotation: 0,
        worldRotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entity, {
        type: "Render",
        visible: true,
        opacity: 1,
        order: 0,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        shape: "marker",
        color: "#ffffff"
      });

      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      const marker: ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
        draw(ctx) {
          ctx.fillRect(-2, -2, 4, 4);
        }
      };
      renderer.registerShape("marker", marker);
      renderer.registerWorldEffect("hit_run_debug_world", drawHitRunDebugWorldOverlay);

      renderer.render(world, createMockCtx(tracker));

      const expectedX = 600 - 300 - (shake ? 6 : 0);
      const expectedY = 400 - (shake ? -9 : 0);

      // Entity marker rect center.
      const feet = tracker.rects.find((r) => Math.abs(r.w - 4) < 0.001 && Math.abs(r.h - 4) < 0.001);
      expect(feet).toBeDefined();
      expect(feet!.x + 2).toBeCloseTo(expectedX, 5);
      expect(feet!.y + 2).toBeCloseTo(expectedY, 5);

      // Debug feet dot (radius 2.5 arc at the entity world position).
      const dot = tracker.arcs.find(
        (p) => Math.abs(p.x - expectedX) < 0.001 && Math.abs(p.y - expectedY) < 0.001
      );
      expect(dot).toBeDefined();
    }
  );
});