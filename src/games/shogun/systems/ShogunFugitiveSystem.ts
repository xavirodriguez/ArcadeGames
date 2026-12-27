import { System, World } from "@arcadekernel/core";
import {
  SHOGUN_FINISH_Z,
  type ShogunComponentRegistry,
  type ShogunEventRegistry,
} from "../types/ShogunTypes";
import { resolveShogunTick } from "./ShogunObstacleUtils";

/**
 * Updates fugitive pursuit movement with rubber-banding and syncs the fugitive
 * RoadObstacle entity.
 */
export class ShogunFugitiveSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    deltaTime: number
  ): void {
    const ctx = resolveShogunTick(world, deltaTime);
    if (!ctx) return;
    const { shogun, meta, dt } = ctx;

    let nextFugitiveZ = shogun.fugitiveZ;
    let nextFugitiveX = shogun.fugitiveX;
    const fugitiveSpeed = shogun.fugitiveSpeed;

    world.mutateSingleton("ShogunState", (s) => {
      const gap = s.fugitiveZ - s.playerZ;
      const rubberBand = gap > 24000 ? 0.8 : gap < 4500 ? 1.08 : 1.0;
      s.fugitiveZ = Math.min(
        SHOGUN_FINISH_Z,
        s.fugitiveZ + s.fugitiveSpeed * rubberBand * dt
      );
      s.fugitiveX = Math.sin(meta.elapsed * 0.82) * 0.42;
      nextFugitiveZ = s.fugitiveZ;
      nextFugitiveX = s.fugitiveX;
    });

    const obsEntities = world.query("RoadObstacle");
    for (let i = 0; i < obsEntities.length; i++) {
      const eid = obsEntities[i]!;
      const obs = world.getComponent(eid, "RoadObstacle");
      if (obs && obs.kind === "fugitive") {
        const mutable = world.getMutableComponent(eid, "RoadObstacle");
        if (mutable) {
          mutable.z = nextFugitiveZ;
          mutable.laneX = nextFugitiveX;
          mutable.speed = fugitiveSpeed;
        }
        break;
      }
    }
  }
}
