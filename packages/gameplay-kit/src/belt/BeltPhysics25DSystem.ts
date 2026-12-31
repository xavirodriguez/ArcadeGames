import {
  System,
  type Component,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type Entity,
  type TransformComponent,
  type VelocityComponent,
  type BeltElevationComponent,
  type VisualOffsetComponent,
} from "@arcadekernel/core";
import {
  BELT_CAMERA_CONFIG_RESOURCE,
  BELT_CAMERA_STATE_RESOURCE,
  BELT_PHYSICS_CONFIG_RESOURCE,
  DEFAULT_BELT_CAMERA_CONFIG,
  DEFAULT_BELT_PHYSICS_CONFIG,
  type BeltBodyComponent,
  type BeltCameraConfig,
  type BeltCameraState,
  type BeltPhysicsConfig,
} from "./BeltComponents";

interface BeltCommandQueue {
  addComponent(entity: Entity, component: Component): void;
}

/**
 * Deterministic 2.5D belt-scroller physics system (`SystemPhase.Simulation`).
 *
 * @remarks
 * Separates ground-plane depth (`Transform.y`, used directly for `Render.depthSort`) from
 * vertical elevation (`BeltElevation.z`, projected to `VisualOffset.offsetY = -z * scale`).
 * Handles exponential ground damping, gravity + ground bounce, and Z-corridor / camera clamping.
 * @public
 */
export class BeltPhysics25DSystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  public update(world: World<TComponents, TEvents>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true || deltaTime <= 0) return;

    const config =
      world.getResource<BeltPhysicsConfig>(BELT_PHYSICS_CONFIG_RESOURCE) ??
      DEFAULT_BELT_PHYSICS_CONFIG;
    const camState = world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE);
    const camConfig =
      world.getResource<BeltCameraConfig>(BELT_CAMERA_CONFIG_RESOURCE) ??
      DEFAULT_BELT_CAMERA_CONFIG;

    const bodyKey = "BeltBody" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const velocityKey = "Velocity" as Extract<keyof TComponents, string>;
    const elevationKey = "BeltElevation" as Extract<keyof TComponents, string>;
    const visualOffsetKey = "VisualOffset" as Extract<keyof TComponents, string>;

    const entities = world.query(bodyKey, transformKey);
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const body = world.getMutableComponent(entity, bodyKey) as BeltBodyComponent | undefined;
      const transform = world.getMutableComponent(entity, transformKey) as
        | TransformComponent
        | undefined;
      if (!body || !transform) continue;

      const velocity = world.getMutableComponent(entity, velocityKey) as
        | VelocityComponent
        | undefined;
      const elevation = world.getMutableComponent(entity, elevationKey) as
        | BeltElevationComponent
        | undefined;

      // 1. Horizontal & ground-depth integration + exponential damping
      if (velocity) {
        if (velocity.vx !== 0 || velocity.vy !== 0) {
          transform.x += velocity.vx * deltaTime;
          transform.y += velocity.vy * deltaTime;
          transform.dirty = true;
        }

        if (body.groundFriction > 0 && (!elevation || elevation.grounded)) {
          const damp = Math.exp(-body.groundFriction * deltaTime);
          velocity.vx *= damp;
          velocity.vy *= damp;
          if (Math.abs(velocity.vx) < 0.05) velocity.vx = 0;
          if (Math.abs(velocity.vy) < 0.05) velocity.vy = 0;
        }

        if (Math.abs(velocity.vx) > 2) {
          body.facing = velocity.vx > 0 ? 1 : -1;
        }
      }

      // 2. Clamp ground-plane depth Z (`Transform.y`) to corridor
      if (transform.y < body.zMin) {
        transform.y = body.zMin;
        transform.dirty = true;
        if (velocity && velocity.vy < 0) velocity.vy = 0;
      } else if (transform.y > body.zMax) {
        transform.y = body.zMax;
        transform.dirty = true;
        if (velocity && velocity.vy > 0) velocity.vy = 0;
      }

      // 3. Clamp X to active camera/world corridor when requested
      if (body.corridorClamp) {
        const minX =
          (camState ? camState.minAllowedX : camConfig.worldMinX) + body.radiusX;
        const maxX =
          (camState
            ? camState.locked
              ? camState.lockMaxX
              : Math.min(camConfig.worldMaxX, camState.cameraX + camConfig.viewportWidth)
            : camConfig.worldMaxX) - body.radiusX;

        if (maxX >= minX) {
          if (transform.x < minX) {
            transform.x = minX;
            transform.dirty = true;
            if (velocity && velocity.vx < 0) velocity.vx = 0;
          } else if (transform.x > maxX) {
            transform.x = maxX;
            transform.dirty = true;
            if (velocity && velocity.vx > 0) velocity.vx = 0;
          }
        }
      }

      // 4. Vertical elevation (`z >= 0`), gravity, and ground bounce
      if (elevation) {
        const gravity = body.gravity > 0 ? body.gravity : config.defaultGravity;
        if (!elevation.grounded || elevation.z > 0 || elevation.vz !== 0) {
          elevation.vz -= gravity * deltaTime;
          elevation.z += elevation.vz * deltaTime;

          if (elevation.z <= 0) {
            elevation.z = 0;
            const impactSpeed = Math.abs(elevation.vz);
            if (
              body.bounceRestitution > 0 &&
              impactSpeed >= config.minBounceVelocity
            ) {
              elevation.vz = impactSpeed * body.bounceRestitution;
              elevation.grounded = false;
            } else {
              elevation.vz = 0;
              elevation.grounded = true;
            }
          } else {
            elevation.grounded = false;
          }
        }

        const projectedOffsetY = -elevation.z * config.yElevationScale;
        const visualOffset = world.getMutableComponent(
          entity,
          visualOffsetKey
        ) as VisualOffsetComponent | undefined;
        if (visualOffset) {
          visualOffset.offsetY = projectedOffsetY;
        } else if (projectedOffsetY !== 0) {
          const vo: VisualOffsetComponent = {
            type: "VisualOffset",
            offsetX: 0,
            offsetY: projectedOffsetY,
          };
          if (world.isUpdating) {
            (world.getCommandBuffer() as BeltCommandQueue).addComponent(entity, vo);
          } else {
            (world as { addComponent(e: Entity, c: Component): void }).addComponent(entity, vo);
          }
        }
      }
    }
  }
}
