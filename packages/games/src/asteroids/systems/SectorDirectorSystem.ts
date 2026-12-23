import { System, World, getWorldSize } from "@tiny-aster/core";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap } from "../types/AsteroidRegistry";

/**
 * Orchestrates active sector hazards: UFO spawn intervals in ticks,
 * mine drift, and sector boss patrol.
 * Stateless: all timers live in SectorStateComponent / SectorBossComponent.
 */
export class SectorDirectorSystem extends System<
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry,
  AsteroidsBlueprintMap
> {
  public override update(
    world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>,
    deltaTime: number
  ): void {
    const sectorEntity = world.query("SectorState")[0];
    if (sectorEntity === undefined) return;

    const sector = world.getComponent(sectorEntity, "SectorState");
    if (!sector || sector.completed) return;

    const worldSize = getWorldSize(world);
    let spawnedUfoEntity: number | undefined;

    world.mutateComponent(sectorEntity, "SectorState", (s) => {
      if (s.ufoChance > 0 && s.ufoIntervalTicks > 0) {
        s.ufoTimerTicks -= 1;
        if (s.ufoTimerTicks <= 0) {
          s.ufoTimerTicks = s.ufoIntervalTicks;
          if (world.gameplayRandom.nextFloat() < s.ufoChance) {
            const fromLeft = world.gameplayRandom.nextFloat() < 0.5;
            const y = 60 + world.gameplayRandom.nextFloat() * Math.max(100, worldSize.height - 120);
            const ufoId = world.reserveEntityId();
            world.commands.spawnFromBlueprintForEntity(ufoId, "ufo", {
              x: fromLeft ? 20 : worldSize.width - 20,
              y,
              size: s.sectorId >= 6 ? "small" : "large",
              vx: fromLeft ? 115 : -115,
              vy: 0,
            });
            s.ufosSpawned += 1;
            spawnedUfoEntity = ufoId;
          }
        }
      }
    });

    if (spawnedUfoEntity !== undefined) {
      world.getEventBus().emit("sector:ufo_spawned", {
        sectorId: sector.sectorId,
        entity: spawnedUfoEntity,
      });
    }

    // Drift mines gently
    const dt = Math.min(Math.max(0, deltaTime), 0.05);
    for (const mineId of world.query("SectorMine")) {
      const m = world.getMutableComponent(mineId, "SectorMine");
      if (m) {
        m.phase += dt * 3;
      }
    }

    // Patrol sector boss
    for (const bossId of world.query("SectorBoss", "Transform", "Velocity")) {
      const boss = world.getMutableComponent(bossId, "SectorBoss");
      const t = world.getComponent(bossId, "Transform");
      const v = world.getMutableComponent(bossId, "Velocity");
      if (!boss || !t || !v) continue;

      if (t.x <= 80 && v.vx < 0) v.vx = Math.abs(v.vx);
      else if (t.x >= worldSize.width - 80 && v.vx > 0) v.vx = -Math.abs(v.vx);

      if (boss.fireTimerTicks > 0) {
        boss.fireTimerTicks -= 1;
      } else {
        boss.fireTimerTicks = 90;
      }
    }
  }
}
