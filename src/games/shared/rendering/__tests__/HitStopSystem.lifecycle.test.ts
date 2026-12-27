import { Schedule, SystemPhase, World, type CoreComponentRegistry } from "@arcadekernel/core";
import {
  HitStopSystem,
  HitStopPriority,
  isHitStopActive,
  requestHitStop,
  type JuiceHitStopPolicyState
} from "../HitStopSystem";

type FreezeState = { remaining?: number; source?: string };

function createWorld(): World<CoreComponentRegistry> {
  const world = new World<CoreComponentRegistry>(
    new Schedule([SystemPhase.Input, SystemPhase.Simulation, SystemPhase.Transform, SystemPhase.Collision, SystemPhase.GameRules])
  );
  world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });
  return world;
}

function freeze(world: World<CoreComponentRegistry>): FreezeState | undefined {
  return world.getResource<FreezeState>("GameplayFreeze");
}

function policy(world: World<CoreComponentRegistry>): JuiceHitStopPolicyState | undefined {
  return world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy");
}

const PRIORITY_CASES = [
  { label: "LOW", priority: HitStopPriority.LOW },
  { label: "NORMAL", priority: HitStopPriority.NORMAL },
  { label: "HIGH", priority: HitStopPriority.HIGH },
  { label: "CRITICAL", priority: HitStopPriority.CRITICAL }
];

describe("Juice hit-stop arbitration and temporal ownership", () => {
  it("registers the snapshot-backed policy before the first tick", () => {
    const world = createWorld();
    expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
    expect(policy(world)).toEqual({ priority: 0, cooldownRemaining: 0, active: false });
  });

  it.each(PRIORITY_CASES)("accepts the first $label request and keeps GameplayFreeze as the only clock", ({ priority }) => {
    const world = createWorld();
    expect(requestHitStop(world, 120, priority)).toBe(true);

    expect(freeze(world)).toEqual({ remaining: 0.12, source: "juice" });
    expect(policy(world)).toEqual({ priority, cooldownRemaining: 0, active: true });
    expect(isHitStopActive(world)).toBe(true);

    world.update(0.05);
    expect(freeze(world)?.remaining).toBeCloseTo(0.07, 5);
    expect(policy(world)).toMatchObject({ active: true, cooldownRemaining: 0 });
  });

  it("rejects equal and lower priorities and lets a higher priority replace the duration", () => {
    const world = createWorld();
    expect(requestHitStop(world, 100, HitStopPriority.NORMAL)).toBe(true);

    expect(requestHitStop(world, 300, HitStopPriority.NORMAL)).toBe(false);
    expect(requestHitStop(world, 300, HitStopPriority.LOW)).toBe(false);
    expect(freeze(world)?.remaining).toBe(0.1);
    expect(policy(world)?.priority).toBe(HitStopPriority.NORMAL);

    expect(requestHitStop(world, 200, HitStopPriority.CRITICAL)).toBe(true);
    expect(freeze(world)?.remaining).toBe(0.2);
    expect(policy(world)?.priority).toBe(HitStopPriority.CRITICAL);
  });

  it("starts cooldown only after the freeze expires and resets priority only at the end", () => {
    const world = createWorld();
    requestHitStop(world, 40, HitStopPriority.HIGH);

    world.update(0.04);
    expect(freeze(world)).toBeUndefined();
    expect(policy(world)).toMatchObject({
      active: false,
      cooldownRemaining: 0.05,
      priority: HitStopPriority.HIGH
    });

    world.update(0.02);
    expect(policy(world)?.cooldownRemaining).toBeCloseTo(0.03, 6);
    expect(policy(world)?.priority).toBe(HitStopPriority.HIGH);

    world.update(0.03);
    expect(policy(world)).toEqual({ active: false, cooldownRemaining: 0, priority: 0 });
  });

  it("blocks equal or lower priorities during cooldown but lets a strictly higher one through", () => {
    const world = createWorld();
    requestHitStop(world, 20, HitStopPriority.NORMAL);
    world.update(0.02);

    expect(requestHitStop(world, 80, HitStopPriority.NORMAL)).toBe(false);
    expect(requestHitStop(world, 80, HitStopPriority.LOW)).toBe(false);
    expect(freeze(world)).toBeUndefined();

    expect(requestHitStop(world, 80, HitStopPriority.HIGH)).toBe(true);
    expect(freeze(world)).toEqual({ remaining: 0.08, source: "juice" });
    expect(policy(world)).toMatchObject({ active: true, cooldownRemaining: 0, priority: HitStopPriority.HIGH });
  });

  it("never shortens or replaces a freeze owned by another system", () => {
    const world = createWorld();
    world.setResource("GameplayFreeze", { remaining: 0.4, source: "cutscene" });

    expect(requestHitStop(world, 100, HitStopPriority.CRITICAL)).toBe(false);
    expect(freeze(world)).toEqual({ remaining: 0.4, source: "cutscene" });
    expect(policy(world)).toEqual({ priority: 0, cooldownRemaining: 0, active: false });
  });

  it("does not replace an indefinite freeze", () => {
    const world = createWorld();
    world.setResource("GameplayFreeze", { source: "external" });

    expect(requestHitStop(world, 100, HitStopPriority.CRITICAL)).toBe(false);
    expect(freeze(world)).toEqual({ source: "external" });
    expect(policy(world)?.active).toBe(false);
  });

  it.each([
    ["zero", 0],
    ["negative", -10],
    ["NaN", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY]
  ])("rejects an invalid (%s) duration without touching state", (_label, durationMs) => {
    const world = createWorld();
    expect(requestHitStop(world, durationMs, HitStopPriority.CRITICAL)).toBe(false);
    expect(freeze(world)).toBeUndefined();
    expect(policy(world)).toEqual({ priority: 0, cooldownRemaining: 0, active: false });
  });

  it("does not get stuck when GameplayFreeze is removed by another owner", () => {
    const world = createWorld();
    requestHitStop(world, 200, HitStopPriority.HIGH);
    world.deleteResource("GameplayFreeze");

    world.update(0.016);
    expect(policy(world)).toMatchObject({ active: false, cooldownRemaining: 0.05 });

    world.update(0.05);
    expect(policy(world)).toEqual({ active: false, cooldownRemaining: 0, priority: 0 });
    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
  });

  it("suspends the canonical freeze clock during an explicit pause", () => {
    const world = createWorld();
    requestHitStop(world, 200, HitStopPriority.HIGH);
    world.setResource("IsPaused", true);

    world.update(0.1);
    world.update(0.1);
    expect(freeze(world)?.remaining).toBe(0.2);
    expect(policy(world)).toMatchObject({ active: true, cooldownRemaining: 0 });

    world.deleteResource("IsPaused");
    world.update(0.1);
    expect(freeze(world)?.remaining).toBeCloseTo(0.1, 5);
    world.update(0.1);
    expect(policy(world)).toMatchObject({ active: false, cooldownRemaining: 0.05 });
  });

  it("snapshots and restores an active hit-stop deterministically", () => {
    const source = createWorld();
    requestHitStop(source, 120, HitStopPriority.HIGH);
    const snapshot = source.snapshot();

    const restored = createWorld();
    restored.restore(snapshot);

    expect(freeze(restored)).toEqual(freeze(source));
    expect(policy(restored)).toEqual(policy(source));
    expect(restored.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
    expect(isHitStopActive(restored)).toBe(true);
  });

  it("snapshots and restores cooldown state, including the retained priority", () => {
    const source = createWorld();
    requestHitStop(source, 40, HitStopPriority.CRITICAL);
    source.update(0.04);
    const snapshot = source.snapshot();
    expect(policy(source)).toMatchObject({ cooldownRemaining: 0.05, priority: HitStopPriority.CRITICAL });

    const restored = createWorld();
    restored.restore(snapshot);

    expect(freeze(restored)).toBeUndefined();
    expect(policy(restored)).toEqual(policy(source));
  });

  it("continues identically after restore and continuous execution", () => {
    const baseline = createWorld();
    const continued = createWorld();
    requestHitStop(baseline, 60, HitStopPriority.NORMAL);

    continued.restore(baseline.snapshot());

    for (let tick = 0; tick < 12; tick++) {
      baseline.update(1 / 60);
      continued.update(1 / 60);
    }

    expect(freeze(continued)).toEqual(freeze(baseline));
    expect(policy(continued)).toEqual(policy(baseline));

    expect(requestHitStop(baseline, 30, HitStopPriority.HIGH)).toBe(requestHitStop(continued, 30, HitStopPriority.HIGH));
    for (let tick = 0; tick < 10; tick++) {
      baseline.update(1 / 60);
      continued.update(1 / 60);
    }
    expect(freeze(continued)).toEqual(freeze(baseline));
    expect(policy(continued)).toEqual(policy(baseline));
  });

  it("rebuilds a clean policy after a restart with no residual hit-stop state", () => {
    const finished = createWorld();
    requestHitStop(finished, 200, HitStopPriority.CRITICAL);
    expect(policy(finished)?.active).toBe(true);

    const restarted = createWorld();
    expect(freeze(restarted)).toBeUndefined();
    expect(policy(restarted)).toEqual({ priority: 0, cooldownRemaining: 0, active: false });

    expect(requestHitStop(restarted, 40, HitStopPriority.NORMAL)).toBe(true);
    expect(isHitStopActive(restarted)).toBe(true);
  });
});

