/**
 * World-effect pass contract (Canvas backend).
 *
 * registerWorldEffect drawers must run AFTER the camera transform (position,
 * zoom and camera VisualOffset) and BEFORE entities, so world-anchored geometry
 * (walkable floors, ground decals) shares the exact transform applied to
 * entities. Screen backgrounds draw before viewport transforms and clipping;
 * viewport backgrounds remain clipped; foreground effects draw above entities
 * in camera space.
 */
import { World, CoreComponentRegistry, EffectDrawer, ShapeDrawer } from "@arcadekernel/core";
import { CanvasRenderer } from "../CanvasRenderer";

/** Minimal affine matrix [a, b, c, d, e, f] tracker for a mock 2D context. */
class MatrixTracker {
  public a = 1;
  public b = 0;
  public c = 0;
  public d = 1;
  public e = 0;
  public f = 0;
  private stack: Array<[number, number, number, number, number, number]> = [];
  public drawOrigins: Array<{ x: number; y: number; tag?: string }> = [];
  public operations: string[] = [];

  public save(): void {
    this.operations.push("save");
    this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]);
  }

  public restore(): void {
    this.operations.push("restore");
    const m = this.stack.pop();
    if (m) [this.a, this.b, this.c, this.d, this.e, this.f] = m;
  }

  public translate(x: number, y: number): void {
    this.operations.push("translate");
    this.e += this.a * x + this.c * y;
    this.f += this.b * x + this.d * y;
  }

  public scale(x: number, y: number): void {
    this.operations.push("scale");
    this.a *= x;
    this.b *= x;
    this.c *= y;
    this.d *= y;
  }

  public recordDraw(tag?: string): void {
    this.drawOrigins.push({ x: this.e, y: this.f, tag });
  }

  /** Record the draw-space position of a rect's top-left corner (rx, ry). */
  public recordRect(rx: number, ry: number): void {
    this.drawOrigins.push({
      x: this.e + this.a * rx + this.c * ry,
      y: this.f + this.b * rx + this.d * ry
    });
  }
}

function createMockCtx(tracker: MatrixTracker): CanvasRenderingContext2D {
  const noop = () => undefined;
  return Object.assign(Object.create(null), {
    canvas: { width: 800, height: 600 },
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: noop,
    setTransform: noop,
    beginPath: noop,
    rect: noop,
    clip: () => tracker.operations.push("clip"),
    arc: noop,
    moveTo: noop,
    lineTo: noop,
    fill: () => tracker.recordDraw(),
    stroke: () => tracker.recordDraw(),
    fillRect: (x: number, y: number, w: number, h: number) => {
      tracker.operations.push("fillRect");
      // Skip the renderer's full-screen black clear at the start of each frame.
      if (x === 0 && y === 0 && w === VIEWPORT.width && h === VIEWPORT.height) return;
      tracker.recordRect(x, y);
    },
    fillText: () => tracker.recordDraw(),
    clearRect: noop
  });
}

const VIEWPORT = { width: 800, height: 600 };

function createWorld(camera?: { x: number; y: number; zoom: number; voX?: number; voY?: number }): World<CoreComponentRegistry> {
  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", { viewportWidth: VIEWPORT.width, viewportHeight: VIEWPORT.height });
  world.setResource("ScreenConfig", { ...VIEWPORT });

  if (camera) {
    const cam = world.createEntity();
    world.addComponent(cam, {
      type: "Camera2D",
      x: camera.x,
      y: camera.y,
      zoom: camera.zoom,
      isMain: true,
      targetX: camera.x,
      targetY: camera.y
    });
    if (camera.voX !== undefined || camera.voY !== undefined) {
      world.addComponent(cam, {
        type: "VisualOffset",
        offsetX: camera.voX ?? 0,
        offsetY: camera.voY ?? 0
      });
    }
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
  return world;
}

/** Shape drawer that records the draw-space origin of the entity. */
const markerDrawer: ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
  draw(ctx) {
    ctx.fillRect(0, 0, 4, 4);
  }
};

describe("CanvasRenderer world-effect pass", () => {
  it("world effects share the exact camera transform applied to entities (position + zoom + VisualOffset)", () => {
    const world = createWorld({ x: 300, y: 40, zoom: 2, voX: 5, voY: -7 });
    const tracker = new MatrixTracker();
    const renderer = new CanvasRenderer();
    renderer.registerShape("marker", markerDrawer);

    const worldEffect: EffectDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
      draw(ctx) {
        // Draw a world-space rect anchored at the entity's world position.
        ctx.fillRect(600, 400, 10, 10);
      }
    };
    renderer.registerWorldEffect("floor", worldEffect);

    renderer.render(world, createMockCtx(tracker));

    // Shared camera contract (CameraTransform.applyCameraTransform): scale(zoom)
    // then translate(-(camera + visualOffset)), so the camera origin and
    // VisualOffset are world-space values magnified by zoom. Letterbox scale 1.
    // Screen origin = zoom * (world - camera - visualOffset).
    const expectedX = 2 * (600 - 300 - 5);
    const expectedY = 2 * (400 - 40 - (-7));
    const origins = tracker.drawOrigins;
    expect(origins.length).toBeGreaterThanOrEqual(2);
    // First draw = world effect, second = entity marker; both must coincide.
    expect(origins[0].x).toBeCloseTo(expectedX, 5);
    expect(origins[0].y).toBeCloseTo(expectedY, 5);
    expect(origins[1].x).toBeCloseTo(expectedX, 5);
    expect(origins[1].y).toBeCloseTo(expectedY, 5);
  });

  it("draw order: background (screen space) -> world (camera space) -> entities", () => {
    const world = createWorld({ x: 300, y: 0, zoom: 1 });
    const tracker = new MatrixTracker();
    const renderer = new CanvasRenderer();
    renderer.registerShape("marker", markerDrawer);

    const order: string[] = [];
    renderer.registerBackgroundEffect("bg", {
      draw(ctx) {
        order.push("background");
        // Background is screen space: no camera translation applied yet.
        ctx.fillRect(0, 0, 1, 1);
        expect(tracker.e).toBe(0);
        expect(tracker.f).toBe(0);
      }
    });
    renderer.registerWorldEffect("world", {
      draw(ctx) {
        order.push("world");
        ctx.fillRect(0, 0, 1, 1);
        // Camera already applied: world origin maps to -camX.
        expect(tracker.e).toBe(-300);
      }
    });
    renderer.registerShape("marker", {
      draw(ctx) {
        order.push("entity");
        ctx.fillRect(0, 0, 1, 1);
      }
    });

    renderer.render(world, createMockCtx(tracker));

    expect(order).toEqual(["background", "world", "entity"]);
  });

  it("world effects still run without a main camera (identity transform)", () => {
    const world = createWorld();
    const tracker = new MatrixTracker();
    const renderer = new CanvasRenderer();
    renderer.registerShape("marker", markerDrawer);

    let called = false;
    renderer.registerWorldEffect("floor", {
      draw(ctx) {
        called = true;
        ctx.fillRect(600, 400, 10, 10);
        expect(tracker.e).toBe(0);
        expect(tracker.f).toBe(0);
      }
    });

    renderer.render(world, createMockCtx(tracker));

    expect(called).toBe(true);
    // Entity and world effect coincide at the raw world position.
    expect(tracker.drawOrigins[0]).toMatchObject({ x: 600, y: 400 });
    expect(tracker.drawOrigins[1]).toMatchObject({ x: 600, y: 400 });
  });

  it("draws screen backgrounds after clear but before viewport transforms and clipping", () => {
    const world = createWorld();
    world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600 });
    world.setResource("ScreenConfig", { width: 400, height: 600 });

    const tracker = new MatrixTracker();
    const renderer = new CanvasRenderer();
    renderer.registerScreenBackgroundEffect("bleed", {
      draw(_ctx, activeWorld) {
        expect(activeWorld.getResource("ScreenConfig")).toEqual({ width: 400, height: 600 });
        tracker.operations.push("screen-background");
      }
    });
    renderer.registerBackgroundEffect("viewport", {
      draw() {
        tracker.operations.push("viewport-background");
      }
    });

    renderer.render(world, createMockCtx(tracker));

    const clearIndex = tracker.operations.indexOf("fillRect");
    const screenBackgroundIndex = tracker.operations.indexOf("screen-background");
    const viewportTransformIndex = tracker.operations.indexOf("translate");
    const viewportClipIndex = tracker.operations.indexOf("clip");
    const viewportBackgroundIndex = tracker.operations.indexOf("viewport-background");

    expect(screenBackgroundIndex).toBeGreaterThan(clearIndex);
    expect(screenBackgroundIndex).toBeLessThan(viewportTransformIndex);
    expect(screenBackgroundIndex).toBeLessThan(viewportClipIndex);
    expect(viewportBackgroundIndex).toBeGreaterThan(viewportClipIndex);
  });


  it("does not save/restore when the screen background registry is empty", () => {
    const world = createWorld();
    const tracker = new MatrixTracker();
    const renderer = new CanvasRenderer();

    renderer.render(world, createMockCtx(tracker));

    const clearIndex = tracker.operations.indexOf("fillRect");
    expect(clearIndex).toBeGreaterThanOrEqual(0);
    // Without a screen-space drawer, the next operations are the viewport
    // save followed by its transform—not an empty pass save/restore pair.
    expect(tracker.operations[clearIndex + 1]).toBe("save");
    expect(tracker.operations[clearIndex + 2]).toBe("translate");
  });
});