import { World, System, SystemPhase, PrefabPool, Component, CoreComponentRegistry } from "../src";

interface TestTagComponent extends Component {
  type: "TestTag";
  value: number;
}

interface ExtraMarkerComponent extends Component {
  type: "ExtraMarker";
}

interface TestComponentRegistry extends CoreComponentRegistry {
  TestTag: TestTagComponent;
  ExtraMarker: ExtraMarkerComponent;
}

interface TestPooledComponents extends Record<string, Component> {
  position: CoreComponentRegistry["Transform"];
  tag: TestTagComponent;
}

interface TestParams {
  shouldThrow?: boolean;
  value?: number;
}

function createThrowingPool(): PrefabPool<TestPooledComponents, TestParams> {
  return new PrefabPool<TestPooledComponents, TestParams>({
    initialSize: 1,
    factory: () => ({
      position: {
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
        dirty: true
      },
      tag: { type: "TestTag", value: 0 }
    }),
    reset: (data) => {
      data.position.x = 0;
      data.position.y = 0;
      data.tag.value = 0;
    },
    initializer: (data, params, world, entity) => {
      data.tag.value = params.value ?? 42;
      if (world.isUpdating) {
        world.commands.addComponent(entity, { type: "ExtraMarker" });
      }
      if (params.shouldThrow) {
        throw new Error("Simulated initializer failure");
      }
    }
  });
}

describe("PrefabPool exception rollback safety", () => {
  it("rolls back queued commands and returns component set when initializer throws during World.update()", () => {
    const world = new World<TestComponentRegistry>();
    const pool = createThrowingPool();
    const initialSize = pool.size;
    let caughtError: unknown;

    class FailingAcquireSystem extends System<TestComponentRegistry> {
      public update(w: World<TestComponentRegistry>): void {
        try {
          pool.acquire(w, { shouldThrow: true, value: 99 });
        } catch (err) {
          caughtError = err;
        }
      }
    }

    world.addSystem(new FailingAcquireSystem(), { phase: SystemPhase.Simulation });
    world.update(1 / 60);
    world.flush();

    expect(caughtError).toBeInstanceOf(Error);
    expect((caughtError as Error).message).toBe("Simulated initializer failure");
    expect(world.getCommandBuffer().pendingCount).toBe(0);
    expect(world.query("TestTag")).toHaveLength(0);
    expect(pool.size).toBe(initialSize);

    // Subsequent valid acquisition reuses the cleanly reset component set
    const entity = pool.acquire(world, { shouldThrow: false, value: 7 });
    expect(world.isAlive(entity)).toBe(true);
    expect(world.getComponent(entity, "TestTag")?.value).toBe(7);
  });

  it("removes the entity and returns component set when initializer throws outside World.update()", () => {
    const world = new World<TestComponentRegistry>();
    const pool = createThrowingPool();
    const initialSize = pool.size;

    expect(() => pool.acquire(world, { shouldThrow: true, value: 55 })).toThrow("Simulated initializer failure");

    expect(world.query("TestTag")).toHaveLength(0);
    expect(pool.size).toBe(initialSize);

    const entity = pool.acquire(world, { shouldThrow: false, value: 12 });
    expect(world.isAlive(entity)).toBe(true);
    expect(world.getComponent(entity, "TestTag")?.value).toBe(12);
  });
});
