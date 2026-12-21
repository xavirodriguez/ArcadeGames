import { BlueprintRegistry } from "../BlueprintRegistry";
import { unpackEntityGeneration, unpackEntityIndex } from "../Entity";
import { World } from "../World";

describe("WorldCommandBuffer consistency", () => {
  it("applies duplicate entity-removal requests only once", () => {
    const world = new World();
    const entity = world.createEntity();
    const originalIndex = unpackEntityIndex(entity);
    const originalGeneration = unpackEntityGeneration(entity);

    world.commands.removeEntity(entity);
    world.commands.removeEntity(entity);
    world.flush();

    expect(world.hasEntity(entity)).toBe(false);
    expect(world.commands.pendingCount).toBe(0);

    const recycledEntity = world.createEntity();
    expect(unpackEntityIndex(recycledEntity)).toBe(originalIndex);
    expect(unpackEntityGeneration(recycledEntity)).toBe((originalGeneration % 4095) + 1);
    expect(world.hasEntity(recycledEntity)).toBe(true);
  });

  it("keeps commands queued during a successful flush for the next flush", () => {
    const world = new World();
    const registry = new BlueprintRegistry();
    let deferredSpawnCount = 0;

    registry.register("outer", {
      spawn: (activeWorld) => {
        activeWorld.commands.spawnFromBlueprint("deferred", {});
      }
    });
    registry.register("deferred", {
      spawn: () => {
        deferredSpawnCount++;
      }
    });
    world.setResource("BlueprintRegistry", registry);

    world.commands.spawnFromBlueprint("outer", {});
    world.flush();

    expect(deferredSpawnCount).toBe(0);
    expect(world.commands.pendingCount).toBe(1);

    world.flush();

    expect(deferredSpawnCount).toBe(1);
    expect(world.commands.pendingCount).toBe(0);
  });

  it("discards the failed batch and commands queued during that failed flush", () => {
    const world = new World();
    const registry = new BlueprintRegistry();
    const failure = new Error("blueprint failed");
    let skippedBatchCommandCount = 0;
    let deferredCommandCount = 0;
    let freshCommandCount = 0;

    registry.register("broken", {
      spawn: (activeWorld) => {
        activeWorld.commands.spawnFromBlueprint("deferred", {});
        throw failure;
      }
    });
    registry.register("skipped", {
      spawn: () => {
        skippedBatchCommandCount++;
      }
    });
    registry.register("deferred", {
      spawn: () => {
        deferredCommandCount++;
      }
    });
    registry.register("fresh", {
      spawn: () => {
        freshCommandCount++;
      }
    });
    world.setResource("BlueprintRegistry", registry);
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      world.commands.spawnFromBlueprint("broken", {});
      world.commands.spawnFromBlueprint("skipped", {});

      expect(() => world.flush()).toThrow(failure);
      expect(world.commands.pendingCount).toBe(0);
      expect(world.gameplayRandom.isLocked()).toBe(true);

      world.commands.spawnFromBlueprint("fresh", {});
      world.flush();

      expect(skippedBatchCommandCount).toBe(0);
      expect(deferredCommandCount).toBe(0);
      expect(freshCommandCount).toBe(1);
      expect(world.commands.pendingCount).toBe(0);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("rejects a re-entrant flush and clears the failed command batches", () => {
    const world = new World();
    const registry = new BlueprintRegistry();
    registry.register("recursive", {
      spawn: (activeWorld) => {
        activeWorld.commands.spawnFromBlueprint("never", {});
        activeWorld.flush();
      }
    });
    registry.register("never", { spawn: () => { throw new Error("must not execute"); } });
    world.setResource("BlueprintRegistry", registry);
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      world.commands.spawnFromBlueprint("recursive", {});
      expect(() => world.flush()).toThrow("Re-entrant flush is not supported");
      expect(world.commands.pendingCount).toBe(0);
      expect(world.gameplayRandom.isLocked()).toBe(true);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
