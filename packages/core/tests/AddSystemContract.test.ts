import { World, System, SystemPhase } from "../src";
import type { ComponentRegistry, CoreComponentRegistry } from "../src";

/**
 * Compile-time and runtime contract for World.addSystem.
 *
 * A shared system declares the minimum component/event contract it needs.
 * A World whose registry satisfies that contract accepts the system without
 * casts; a World missing a required component or event must be rejected at
 * compile time (guarded by @ts-expect-error below).
 */

interface GameComponents extends ComponentRegistry {
  Transform: { type: "Transform"; x: number; y: number };
  Velocity: { type: "Velocity"; vx: number; vy: number };
  GameOnly: { type: "GameOnly"; score: number };
}

interface MinimalComponents extends ComponentRegistry {
  Transform: { type: "Transform"; x: number; y: number };
}

class SharedTransformSystem extends System<MinimalComponents> {
  public update(): void {}
}

class VelocityRequiringSystem extends System<MinimalComponents & { Velocity: { type: "Velocity"; vx: number; vy: number } }> {
  public update(): void {}
}

interface SpecializedEvents extends Record<string, unknown> {
  "game:over": { score: number };
}

class EventRequiringSystem extends System<MinimalComponents, SpecializedEvents> {
  public update(): void {}
}

describe("World.addSystem generic contract", () => {
  it("accepts a system whose minimum component contract is satisfied", () => {
    const world = new World<GameComponents>();
    // No cast: GameComponents contains Transform.
    world.addSystem(new SharedTransformSystem(), { phase: SystemPhase.Simulation });
    expect(world.schedule.getSystems()).toHaveLength(1);
  });

  it("accepts a CoreComponentRegistry-typed shared system in a specialized world", () => {
    class CoreSharedSystem extends System<CoreComponentRegistry> {
      public update(): void {}
    }
    interface CoreGameComponents extends CoreComponentRegistry {
      GameOnly: { type: "GameOnly"; score: number };
    }
    const world = new World<CoreGameComponents>();
    // Mirrors HitStopSystem/KineticFlowSystem registration in concrete games.
    world.addSystem(new CoreSharedSystem());
    expect(world.schedule.getSystems()).toHaveLength(1);
  });

  it("rejects a system requiring components the world does not define", () => {
    const world = new World<MinimalComponents>();
    // @ts-expect-error Velocity is not part of MinimalComponents.
    world.addSystem(new VelocityRequiringSystem());
  });

  it("rejects a system requiring events the world does not define", () => {
    const world = new World<MinimalComponents>();
    // @ts-expect-error "game:over" is not part of the world's event registry.
    world.addSystem(new EventRequiringSystem());
  });

  it("accepts a system requiring events when the world satisfies them", () => {
    const world = new World<MinimalComponents, SpecializedEvents>();
    world.addSystem(new EventRequiringSystem());
    expect(world.schedule.getSystems()).toHaveLength(1);
  });

  it("preserves phase and priority execution order", () => {
    const order: string[] = [];
    class Probe extends System<MinimalComponents> {
      constructor(private readonly id: string) { super(); }
      public update(): void { order.push(this.id); }
    }
    const world = new World<MinimalComponents>();
    world.addSystem(new Probe("presentation"), { phase: SystemPhase.Presentation });
    world.addSystem(new Probe("low"), { phase: SystemPhase.Simulation, priority: -10 });
    world.addSystem(new Probe("high"), { phase: SystemPhase.Simulation, priority: 10 });
    world.update(1 / 60);
    expect(order).toEqual(["high", "low", "presentation"]);
  });
});
