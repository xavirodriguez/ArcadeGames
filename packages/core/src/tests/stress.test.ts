import { World, MovementSystem, CoreComponentRegistry } from "../index";

/**
 * Stress Test for ECS Performance.
 *
 * Validates that the ECS engine can handle a high number of entities
 * within a reasonable time frame.
 */

describe("ECS Stress Test", () => {
  it("should handle 1000 entities with movement simulation efficiently", () => {
    const world = new World<CoreComponentRegistry>();
    world.addSystem(new MovementSystem());

    const entityCount = 1000;
    const ticks = 100;
    const deltaTime = 1 / 60;

    // 1. Initialize 1000 entities
    for (let i = 0; i < entityCount; i++) {
      const entity = world.createEntity();
      world.addComponent(entity, {
        type: "Transform",
        x: Math.random() * 800,
        y: Math.random() * 600,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 0,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: true
      });
      world.addComponent(entity, {
        type: "Velocity",
        vx: (Math.random() - 0.5) * 100,
        vy: (Math.random() - 0.5) * 100,
        angularVelocity: (Math.random() - 0.5) * 2
      });
    }

    // 2. Warm up the JIT and ECS caches so the measurement reflects steady-state
    // simulation cost, not first-tick compilation/allocation under suite load.
    for (let t = 0; t < 20; t++) {
      world.update(deltaTime);
    }

    // 3. Measure execution time over several batches and keep the median
    // per-tick average, so a single GC pause or parallel-worker contention
    // spike in one batch cannot flake the threshold on its own.
    const batches = 3;
    const perTickSamples: number[] = [];
    for (let b = 0; b < batches; b++) {
      const start = performance.now();
      for (let t = 0; t < ticks; t++) {
        world.update(deltaTime);
      }
      perTickSamples.push((performance.now() - start) / ticks);
    }
    perTickSamples.sort((a, b) => a - b);
    const averageTimePerTick = perTickSamples[Math.floor(perTickSamples.length / 2)];

    console.log(`Stress Test Results (${entityCount} entities, ${ticks} ticks x ${batches} batches):`);
    console.log(`- Per-Tick Samples (ms): ${perTickSamples.map((v) => v.toFixed(4)).join(", ")}`);
    console.log(`- Median Time per Tick: ${averageTimePerTick.toFixed(4)}ms`);

    // 4. Assertions
    // A single tick (Movement only) for 1000 entities should definitely be under 25ms on standard CI runner hardware
    expect(averageTimePerTick).toBeLessThan(25);

    // Validate some state
    const entities = world.query("Transform");
    expect(entities.length).toBe(entityCount);
  });
});
