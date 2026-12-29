import { System } from "../../ecs/System";
import { World } from "../../ecs/World";
import { CoreComponentRegistry } from "../../ecs/CoreComponents";
import { VehicleSteeringComponent } from "./VehicleSteeringComponent";
import { Entity } from "../../ecs/Entity";
import { stepArcadeVehicle } from "./arcadeVehicle";

/**
 * System processing vehicle traction, steering rotation, throttle acceleration, and lateral drift damping.
 *
 * @remarks
 * Decomposes linear velocity into longitudinal (forward/backward) and lateral (sideways) components,
 * damping lateral velocity according to `traction` and `driftFactor` to simulate realistic driving physics.
 *
 * @public
 */
export class VehicleSteeringSystem extends System<CoreComponentRegistry> {
  private candidateEntities: Entity[] | null = null;

  /**
   * Sets candidate entity list for vehicle steering processing.
   *
   * @param entities - Entity ID list or `null` to process all matching world entities.
   */
  public setCandidates(entities: Entity[] | null): void {
    this.candidateEntities = entities;
  }

  /**
   * Updates vehicle steering rotation, throttle acceleration, speed clamping, and lateral traction.
   *
   * @param world - Simulation world instance.
   * @param deltaTime - Frame duration in seconds.
   *
   * @sideEffect Mutates `Transform` and `Velocity` components on active vehicle entities.
   */
  public update(world: World<CoreComponentRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true || deltaTime <= 0) return;

    const resourceCandidates = world.getResource<Entity[]>("SpatialCullingCandidates");
    const candidates = this.candidateEntities ?? resourceCandidates ?? null;
    const entities = candidates ?? world.query("VehicleSteering", "Transform", "Velocity");

    const len = entities.length;
    for (let i = 0; i < len; i++) {
      const entity = entities[i];
      const vehicle = world.getComponent(entity, "VehicleSteering") as VehicleSteeringComponent | undefined;
      if (!vehicle) continue;

      const trans = world.getMutableComponent(entity, "Transform");
      const vel = world.getMutableComponent(entity, "Velocity");
      if (!trans || !vel) continue;

      const next = stepArcadeVehicle(
        {
          rotation: trans.worldRotation ?? trans.rotation ?? 0,
          vx: vel.vx,
          vy: vel.vy,
        },
        {
          throttle: vehicle.throttle,
          steering: vehicle.steering,
          brake: vehicle.brake,
          drift: vehicle.drift,
        },
        {
          acceleration: vehicle.acceleration,
          maxSpeed: vehicle.maxSpeed,
          steeringRate: vehicle.steeringRate,
          traction: vehicle.traction,
          driftFactor: vehicle.driftFactor,
          allowPivotAtRest: vehicle.allowPivotAtRest,
          longitudinalDrag: vehicle.longitudinalDrag,
          brakeDeceleration: vehicle.brakeDeceleration,
          maxReverseSpeed: vehicle.maxReverseSpeed,
        },
        deltaTime
      );

      if (next.rotation !== (trans.worldRotation ?? trans.rotation ?? 0)) {
        trans.rotation = next.rotation;
        trans.dirty = true;
      }
      vel.vx = next.vx;
      vel.vy = next.vy;

      const mutVehicle = world.getMutableComponent(entity, "VehicleSteering") as VehicleSteeringComponent | undefined;
      if (mutVehicle) {
        mutVehicle.slipAngle = next.slipAngle;
        mutVehicle.isDrifting = next.isDrifting;
      }
    }
  }
}
