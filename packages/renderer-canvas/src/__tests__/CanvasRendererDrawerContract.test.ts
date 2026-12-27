/**
 * Drawer contract guards.
 *
 * Registration APIs are typed, but `as never` casts at call sites can smuggle
 * bare functions into the drawer maps. A truthy value without `.draw` used to
 * crash the 60 fps render loop with `B.draw is not a function`; these tests
 * pin the registration-time rejection and the draw-time fallback.
 */
import { World, CoreComponentRegistry, EffectDrawer, ShapeDrawer } from "@arcadekernel/core";
import { CanvasRenderer } from "../CanvasRenderer";

const VIEWPORT = { width: 800, height: 600 };

/**
 * Test-only bridge from a mock object to the DOM context type. The renderer
 * only touches the members the mock provides; a direct assertion keeps the
 * typecast ratchet free of new `as unknown` entries.
 */
function toCanvasContext(value: object): CanvasRenderingContext2D {
  return value as CanvasRenderingContext2D;
}

function toShapeDrawer(value: object): ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry> {
  return value as ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry>;
}

function toEffectDrawer(value: object): EffectDrawer<CanvasRenderingContext2D, CoreComponentRegistry> {
  return value as EffectDrawer<CanvasRenderingContext2D, CoreComponentRegistry>;
}

function createMockCtx() {
  return {
    canvas: { width: VIEWPORT.width, height: VIEWPORT.height },
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    save: jest.fn(),
    restore: jest.fn(),
    setTransform: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    rotate: jest.fn(),
    beginPath: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    stroke: jest.fn(),
    fillRect: jest.fn(),
    fillText: jest.fn(),
    measureText: jest.fn(() => ({ width: 10 })),
  };
}

function createWorld(shape: string): World<CoreComponentRegistry> {
  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", { viewportWidth: VIEWPORT.width, viewportHeight: VIEWPORT.height });
  world.setResource("ScreenConfig", { ...VIEWPORT });

  const entity = world.createEntity();
  world.addComponent(entity, {
    type: "Transform",
    x: 10,
    y: 20,
    worldX: 10,
    worldY: 20,
    rotation: 0,
    worldRotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false,
  });
  world.addComponent(entity, {
    type: "Render",
    visible: true,
    opacity: 1,
    order: 0,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    shape,
    color: "#ffffff",
  });
  return world;
}

describe("CanvasRenderer drawer contract", () => {
  it("rejects a shape drawer without draw() and falls back instead of throwing", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const traceSpy = jest.spyOn(console, "trace").mockImplementation(() => {});
    const world = createWorld("particle");
    const ctx = createMockCtx();
    const renderer = new CanvasRenderer();
    const invalidDrawer = toShapeDrawer(() => undefined);

    expect(() => renderer.registerShape("particle", invalidDrawer)).not.toThrow();
    expect(() => renderer.render(world, toCanvasContext(ctx))).not.toThrow();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Invalid shape drawer "particle"'),
      invalidDrawer
    );
    expect(traceSpy).toHaveBeenCalled();
    // Fallback placeholder uses default size 12 (diameter), so radius is 6.
    expect(ctx.arc).toHaveBeenCalledWith(0, 0, 6, 0, Math.PI * 2);
    expect(ctx.fill).toHaveBeenCalled();

    errorSpy.mockRestore();
    traceSpy.mockRestore();
  });

  it("does not crash when an invalid drawer is already present in the map", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const traceSpy = jest.spyOn(console, "trace").mockImplementation(() => {});
    const world = createWorld("particle");
    const ctx = createMockCtx();
    const renderer = new CanvasRenderer();
    const invalidDrawer = () => undefined;

    const shapeDrawers: Map<string, unknown> = Reflect.get(renderer, "shapeDrawers");
    shapeDrawers.set("particle", invalidDrawer);

    expect(() => renderer.render(world, toCanvasContext(ctx))).not.toThrow();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Invalid shape drawer "particle"'),
      invalidDrawer
    );
    // Fallback placeholder uses default size 12 (diameter), so radius is 6.
    expect(ctx.arc).toHaveBeenCalledWith(0, 0, 6, 0, Math.PI * 2);

    errorSpy.mockRestore();
    traceSpy.mockRestore();
  });

  it("rejects effect drawers without draw() and skips them", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const traceSpy = jest.spyOn(console, "trace").mockImplementation(() => {});
    const world = createWorld("unknown");
    const ctx = createMockCtx();
    const renderer = new CanvasRenderer();
    const invalidEffect = toEffectDrawer(() => undefined);

    expect(() => renderer.registerBackgroundEffect("bg", invalidEffect)).not.toThrow();
    expect(() => renderer.registerScreenBackgroundEffect("screen-bg", invalidEffect)).not.toThrow();
    expect(() => renderer.registerWorldEffect("world", invalidEffect)).not.toThrow();
    expect(() => renderer.registerForegroundEffect("fg", invalidEffect)).not.toThrow();
    expect(() => renderer.registerPostProcessEffect("pp", invalidEffect)).not.toThrow();
    expect(() => renderer.render(world, toCanvasContext(ctx))).not.toThrow();

    const invalidDrawerMessages = errorSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((message) => message.includes("Invalid"));
    expect(invalidDrawerMessages).toHaveLength(5);

    errorSpy.mockRestore();
    traceSpy.mockRestore();
  });

  it("keeps registering and invoking valid drawers", () => {
    const world = createWorld("particle");
    const ctx = createMockCtx();
    const renderer = new CanvasRenderer();
    const draw = jest.fn();

    renderer.registerShape("particle", { draw });
    renderer.render(world, toCanvasContext(ctx));

    expect(draw).toHaveBeenCalledTimes(1);
  });
});
