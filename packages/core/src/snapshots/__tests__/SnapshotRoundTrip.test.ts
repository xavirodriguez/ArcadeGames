import { World } from "../../ecs/World";
import { CollisionSystem2D } from "../../physics/collision/CollisionSystems";
import { SnapshotSerializer } from "../SnapshotSerializer";
import { SnapshotSerializerSoA } from "../SnapshotSerializerSoA";
import { SnapshotRestore } from "../SnapshotRestore";
import { SnapshotRestoreSoA } from "../SnapshotRestoreSoA";
import { hashAoS, hashSoA } from "../SnapshotHash";
import type { WorldSnapshot } from "../WorldSnapshot";

function isWorldSnapshot(value: unknown): value is WorldSnapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    "entities" in value &&
    Array.isArray(value.entities)
  );
}
import { ShapeType, CircleShape } from "../../physics/shapes/Shapes";

function setupWorld(useSparseSet = false): World {
  const world = new World();
  if (useSparseSet) {
    world.setResource("UseSparseSetStorage", true);
  }
  world.addSystem(new CollisionSystem2D());

  for (let i = 0; i < 15; i++) {
    const e = world.createEntity();
    world.addComponent(e, {
      type: "Transform",
      x: i * 20,
      y: i * 15,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: i * 20,
      worldY: i * 15,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    world.addComponent(e, {
      type: "Collider",
      shape: { type: ShapeType.Circle, radius: 10 } as CircleShape,
      layer: 1,
      mask: 1,
      enabled: true,
      isTrigger: false,
      offsetX: 0,
      offsetY: 0
    });
  }

  world.update(0.016);
  return world;
}

describe("Snapshot Round-Trip Tests", () => {
  describe.each([
    ["MapStorage", false],
    ["SparseSetStorage", true]
  ])("Storage Mode: %s", (_name, useSparseSet) => {
    it("should maintain identical state hash after AoS snapshot -> restore -> snapshot round-trip", () => {
      const world = setupWorld(useSparseSet);

      const snap1 = SnapshotSerializer.snapshot(world);
      const hash1 = hashAoS(snap1);
      const expectedEntities = [...world.entities];
      const expectedTransformEntities = [...world.query("Transform")];

      const extraEntity = world.createEntity();
      world.addComponent(extraEntity, {
        type: "Transform",
        x: 999,
        y: 999,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 999,
        worldY: 999,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      expect(world.entities).toContain(extraEntity);

      // Restore directly over a live World; no world.clear() precondition.
      SnapshotRestore.restore(world, snap1);

      expect([...world.entities]).toEqual(expectedEntities);
      expect([...world.query("Transform")].sort((a, b) => a - b))
        .toEqual(expectedTransformEntities.sort((a, b) => a - b));
      expect(world.hasEntity(extraEntity)).toBe(false);

      const snap2 = SnapshotSerializer.snapshot(world);
      const hash2 = hashAoS(snap2);

      expect(hash2).toBe(hash1);
    });

    it("should maintain identical state hash after SoA snapshot -> restore -> snapshot round-trip", () => {
      const world = setupWorld(useSparseSet);

      const snap1 = SnapshotSerializerSoA.snapshot(world);
      const hash1 = hashSoA(snap1);
      const expectedEntities = [...world.entities];
      const expectedTransformEntities = [...world.query("Transform")];

      const extraEntity = world.createEntity();
      world.addComponent(extraEntity, {
        type: "Transform",
        x: 999,
        y: 999,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 999,
        worldY: 999,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      expect(world.entities).toContain(extraEntity);

      // Restore directly over a live World; no world.clear() precondition.
      SnapshotRestoreSoA.restore(world, snap1);

      expect([...world.entities]).toEqual(expectedEntities);
      expect([...world.query("Transform")].sort((a, b) => a - b))
        .toEqual(expectedTransformEntities.sort((a, b) => a - b));
      expect(world.hasEntity(extraEntity)).toBe(false);

      const snap2 = SnapshotSerializerSoA.snapshot(world);
      const hash2 = hashSoA(snap2);

      expect(hash2).toBe(hash1);
    });
  });
 
  it("restores a JSON-round-tripped AoS snapshot with sparse generation slots", () => {
    const world = setupWorld();
    const snapshot = SnapshotSerializer.snapshot(world);
    const parsedSnapshot: unknown = JSON.parse(JSON.stringify(snapshot));
    if (!isWorldSnapshot(parsedSnapshot)) {
      throw new Error("JSON snapshot did not preserve the WorldSnapshot shape.");
    }
    const jsonSnapshot = parsedSnapshot;

    // JSON encodes sparse generation slots as null; restore must normalize them
    // back to absent slots before assigning the internal generation array.
    const generationSlots: readonly unknown[] = jsonSnapshot.generations ?? [];
    expect(generationSlots[0]).toBeNull();

    world.createEntity();
    world.restore(jsonSnapshot);

    const restoredSnapshot = SnapshotSerializer.snapshot(world);
    expect(JSON.stringify(restoredSnapshot)).toBe(JSON.stringify(jsonSnapshot));
  });

  it("rejects incompatible RNG metadata before mutating the live World", () => {
    const world = new World();
    const entity = world.createEntity();
    world.registerSnapshotResource("restore-test-state");
    world.setResource("restore-test-state", { version: 1 });
    const snapshot = SnapshotSerializer.snapshot(world);

    world.setResource("restore-test-state", { version: 2 });
    const invalidSnapshot = { ...snapshot, rngVersion: 2 };

    expect(() => world.restore(invalidSnapshot)).toThrow("unsupported rngVersion 2");
    expect(world.hasEntity(entity)).toBe(true);
    expect(world.tick).toBe(snapshot.tick);
    expect(world.getResource("restore-test-state")).toEqual({ version: 2 });
  });

  it("rejects malformed registered-resource metadata before replacing World state", () => {
    const world = new World();
    const entity = world.createEntity();
    world.registerSnapshotResource("restore-test-state");
    world.setResource("restore-test-state", { version: 1 });
    const snapshot = SnapshotSerializer.snapshot(world);
    const invalidSnapshot = {
      ...snapshot,
      snapshotResourceKeys: ["restore-test-state"],
      snapshotResources: { unexpected: { version: 9 } }
    };

    world.setResource("restore-test-state", { version: 2 });

    expect(() => world.restore(invalidSnapshot)).toThrow(/not present in snapshotResourceKeys/);
    expect(world.hasEntity(entity)).toBe(true);
    expect(world.getResource("restore-test-state")).toEqual({ version: 2 });
  });
});
