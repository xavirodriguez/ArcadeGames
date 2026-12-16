/**
 * Composition guard: real renderer backend + real Flappy Bird theme drawers.
 *
 * Contract (docs/agents/OPERATING_CONTRACT.md §7, docs/architecture/control-manifest.md §7):
 * the backend positions the context at the entity's world position (minus camera)
 * BEFORE invoking a shape drawer; drawers must draw in LOCAL coordinates around
 * the origin. A drawer that translates again by the snapshot's absolute world
 * position draws the actor at ~2x position, pushing it off-screen.
 *
 * Unlike FlappyThemeArchitecture.test.ts (import/wiring level), these tests
 * compose the real CanvasRenderer/SkiaRenderer with the real Neon and
 * OfficePaper drawers and a matrix-tracking mock surface, then assert the final
 * draw-space origin of bird, pipe and ground entities.
 */
import type { ShapeDrawer } from "@tiny-aster/core";
import { CanvasRenderer } from "@tiny-aster/renderer-canvas";
import { SkiaRenderer } from "@tiny-aster/renderer-skia";
import type { SkCanvas } from "@shopify/react-native-skia";
import { FlappyBirdGame } from "../FlappyBirdGame";
import { createPipe } from "../EntityFactory";
import { neonThemeModule, officePaperThemeModule } from "../mods/registry";
import { officePaperTheme } from "../../../theme/officePaperTheme";
import type { FlappyThemeModule } from "../mods/types";
import type { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";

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
  }

  public hasOriginNear(x: number, y: number, tolerance = 0.001): boolean {
    return this.drawOrigins.some(
      (origin) => Math.abs(origin.x - x) <= tolerance && Math.abs(origin.y - y) <= tolerance
    );
  }
}

const VIEWPORT = { width: 800, height: 600 };
const CAMERA_X = 50;
const PIPE_X = 400;

function createCanvasMock(tracker: MatrixTracker): CanvasRenderingContext2D {
  const noop = () => undefined;
  const draw = () => tracker.recordDraw();
  const gradient = () => ({ addColorStop: noop });
  const mock = {
    canvas: { width: VIEWPORT.width, height: VIEWPORT.height },
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: "none",
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (radians: number) => tracker.rotate(radians),
    setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) =>
      tracker.setTransform(a, b, c, d, e, f),
    resetTransform: () => tracker.setTransform(1, 0, 0, 1, 0, 0),
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    fill: draw,
    stroke: draw,
    fillRect: draw,
    strokeRect: draw,
    fillText: draw,
    strokeText: draw,
    clearRect: noop,
    drawImage: draw,
    measureText: (text: string) => ({ width: text.length * 6 }),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    createPattern: () => null,
    getLineDash: () => [],
    setLineDash: noop
  };
  // Object.assign from a null-prototype target returns any; the mock implements
  // the drawing subset the renderer calls (same pattern as HitRunRenderComposition).
  return Object.assign(Object.create(null), mock);
}

function createSkiaCanvasMock(tracker: MatrixTracker): SkCanvas {
  const draw = () => tracker.recordDraw();
  const noop = () => undefined;
  const mock = {
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (degrees: number) => tracker.rotate((degrees * Math.PI) / 180),
    clipRect: noop,
    drawRect: draw,
    drawRRect: draw,
    drawCircle: draw,
    drawOval: draw,
    drawArc: draw,
    drawPath: draw,
    drawText: draw,
    drawImage: draw,
    drawImageRect: draw,
    drawColor: draw,
    drawLine: draw,
    drawPoints: draw
  };
  // The mock only implements the drawing subset the renderers call.
  return Object.assign(Object.create(null), mock);
}

/** Bridges a RenderContext-typed theme drawer into the SkiaRenderer's SkCanvas contract. */
function registerSkiaShape(
  renderer: SkiaRenderer<FlappyBirdComponentRegistry>,
  name: string,
  drawer: unknown
): void {
  renderer.registerShape(name, drawer as ShapeDrawer<SkCanvas, FlappyBirdComponentRegistry>);
}

interface FlappyWorldFixture {
  game: FlappyBirdGame;
  world: ReturnType<FlappyBirdGame["getWorld"]>;
}

async function createWorld(themeId: "neon" | "office-paper"): Promise<FlappyWorldFixture> {
  const game =
    themeId === "office-paper"
      ? new FlappyBirdGame({ gameOptions: { seed: 7 }, theme: officePaperTheme })
      : new FlappyBirdGame({ gameOptions: { seed: 7 } });
  await game.init();
  const world = game.getWorld();

  world.setResource("ScreenConfig", { ...VIEWPORT });
  const config = world.getResource<Record<string, unknown>>("GameConfig") ?? {};
  world.setResource("GameConfig", {
    ...config,
    viewportWidth: VIEWPORT.width,
    viewportHeight: VIEWPORT.height
  });

  // Flappy has no camera entity; add one so the camera transform is a controlled variable.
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

  createPipe({
    world,
    x: PIPE_X,
    gapY: 300,
    visualVariant: "standard",
    movementType: "static"
  });

  return { game, world };
}

function entityOrigin(fixture: FlappyWorldFixture, entity: number): { x: number; y: number } {
  const transform = fixture.world.getComponent(entity, "Transform");
  if (!transform) throw new Error(`entity ${entity} has no Transform`);
  return {
    x: (transform.worldX ?? transform.x) - CAMERA_X,
    y: (transform.worldY ?? transform.y) - 0
  };
}

function doubled(origin: { x: number; y: number }): { x: number; y: number } {
  return { x: origin.x + CAMERA_X + origin.x, y: origin.y + origin.y };
}

function assertLocalSpace(tracker: MatrixTracker, origin: { x: number; y: number }, label: string): void {
  const doubledOrigin = doubled(origin);
  expect({ label, found: tracker.hasOriginNear(origin.x, origin.y) }).toEqual({ label, found: true });
  expect({ label, doubledFound: tracker.hasOriginNear(doubledOrigin.x, doubledOrigin.y) }).toEqual({
    label,
    doubledFound: false
  });
}

describe("Flappy Bird renderer + drawer composition (draw-space contract)", () => {
  const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");

  beforeAll(() => {
    // The neon bird trail renders into an offscreen glow canvas. The headless
    // fallback context in CanvasGlowCache is intentionally minimal, so provide a
    // full 2D mock through a fake document (same pattern as the sprite integration test).
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => createCanvasMock(new MatrixTracker())
        })
      }
    });
  });

  afterAll(() => {
    if (originalDocumentDescriptor) {
      Object.defineProperty(globalThis, "document", originalDocumentDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "document");
    }
  });

  describe.each([
    ["neon", neonThemeModule] as const,
    ["office-paper", officePaperThemeModule] as const
  ])("%s theme", (themeId, themeModule: FlappyThemeModule) => {
    let fixture: FlappyWorldFixture;

    beforeAll(async () => {
      fixture = await createWorld(themeId);
    });

    afterAll(() => {
      fixture.game.destroy();
    });

    it("Canvas: bird, pipe and ground draw at world position minus camera", () => {
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer<FlappyBirdComponentRegistry>();
      renderer.registerShape("bird", themeModule.canvas.drawBird);
      renderer.registerShape("pipe", themeModule.canvas.drawPipe);
      renderer.registerShape("ground", themeModule.canvas.drawGround);

      renderer.render(fixture.world, createCanvasMock(tracker));

      for (const entity of fixture.world.query("Bird")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "bird");
      }
      for (const entity of fixture.world.query("Pipe")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "pipe");
      }
      for (const entity of fixture.world.query("Ground")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "ground");
      }
    });

    it("Skia: bird, pipe and ground draw at world position minus camera", () => {
      const tracker = new MatrixTracker();
      const renderer = new SkiaRenderer<FlappyBirdComponentRegistry>();
      registerSkiaShape(renderer, "bird", themeModule.skia.drawBird);
      registerSkiaShape(renderer, "pipe", themeModule.skia.drawPipe);
      registerSkiaShape(renderer, "ground", themeModule.skia.drawGround);

      renderer.render(fixture.world, createSkiaCanvasMock(tracker));

      for (const entity of fixture.world.query("Bird")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "bird");
      }
      for (const entity of fixture.world.query("Pipe")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "pipe");
      }
      for (const entity of fixture.world.query("Ground")) {
        assertLocalSpace(tracker, entityOrigin(fixture, entity), "ground");
      }
    });
  });

  it("negative check: the harness detects a double-translating drawer", async () => {
    const { game, world } = await createWorld("neon");
    try {
      const tracker = new MatrixTracker();
      const renderer = new CanvasRenderer();
      renderer.registerShape("bird", {
        draw(ctx, renderWorld, entity) {
          const transform = renderWorld.getComponent(entity, "Transform");
          if (!transform) return;
          // The bug pattern: translating again by absolute snapshot coordinates.
          ctx.translate(transform.x, transform.y);
          ctx.fillRect(0, 0, 4, 4);
        }
      });

      renderer.render(world, createCanvasMock(tracker));

      for (const entity of world.query("Bird")) {
        const doubledOrigin = doubled(entityOrigin({ game, world }, entity));
        expect(tracker.hasOriginNear(doubledOrigin.x, doubledOrigin.y)).toBe(true);
      }
    } finally {
      game.destroy();
    }
  });
});
