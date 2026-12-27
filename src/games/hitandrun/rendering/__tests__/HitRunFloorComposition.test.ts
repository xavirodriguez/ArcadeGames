/**
 * Floor composition guard: renderer backend + real walkable-floor world pass.
 *
 * Contract: the walkable band is WORLD geometry. Its edges must map to the same
 * screen positions as entity feet at the same world Y, under camera scroll AND
 * camera VisualOffset (screen shake), on both Canvas and Skia, on both themes.
 * The old screen-space backdrop kept the band fixed while shake moved actors,
 * making characters appear to leave the floor.
 */
import { World, CoreComponentRegistry, ShapeDrawer } from "@arcadekernel/core";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { SkiaRenderer } from "@arcadekernel/renderer-skia";
import {
  createHitRunPresentationSession,
  HIT_RUN_PRESENTATION_SESSION_RESOURCE
} from "../theme/HitRunPresentationSession";
import { drawHitRunWalkableFloor, drawHitRunWalkableFloorSkia } from "../HitRunWalkableFloor";
import { BELT_MOVEMENT_CONFIG_RESOURCE } from "../../belt/BeltMovementTypes";

jest.mock("@shopify/react-native-skia", () => {
  const makePaint = () => ({
    reset: jest.fn(),
    setStyle: jest.fn(),
    setColor: jest.fn(),
    setAlphaf: jest.fn(),
    setAntiAlias: jest.fn(),
    setStrokeWidth: jest.fn(),
    setStrokeCap: jest.fn(),
    setStrokeJoin: jest.fn(),
    setShader: jest.fn(),
    setColorFilter: jest.fn(),
    dispose: jest.fn()
  });
  const makePath = () => ({
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadTo: jest.fn(),
    cubicTo: jest.fn(),
    close: jest.fn()
  });
  return {
    Skia: {
      Paint: makePaint,
      PaintStyle: { Fill: 0, Stroke: 1 },
      Color: (value: string) => value,
      XYWHRect: (x: number, y: number, w: number, h: number) => ({ x, y, width: w, height: h }),
      Path: { Make: makePath },
      Point: (x: number, y: number) => [x, y],
      Font: (_typeface: unknown, size: number) => ({
        measureText: (text: string) => ({ width: text.length * size * 0.5 }),
        getMetrics: () => ({ ascent: -size * 0.8, descent: size * 0.2 })
      }),
      Shader: {
        MakeLinearGradient: jest.fn(() => ({})),
        MakeTwoPointConicalGradient: jest.fn(() => ({}))
      }
    },
    PaintStyle: { Fill: 0, Stroke: 1 },
    ClipOp: { Intersect: 0, Difference: 1 },
    StrokeCap: { Butt: 0, Round: 1, Square: 2 },
    StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
    TileMode: { Clamp: 0, Repeat: 1, Mirror: 2 },
    BlendMode: { SrcIn: 0 }
  };
});

/** Affine matrix tracker that also captures rect geometry in draw space. */
class MatrixTracker {
  public a = 1;
  public b = 0;
  public c = 0;
  public d = 1;
  public e = 0;
  public f = 0;
  private stack: Array<[number, number, number, number, number, number]> = [];
  public rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  public origins: Array<{ x: number; y: number }> = [];

  public save(): void {
    this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]);
  }

  public restore(): void {
    const m = this.stack.pop();
    if (m) [this.a, this.b, this.c, this.d, this.e, this.f] = m;
  }

  public translate(x: number, y: number): void {
    this.e += this.a * x + this.c * y;
    this.f += this.b * x + this.d * y;
  }

  public scale(x: number, y: number): void {
    this.a *= x;
    this.b *= x;
    this.c *= y;
    this.d *= y;
  }

  public recordRect(x: number, y: number, w: number, h: number): void {
    this.rects.push({
      x: this.e + this.a * x + this.c * y,
      y: this.f + this.b * x + this.d * y,
      w: this.a * w,
      h: this.d * h
    });
  }

  public recordOrigin(): void {
    this.origins.push({ x: this.e, y: this.f });
  }
}

const VIEWPORT = { width: 800, height: 600 };
const DEPTH_MIN = 280;
const DEPTH_MAX = 520;
const CAMERA_X = 300;
const SHAKE = { x: 6, y: -9 };
const FEET_WORLD = { x: 600, y: DEPTH_MAX };

function createWorld(themeId: string, shake: boolean): World<CoreComponentRegistry> {
  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", { viewportWidth: VIEWPORT.width, viewportHeight: VIEWPORT.height });
  world.setResource("ScreenConfig", { ...VIEWPORT });
  world.setResource(BELT_MOVEMENT_CONFIG_RESOURCE, {
    maxSpeedX: 160,
    maxSpeedY: 110,
    acceleration: 900,
    deceleration: 1100,
    hopImpulse: -220,
    hopGravity: 980,
    hopMaxAirSeconds: 0.45,
    depthMin: DEPTH_MIN,
    depthMax: DEPTH_MAX
  });
  world.setResource(
    HIT_RUN_PRESENTATION_SESSION_RESOURCE,
    createHitRunPresentationSession(themeId, "floor-" + themeId, 51)
  );

  const camera = world.createEntity();
  world.addComponent(camera, {
    type: "Camera2D",
    x: CAMERA_X,
    y: 0,
    zoom: 1,
    isMain: true,
    targetX: CAMERA_X,
    targetY: 0
  });
  if (shake) {
    world.addComponent(camera, {
      type: "VisualOffset",
      offsetX: SHAKE.x,
      offsetY: SHAKE.y
    });
  }

  const actor = world.createEntity();
  world.addComponent(actor, {
    type: "Transform",
    x: FEET_WORLD.x,
    y: FEET_WORLD.y,
    worldX: FEET_WORLD.x,
    worldY: FEET_WORLD.y,
    rotation: 0,
    worldRotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false
  });
  world.addComponent(actor, {
    type: "Render",
    visible: true,
    opacity: 1,
    order: 0,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    shape: "feet_marker",
    color: "#ffffff"
  });
  return world;
}

function createCanvasMock(tracker: MatrixTracker): CanvasRenderingContext2D {
  const noop = () => undefined;
  return Object.assign(Object.create(null), {
    canvas: { width: VIEWPORT.width, height: VIEWPORT.height },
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
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    rect: noop,
    clip: noop,
    arc: noop,
    ellipse: noop,
    fill: () => tracker.recordOrigin(),
    stroke: () => tracker.recordOrigin(),
    fillRect: (x: number, y: number, w: number, h: number) => {
      if (x === 0 && y === 0 && w === VIEWPORT.width && h === VIEWPORT.height) return;
      tracker.recordRect(x, y, w, h);
    },
    strokeRect: (x: number, y: number, w: number, h: number) => tracker.recordRect(x, y, w, h),
    fillText: () => tracker.recordOrigin(),
    clearRect: noop,
    drawImage: () => tracker.recordOrigin(),
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  });
}

function createSkiaCanvasMock(tracker: MatrixTracker): Record<string, unknown> {
  return {
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (degrees: number) => {
      const r = (degrees * Math.PI) / 180;
      const cos = Math.cos(r);
      const sin = Math.sin(r);
      const { a, b, c, d } = tracker;
      tracker.a = a * cos + c * sin;
      tracker.b = b * cos + d * sin;
      tracker.c = c * cos - a * sin;
      tracker.d = d * cos - b * sin;
    },
    clipRect: () => undefined,
    drawRect: (rect: { x: number; y: number; width: number; height: number }) => {
      if (rect.x === 0 && rect.y === 0 && rect.width === VIEWPORT.width && rect.height === VIEWPORT.height) return;
      tracker.recordRect(rect.x, rect.y, rect.width, rect.height);
    },
    drawCircle: () => tracker.recordOrigin(),
    drawOval: () => tracker.recordOrigin(),
    drawPath: () => tracker.recordOrigin(),
    drawText: () => tracker.recordOrigin(),
    drawImageRect: () => tracker.recordOrigin()
  };
}

const canvasFeetDrawer: ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
  draw(ctx) {
    ctx.fillRect(-2, -2, 4, 4);
  }
};

const skiaFeetDrawer: ShapeDrawer<never, CoreComponentRegistry> = {
  draw(canvas) {
    const skia = jest.requireMock("@shopify/react-native-skia") as {
      Skia: { XYWHRect: (x: number, y: number, w: number, h: number) => unknown };
    };
    (canvas as { drawRect: (r: unknown) => void }).drawRect(skia.Skia.XYWHRect(-2, -2, 4, 4));
  }
};

/** Expected screen Y for a world Y under the active camera + shake. */
function expectedScreenY(worldY: number, shake: boolean): number {
  // Renderer order: translate(-cam), scale(zoom=1), translate(-vo).
  return worldY - 0 - (shake ? SHAKE.y : 0);
}

function renderCanvasFloor(
  world: World<CoreComponentRegistry>,
  tracker: MatrixTracker
): void {
  const renderer = new CanvasRenderer();
  renderer.registerShape("feet_marker", canvasFeetDrawer);
  renderer.registerWorldEffect("hit_run_walkable_floor", drawHitRunWalkableFloor);
  renderer.render(world, createCanvasMock(tracker));
}

function renderSkiaFloor(
  world: World<CoreComponentRegistry>,
  tracker: MatrixTracker
): void {
  const renderer = new SkiaRenderer();
  renderer.registerShape("feet_marker", skiaFeetDrawer as never);
  renderer.registerWorldEffect("hit_run_walkable_floor", drawHitRunWalkableFloorSkia as never);
  renderer.render(world, createSkiaCanvasMock(tracker) as never);
}

describe.each(["fantasy", "sumi-e"])("Hit & Run floor composition (%s theme)", (themeId) => {
  it.each([false, true])(
    "Canvas: floor band edges align with entity feet (shake=%s)",
    (shake) => {
      const world = createWorld(themeId, shake);
      const tracker = new MatrixTracker();
      renderCanvasFloor(world, tracker);

      // The floor band is the rect whose height equals the walkable band.
      const band = tracker.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001);
      expect(band).toBeDefined();
      expect(band!.y).toBeCloseTo(expectedScreenY(DEPTH_MIN, shake), 5);
      expect(band!.y + band!.h).toBeCloseTo(expectedScreenY(DEPTH_MAX, shake), 5);

      // Entity feet marker (4x4 rect centered on the entity origin) must sit
      // exactly on the band's bottom edge.
      const feetY = expectedScreenY(FEET_WORLD.y, shake);
      const feetX = FEET_WORLD.x - CAMERA_X - (shake ? SHAKE.x : 0);
      const feet = tracker.rects.find((r) => Math.abs(r.w - 4) < 0.001 && Math.abs(r.h - 4) < 0.001);
      expect(feet).toBeDefined();
      expect(feet!.x + 2).toBeCloseTo(feetX, 5);
      expect(feet!.y + 2).toBeCloseTo(feetY, 5);
      expect(band!.y + band!.h).toBeCloseTo(feetY, 5);

      // Band spans beyond the visible world range (overdraw for shake).
      expect(band!.x).toBeLessThan(0);
      expect(band!.x + band!.w).toBeGreaterThan(VIEWPORT.width);
    }
  );

  it.each([false, true])(
    "Skia: floor band edges align with entity feet (shake=%s)",
    (shake) => {
      const world = createWorld(themeId, shake);
      const tracker = new MatrixTracker();
      renderSkiaFloor(world, tracker);

      const band = tracker.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001);
      expect(band).toBeDefined();
      expect(band!.y).toBeCloseTo(expectedScreenY(DEPTH_MIN, shake), 5);
      expect(band!.y + band!.h).toBeCloseTo(expectedScreenY(DEPTH_MAX, shake), 5);

      const feetY = expectedScreenY(FEET_WORLD.y, shake);
      const feet = tracker.rects.find((r) => Math.abs(r.w - 4) < 0.001 && Math.abs(r.h - 4) < 0.001);
      expect(feet).toBeDefined();
      expect(feet!.y + 2).toBeCloseTo(feetY, 5);
      expect(band!.y + band!.h).toBeCloseTo(feetY, 5);
      expect(band!.x).toBeLessThan(0);
      expect(band!.x + band!.w).toBeGreaterThan(VIEWPORT.width);
    }
  );

  it("Canvas and Skia: skip floor world-effect safely when session is missing or disposed", () => {
    const world = createWorld(themeId, false);
    const session = world.getResource<ReturnType<typeof createHitRunPresentationSession>>(
      HIT_RUN_PRESENTATION_SESSION_RESOURCE
    )!;

    // 1. Disposed session still attached on world
    session.dispose();
    const canvasTracker1 = new MatrixTracker();
    const skiaTracker1 = new MatrixTracker();
    expect(() => renderCanvasFloor(world, canvasTracker1)).not.toThrow();
    expect(() => renderSkiaFloor(world, skiaTracker1)).not.toThrow();
    expect(canvasTracker1.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001)).toBeUndefined();
    expect(skiaTracker1.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001)).toBeUndefined();

    // 2. Session resource removed from world
    world.deleteResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE);
    const canvasTracker2 = new MatrixTracker();
    const skiaTracker2 = new MatrixTracker();
    expect(() => renderCanvasFloor(world, canvasTracker2)).not.toThrow();
    expect(() => renderSkiaFloor(world, skiaTracker2)).not.toThrow();
    expect(canvasTracker2.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001)).toBeUndefined();
    expect(skiaTracker2.rects.find((r) => Math.abs(r.h - (DEPTH_MAX - DEPTH_MIN)) < 0.001)).toBeUndefined();
  });
});