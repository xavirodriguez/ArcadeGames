import { Schedule, SystemPhase, World, type CoreComponentRegistry } from "@arcadekernel/core";
import {
  HitStopSystem,
  HitStopPriority,
  isHitStopActive,
  isHitStopSystemRegistered,
  requestHitStop
} from "../HitStopSystem";

describe("HitStop registration contract", () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("rejects a request without creating policy, freeze or cooldown state", () => {
    const world = new World<CoreComponentRegistry>();

    expect(isHitStopSystemRegistered(world)).toBe(false);
    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("no HitStopSystem is registered on this world")
    );

    expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(false);
    expect(world.getResource("JuiceHitStopPolicy")).toBeUndefined();
    expect(world.getResource("GameplayFreeze")).toBeUndefined();
    expect(isHitStopActive(world)).toBe(false);
  });

  it("keeps rejecting without residual state after repeated requests", () => {
    const world = new World<CoreComponentRegistry>();

    expect(requestHitStop(world, 40, HitStopPriority.CRITICAL)).toBe(false);
    world.update(0.05);
    expect(requestHitStop(world, 40, HitStopPriority.CRITICAL)).toBe(false);

    expect(world.getResource("JuiceHitStopPolicy")).toBeUndefined();
    expect(world.getResource("GameplayFreeze")).toBeUndefined();
  });

  it("accepts requests once HitStopSystem is registered at boot", () => {
    const world = new World<CoreComponentRegistry>();
    world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });

    expect(isHitStopSystemRegistered(world)).toBe(true);
    expect(warnSpy).not.toHaveBeenCalled();
    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
    expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
    expect(isHitStopActive(world)).toBe(true);
  });

  it("detects the system in an explicitly constructed simulation-only schedule", () => {
    const schedule = new Schedule([SystemPhase.Simulation]);
    const world = new World<CoreComponentRegistry>(schedule);

    expect(isHitStopSystemRegistered(world)).toBe(false);
    world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });
    expect(isHitStopSystemRegistered(world)).toBe(true);
    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
