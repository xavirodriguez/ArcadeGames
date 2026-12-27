import {
  ParticleSystem,
  PhysicsIntegrateSystem,
  SystemPhase,
  TTLSystem,
  World,
  type CoreComponentRegistry,
  type IPrefabPool,
  type ParticleParams
} from "@arcadekernel/core";
import { SharedParticlePool } from "../ParticlePool";

describe("SharedParticlePool (IPrefabPool<ParticleParams> consolidation)", () => {
  it("satisfies IPrefabPool<ParticleParams> and drives ParticleSystem + TTLSystem recycling during world.update()", () => {
    const sharedPool = new SharedParticlePool({
      poolId: "ParticlePool",
      maxSize: 2
    });
    const pool: IPrefabPool<ParticleParams> = sharedPool;

    const world = new World<CoreComponentRegistry>();
    world.setResource("ParticlePool", sharedPool);
    const particleSystem = new ParticleSystem(pool);
    world.addSystem(particleSystem, { phase: SystemPhase.Presentation });
    world.addSystem(new PhysicsIntegrateSystem(), { phase: SystemPhase.Simulation });
    world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation });

    particleSystem.emit(world, {
      type: "burst",
      x: 100,
      y: 200,
      angle: [0, 0],
      speed: [60, 60],
      lifetime: [0.05, 0.05],
      size: [4, 4],
      color: "cyan",
      count: 3,
      rate: 0,
      burst: true,
      loop: false
    });

    // Flush deferred emitter entity creation, then run update so ParticleSystem spawns 3 particles.
    world.flush();
    world.update(1 / 60);

    const spawned = world.query("Reclaimable", "TTL");
    expect(spawned).toHaveLength(3);
    for (const entity of spawned) {
      expect(world.getComponent(entity, "Reclaimable")?.poolId).toBe("ParticlePool");
      expect(world.getComponent(entity, "Velocity")?.vx).toBeCloseTo(60, 5);
      expect(world.getComponent(entity, "Render")?.color).toBe("cyan");
    }

    // Advance past TTL (0.05s) so TTLSystem reclaims all 3 particles; maxSize=2 retains 2 idle instances.
    for (let i = 0; i < 4; i++) {
      world.update(1 / 60);
    }
    expect(world.query("Reclaimable", "TTL")).toHaveLength(0);
    expect(sharedPool.size).toBe(2);
    expect(sharedPool.capacity).toBe(2);

    // Freeze components on a pooled particle and verify subsequent reuse unfreezes cleanly without throwing.
    const recycled = sharedPool.acquire(world, {
      x: 10,
      y: 20,
      vx: 15,
      vy: -25,
      size: 6,
      color: "amber",
      ttl: 0.2
    });
    const pos = world.getComponent(recycled, "Transform");
    const vel = world.getComponent(recycled, "Velocity");
    const render = world.getComponent(recycled, "Render");
    const ttl = world.getComponent(recycled, "TTL");
    if (pos) Object.freeze(pos);
    if (vel) Object.freeze(vel);
    if (render) Object.freeze(render);
    if (ttl) Object.freeze(ttl);

    world.update(0.25);
    expect(sharedPool.size).toBeGreaterThanOrEqual(1);

    const reusedAfterFreeze = sharedPool.acquire(world, {
      x: 50,
      y: 60,
      dx: -10,
      dy: 30,
      size: 8,
      color: "magenta",
      ttl: 1
    });
    expect(world.getComponent(reusedAfterFreeze, "Transform")?.x).toBe(50);
    expect(world.getComponent(reusedAfterFreeze, "Velocity")?.vx).toBe(-10);
    expect(world.getComponent(reusedAfterFreeze, "Render")?.color).toBe("magenta");
    expect(world.getComponent(reusedAfterFreeze, "TTL")?.remaining).toBe(1);

    sharedPool.clear();
    expect(sharedPool.size).toBe(0);
  });
});
