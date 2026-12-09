import { World } from "../../ecs/World";
import { hashSoA } from "../../snapshots/SnapshotHash";
import { SnapshotSerializerSoA } from "../../snapshots/SnapshotSerializerSoA";
import { TrailSystem, clearAllTrails, createTrailComponent } from "../TrailSystem";

describe("TrailSystem", () => {
  it("records trajectory samples above minDistanceSq and skips jitter", () => {
    const world = new World();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 10,
      y: 20,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 10,
      worldY: 20,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    world.addComponent(entity, createTrailComponent({ maxLength: 4, minDistanceSq: 9 }));

    const system = new TrailSystem();
    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(1);

    // Sub-threshold movement (dx = 1, dy = 1 -> distSq = 2 < 9) is ignored.
    world.mutateComponent(entity, "Transform", t => {
      t.x = 11;
      t.y = 21;
      t.worldX = 11;
      t.worldY = 21;
    });
    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(1);

    // Significant movement (dx = 10 -> distSq = 100 >= 9) is recorded.
    world.mutateComponent(entity, "Transform", t => {
      t.x = 20;
      t.y = 20;
      t.worldX = 20;
      t.worldY = 20;
    });
    system.update(world, 1 / 60);
    const trail = world.getComponent(entity, "Trail");
    expect(trail?.count).toBe(2);
    expect(trail?.points[trail.currentIndex]).toEqual({ x: 20, y: 20 });
  });

  it("resets trail history on teleport/wrap discontinuities without drawing cross-screen streaks", () => {
    const world = new World();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 10,
      y: 10,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 10,
      worldY: 10,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    world.addComponent(entity, createTrailComponent({ maxLength: 5, minDistanceSq: 1, maxDiscontinuitySq: 1000 }));

    const system = new TrailSystem();
    system.update(world, 1 / 60);

    world.mutateComponent(entity, "Transform", t => {
      t.x = 25;
      t.y = 10;
      t.worldX = 25;
      t.worldY = 10;
    });
    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(2);

    // Large screen wrap jump (25 -> 790, distSq > 1000) resets trail to single new head sample.
    world.mutateComponent(entity, "Transform", t => {
      t.x = 790;
      t.y = 10;
      t.worldX = 790;
      t.worldY = 10;
    });
    system.update(world, 1 / 60);
    const trail = world.getComponent(entity, "Trail");
    expect(trail?.count).toBe(1);
    expect(trail?.points[trail.currentIndex]).toEqual({ x: 790, y: 10 });
  });

  it("skips updates during resimulation and pause, and excludes Trail from snapshots while clearing on restore", () => {
    const world = new World();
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
    world.addComponent(entity, createTrailComponent({ maxLength: 6, width: 3 }));

    const system = new TrailSystem();
    system.update(world, 1 / 60);

    const snapBefore = SnapshotSerializerSoA.snapshot(world);
    expect(snapBefore.soaComponentData?.Trail).toBeUndefined();
    const hashBefore = hashSoA(snapBefore);

    world.mutateComponent(entity, "Transform", t => {
      t.x = 12;
      t.worldX = 12;
    });
    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(2);

    world.isReSimulating = true;
    world.mutateComponent(entity, "Transform", t => {
      t.x = 24;
      t.worldX = 24;
    });
    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(2);
    world.isReSimulating = false;

    // Restoring earlier snapshot clears transient points while preserving trail config.
    world.restore(snapBefore);
    const restoredTrail = world.getComponent(entity, "Trail");
    expect(restoredTrail).toBeDefined();
    expect(restoredTrail?.width).toBe(3);
    expect(restoredTrail?.count).toBe(0);
    expect(restoredTrail?.currentIndex).toBe(-1);
    expect(hashSoA(SnapshotSerializerSoA.snapshot(world))).toBe(hashBefore);

    system.update(world, 1 / 60);
    expect(world.getComponent(entity, "Trail")?.count).toBe(1);
    clearAllTrails(world);
    expect(world.getComponent(entity, "Trail")?.count).toBe(0);
  });
});
