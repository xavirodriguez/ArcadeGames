import { System, World } from "@arcadekernel/core";
import { STREET_WORLD_WIDTH, computeCameraTarget } from "../streetsRules";
import { getStreetStage } from "../streetsStages";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";
import { findPlayerEntity } from "./StreetsSpawnUtils";

/**
 * Updates `StreetState.cameraX` and synchronizes the main `Camera2D` entity
 * in `SystemPhase.Presentation` so `CanvasRenderer` and `ScreenShakeSystem`
 * operate on the exact same camera origin.
 */
export class StreetsCameraSystem extends System<StreetsComponentRegistry, StreetsEventRegistry> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    _deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    if (!ss || ss.isGameOver || ss.stageTransitionTimer > 0) return;

    const playerEntity = findPlayerEntity(world);
    if (playerEntity === undefined) return;
    const heroT = world.getComponent(playerEntity, "Transform");
    if (!heroT) return;

    const stage = getStreetStage(ss.stageIndex);
    const zInfo = stage.zones[ss.zoneIndex]!;
    const lockMin = zInfo.lockX;
    const lockMax = ss.zoneCleared[ss.zoneIndex]
      ? STREET_WORLD_WIDTH - 800
      : zInfo.lockX;
    const nextCamX = computeCameraTarget(heroT.x, ss.cameraX, lockMin, lockMax);

    world.mutateSingleton("StreetState", (s) => {
      s.cameraX = nextCamX;
    });

    for (const camEid of world.query("Camera2D")) {
      const cam = world.getMutableComponent(camEid, "Camera2D");
      if (cam?.isMain) {
        cam.x = nextCamX;
        cam.targetX = nextCamX;
        break;
      }
    }
  }
}
