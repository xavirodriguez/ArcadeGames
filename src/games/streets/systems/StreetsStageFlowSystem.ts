import { System, World } from "@arcadekernel/core";
import { semanticColors } from "@arcadekernel/gameplay-kit";
import { STREET_STAGES, getStreetStage } from "../streetsStages";
import type { StreetsConfig } from "../types/StreetsConfigSchema";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";
import {
  clearStageEntities,
  findPlayerEntity,
  populateStage,
  spawnFighter,
  spawnFloatText,
} from "./StreetsSpawnUtils";

/**
 * Manages zone clears, wave triggers, stage transitions across all 10 stages,
 * and final victory when defeating Stage 10's boss.
 */
export class StreetsStageFlowSystem extends System<
  StreetsComponentRegistry,
  StreetsEventRegistry
> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    if (!ss || ss.isGameOver) return;

    const config = world.getResource<StreetsConfig>("GameConfig");
    const rawDt = Math.min(Math.max(0, deltaTime), 0.05);
    const dt = rawDt * Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
    const enemyHpMult = config?.enemyHpMult ?? 1;

    if (ss.stageTransitionTimer > 0) {
      let nextStageIdx = -1;
      world.mutateSingleton("StreetState", (s) => {
        s.stageTransitionTimer -= dt;
        if (s.stageTransitionTimer <= 0) {
          nextStageIdx = s.stageIndex + 1;
        }
      });
      if (nextStageIdx >= 0 && nextStageIdx < STREET_STAGES.length) {
        clearStageEntities(world);
        populateStage(world, getStreetStage(nextStageIdx), true, enemyHpMult);
      }
      return;
    }

    const playerEntity = findPlayerEntity(world);
    if (playerEntity === undefined) return;
    const heroT = world.getComponent(playerEntity, "Transform");
    const hero = world.getComponent(playerEntity, "Fighter");
    if (!heroT || !hero) return;

    const stage = getStreetStage(ss.stageIndex);
    const zIdx = ss.zoneIndex;

    let aliveEnemies = 0;
    for (const eid of world.query("Fighter")) {
      const f = world.getComponent(eid, "Fighter");
      if (f && f.team === "enemy" && f.action !== "ko") {
        aliveEnemies += 1;
      }
    }

    if (ss.zoneSpawned[zIdx] && !ss.zoneCleared[zIdx] && aliveEnemies === 0) {
      world.mutateSingleton("StreetState", (s) => {
        s.zoneCleared[zIdx] = true;
      });
      world.getEventBus().emitDeferred("streets:zone_clear", {
        stageId: stage.id,
        zoneIndex: zIdx,
      });

      if (zIdx === stage.zones.length - 1) {
        if (ss.stageIndex >= STREET_STAGES.length - 1) {
          let finalScore = 0;
          world.mutateSingleton("MetaState", (m) => {
            m.score += 3000;
            m.bestScore = Math.max(m.bestScore, m.score);
            m.outcome = "victory";
            finalScore = m.score;
          });
          world.mutateSingleton("StreetState", (s) => {
            s.isGameOver = true;
            s.outcome = "victory";
          });
          world.getEventBus().emitDeferred("streets:victory", { score: finalScore });
          world.getEventBus().emitDeferred("streets:sfx", { name: "victory" });
          return;
        } else {
          world.mutateSingleton("MetaState", (m) => {
            m.score += 1000;
            m.bestScore = Math.max(m.bestScore, m.score);
          });
          world.mutateSingleton("StreetState", (s) => {
            s.stageTransitionTimer = 1.6;
            s.goArrowTimer = 0;
          });
          spawnFloatText(
            world,
            heroT.x,
            hero.z,
            48,
            `¡PANTALLA ${stage.id} SUPERADA!`,
            semanticColors.warning
          );
          world.getEventBus().emitDeferred("streets:stage_clear", { stageId: stage.id });
          world.getEventBus().emitDeferred("streets:sfx", { name: "victory" });
          return;
        }
      } else {
        world.mutateSingleton("StreetState", (s) => {
          s.goArrowTimer = 9;
        });
        world.getEventBus().emitDeferred("streets:sfx", { name: "go" });
      }
    }

    const updated = world.getSingleton("StreetState")!;
    const nextIdx = zIdx + 1;
    if (
      updated.zoneCleared[zIdx] &&
      nextIdx < stage.zones.length &&
      !updated.zoneSpawned[nextIdx] &&
      heroT.x >= stage.zones[nextIdx]!.triggerX
    ) {
      world.mutateSingleton("StreetState", (s) => {
        s.zoneIndex = nextIdx;
        s.zoneSpawned[nextIdx] = true;
        s.goArrowTimer = 0;
      });
      for (const spec of stage.zones[nextIdx]!.enemies) {
        spawnFighter(
          world,
          "enemy",
          spec.archetype,
          stage.zones[nextIdx]!.lockX + spec.offsetX,
          spec.z,
          stage,
          enemyHpMult
        );
      }
      spawnFloatText(world, heroT.x, hero.z, 40, `ZONA ${nextIdx + 1}`, semanticColors.warning);
    }
  }
}
