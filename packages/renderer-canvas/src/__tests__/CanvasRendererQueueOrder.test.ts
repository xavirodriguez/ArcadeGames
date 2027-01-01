import { buildRenderPlan, World, type CoreComponentRegistry } from "@arcadekernel/core";
import { CanvasRenderer } from "../CanvasRenderer";

function createMockCtx(): CanvasRenderingContext2D {
  const mock: Partial<CanvasRenderingContext2D> = {
    canvas: { width: 800, height: 600 } as HTMLCanvasElement,
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    setTransform: () => {},
    fillRect: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
  };
  return mock as CanvasRenderingContext2D;
}

describe("CanvasRenderer queue order parity with buildRenderPlan", () => {
  it("draws entities in the exact buildRenderPlan order across mixed depthSort and NaN y values", () => {
    const world = new World<CoreComponentRegistry>();
    const renderer = new CanvasRenderer();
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
    renderer.render(world, createMockCtx());

    // Option A1: flat (depthSort=false) by shape, then depthSort=true by normalized y (NaN -> 0, 100, 200).
    expect(expected).toEqual(["flat_a", "flat_b", "depth_nan", "depth_100", "depth_200"]);
    expect(drawn).toEqual(expected);
  });
});
