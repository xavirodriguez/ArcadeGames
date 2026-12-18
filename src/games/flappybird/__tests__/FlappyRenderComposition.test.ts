import { World, buildRenderPlan, type CoreComponentRegistry } from "@tiny-aster/core";
import { CanvasRenderer } from "@tiny-aster/renderer-canvas";
import { SkiaRenderer } from "@tiny-aster/renderer-skia";
import { FlappyBirdGame } from "../FlappyBirdGame";
import { createBird, createPipe, createGround, createGameState } from "../EntityFactory";
import { resolveFlappyTheme } from "../mods/registry";
import { officePaperTheme } from "../../../theme/officePaperTheme";
import { createThemeFromGameAccents } from "../../../theme/gameAccents";
import type { Theme } from "@tiny-aster/core";
import type { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";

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
    close: jest.fn(),
    addArc: jest.fn(),
    addOval: jest.fn()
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
        MakeTwoPointConicalGradient: jest.fn(() => ({})),
        MakeRadialGradient: jest.fn(() => ({}))
      },
      PaintStyle: { Fill: 0, Stroke: 1 },
      TileMode: { Clamp: 0, Repeat: 1, Mirror: 2 }
    },
    PaintStyle: { Fill: 0, Stroke: 1 },
    ClipOp: { Intersect: 0, Difference: 1 },
    StrokeCap: { Butt: 0, Round: 1, Square: 2 },
    StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
    TileMode: { Clamp: 0, Repeat: 1, Mirror: 2 },
    BlendMode: { SrcIn: 0 }
  };
}, { virtual: true });

const VIEWPORT = { width: 800, height: 600 };
const CAMERA_SCROLL = { x: 140, y: 40 };
const LETTERBOX_SCREEN = { width: 1000, height: 800 };
const BIRD_WORLD = { x: 220, y: 260 };
const PIPE_X = 520;
const PIPE_GAP_Y = 300;
const SHAKE_OFFSET = { x: 18, y: -12 };

class DrawOriginTracker {
  public a = 1;
  public b = 0;
  public c = 0;
  public d = 1;
  public e = 0;
  public f = 0;
  private stack: Array<[number, number, number, number, number, number]> = [];
  public origins: Array<{ x: number; y: number }> = [];

  save(): void {
    this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]);
  }
  restore(): void {
    const m = this.stack.pop();
    if (m) [this.a, this.b, this.c, this.d, this.e, this.f] = m;
  }
  translate(x: number, y: number): void {
    this.e += this.a * x + this.c * y;
    this.f += this.b * x + this.d * y;
  }
  scale(x: number, y: number): void {
    this.a *= x;
    this.b *= x;
    this.c *= y;
    this.d *= y;
  }
  rotate(radians: number): void {
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const a = this.a;
    const b = this.b;
    const c = this.c;
    const d = this.d;
    this.a = a * cos + c * sin;
    this.b = b * cos + d * sin;
    this.c = c * cos - a * sin;
    this.d = d * cos - b * sin;
  }
  rotateDegrees(degrees: number, px = 0, py = 0): void {
    if (px !== 0 || py !== 0) {
      this.translate(px, py);
      this.rotateDegrees(degrees, 0, 0);
      this.translate(-px, -py);
      return;
    }
    this.rotate((degrees * Math.PI) / 180);
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
  }
  record(): void {
    this.origins.push({ x: this.e, y: this.f });
  }
  hasOriginNear(x: number, y: number, tolerance = 1): boolean {
    return this.origins.some(
      (origin) => Math.abs(origin.x - x) <= tolerance && Math.abs(origin.y - y) <= tolerance
    );
  }
}

function createCanvasMock(tracker: DrawOriginTracker): CanvasRenderingContext2D {
  const noop = () => undefined;
  const gradient: CanvasGradient = { addColorStop: () => undefined };
  const ctx: Partial<CanvasRenderingContext2D> = Object.assign(Object.create(null), {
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
    arc: noop,
    ellipse: noop,
    rect: noop,
    clip: noop,
    fill: () => tracker.record(),
    stroke: () => tracker.record(),
    fillRect: () => tracker.record(),
    strokeRect: () => tracker.record(),
    fillText: () => tracker.record(),
    drawImage: () => tracker.record(),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient
  });
  return ctx as CanvasRenderingContext2D;
}

function createSkiaCanvasMock(tracker: DrawOriginTracker): any {
  const mock: Partial<any> = Object.assign(Object.create(null), {
    save: () => tracker.save(),
    restore: () => tracker.restore(),
    translate: (x: number, y: number) => tracker.translate(x, y),
    scale: (x: number, y: number) => tracker.scale(x, y),
    rotate: (degrees: number, px = 0, py = 0) => tracker.rotateDegrees(degrees, px, py),
    clipRect: () => undefined,
    drawRect: () => tracker.record(),
    drawPath: () => tracker.record(),
    drawCircle: () => tracker.record(),
    drawLine: () => tracker.record(),
    drawOval: () => tracker.record(),
    drawImageRect: () => tracker.record()
  });
  return mock;
}

async function buildFixture(themeId: string, theme: Theme) {
  const game = new FlappyBirdGame({ theme, gameOptions: { seed: 42 } });
  await game.init();

  const world = game.getWorld();
  createGameState(world);
  const bird = createBird({ world, x: BIRD_WORLD.x, y: BIRD_WORLD.y });
  createPipe({ world, x: PIPE_X, gapY: PIPE_GAP_Y, visualVariant: "standard", movementType: "static" });
  const ground = createGround(world);

  const camera = world.createEntity();
  world.addComponent(camera, {
    type: "Camera2D",
    x: CAMERA_SCROLL.x,
    y: CAMERA_SCROLL.y,
    zoom: 1,
    isMain: true,
    targetX: CAMERA_SCROLL.x,
    targetY: CAMERA_SCROLL.y
  });

  world.setResource("ScreenConfig", { width: VIEWPORT.width, height: VIEWPORT.height });

  return { game, world, bird, pipes: world.query("Pipe"), ground, camera };
}

function themeFor(id: string): Theme {
  return id === "office-paper" ? officePaperTheme : createThemeFromGameAccents("flappy-bird");
}

function transformOf(world: World<FlappyBirdComponentRegistry>, entity: number) {
  const t = world.getComponent(entity, "Transform") as { worldX?: number; x: number; worldY?: number; y: number };
  return { x: t.worldX ?? t.x, y: t.worldY ?? t.y };
}

function expectedOrigin(worldX: number, worldY: number, cameraX: number, cameraY: number, offsetX = 0, offsetY = 0, scale = 1) {
  return {
    x: offsetX + (worldX - cameraX) * scale,
    y: offsetY + (worldY - cameraY) * scale
  };
}

describe("Flappy Bird composed renderer + drawer (both backends x both themes)", () => {
  const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");

  beforeAll(() => {
    const fakeCtx = new Proxy(
      {},
      {
        get: (_target, prop) => {
          if (prop === "createLinearGradient" || prop === "createRadialGradient") {
            return () => ({ addColorStop: () => undefined });
          }
          return typeof prop === "string" ? () => undefined : undefined;
        }
      }
    ) as Record<string, (...args: unknown[]) => unknown>;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx })
      }
    });
  });

  afterAll(() => {
    if (originalDocumentDescriptor) {
      Object.defineProperty(globalThis, "document", originalDocumentDescriptor);
    } else {
      delete (globalThis as { document?: unknown }).document;
    }
  });

  const cells = [
    { backend: "canvas", themeId: "neon" },
    { backend: "canvas", themeId: "office-paper" },
    { backend: "skia", themeId: "neon" },
    { backend: "skia", themeId: "office-paper" }
  ];

  describe.each(cells)("$backend x $themeId", (cell) => {
    it("places bird, pipe and ground at world minus camera (no double translation)", async () => {
      const theme = themeFor(cell.themeId);
      const fixture = await buildFixture(cell.themeId, theme);
      try {
        const renderer =
          cell.backend === "canvas" ? new CanvasRenderer() : new SkiaRenderer();
        fixture.game.initializeRenderer(renderer);

        const tracker = new DrawOriginTracker();
        const surface =
          cell.backend === "canvas"
            ? createCanvasMock(tracker)
            : createSkiaCanvasMock(tracker);

        renderer.render(fixture.world, surface);

        const cam = { x: CAMERA_SCROLL.x, y: CAMERA_SCROLL.y };
        const birdPos = transformOf(fixture.world, fixture.bird);
        const expectedBird = expectedOrigin(birdPos.x, birdPos.y, cam.x, cam.y);
        expect(tracker.hasOriginNear(expectedBird.x, expectedBird.y, 1)).toBe(true);
        const doubledBird = { x: birdPos.x + expectedBird.x, y: birdPos.y + expectedBird.y };
        expect(tracker.hasOriginNear(doubledBird.x, doubledBird.y, 1)).toBe(false);

        for (const pipe of fixture.pipes) {
          const p = transformOf(fixture.world, pipe);
          const expected = expectedOrigin(p.x, p.y, cam.x, cam.y);
          expect(tracker.hasOriginNear(expected.x, expected.y, 1)).toBe(true);
          const doubled = { x: p.x + expected.x, y: p.y + expected.y };
          expect(tracker.hasOriginNear(doubled.x, doubled.y, 1)).toBe(false);
        }

        const groundPos = transformOf(fixture.world, fixture.ground);
        const expectedGround = expectedOrigin(groundPos.x, groundPos.y, cam.x, cam.y);
        expect(tracker.hasOriginNear(expectedGround.x, expectedGround.y, 1)).toBe(true);
        const doubledGround = { x: groundPos.x + expectedGround.x, y: groundPos.y + expectedGround.y };
        expect(tracker.hasOriginNear(doubledGround.x, doubledGround.y, 1)).toBe(false);
      } finally {
        fixture.game.destroy();
      }
    }, 30000);

    it("preserves relative placement during a camera shake offset", async () => {
      const theme = themeFor(cell.themeId);
      const fixture = await buildFixture(cell.themeId, theme);
      try {
        const renderer =
          cell.backend === "canvas" ? new CanvasRenderer() : new SkiaRenderer();
        fixture.game.initializeRenderer(renderer);

        const baseTracker = new DrawOriginTracker();
        const baseSurface =
          cell.backend === "canvas"
            ? createCanvasMock(baseTracker)
            : createSkiaCanvasMock(baseTracker);
        renderer.render(fixture.world, baseSurface);

        const camera = fixture.camera;
        const world = fixture.world;
        if (!world.getComponent(camera, "VisualOffset")) {
          world.addComponent(camera, {
            type: "VisualOffset",
            offsetX: SHAKE_OFFSET.x,
            offsetY: SHAKE_OFFSET.y
          });
        } else {
          world.mutateComponent(camera, "VisualOffset", (vo: any) => {
            vo.offsetX = SHAKE_OFFSET.x;
            vo.offsetY = SHAKE_OFFSET.y;
          });
        }

        const shakeTracker = new DrawOriginTracker();
        const shakeSurface =
          cell.backend === "canvas"
            ? createCanvasMock(shakeTracker)
            : createSkiaCanvasMock(shakeTracker);
        renderer.render(fixture.world, shakeSurface);

        const birdPos = transformOf(world, fixture.bird);
        const baseBird = expectedOrigin(birdPos.x, birdPos.y, CAMERA_SCROLL.x, CAMERA_SCROLL.y);
        const shakeBird = expectedOrigin(
          birdPos.x,
          birdPos.y,
          CAMERA_SCROLL.x + SHAKE_OFFSET.x,
          CAMERA_SCROLL.y + SHAKE_OFFSET.y
        );
        expect(baseTracker.hasOriginNear(baseBird.x, baseBird.y, 1)).toBe(true);
        expect(shakeTracker.hasOriginNear(shakeBird.x, shakeBird.y, 1)).toBe(true);

        const groundPos = transformOf(world, fixture.ground);
        const baseGround = expectedOrigin(groundPos.x, groundPos.y, CAMERA_SCROLL.x, CAMERA_SCROLL.y);
        const shakeGround = expectedOrigin(
          groundPos.x,
          groundPos.y,
          CAMERA_SCROLL.x + SHAKE_OFFSET.x,
          CAMERA_SCROLL.y + SHAKE_OFFSET.y
        );
        expect(baseTracker.hasOriginNear(baseGround.x, baseGround.y, 1)).toBe(true);
        expect(shakeTracker.hasOriginNear(shakeGround.x, shakeGround.y, 1)).toBe(true);

        const baseDeltaX = baseGround.x - baseBird.x;
        const shakeDeltaX = shakeGround.x - shakeBird.x;
        expect(Math.abs(baseDeltaX - shakeDeltaX)).toBeLessThanOrEqual(1);
      } finally {
        fixture.game.destroy();
      }
    }, 30000);

    it("rejects bare-function drawers at registration and still draws fallbacks", async () => {
      const theme = themeFor(cell.themeId);
      const fixture = await buildFixture(cell.themeId, theme);
      try {
        const renderer =
          cell.backend === "canvas" ? new CanvasRenderer() : new SkiaRenderer();
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
        const bare = jest.fn();

        // @ts-expect-error -- deliberately invalid drawer (bare function, no .draw)
        renderer.registerShape("bird", bare);

        expect(errorSpy).toHaveBeenCalled();

        const tracker = new DrawOriginTracker();
        const surface =
          cell.backend === "canvas"
            ? createCanvasMock(tracker)
            : createSkiaCanvasMock(tracker);
        renderer.render(fixture.world, surface);
        expect(tracker.origins.length).toBeGreaterThan(0);

        errorSpy.mockRestore();
      } finally {
        fixture.game.destroy();
      }
    }, 30000);

    it("letterboxes a non-1:1 viewport without breaking entity placement", async () => {
      const theme = themeFor(cell.themeId);
      const fixture = await buildFixture(cell.themeId, theme);
      try {
        const renderer =
          cell.backend === "canvas" ? new CanvasRenderer() : new SkiaRenderer();
        fixture.game.initializeRenderer(renderer);
        fixture.world.setResource("ScreenConfig", {
          width: LETTERBOX_SCREEN.width,
          height: LETTERBOX_SCREEN.height
        });

        const tracker = new DrawOriginTracker();
        const surface =
          cell.backend === "canvas"
            ? createCanvasMock(tracker)
            : createSkiaCanvasMock(tracker);
        renderer.render(fixture.world, surface);

        const cam = { x: CAMERA_SCROLL.x, y: CAMERA_SCROLL.y };
        const scale = Math.min(LETTERBOX_SCREEN.width / VIEWPORT.width, LETTERBOX_SCREEN.height / VIEWPORT.height);
        const offsetX = (LETTERBOX_SCREEN.width - VIEWPORT.width * scale) / 2;
        const offsetY = (LETTERBOX_SCREEN.height - VIEWPORT.height * scale) / 2;

        const birdPos = transformOf(fixture.world, fixture.bird);
        const expected = expectedOrigin(birdPos.x, birdPos.y, cam.x, cam.y, offsetX, offsetY, scale);
        expect(tracker.hasOriginNear(expected.x, expected.y, 2)).toBe(true);
      } finally {
        fixture.game.destroy();
      }
    }, 30000);
  });
});
