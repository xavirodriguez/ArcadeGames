/**
 * Composition guard: renderer backend + real Hit & Run shape drawers.
 *
 * Contract: the backend positions the context at the entity's world position
 * (minus camera) BEFORE invoking a shape drawer; drawers must draw in LOCAL
 * coordinates around the origin. A drawer that translates again by the
 * snapshot's absolute world position draws every actor at ~2x position,
 * pushing belt-scroll enemies outside the viewport (invisible enemies bug).
 *
 * These tests compose the real CanvasRenderer/SkiaRenderer with the real
 * registered drawers and a matrix-tracking mock surface, then assert the
 * final draw-space origin of an enemy spawned through HitRunEnemyPool.
 */
import {
  World,
  buildRenderPlan,
  type CoreComponentRegistry,
  type RenderContext,
  type ShapeDrawer
} from "@tiny-aster/core";
import { CanvasRenderer, resetSpriteDrawFailures } from "@tiny-aster/renderer-canvas";
import { SkiaRenderer } from "@tiny-aster/renderer-skia";
import { HitRunEnemyPool } from "../../waves/HitRunEnemyPool";
import { SAMURAI_SPRITE_READY_RESOURCE } from "../../presentation/ThemeAssetIds";
import {
  createHitRunPresentationSession,
  HIT_RUN_PRESENTATION_SESSION_RESOURCE
} from "../theme/HitRunPresentationSession";
import {
  drawHitRunPopcorn,
  drawHitRunPopcornSkia,
  drawHitRunSamuraiFallback,
  drawHitRunSamuraiFallbackSkia
} from "../HitRunCanvasVisuals";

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
    setColorFilter: jest.fn()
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

/** Affine matrix [a, b, c, d, e, f] tracker shared by both mock surfaces. */
class MatrixTracker {
  public a = 1;
  public b = 0;
  public c = 0;
  public d = 1;
  public e = 0;
  public f = 0;
  private stack: Array<[number, number, number, number, number, number]> = [];
  /** Translation component captured at each draw operation. */
  public drawOrigins: Array<{ x: number; y: number }> = [];
  /** Translation component captured specifically at fillRect operations. */
  public fillRectOrigins: Array<{ x: number; y: number }> = [];
  /** X-scale (matrix `a`) captured at each draw operation, with its origin. */
  public scaledDrawOrigins: Array<{ a: number; x: number; y: number }> = [];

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

  public rotate(radians: number): void {
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const { a, b, c, d } = this;
    this.a = a * cos + c * sin;
    this.b = b * cos + d * sin;
    this.c = c * cos - a * sin;
    this.d = d * cos - b * sin;
  }

  public setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
  }

  public recordDraw(): void {
    this.drawOrigins.push({ x: this.e, y: this.f });
    this.scaledDrawOrigins.push({ a: this.a, x: this.e, y: this.f });
  }

  public recordFillRect(): void {
    this.fillRectOrigins.push({ x: this.e, y: this.f });
  }

  public hasOriginNear(x: number, y: number, tolerance = 0.001): boolean {
    return this.drawOrigins.some(
      (origin) => Math.abs(origin.x - x) <= tolerance && Math.abs(origin.y - y) <= tolerance
    );
  }

  /**
   * Draws at (x, y) with a negative X scale (mirrored once). The ground shadow
   * never applies facing, so a mirrored actor mirrors BOTH shadow and body;
   * counting a single draw would let the shadow mask a body double flip.
   */
  public mirroredDrawCountAt(x: number, y: number, tolerance = 0.001): number {
    return this.scaledDrawOrigins.filter(
      (draw) =>
        draw.a < -0.5 &&
        Math.abs(draw.x - x) <= tolerance &&
        Math.abs(draw.y - y) <= tolerance
    ).length;
  }

  /** Draws at (x, y) with a positive X scale (unmirrored, or mirrored twice). */
  public unmirroredDrawCountAt(x: number, y: number, tolerance = 0.001): number {
    return this.scaledDrawOrigins.filter(
      (draw) =>
        draw.a > 0.5 &&
        Math.abs(draw.x - x) <= tolerance &&
        Math.abs(draw.y - y) <= tolerance
    ).length;
  }
}

const VIEWPORT = { width: 800, height: 600 };
const CAMERA_X = 300;
const ENEMY_WORLD = { x: 600, y: 400 };
/** Expected draw-space origin: world position minus camera, letterbox scale 1. */
const EXPECTED_ORIGIN = { x: ENEMY_WORLD.x - CAMERA_X, y: ENEMY_WORLD.y };
/** The double-translation bug draws at world + (world - camera). */
const DOUBLED_ORIGIN = { x: ENEMY_WORLD.x + EXPECTED_ORIGIN.x, y: ENEMY_WORLD.y + EXPECTED_ORIGIN.y };

function createWorld(themeId: string): { world: World<CoreComponentRegistry>; enemy: number } {
  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", {
    viewportWidth: VIEWPORT.width,
    viewportHeight: VIEWPORT.height
  });
  world.setResource("ScreenConfig", { ...VIEWPORT });
  world.setResource(
    HIT_RUN_PRESENTATION_SESSION_RESOURCE,
    createHitRunPresentationSession(themeId, "composition-" + themeId, 51)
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

  const pool = new HitRunEnemyPool();
  const enemy = pool.acquireEnemy(world, {
    x: ENEMY_WORLD.x,
    y: ENEMY_WORLD.y,
    archetypeId: "popcorn"
  });
  return { world, enemy };
}

function createCanvasMock(tracker: MatrixTracker): CanvasRenderingContext2D {
  const noop = () => undefined;
  const draw = () => tracker.recordDraw();
  const mock: CanvasRenderingContext2D = Object.assign(Object.create(null), {
    canvas: { width: VIEWPORT.width, height: VIEWPORT.height },
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (radians: number) => tracker.rotate(radians),
    setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) =>
      tracker.setTransform(a, b, c, d, e, f),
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
    fill: draw,
    stroke: draw,
    fillRect: () => {
      tracker.recordDraw();
      tracker.recordFillRect();
    },
    strokeRect: draw,
    fillText: draw,
    clearRect: noop,
    drawImage: draw,
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  });
  return mock;
}

function createSkiaCanvasMock(tracker: MatrixTracker): Record<string, unknown> {
  const draw = () => tracker.recordDraw();
  return {
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (degrees: number) => tracker.rotate((degrees * Math.PI) / 180),
    clipRect: () => undefined,
    drawRect: draw,
    drawCircle: draw,
    drawOval: draw,
    drawPath: draw,
    drawText: draw,
    drawImageRect: draw
  };
}

/**
 * Shared Skia composition harness. The two assertions needed to bridge the
 * headless mock to `SkCanvas` live here once, so new Skia composition tests do
 * not grow the per-file typecast count.
 */
function renderSkia(
  world: World<CoreComponentRegistry>,
  tracker: MatrixTracker,
  shape: string,
  drawer: ShapeDrawer<RenderContext, CoreComponentRegistry>
): void {
  const renderer = new SkiaRenderer();
  renderer.registerShape(shape, drawer as never);
  renderer.render(world, createSkiaCanvasMock(tracker) as never);
}

describe("Hit & Run renderer + drawer composition (draw-space contract)", () => {
  describe.each(["fantasy", "sumi-e"])("%s theme", (themeId) => {
    it("Canvas: pooled enemy enters the render plan", () => {
      const { world, enemy } = createWorld(themeId);
      const plan = buildRenderPlan(world);
      expect(plan.entries.map((entry) => entry.entity)).toContain(enemy);
      expect(plan.mainCamera).toMatchObject({ x: CAMERA_X, y: 0, zoom: 1 });
    });

    it("Canvas: enemy body draws at world position minus camera, not at double position", () => {
      const { world } = createWorld(themeId);
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      renderer.registerShape("popcorn", drawHitRunPopcorn);

      renderer.render(world, createCanvasMock(tracker));

      expect(tracker.hasOriginNear(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)).toBe(true);
      expect(tracker.hasOriginNear(DOUBLED_ORIGIN.x, DOUBLED_ORIGIN.y)).toBe(false);
    });

    it("Canvas: samurai fallback draws at world position minus camera", () => {
      const { world, enemy } = createWorld(themeId);
      world.mutateComponent(enemy, "Render", (render) => {
        render.shape = "samurai";
        render.size = 32;
      });
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      renderer.registerShape("samurai", drawHitRunSamuraiFallback);

      renderer.render(world, createCanvasMock(tracker));

      expect(tracker.hasOriginNear(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)).toBe(true);
      expect(tracker.hasOriginNear(DOUBLED_ORIGIN.x, DOUBLED_ORIGIN.y)).toBe(false);
    });

    it("Skia: enemy body draws at world position minus camera, not at double position", () => {
      const { world } = createWorld(themeId);
      const tracker = new MatrixTracker();
      renderSkia(world, tracker, "popcorn", drawHitRunPopcornSkia);

      expect(tracker.hasOriginNear(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)).toBe(true);
      expect(tracker.hasOriginNear(DOUBLED_ORIGIN.x, DOUBLED_ORIGIN.y)).toBe(false);
    });

    it("Skia: samurai fallback draws at world position minus camera", () => {
      const { world, enemy } = createWorld(themeId);
      world.mutateComponent(enemy, "Render", (render) => {
        render.shape = "samurai";
        render.size = 32;
      });
      const tracker = new MatrixTracker();
      renderSkia(world, tracker, "samurai", drawHitRunSamuraiFallbackSkia);

      expect(tracker.hasOriginNear(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)).toBe(true);
      expect(tracker.hasOriginNear(DOUBLED_ORIGIN.x, DOUBLED_ORIGIN.y)).toBe(false);
    });
  });

  describe.each(["fantasy", "sumi-e"])("%s theme facing", (themeId) => {
    function createFacingWorld(scaleX: number): World<CoreComponentRegistry> {
      const { world, enemy } = createWorld(themeId);
      // Simulate a HierarchySystem tick that synced the cached world transform,
      // which is what the renderer actually consumes.
      world.mutateComponent(enemy, "Transform", (transform) => {
        transform.scaleX = scaleX;
        transform.worldScaleX = scaleX;
        transform.dirty = false;
      });
      return world;
    }

    it("Canvas: left-facing actor is mirrored exactly once", () => {
      const world = createFacingWorld(-1);
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      renderer.registerShape("popcorn", drawHitRunPopcorn);

      renderer.render(world, createCanvasMock(tracker));

      const mirrored = tracker.mirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y);
      const unmirrored = tracker.unmirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y);
      expect(mirrored).toBeGreaterThan(unmirrored);
    });

    it("Canvas: right-facing actor is not mirrored", () => {
      const world = createFacingWorld(1);
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      renderer.registerShape("popcorn", drawHitRunPopcorn);

      renderer.render(world, createCanvasMock(tracker));

      expect(tracker.mirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)).toBe(0);
      expect(
        tracker.unmirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y)
      ).toBeGreaterThan(0);
    });

    it("Skia: left-facing actor is mirrored exactly once", () => {
      const world = createFacingWorld(-1);
      const tracker = new MatrixTracker();

      renderSkia(world, tracker, "popcorn", drawHitRunPopcornSkia);

      const mirrored = tracker.mirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y);
      const unmirrored = tracker.unmirroredDrawCountAt(EXPECTED_ORIGIN.x, EXPECTED_ORIGIN.y);
      expect(mirrored).toBeGreaterThan(unmirrored);
    });
  });

  it("Canvas: samurai with ready flag but unusable asset is never silently invisible", () => {
    resetSpriteDrawFailures();
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const { world } = createWorld("fantasy");
      // Ready flag true, but no AssetLoader resource: the sprite drawer cannot
      // draw. After the transient grace period a visible placeholder must
      // appear at the correct draw-space position.
      world.setResource(SAMURAI_SPRITE_READY_RESOURCE, true);
      const pool = new HitRunEnemyPool();
      const samurai = pool.acquireEnemy(world, {
        x: ENEMY_WORLD.x,
        y: ENEMY_WORLD.y,
        archetypeId: "samurai"
      });
      expect(world.getComponent(samurai, "Render")?.shape).toBe("sprite");

      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      const ctx = createCanvasMock(tracker);
      for (let frame = 0; frame < 30; frame++) {
        renderer.render(world, ctx);
      }

      // The placeholder is a fillRect at the entity origin; the other pooled
      // enemy (popcorn) draws via arcs/ellipses, so this is unambiguous.
      expect(
        tracker.fillRectOrigins.some(
          (origin) =>
            Math.abs(origin.x - EXPECTED_ORIGIN.x) <= 0.001 &&
            Math.abs(origin.y - EXPECTED_ORIGIN.y) <= 0.001
        )
      ).toBe(true);
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      resetSpriteDrawFailures();
    }
  });
});
