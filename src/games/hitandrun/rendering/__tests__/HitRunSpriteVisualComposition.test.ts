import { AssetLoader, World, type CoreComponentRegistry } from "@arcadekernel/core";
import type { SkCanvas } from "@shopify/react-native-skia";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { SkiaRenderer } from "@arcadekernel/renderer-skia";
import { SpriteRegistry } from "../../../shared/sprites";
import { spawnBeltPlayer } from "../../belt/registerBeltPlayerBlueprint";
import {
  SUMI_E_PLAYER_ASSET_KEY,
  SUMI_E_PLAYER_READY_RESOURCE,
  SUMI_E_THEME_RESOURCE,
  getSumiEFrameRect
} from "../../presentation/ThemeAssetIds";
import { HitRunBeltSpriteVisualSystem } from "../HitRunBeltSpriteVisualSystem";
import { getHitRunCharacterSpriteSheet } from "../HitRunSpriteAtlas";
import { drawHitRunSpriteShadows, renderHitRunSpriteShadowsSkia } from "../HitRunSpriteShadows";
import { registerHitRunSamuraiAnimationSystems } from "../SamuraiAnimationSystems";
import {
  createHitRunPresentationSession,
  HIT_RUN_PRESENTATION_SESSION_RESOURCE
} from "../theme/HitRunPresentationSession";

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
      ColorFilter: { MakeBlend: jest.fn(() => ({})) }
    },
    PaintStyle: { Fill: 0, Stroke: 1 },
    ClipOp: { Intersect: 0, Difference: 1 },
    StrokeCap: { Butt: 0, Round: 1, Square: 2 },
    StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
    TileMode: { Clamp: 0, Repeat: 1, Mirror: 2 },
    BlendMode: { SrcIn: 0 }
  };
});

class TransformTracker {
  public e = 0;
  public f = 0;
  private a = 1;
  private b = 0;
  private c = 0;
  private d = 1;
  private stack: Array<[number, number, number, number, number, number]> = [];
  public shadowOrigins: Array<{ x: number; y: number }> = [];
  public spriteOrigins: Array<{ x: number; y: number }> = [];

  public save(): void {
    this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]);
  }

  public restore(): void {
    const prev = this.stack.pop();
    if (prev) [this.a, this.b, this.c, this.d, this.e, this.f] = prev;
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

  public recordShadow(): void {
    this.shadowOrigins.push({ x: this.e, y: this.f });
  }

  public recordSprite(): void {
    this.spriteOrigins.push({ x: this.e, y: this.f });
  }
}

function setupSpriteWorld(themeId: "sumi-e" | "fantasy" = "sumi-e"): {
  world: World<CoreComponentRegistry>;
  player: number;
} {
  const sheet = getHitRunCharacterSpriteSheet(SUMI_E_PLAYER_ASSET_KEY);
  if (!sheet) throw new Error("Missing Sumi-e player sheet metadata");
  SpriteRegistry.register(sheet);

  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", { viewportWidth: 800, viewportHeight: 600 });
  world.setResource("ScreenConfig", { width: 800, height: 600 });
  world.setResource(SUMI_E_THEME_RESOURCE, true);
  world.setResource(SUMI_E_PLAYER_READY_RESOURCE, true);
  world.setResource(
    HIT_RUN_PRESENTATION_SESSION_RESOURCE,
    createHitRunPresentationSession(themeId, "sprite-comp-" + themeId, 17)
  );

  class StubAssetLoader extends AssetLoader {
    public override get<T>(key: string): T {
      if (key === SUMI_E_PLAYER_ASSET_KEY) {
        return { width: 512, height: 320, complete: true } as T;
      }
      return super.get<T>(key);
    }
  }
  world.setResource("AssetLoader", new StubAssetLoader());

  const camera = world.createEntity();
  world.addComponent(camera, {
    type: "Camera2D",
    x: 100,
    y: 0,
    zoom: 1,
    isMain: true,
    targetX: 100,
    targetY: 0
  });

  const player = world.createEntity();
  spawnBeltPlayer(world, player, { x: 400, y: 380 });
  return { world, player };
}

describe("Hit & Run sprite animation & belt visual composition", () => {
  it("updates Sprite.srcRect on the same tick when animation state changes", () => {
    const { world, player } = setupSpriteWorld();
    registerHitRunSamuraiAnimationSystems(world);

    world.mutateComponent(player, "Velocity", (velocity) => {
      velocity.vx = 90;
    });

    world.update(1 / 60);

    expect(world.getComponent(player, "SpriteAnimator")?.currentAnim).toBe("walk");
    expect(world.getComponent(player, "Sprite")?.srcRect).toEqual(getSumiEFrameRect(8));
  });

  it("projects BeltElevation.z, landing squash, and hitFlashFrames for sprite entities", () => {
    const { world, player } = setupSpriteWorld();
    const system = new HitRunBeltSpriteVisualSystem();

    world.mutateComponent(player, "BeltElevation", (elev) => {
      (elev as { z: number; landTimer?: number }).z = 28;
      (elev as { z: number; landTimer?: number }).landTimer = 0.15;
    });
    world.mutateComponent(player, "Render", (render) => {
      render.hitFlashFrames = 4;
    });

    system.update(world, 1 / 60);
    world.flush();

    const offset = world.getComponent(player, "VisualOffset");
    expect(offset?.offsetY).toBe(-28);
    expect(offset?.juiceScaleX).toBeGreaterThan(1);
    expect(offset?.juiceScaleY).toBeLessThan(1);
    expect(world.getComponent(player, "Render")?.opacity).toBe(0.35);

    world.mutateComponent(player, "Render", (render) => {
      render.hitFlashFrames = 0;
    });
    system.update(world, 1 / 60);
    expect(world.getComponent(player, "Render")?.opacity).toBe(1);
  });

  it("Canvas: draws ground shadow on the floor while sprite body elevates by -z", () => {
    const { world, player } = setupSpriteWorld("sumi-e");
    const visualSystem = new HitRunBeltSpriteVisualSystem();
    world.mutateComponent(player, "BeltElevation", (elev) => {
      (elev as { z: number }).z = 36;
    });
    visualSystem.update(world, 1 / 60);
    world.flush();

    const tracker = new TransformTracker();
    const renderer = new CanvasRenderer();
    renderer.registerWorldEffect("hit_run_sprite_shadows", drawHitRunSpriteShadows);

    const noop = () => undefined;
    const ctx = Object.assign(Object.create(null), {
      canvas: { width: 800, height: 600 },
      globalAlpha: 1,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      save: () => tracker.save(),
      restore: () => tracker.restore(),
      translate: (x: number, y: number) => tracker.translate(x, y),
      scale: (x: number, y: number) => tracker.scale(x, y),
      rotate: (r: number) => tracker.rotate(r),
      setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) =>
        tracker.setTransform(a, b, c, d, e, f),
      beginPath: noop,
      closePath: noop,
      clip: noop,
      rect: noop,
      ellipse: noop,
      fill: () => tracker.recordShadow(),
      fillRect: noop,
      drawImage: () => tracker.recordSprite()
    }) as CanvasRenderingContext2D;

    renderer.render(world, ctx);

    expect(tracker.shadowOrigins).toContainEqual({ x: 300, y: 380 });
    expect(tracker.spriteOrigins).toContainEqual({ x: 300, y: 344 });
  });

  it("Skia: draws ground shadow on the floor while sprite body elevates by -z", () => {
    const { world, player } = setupSpriteWorld("sumi-e");
    const visualSystem = new HitRunBeltSpriteVisualSystem();
    world.mutateComponent(player, "BeltElevation", (elev) => {
      (elev as { z: number }).z = 36;
    });
    visualSystem.update(world, 1 / 60);
    world.flush();

    const tracker = new TransformTracker();
    const renderer = new SkiaRenderer();
    renderer.registerWorldEffect("hit_run_sprite_shadows", {
      draw: (canvas, targetWorld) => renderHitRunSpriteShadowsSkia(canvas, targetWorld)
    });

    const skCanvas: SkCanvas = Object.assign(Object.create(null), {
      save: () => tracker.save(),
      restore: () => tracker.restore(),
      translate: (x: number, y: number) => tracker.translate(x, y),
      scale: (x: number, y: number) => tracker.scale(x, y),
      rotate: (deg: number) => tracker.rotate((deg * Math.PI) / 180),
      clipRect: () => undefined,
      drawRect: () => undefined,
      drawOval: () => tracker.recordShadow(),
      drawImageRect: () => tracker.recordSprite()
    });

    renderer.render(world, skCanvas);

    expect(tracker.shadowOrigins).toContainEqual({ x: 300, y: 380 });
    expect(tracker.spriteOrigins).toContainEqual({ x: 300, y: 344 });
  });
});
