import type { Renderer, RenderContext, ShapeDrawer } from "@arcadekernel/core";
import {
  isCanvasSpriteReady,
  preloadSpriteSheetCanvas,
  SpriteRegistry
} from "../../shared/sprites";
import { FlappyBirdDefinition, FlappyBirdGame } from "../FlappyBirdGame";
import {
  createFlappyStaticAnimator,
  FLAPPY_SPRITE_ASSET_ENTRIES,
  FLAPPY_SPRITE_IDS,
  resolvePipeSpriteSheetId
} from "../rendering/FlappyBirdSpriteAssets";
import {
  drawFlappyBird,
  drawFlappyGround,
  drawFlappyPipe
} from "../rendering/FlappyBirdCanvasVisuals";
import type { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";

function createFakeCanvasContext(): {
  ctx: CanvasRenderingContext2D;
  drawImageCalls: Array<unknown[]>;
} {
  const noop = jest.fn();
  const drawImageCalls: Array<unknown[]> = [];
  const gradient: Partial<CanvasGradient> = { addColorStop: jest.fn() };
  const fake: Partial<CanvasRenderingContext2D> = {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    drawImage: (...args: unknown[]) => {
      drawImageCalls.push(args);
    },
    setTransform: noop,
    createLinearGradient: jest.fn(() => gradient as CanvasGradient),
    createRadialGradient: jest.fn(() => gradient as CanvasGradient),
    globalAlpha: 1,
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    shadowColor: "#000000",
    shadowBlur: 0,
    font: "10px monospace",
    textAlign: "left"
  };
  return { ctx: fake as CanvasRenderingContext2D, drawImageCalls };
}

/**
 * Structural subset of `SkCanvas` reached by the Flappy Bird Skia drawers.
 * The drawers are captured through a `Renderer<..., unknown>` registration,
 * so this double never has to impersonate the whole native canvas type.
 */
interface SkiaCanvasDouble {
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(degrees: number, px?: number, py?: number): void;
  clipRect(): void;
  drawRect(): void;
  drawPath(): void;
  drawCircle(): void;
  drawLine(): void;
  drawOval(): void;
  drawImageRect(): void;
}

function createFakeSkiaCanvas(): SkiaCanvasDouble {
  const noop = jest.fn();
  return {
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    clipRect: noop,
    drawRect: noop,
    drawPath: noop,
    drawCircle: noop,
    drawLine: noop,
    drawOval: noop,
    drawImageRect: noop
  };
}

describe("FlappyBird sprite pipeline integration", () => {
  const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalImageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Image");

  afterEach(() => {
    SpriteRegistry.resetForTest();
    if (originalDocumentDescriptor) {
      Object.defineProperty(globalThis, "document", originalDocumentDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "document");
    }
    if (originalImageDescriptor) {
      Object.defineProperty(globalThis, "Image", originalImageDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "Image");
    }
  });

  it("fails explicitly when the renderer does not support screen background passes", async () => {
    const game = new FlappyBirdGame({ gameOptions: { seed: 7 } });
    await game.init();

    const registeredShapes = new Set<string>();
    const fakeRenderer: Renderer<FlappyBirdComponentRegistry, RenderContext> = {
      type: "canvas",
      render: () => {},
      registerShape: (name: string) => {
        registeredShapes.add(name);
      },
      registerBackgroundEffect: () => {}
    };

    expect(() => game.initializeRenderer(fakeRenderer)).toThrow(
      "FlappyBird requires screen background rendering support"
    );
    expect(registeredShapes.size).toBe(0);
    game.destroy();
  });

  it("registers all 14 Flappy Bird sprite sheets in SpriteRegistry", () => {
    SpriteRegistry.resetForTest();
    SpriteRegistry.init();

    for (const id of FLAPPY_SPRITE_IDS) {
      expect(SpriteRegistry.has(id)).toBe(true);
      const sheet = SpriteRegistry.get(id);
      expect(sheet?.assetPath).toBe(`assets/sprites/generated/flappybird/${id}.atlas.png`);
      expect(sheet?.animations.default?.frames.length).toBeGreaterThan(0);
    }

    expect(SpriteRegistry.get("flappybird_bird")).toMatchObject({
      frameWidth: 32,
      frameHeight: 32,
      anchor: { x: 0.5, y: 0.5 }
    });
    expect(SpriteRegistry.get("flappybird_ground")).toMatchObject({
      frameWidth: 800,
      frameHeight: 120
    });
  });

  it("declares all 14 sprite entries in FlappyBirdDefinition.assets.sprites", () => {
    expect(FlappyBirdDefinition.assets.sprites).toEqual(FLAPPY_SPRITE_ASSET_ENTRIES);
  });

  it("maps pipe variants to their canonical sprite sheet IDs", () => {
    expect(resolvePipeSpriteSheetId("standard")).toBe("flappybird_pipe_standard");
    expect(resolvePipeSpriteSheetId("damaged")).toBe("flappybird_pipe_damaged");
    expect(resolvePipeSpriteSheetId("rusted")).toBe("flappybird_pipe_rusted");
    expect(resolvePipeSpriteSheetId("unknown")).toBe("flappybird_pipe_standard");
    expect(createFlappyStaticAnimator("flappybird_bird", 1.5)).toMatchObject({
      type: "SpriteAnimator",
      sheetId: "flappybird_bird",
      currentAnim: "default",
      scale: 1.5
    });
  });

  it("initializes SpriteRegistry, uses procedural fallback when uncached, and draws sprites when ready", async () => {
    const { ctx, drawImageCalls } = createFakeCanvasContext();
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => ctx
        })
      }
    });

    const game = new FlappyBirdGame({ gameOptions: { seed: 42 } });
    await game.init();

    const registeredShapes = new Set<string>();
    const registeredScreenEffects = new Set<string>();
    const registeredEffects = new Set<string>();
    const fakeRenderer: Renderer<FlappyBirdComponentRegistry, RenderContext> = {
      type: "canvas",
      render: () => {},
      registerShape: (name: string) => {
        registeredShapes.add(name);
      },
      registerScreenBackgroundEffect: (name: string) => {
        registeredScreenEffects.add(name);
      },
      registerBackgroundEffect: (name: string) => {
        registeredEffects.add(name);
      }
    };

    game.initializeRenderer(fakeRenderer);

    expect(SpriteRegistry.isInitialized()).toBe(true);
    expect(registeredShapes.has("bird")).toBe(true);
    expect(registeredShapes.has("pipe")).toBe(true);
    expect(registeredShapes.has("ground")).toBe(true);
    expect(registeredScreenEffects.has("screenBackground")).toBe(true);
    expect(registeredEffects.has("viewportBackground")).toBe(true);
    expect(registeredEffects.has("mission_hud")).toBe(true);

    const registeredSkiaScreenEffects = new Set<string>();
    const registeredSkiaEffects = new Set<string>();
    const registeredSkiaShapes = new Map<
      string,
      ShapeDrawer<unknown, FlappyBirdComponentRegistry>
    >();
    const fakeSkiaRenderer: Renderer<FlappyBirdComponentRegistry, unknown> = {
      type: "skia",
      render: () => {},
      registerShape: (name: string, drawer: ShapeDrawer<unknown, FlappyBirdComponentRegistry>) => {
        registeredSkiaShapes.set(name, drawer);
      },
      registerScreenBackgroundEffect: (name: string) => {
        registeredSkiaScreenEffects.add(name);
      },
      registerBackgroundEffect: (name: string) => {
        registeredSkiaEffects.add(name);
      }
    };
    game.initializeRenderer(fakeSkiaRenderer);
    expect(registeredSkiaScreenEffects.has("screenBackground")).toBe(true);
    expect(registeredSkiaEffects.has("viewportBackground")).toBe(true);
    expect(registeredSkiaEffects.has("mission_hud")).toBe(true);

    const world = game.getWorld();

    // Headless fallback pass (images not decoded yet)
    const skiaCtx = createFakeSkiaCanvas();
    const drawRegisteredSkiaShape = (name: string, entity: number): void => {
      const drawer = registeredSkiaShapes.get(name);
      if (!drawer) throw new Error(`Skia drawer "${name}" was not registered`);
      expect(() => drawer.draw(skiaCtx, world, entity)).not.toThrow();
    };
    for (const birdEntity of world.query("Bird")) {
      expect(() => drawFlappyBird.draw(ctx, world, birdEntity)).not.toThrow();
      drawRegisteredSkiaShape("bird", birdEntity);
    }
    for (const groundEntity of world.query("Ground")) {
      expect(() => drawFlappyGround.draw(ctx, world, groundEntity)).not.toThrow();
      drawRegisteredSkiaShape("ground", groundEntity);
    }
    for (const pipeEntity of world.query("Pipe")) {
      expect(() => drawFlappyPipe.draw(ctx, world, pipeEntity)).not.toThrow();
      drawRegisteredSkiaShape("pipe", pipeEntity);
    }

    // Now simulate decoded Canvas images and verify sprite drawImage is invoked
    class FakeLoadedImage {
      width = 32;
      height = 32;
      naturalWidth = 32;
      naturalHeight = 32;
      onload: (() => void) | null = null;
      onerror: ((err?: unknown) => void) | null = null;
      set src(_uri: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: FakeLoadedImage
    });

    await preloadSpriteSheetCanvas("flappybird_bird");
    await preloadSpriteSheetCanvas("flappybird_ground");
    expect(isCanvasSpriteReady("flappybird_bird")).toBe(true);
    expect(isCanvasSpriteReady("flappybird_ground")).toBe(true);

    const beforeSpriteDrawCount = drawImageCalls.length;
    for (const birdEntity of world.query("Bird")) {
      drawFlappyBird.draw(ctx, world, birdEntity);
    }
    for (const groundEntity of world.query("Ground")) {
      drawFlappyGround.draw(ctx, world, groundEntity);
    }
    expect(drawImageCalls.length).toBeGreaterThan(beforeSpriteDrawCount);

    game.destroy();
  });
});
