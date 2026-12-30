import {
  System,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type TransformComponent,
  type Camera2DComponent,
} from "@arcadekernel/core";
import {
  BELT_CAMERA_CONFIG_RESOURCE,
  BELT_CAMERA_STATE_RESOURCE,
  DEFAULT_BELT_CAMERA_CONFIG,
  type BeltActorStateComponent,
  type BeltCameraConfig,
  type BeltCameraState,
} from "./BeltComponents";

/**
 * Pure deterministic step function updating belt-scroller camera bounds and position.
 * @public
 */
export function stepBeltCamera(
  state: BeltCameraState,
  targetX: number,
  config: BeltCameraConfig,
  deltaTime: number
): BeltCameraState {
  const maxWorldCamX = Math.max(config.worldMinX, config.worldMaxX - config.viewportWidth);
  let desiredX = targetX - config.viewportWidth * 0.35 + config.lookAheadX;
  desiredX = Math.max(config.worldMinX, Math.min(maxWorldCamX, desiredX));

  if (state.locked) {
    const lockMaxCam = Math.max(
      state.lockMinX,
      state.lockMaxX - config.viewportWidth
    );
    desiredX = Math.max(state.lockMinX, Math.min(lockMaxCam, desiredX));
    state.minAllowedX = state.lockMinX;
    state.maxAllowedX = state.lockMaxX;
  } else {
    if (config.forwardOnly) {
      desiredX = Math.max(state.cameraX, desiredX);
    }
    state.minAllowedX = Math.max(config.worldMinX, state.cameraX);
    state.maxAllowedX = Math.min(
      config.worldMaxX,
      state.cameraX + config.viewportWidth
    );
  }

  const alpha = deltaTime > 0 ? 1 - Math.exp(-config.followSpeed * deltaTime) : 0;
  state.cameraX = state.cameraX + (desiredX - state.cameraX) * alpha;

  if (!state.locked) {
    state.minAllowedX = Math.max(config.worldMinX, state.cameraX);
    state.maxAllowedX = Math.min(
      config.worldMaxX,
      state.cameraX + config.viewportWidth
    );
  }

  return state;
}

/**
 * Belt-scroller camera system supporting forward-only scroll, smooth damping,
 * and arena lock bounds (`SystemPhase.Transform`).
 * @public
 */
export class BeltCameraSystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  public update(world: World<TComponents, TEvents>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;

    const config =
      world.getResource<BeltCameraConfig>(BELT_CAMERA_CONFIG_RESOURCE) ??
      DEFAULT_BELT_CAMERA_CONFIG;

    let state = world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE);
    if (!state) {
      state = {
        cameraX: config.worldMinX,
        minAllowedX: config.worldMinX,
        maxAllowedX: Math.min(config.worldMaxX, config.worldMinX + config.viewportWidth),
        locked: false,
        lockMinX: config.worldMinX,
        lockMaxX: config.worldMaxX,
      };
      if (typeof world.registerSnapshotResource === "function") {
        world.registerSnapshotResource(BELT_CAMERA_STATE_RESOURCE);
      }
      world.setResource(BELT_CAMERA_STATE_RESOURCE, state);
    }

    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const actors = world.query(stateKey, transformKey);

    let sumX = 0;
    let playerCount = 0;
    for (let i = 0; i < actors.length; i++) {
      const actor = world.getComponent(actors[i], stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (!actor || actor.team !== "player" || actor.action === "dead") continue;
      const t = world.getComponent(actors[i], transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!t) continue;
      sumX += t.x;
      playerCount++;
    }

    if (playerCount > 0) {
      stepBeltCamera(state, sumX / playerCount, config, deltaTime);
    }

    // Sync primary Camera2D entity if present
    const cameraKey = "Camera2D" as Extract<keyof TComponents, string>;
    const cameras = world.query(cameraKey);
    for (let i = 0; i < cameras.length; i++) {
      const cam = world.getMutableComponent(cameras[i], cameraKey) as unknown as
        | Camera2DComponent
        | undefined;
      if (cam?.isMain) {
        cam.x = state.cameraX;
        break;
      }
    }
  }
}
