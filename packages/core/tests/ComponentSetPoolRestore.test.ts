/**
 * Pool rollback-restore regression.
 *
 * A pooled entity released before a rollback is alive again in the restored
 * timeline. The pool's lease/release bookkeeping is transient (not serialized),
 * so `World.restore()` must invalidate it. Otherwise the next release is treated
 * as an idempotent double release: components are not reset (state hash
 * divergence) and the set is not returned to the idle pool.
 */
import {
  World,
  ComponentSetPool,
  PrefabPool,
  TTLSystem,
  CoreComponentRegistry,
  Component,
  TransformComponent,
  VelocityComponent,
  TTLComponent,
  ReclaimableComponent
} from "../src";

const POOL_ID = "TestPool";

interface PooledComponents extends Record<string, Component> {
  position: TransformComponent;
  velocity: VelocityComponent;
  ttl: TTLComponent;
  reclaimable: ReclaimableComponent;
}

function factory(): PooledComponents {
  const position: TransformComponent = { type: "Transform", x: 0, y: 0 } as TransformComponent;
  const velocity: VelocityComponent = { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 };
  const ttl: TTLComponent = { type: "TTL", timeLeft: 5, remaining: 5 };
  const reclaimable: ReclaimableComponent = { type: "Reclaimable", poolName: POOL_ID, poolId: POOL_ID };
  return { position, velocity, ttl, reclaimable };
}

function reset(data: PooledComponents): void {
  data.position.x = 0;
  data.position.y = 0;
  data.velocity.vx = 0;
  data.velocity.vy = 0;
  data.velocity.angularVelocity = 0;
  data.ttl.timeLeft = 5;
  data.ttl.remaining = 5;
}

describe("ComponentSetPool rollback restore", () => {
  it("re-executes a release after restoring a snapshot where the entity is alive", () => {
    const world = new World<CoreComponentRegistry>();
    const pool = new ComponentSetPool(factory, reset, 1);
    world.setResource(POOL_ID, pool);

    const { entity } = pool.acquire(world);
    world.mutateComponent(entity, "Velocity", (velocity) => {
      velocity.vx = 10;
      velocity.vy = -100;
    });

    const snapshot = world.snapshot();

    // Normal timeline: the entity is released and removed.
    world.reclaimEntity(entity);
    world.flush();
    expect(world.isAlive(entity)).toBe(false);
    const idleAfterNormalRelease = pool.size;
    expect(pool.hasReleased(entity)).toBe(true);

    // Rollback: the entity is alive again with its pre-release velocity.
    world.restore(snapshot);
    expect(world.isAlive(entity)).toBe(true);
    expect(world.getComponent(entity, "Velocity")?.vy).toBe(-100);
    expect(pool.hasReleased(entity)).toBe(false);

    // The release must run again: reset applied and set returned to the pool.
    world.reclaimEntity(entity);
    expect(world.getComponent(entity, "Velocity")?.vx).toBe(0);
    expect(world.getComponent(entity, "Velocity")?.vy).toBe(0);
    expect(pool.size).toBe(idleAfterNormalRelease + 1);

    // A second release in the same tick is still an idempotent no-op.
    pool.release({ world, entity });
    expect(pool.size).toBe(idleAfterNormalRelease + 1);
  });

  it("forwards the restore hook through PrefabPool resources", () => {
    interface Params {
      vx: number;
      vy: number;
    }

    const world = new World<CoreComponentRegistry>();
    const pool = new PrefabPool<PooledComponents, Params>({
      factory,
      reset,
      initializer: (components, params) => {
        components.velocity.vx = params.vx;
        components.velocity.vy = params.vy;
      },
      initialSize: 1
    });
    world.setResource(POOL_ID, pool);

    const entity = pool.acquire(world, { vx: 0, vy: -100 });
    const snapshot = world.snapshot();

    world.reclaimEntity(entity);
    world.flush();
    expect(pool.size).toBeGreaterThan(0);

    world.restore(snapshot);
    expect(pool.hasReleased(entity)).toBe(false);
    expect(world.getComponent(entity, "Velocity")?.vy).toBe(-100);

    world.reclaimEntity(entity);
    expect(world.getComponent(entity, "Velocity")?.vy).toBe(0);
  });

  it("clears the TTLSystem double-release guard across restore", () => {
    const world = new World<CoreComponentRegistry>();
    const pool = new ComponentSetPool(factory, reset, 1);
    const ttlSystem = new TTLSystem();
    world.setResource(POOL_ID, pool);

    const { entity } = pool.acquire(world);
    world.mutateComponent(entity, "TTL", (ttl) => {
      ttl.remaining = 0.001;
      ttl.timeLeft = 0.001;
    });

    const snapshot = world.snapshot();

    // Simulate an earlier reclaim in the same tick (release without the flush).
    pool.release({ world, entity });
    const sizeAfterEarlyRelease = pool.size;

    ttlSystem.update(world, 1);
    // Guard sees the same-timeline release and skips a second release.
    expect(pool.size).toBe(sizeAfterEarlyRelease);

    world.restore(snapshot);
    expect(pool.hasReleased(entity)).toBe(false);

    ttlSystem.update(world, 1);
    // Restored timeline re-executes the release, resetting the components.
    expect(world.getComponent(entity, "Velocity")?.vx).toBe(0);
    expect(pool.size).toBe(sizeAfterEarlyRelease + 1);
  });
});
