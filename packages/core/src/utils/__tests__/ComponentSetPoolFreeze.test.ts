import { World } from "../../ecs/World";
import { PrefabPool } from "../PrefabPool";
import { ComponentSetPool } from "../ComponentSetPool";
import {
  syncHealthComponent,
  syncInvulnerableComponent,
  syncStateMachineComponent,
  syncComboComponent,
} from "../../ecs/StateSyncHelpers";
import type { CoreComponentRegistry, TransformComponent, TTLComponent } from "../../ecs/CoreComponents";

type PooledEffectComponents = {
  transform: TransformComponent;
  ttl: TTLComponent;
};

describe("ComponentSetPool / PrefabPool Object.freeze resilience", () => {
  it("shallow-unfreezes frozen components across release -> re-acquire cycles", () => {
    const world = new World<CoreComponentRegistry>();
    const pool = new ComponentSetPool<PooledEffectComponents>(
      () => ({
        transform: {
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
          dirty: false,
        },
        ttl: { type: "TTL", remaining: 1, timeLeft: 1 },
      }),
      (data) => {
        data.transform.x = 0;
        data.transform.y = 0;
        data.ttl.remaining = 0;
        data.ttl.timeLeft = 0;
      },
      1
    );

    const first = pool.acquire(world);
    first.components.transform.x = 123;
    // Simulate World.getComponent() freezing the component in dev mode
    const readBack = world.getComponent(first.entity, "Transform");
    expect(readBack?.x).toBe(123);

    pool.release({ world, entity: first.entity });
    world.removeEntity(first.entity);
    expect(pool.hasReleased(first.entity)).toBe(true);

    // Releasing twice in the same timeline is an idempotent no-op
    expect(() => pool.release({ world, entity: first.entity })).not.toThrow();

    // Re-acquiring must yield mutable unfrozen component objects
    const second = pool.acquire(world);
    expect(Object.isFrozen(second.components.transform)).toBe(false);
    expect(() => {
      second.components.transform.x = 456;
    }).not.toThrow();
    expect(second.components.transform.x).toBe(456);
  });

  it("PrefabPool re-initializes frozen instances cleanly without throwing", () => {
    const world = new World<CoreComponentRegistry>();
    const pool = new PrefabPool<PooledEffectComponents, { x: number }>(
      {
        factory: () => ({
          transform: {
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
            dirty: false,
          },
          ttl: { type: "TTL", remaining: 1, timeLeft: 1 },
        }),
        reset: (data) => {
          data.transform.x = 0;
        },
        initializer: (data, params) => {
          data.transform.x = params.x;
        },
        initialSize: 1,
      }
    );

    const e1 = pool.acquire(world, { x: 10 });
    Object.freeze(world.getComponent(e1, "Transform"));
    pool.release({ world, entity: e1 });
    world.removeEntity(e1);

    const e2 = pool.acquire(world, { x: 42 });
    expect(world.getComponent(e2, "Transform")?.x).toBe(42);
  });

  it("StateSyncHelpers synchronize Health, Invulnerable, StateMachine, and Combo cleanly", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();

    syncHealthComponent(world, entity, 80, 100);
    expect(world.getComponent(entity, "Health")).toMatchObject({ current: 80, max: 100 });
    syncHealthComponent(world, entity, 150);
    expect(world.getComponent(entity, "Health")?.current).toBe(100);

    syncInvulnerableComponent(world, entity, 1.5);
    expect(world.getComponent(entity, "Invulnerable")?.remaining).toBe(1.5);

    syncStateMachineComponent(world, entity, "attack", 0.2, "hero");
    syncStateMachineComponent(world, entity, "idle", 0);
    expect(world.getComponent(entity, "StateMachine")).toMatchObject({
      currentState: "idle",
      previousState: "attack",
    });

    syncComboComponent(world, entity, 4, 1.8, 2.0, 1.4);
    expect(world.getComponent(entity, "Combo")).toMatchObject({
      combo: 4,
      multiplier: 1.4,
      timerRemaining: 1.8,
    });
  });
});
