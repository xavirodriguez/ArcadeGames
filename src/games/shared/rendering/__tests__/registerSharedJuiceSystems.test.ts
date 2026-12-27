import {
  Schedule,
  SystemPhase,
  World,
  type CoreComponentRegistry
} from "@arcadekernel/core";
import { registerSharedJuiceSystems } from "../registerSharedJuiceSystems";
import { HitStopPriority, requestHitStop } from "../HitStopSystem";
import { getVFXState } from "../SharedVFXInternal";

function createSimulationOnlyWorld(): World<CoreComponentRegistry> {
  const schedule = new Schedule([
    SystemPhase.Input,
    SystemPhase.Simulation,
    SystemPhase.Transform,
    SystemPhase.Collision,
    SystemPhase.GameRules
  ]);
  return new World<CoreComponentRegistry>(schedule);
}

describe("registerSharedJuiceSystems", () => {
  it("initializes the snapshot-backed hit-stop policy at boot without presentation systems", () => {
    const world = createSimulationOnlyWorld();

    // The registration itself must establish the resource key; waiting for the first
    // impact would change snapshotResourceKeys mid-simulation.
    expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(false);
    registerSharedJuiceSystems(world, { kineticFlow: false });
    expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
    expect(world.getResource("JuiceHitStopPolicy")).toEqual({
      priority: 0,
      cooldownRemaining: 0,
      active: false
    });
  });

  it("advances hit-stop expiry and cooldown in a simulation-only schedule", () => {
    const world = createSimulationOnlyWorld();
    registerSharedJuiceSystems(world, { kineticFlow: false });

    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
    expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({ active: true });

    // No Presentation phase exists, so only HitStopSystem can release the policy here.
    world.update(0.04);
    expect(world.getResource("GameplayFreeze")).toBeUndefined();
    expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({
      active: false,
      cooldownRemaining: 0.05
    });

    world.update(0.05);
    expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({
      active: false,
      cooldownRemaining: 0,
      priority: 0
    });

    // The same priority is accepted again once the canonical cooldown has elapsed.
    expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
  });

  it("does not mirror kinetic charge when kineticFlow is disabled", () => {
    const world = new World<CoreComponentRegistry>(
      new Schedule([SystemPhase.Simulation, SystemPhase.Presentation])
    );
    registerSharedJuiceSystems(world, { kineticFlow: false });

    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "KineticAccumulator",
      storedEnergy: 75,
      maxEnergy: 100,
      chargeOnMoveRate: 10,
      grazeRadius: 30,
      grazeChargeAmount: 5,
      burstRadius: 100,
      isBurstReady: false,
      isBurstActive: false,
      overdriveRemaining: 0
    } as never);

    world.update(0.016);
    expect(getVFXState(world).kineticCharge).toBe(0);
  });
});
