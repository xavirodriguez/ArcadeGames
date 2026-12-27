/**
 * Regression guard: SkiaSpriteDrawer must never leave a sprite entity
 * silently invisible. Persistent draw failures (missing Sprite component,
 * missing asset, decode failure) render a visible magenta placeholder after
 * a short transient grace period, with a throttled dev warning.
 *
 * Lives in the hitandrun Jest project because renderer-skia has no standalone
 * headless project; this project already stubs @shopify/react-native-skia.
 */
import { World, type CoreComponentRegistry } from "@arcadekernel/core";
import { SkiaSpriteDrawer, resetSkiaSpriteDrawFailures } from "@arcadekernel/renderer-skia";

jest.mock("@shopify/react-native-skia", () => {
  const makePaint = () => ({
    setStyle: jest.fn(),
    setColor: jest.fn(),
    setAlphaf: jest.fn(),
    setAntiAlias: jest.fn(),
    setColorFilter: jest.fn()
  });
  return {
    Skia: {
      Paint: makePaint,
      Color: (value: string) => value,
      XYWHRect: (x: number, y: number, w: number, h: number) => ({ x, y, width: w, height: h })
    },
    PaintStyle: { Fill: 0, Stroke: 1 },
    BlendMode: { SrcIn: 0 }
  };
});

describe("SkiaSpriteDrawer persistent-failure visibility", () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    resetSkiaSpriteDrawFailures();
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("draws a magenta placeholder after persistent failure, not during a short gap", () => {
    const paint = { setColorFilter: jest.fn() };
    const drawer = new SkiaSpriteDrawer(paint as never);
    const canvas = {
      save: jest.fn(),
      restore: jest.fn(),
      drawRect: jest.fn(),
      drawCircle: jest.fn(),
      drawOval: jest.fn(),
      drawPath: jest.fn()
    };
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Render",
      visible: true,
      opacity: 1,
      order: 0,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
      shape: "sprite",
      size: 20
    });
    // No Sprite component: structural failure that must never stay invisible.

    for (let frame = 0; frame < 29; frame++) {
      drawer.draw(canvas as never, world, entity);
    }
    expect(canvas.drawRect).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    drawer.draw(canvas as never, world, entity);
    expect(canvas.drawRect).toHaveBeenCalledWith(
      { x: -10, y: -20, width: 20, height: 20 },
      expect.anything()
    );
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain("missing Sprite component");

    // Throttled: no additional warning on the next frame.
    drawer.draw(canvas as never, world, entity);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
