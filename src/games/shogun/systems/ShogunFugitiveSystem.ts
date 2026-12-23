import { System, World } from "@tiny-aster/core";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import {
  SHOGUN_FINISH_Z,
  type ShogunComponentRegistry,
  type ShogunEventRegistry,
} from "../types/ShogunTypes";

/**
 * Updates fugitive pursuit movement with rubber-banding and syncs the fugitive
 * RoadObstacle entity.
 */
export class ShogunFugitiveSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    deltaTime: number
  ): void {
    const shogun = world.getSingleton("ShogunState");
    const meta = world.getSingleton("MetaState");
    if (!shogun || !meta || shogun.isGameOver) return;

    const config = world.getResource<ShogunConfig>("GameConfig");
    const timeScale = Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
    const dt = Math.min(Math.max(0, deltaTime), 0.05) * timeScale;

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
