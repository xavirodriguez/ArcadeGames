jest.mock("@shopify/react-native-skia", () => ({
  ClipOp: { Intersect: 1 },
  PaintStyle: { Fill: 0, Stroke: 1 },
  Skia: {
    Paint: () => ({
      reset: () => {},
      setStyle: () => {},
      setColor: () => {},
      setAlphaf: () => {},
      setAntiAlias: () => {},
    }),
    Color: () => 0,
    XYWHRect: (x: number, y: number, w: number, h: number) => ({ x, y, w, h }),
  },
}));

import { buildRenderPlan, World, type CoreComponentRegistry } from "@arcadekernel/core";
import type { SkCanvas } from "@shopify/react-native-skia";
import { SkiaRenderer } from "../SkiaRenderer";

function createMockSkCanvas(): SkCanvas {
  const mock: Partial<SkCanvas> = {
    save: () => 0,
    restore: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    clipRect: () => {},
    drawRect: () => {},
  };
  return mock as SkCanvas;
}

describe("SkiaRenderer queue order parity with buildRenderPlan", () => {
  it("draws entities in the exact buildRenderPlan order across mixed depthSort and NaN y values", () => {
    const world = new World<CoreComponentRegistry>();
    const renderer = new SkiaRenderer();
    const drawn: string[] = [];

    const specs = [
      { shape: "depth_200", order: 0, depthSort: true, y: 200 },
      { shape: "flat_b", order: 0, depthSort: false, y: 0 },
      { shape: "depth_100", order: 0, depthSort: true, y: 100 },
      { shape: "depth_nan", order: 0, depthSort: true, y: Number.NaN },
      { shape: "flat_a", order: 0, depthSort: false, y: 500 },
      { shape: "hidden", order: 0, depthSort: false, y: 0, visible: false },
      { shape: "zero_alpha", order: 0, depthSort: true, y: 0, opacity: 0 },
    ];

    for (const s of specs) {
      const entity = world.createEntity();
      world.addComponent(entity, {
        type: "Transform",
        x: 0,
        y: s.y,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 0,
        worldY: s.y,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      });
      world.addComponent(entity, {
        type: "Render",
        visible: s.visible ?? true,
        opacity: s.opacity ?? 1,
        order: s.order,
        depthSort: s.depthSort,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        shape: s.shape,
      });
      renderer.registerShape(s.shape, { draw: () => drawn.push(s.shape) });
    }

    const expected = buildRenderPlan(world).entries.map((e) => e.shape);
    renderer.render(world, createMockSkCanvas());

    // Option A1: flat (depthSort=false) by shape, then depthSort=true by normalized y (NaN -> 0, 100, 200).
    expect(expected).toEqual(["flat_a", "flat_b", "depth_nan", "depth_100", "depth_200"]);
    expect(drawn).toEqual(expected);
  });
});
