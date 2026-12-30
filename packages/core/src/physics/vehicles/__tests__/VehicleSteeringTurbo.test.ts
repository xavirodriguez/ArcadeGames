import { World } from "../../../ecs/World";
import { SystemPhase } from "../../../ecs/System";
import { EntityBuilder } from "../../../ecs/EntityBuilder";
import { createVehicleSteering } from "../VehicleSteeringComponent";
import { VehicleSteeringSystem } from "../VehicleSteeringSystem";

describe("VehicleSteeringSystem opt-in turbo, drift threshold, and fullSteerSpeed parity", () => {
  it("preserves legacy defaults when opt-in fields are omitted", () => {
    const world = new World();
    world.addSystem(new VehicleSteeringSystem(), { phase: SystemPhase.Simulation });

    const steering = createVehicleSteering({
      acceleration: 300,
      maxSpeed: 200,
      steeringRate: 2,
      traction: 0.8,
      driftFactor: 0.2,
    });
    steering.steering = 1;
    const car = EntityBuilder.create(world)
      .withTransform({ x: 0, y: 0, rotation: 0 })
      .withVelocity({ vx: 0, vy: 0 })
      .build();
    world.addComponent(car, steering);

    world.update(0.1);
    const trans = world.getComponent(car, "Transform")!;
    const after = world.getComponent(car, "VehicleSteering")!;
    // Legacy allowPivotAtRest defaults to true, and turbo fields remain undefined
    expect(trans.rotation).toBeCloseTo(0.2, 5);
    expect(after.turboFuel).toBeUndefined();
    expect(after.isTurboActive).toBeUndefined();
  });

  it("wires opt-in turbo fuel, boost, drift recharge, and fullSteerSpeed through ECS", () => {
    const world = new World();
    world.addSystem(new VehicleSteeringSystem(), { phase: SystemPhase.Simulation });

    const steering = createVehicleSteering({
      acceleration: 300,
      maxSpeed: 200,
      steeringRate: 3,
      traction: 0.8,
      driftFactor: 0.2,
    });
    steering.allowPivotAtRest = false;
    steering.fullSteerSpeed = 100;
    steering.driftSlipThreshold = 0.2;
    steering.turboBoostMultiplier = 1.5;
    steering.minTurboThreshold = 0.1;
    steering.turboDrainPerSec = 0.5;
    steering.turboRegenPerSec = 0.1;
    steering.driftTurboGain = 0.4;
    steering.turboFuel = 0.8;
    steering.throttle = 1;
    steering.turbo = true;
    steering.steering = 0;

    const car = EntityBuilder.create(world)
      .withTransform({ x: 0, y: 0, rotation: 0 })
      .withVelocity({ vx: 250, vy: 0 })
      .build();
    world.addComponent(car, steering);

    world.update(0.2);
    const vel = world.getComponent(car, "Velocity")!;
    const after = world.getComponent(car, "VehicleSteering")!;
    expect(after.isTurboActive).toBe(true);
    expect(after.turboFuel).toBeCloseTo(0.7, 5);
    expect(vel.vx).toBeGreaterThan(200);
  });
});
