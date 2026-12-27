import {
  World,
  type CoreComponentRegistry,
  type Renderer,
  type RenderContext,
  TrailSystem,
  createTrailComponent
} from "@arcadekernel/core";
import { colors } from "../../../../theme/colors";
import type { IDrawAdapter } from "../DrawAdapter";
import { drawWorldTrails } from "../TrailDrawer";
import { registerSharedVFXAssets } from "../SharedVFX";

function createMockAdapter(): jest.Mocked<IDrawAdapter> {
  return {
    save: jest.fn(),
    restore: jest.fn(),
    setBlendMode: jest.fn(),
    fillCircle: jest.fn(),
    strokeCircle: jest.fn(),
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    drawLine: jest.fn(),
    drawArc: jest.fn(),
    drawText: jest.fn(),
    drawGlow: jest.fn()
  };
}

describe("TrailDrawer & SharedVFX entity_trails world effect", () => {
  it("draws tapered trail segments and honors arcade-neon vs sumi-e blend policy", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 0,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    world.addComponent(entity, {
      type: "Render",
      shape: "circle",
      size: 12,
      color: colors.cyan,
      rotation: 0,
      angularVelocity: 0,
      opacity: 1,
      visible: true,
      order: 1,
      hitFlashFrames: 0
    });
    world.addComponent(
      entity,
      createTrailComponent({
        maxLength: 5,
        width: 4,
        color: colors.cyan,
        innerColor: colors.white,
        minDistanceSq: 1,
        hotBlend: true
      })
    );

    const trailSystem = new TrailSystem();
    trailSystem.update(world, 1 / 60);
    world.mutateComponent(entity, "Transform", t => {
      t.x = 20;
      t.worldX = 20;
    });
    trailSystem.update(world, 1 / 60);
    world.mutateComponent(entity, "Transform", t => {
      t.x = 45;
      t.worldX = 45;
    });
    trailSystem.update(world, 1 / 60);

    const neonAdapter = createMockAdapter();
    drawWorldTrails(neonAdapter, world);
    expect(neonAdapter.drawLine).toHaveBeenCalledTimes(4);
    expect(neonAdapter.setBlendMode).toHaveBeenCalledWith("lighter");
    expect(neonAdapter.setBlendMode).toHaveBeenCalledWith("source-over");

    // Skips connecting wrapped discontinuity points even if present in buffer.
    world.mutateComponent(entity, "Transform", t => {
      t.x = 900;
      t.worldX = 900;
    });
    const discontinuityAdapter = createMockAdapter();
    drawWorldTrails(discontinuityAdapter, world);
    expect(discontinuityAdapter.drawLine).toHaveBeenCalledTimes(4);

    // Sumi-e theme forbids additive blending on inner cores.
    world.setResource("ActiveThemeId", "sumi-e");
    const sumiAdapter = createMockAdapter();
    drawWorldTrails(sumiAdapter, world);
    expect(sumiAdapter.drawLine).toHaveBeenCalledTimes(4);
    expect(sumiAdapter.setBlendMode).not.toHaveBeenCalledWith("lighter");
  });

  it("registers entity_trails world effect for both Canvas and Skia in SharedVFX", () => {
    const canvasRegisterWorldEffect = jest.fn();
    const canvasRenderer: Renderer<CoreComponentRegistry, RenderContext> = {
      type: "canvas",
      render: jest.fn(),
      registerShape: jest.fn(),
      registerBackgroundEffect: jest.fn(),
      registerWorldEffect: canvasRegisterWorldEffect
    };
    registerSharedVFXAssets(canvasRenderer);
    expect(canvasRegisterWorldEffect).toHaveBeenCalledWith("entity_trails", expect.objectContaining({ draw: expect.any(Function) }));

    const skiaRegisterWorldEffect = jest.fn();
    const skiaRenderer: Renderer<CoreComponentRegistry, RenderContext> = {
      type: "skia",
      render: jest.fn(),
      registerShape: jest.fn(),
      registerBackgroundEffect: jest.fn(),
      registerWorldEffect: skiaRegisterWorldEffect
    };
    registerSharedVFXAssets(skiaRenderer);
    expect(skiaRegisterWorldEffect).toHaveBeenCalledWith("entity_trails", expect.objectContaining({ draw: expect.any(Function) }));
  });
});
