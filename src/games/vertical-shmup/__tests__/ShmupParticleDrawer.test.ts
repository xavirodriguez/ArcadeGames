import { World } from "@arcadekernel/core";
import { ShmupComponentRegistry } from "../types/ShmupTypes";
import { CanvasShmupParticleDrawer } from "../rendering/ShmupParticleVisuals";

/** Test-only bridge from the mock object to the DOM context type. */
function toCanvasContext(value: object): CanvasRenderingContext2D {
  return value as CanvasRenderingContext2D;
}

describe("CanvasShmupParticleDrawer", () => {
  it("reads size, color and opacity from the Render component", () => {
    const world = new World<ShmupComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Render",
      visible: true,
      opacity: 0.5,
      order: 0,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
      shape: "particle",
      size: 10,
      color: "#ff0000",
    });

    const gradient = { addColorStop: jest.fn() };
    const createRadialGradient = jest.fn(() => gradient);
    const arc = jest.fn();
    const ctx = {
      save: jest.fn(),
      restore: jest.fn(),
      beginPath: jest.fn(),
      arc,
      fill: jest.fn(),
      createRadialGradient,
      globalAlpha: 1,
      fillStyle: "",
    };

    CanvasShmupParticleDrawer.draw(toCanvasContext(ctx), world, entity);

    // size 10 -> radius 5, outer glow radius = 5 * 2.2 = 11
    expect(createRadialGradient).toHaveBeenCalledWith(0, 0, 0, 0, 0, 11);
    expect(gradient.addColorStop).toHaveBeenCalledWith(0, "#ff0000");
    expect(arc).toHaveBeenCalled();
    // Final alpha assignment in drawCanvasParticle is opacity * 0.85.
    expect(ctx.globalAlpha).toBeCloseTo(0.425, 5);
    expect(ctx.fillStyle).toBe("#ff0000");
  });
});
