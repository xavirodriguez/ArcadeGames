/**
 * Facing is rendered from the cached world transform (`worldScaleX`), which
 * HierarchySystem refreshes only for dirty transforms. BeltMovementSystem used
 * to write `scaleX` without marking the transform dirty, so a left-facing belt
 * actor kept a stale `worldScaleX = 1` and looked right-facing whenever another
 * system synchronized the cache. See HitRunRenderComposition.test.ts ("facing" suite).
 */
import { World, CoreComponentRegistry, HierarchySystem } from "@tiny-aster/core";
import { BeltMovementSystem } from "../BeltMovementSystem";
import {
  createBeltInputComponent,
  createBeltMovementComponent,
  BELT_MOVEMENT_CONFIG_RESOURCE,
  DEFAULT_BELT_MOVEMENT_CONFIG
} from "../BeltMovementTypes";

function setup(moveX: number) {
  const world = new World<CoreComponentRegistry>();
  world.setResource(BELT_MOVEMENT_CONFIG_RESOURCE, {
    ...DEFAULT_BELT_MOVEMENT_CONFIG,
    depthMin: 280,
    depthMax: 520
  });

  const entity = world.createEntity();
  world.addComponent(entity, {
    type: "Transform",
    x: 120,
    y: 400,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldX: 120,
    worldY: 400,
    worldRotation: 0,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false
  });
  world.addComponent(entity, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  world.addComponent(entity, createBeltInputComponent());
  world.addComponent(entity, createBeltMovementComponent());

  world.mutateComponent(entity, "BeltInput", (input) => {
    input.moveX = moveX;
  });

  return { world, entity };
}

describe("BeltMovementSystem facing sync", () => {
  it("marks the transform dirty when facing changes so worldScaleX follows", () => {
    const { world, entity } = setup(-1);

    new BeltMovementSystem().update(world, 1 / 60);
    const afterMove = world.getComponent(entity, "Transform")!;
    expect(afterMove.scaleX).toBe(-1);
    expect(afterMove.dirty).toBe(true);

    new HierarchySystem().update(world, 1 / 60);
    const afterHierarchy = world.getComponent(entity, "Transform")!;
    expect(afterHierarchy.worldScaleX).toBe(-1);
    expect(afterHierarchy.dirty).toBe(false);
  });

  it("keeps the transform clean when facing is unchanged", () => {
    const { world, entity } = setup(0);

    new BeltMovementSystem().update(world, 1 / 60);

    const transform = world.getComponent(entity, "Transform")!;
    expect(transform.scaleX).toBe(1);
    expect(transform.dirty).toBe(false);
  });
});
