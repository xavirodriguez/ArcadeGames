import { System, World } from "@arcadekernel/core";
import { semanticColors } from "@arcadekernel/gameplay-kit";
import { checkBeatEmUpHit } from "../streetsRules";
import { getStreetStage } from "../streetsStages";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";
import { findPlayerEntity, getEnemySpec, spawnFloatText } from "./StreetsSpawnUtils";

/**
 * Resolves enemy melee attacks against the player in `SystemPhase.GameRules`,
 * after `StreetsCombatRulesSystem` (`SystemPhase.Collision`) has evaluated any
 * active player swing on the same tick.
 */
export class StreetsEnemyCombatSystem extends System<
  StreetsComponentRegistry,
  StreetsEventRegistry
> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    _deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    const meta = world.getSingleton("MetaState");
    if (!ss || !meta || ss.isGameOver || ss.stageTransitionTimer > 0) return;

    const playerEntity = findPlayerEntity(world);
    if (playerEntity === undefined) return;
    const heroT = world.getComponent(playerEntity, "Transform");
    const heroV = world.getMutableComponent(playerEntity, "Velocity");
    const hero = world.getMutableComponent(playerEntity, "Fighter");
    if (!hero || !heroT || hero.invuln > 0) return;

    const stage = getStreetStage(ss.stageIndex);

    for (const eid of world.query("Fighter")) {
      const ef = world.getMutableComponent(eid, "Fighter");
      const et = world.getComponent(eid, "Transform");
      if (!ef || !et || ef.team !== "enemy" || ef.action !== "attack") continue;

      if (!ef.hitApplied && ef.actionTimer >= 0.08 && ef.actionTimer <= 0.22) {
        const reach = ef.archetype === "boss" ? 76 : ef.archetype === "signal" ? 62 : 52;
        const hit = checkBeatEmUpHit(
          { x: et.x, z: ef.z, y: ef.y, reachX: reach, depthZ: 28, heightY: 70, facing: ef.facing },
          { x: heroT.x, z: hero.z, y: hero.y, radiusX: 18, heightY: 74 }
        );
        if (!hit) continue;

        const specMeta = getEnemySpec(stage, ef.archetype);
        ef.hitApplied = true;
        hero.hp -= specMeta.dmg;
        hero.hitFlash = 0.1;
        hero.action = "hurt";
        hero.actionTimer = 0;
        hero.actionDuration = 0.22;
        hero.comboStep = 0;
        if (heroV) heroV.vx = ef.facing * 120;

        world.mutateSingleton("StreetState", (s) => {
          s.comboCount = 0;
        });
        spawnFloatText(world, heroT.x, hero.z, hero.y, `-${specMeta.dmg}`, semanticColors.danger);
        world.getEventBus().emitDeferred("streets:hit", {
          attackerTeam: "enemy",
          damage: specMeta.dmg,
          attackKind: ef.attackKind,
        });
        world.getEventBus().emitDeferred("streets:sfx", { name: "hurt" });

        if (hero.hp <= 0) {
          let defeated = false;
          let finalScore = 0;
          world.mutateSingleton("MetaState", (m) => {
            m.lives -= 1;
            if (m.lives <= 0) {
              m.outcome = "defeat";
              defeated = true;
              finalScore = m.score;
            }
          });
          if (defeated) {
            hero.hp = 0;
            world.mutateSingleton("StreetState", (s) => {
              s.isGameOver = true;
              s.outcome = "defeat";
            });
            world.getEventBus().emitDeferred("streets:defeat", { score: finalScore });
            world.getEventBus().emitDeferred("streets:sfx", { name: "gameover" });
            return;
          }
          hero.hp = hero.maxHp;
          hero.ghostHp = hero.maxHp;
          hero.invuln = 2.2;
          spawnFloatText(world, heroT.x, hero.z, 30, "¡OTRA VIDA!", semanticColors.warning);
        }
        break;
      }
    }
  }
}
