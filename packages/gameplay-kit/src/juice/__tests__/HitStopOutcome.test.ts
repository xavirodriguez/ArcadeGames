import { World, SystemPhase, type ComponentRegistry, type CoreComponentRegistry } from "@arcadekernel/core";
import {
  HitStopPriority,
  HitStopSystem,
  requestHitStop,
  requestHitStopWithOutcome,
} from "../HitStopSystem";

describe("requestHitStopWithOutcome and structural HitStopWorldView", () => {
  it("returns system-unavailable when HitStopSystem is not registered", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const world = new World<ComponentRegistry>();
      expect(requestHitStopWithOutcome(world, 50, HitStopPriority.NORMAL)).toBe("system-unavailable");
      expect(requestHitStop(world, 50, HitStopPriority.NORMAL)).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it("returns invalid-arguments for non-positive or non-finite values", () => {
    const world = new World<CoreComponentRegistry>();
    world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });

    expect(requestHitStopWithOutcome(world, 0)).toBe("invalid-arguments");
    expect(requestHitStopWithOutcome(world, -10)).toBe("invalid-arguments");
    expect(requestHitStopWithOutcome(world, Number.NaN)).toBe("invalid-arguments");
    expect(requestHitStopWithOutcome(world, 40, Number.POSITIVE_INFINITY)).toBe("invalid-arguments");
  });

  it("distinguishes accepted, rejected-by-priority, and rejected-by-cooldown", () => {
    const world = new World<CoreComponentRegistry>();
    world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });

    expect(requestHitStopWithOutcome(world, 50, HitStopPriority.NORMAL)).toBe("accepted");
    expect(requestHitStopWithOutcome(world, 50, HitStopPriority.NORMAL)).toBe("rejected-by-priority");
    expect(requestHitStopWithOutcome(world, 60, HitStopPriority.HIGH)).toBe("accepted");

    // Simulate freeze cleared by scheduler/owner so cooldown engages on next request.
    world.deleteResource("GameplayFreeze");
    expect(requestHitStopWithOutcome(world, 40, HitStopPriority.HIGH)).toBe("rejected-by-cooldown");
    expect(requestHitStopWithOutcome(world, 40, HitStopPriority.CRITICAL)).toBe("accepted");
  });
});
