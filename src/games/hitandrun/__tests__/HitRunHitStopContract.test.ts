import { CoreComponentRegistry, EventBus, System, SystemPhase, World } from "@arcadekernel/core";
import { HitStopPriority, HitStopSystem, isHitStopActive, isHitStopSystemRegistered, type JuiceHitStopPolicyState } from "../../shared/rendering/HitStopSystem";
import { HitAndRunGame } from "../HitAndRunGame";
import { HIT_STOP_KILL_SECONDS, HIT_STOP_NORMAL_SECONDS } from "../systems/HitRunFeedbackTypes";
import { registerHitRunFeedback } from "../systems/registerHitRunFeedback";

const FIXED_DT = 1 / 60;

class ProbeSystem extends System<CoreComponentRegistry> {
  public ticks = 0;
  public override update(): void {
    this.ticks += 1;
  }
}

describe("Hit & Run Canonical Hit-Stop Contract Integration", () => {
  it("HitAndRunGame registers exactly one HitStopSystem and initializes JuiceHitStopPolicy at boot", async () => {
    const game = new HitAndRunGame({ seed: 606 });
    try {
      await game.init();
      const world = game.getWorld();

      expect(isHitStopSystemRegistered(world)).toBe(true);
      const hitStopSystems = world.schedule.getSystems().filter((s) => s instanceof HitStopSystem);
      expect(hitStopSystems).toHaveLength(1);
      expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
      expect(world.getResource("JuiceHitStopPolicy")).toEqual({
        priority: 0,
        cooldownRemaining: 0,
        active: false,
      });
    } finally {
      game.destroy();
    }
  });

  it("escalates same-tick combat:hit + combat:death to HIGH kill hit-stop through real Schedule", () => {
    const world = new World<CoreComponentRegistry>();
    const bus = new EventBus();
    world.setResource("EventBus", bus);

    const probe = new ProbeSystem();
    world.addSystem(probe, { phase: SystemPhase.Simulation, priority: 0 });
    registerHitRunFeedback(world);

    const cam = world.createEntity();
    world.addComponent(cam, {
      type: "Camera2D",
      isMain: true,
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      zoom: 1,
    });

    const victim = world.createEntity();
    world.addComponent(victim, {
      type: "Transform",
      x: 120,
      y: 220,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 120,
      worldY: 220,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });

    bus.emit("combat:hit", {
      targetEntity: victim,
      amount: 2,
      remainingHealth: 0,
      category: "melee",
    });
    bus.emit("combat:death", {
      entity: victim,
      category: "melee",
    });

    world.update(FIXED_DT);
    expect(probe.ticks).toBe(1);
    expect(isHitStopActive(world)).toBe(true);
    expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBeCloseTo(
      HIT_STOP_KILL_SECONDS,
      5
    );
    expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")?.priority).toBe(
      HitStopPriority.HIGH
    );

    // Freeze blocks gameplay phases across the full 100ms window (7 ticks at 60Hz incl. expiry tick).
    for (let i = 0; i < 7; i++) {
      world.update(FIXED_DT);
    }
    expect(probe.ticks).toBe(1);
    expect(world.getResource("GameplayFreeze")).toBeUndefined();

    // Gameplay resumes on the next tick and drains the 50ms cooldown across 3 ticks.
    for (let i = 0; i < 3; i++) {
      world.update(FIXED_DT);
    }
    expect(probe.ticks).toBe(4);
    expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toEqual({
      active: false,
      cooldownRemaining: 0,
      priority: 0,
    });

    bus.emit("combat:hit", {
      targetEntity: victim,
      amount: 1,
      remainingHealth: 3,
      category: "melee",
    });
    world.update(FIXED_DT);
    expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBeCloseTo(
      HIT_STOP_NORMAL_SECONDS,
      5
    );
  });
});
