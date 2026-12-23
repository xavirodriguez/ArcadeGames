import { System, World } from "@tiny-aster/core";
import { semanticColors } from "@tiny-aster/gameplay-kit";
import { GRAVITY, checkBeatEmUpHit, clampLaneZ } from "../streetsRules";
import { getStreetStage } from "../streetsStages";
import type { StreetsConfig } from "../types/StreetsConfigSchema";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";
import { findPlayerEntity, getEnemySpec, spawnFloatText } from "./StreetsSpawnUtils";

/**
 * Updates enemy AI (flanking, separation, 2-token attack budget, telegraphing),
 * enemy melee attacks against the player, and KO/hurt/knockdown physics.
 */
export class StreetsEnemyAISystem extends System<StreetsComponentRegistry, StreetsEventRegistry> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    const meta = world.getSingleton("MetaState");
    if (!ss || !meta || ss.isGameOver || ss.stageTransitionTimer > 0) return;

    const config = world.getResource<StreetsConfig>("GameConfig");
    const rawDt = Math.min(Math.max(0, deltaTime), 0.05);
    const dt = rawDt * Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
    const enemySpeed = config?.enemySpeed ?? 110;
    const stage = getStreetStage(ss.stageIndex);

    const enemies = world.query("Fighter").filter((e) => {
      const f = world.getComponent(e, "Fighter");
      return f?.team === "enemy";
    });

    const playerEntity = findPlayerEntity(world);
    const heroT = playerEntity !== undefined ? world.getMutableComponent(playerEntity, "Transform") : undefined;
    const heroV = playerEntity !== undefined ? world.getMutableComponent(playerEntity, "Velocity") : undefined;
    const hero = playerEntity !== undefined ? world.getMutableComponent(playerEntity, "Fighter") : undefined;

    let activeTokens = 0;
    for (let i = 0; i < enemies.length; i++) {
      const f = world.getComponent(enemies[i]!, "Fighter");
      if (f && (f.telegraph > 0 || f.action === "attack")) activeTokens += 1;
    }

    for (let i = 0; i < enemies.length; i++) {
      const eid = enemies[i]!;
      const et = world.getMutableComponent(eid, "Transform");
      const ev = world.getMutableComponent(eid, "Velocity");
      const ef = world.getMutableComponent(eid, "Fighter");
      if (!et || !ev || !ef) continue;

      ef.hitFlash = Math.max(0, ef.hitFlash - rawDt);
      ef.ghostHp += (ef.hp - ef.ghostHp) * Math.min(1, rawDt * 4);
      ef.squashX += (1 - ef.squashX) * Math.min(1, rawDt * 12);
      ef.squashY += (1 - ef.squashY) * Math.min(1, rawDt * 12);

      if (ef.y > 0 || ef.vy !== 0) {
        ef.y += ef.vy * dt;
        ef.vy -= GRAVITY * dt;
        if (ef.y <= 0) {
          ef.y = 0;
          ef.vy = 0;
        }
      }

      if (ef.action === "ko") {
        ef.actionTimer += dt;
        et.x += ev.vx * dt;
        ev.vx *= 0.9;
        if (ef.actionTimer >= ef.actionDuration) world.commands.removeEntity(eid);
        continue;
      }

      if (ef.action === "hurt" || ef.action === "knockdown") {
        ef.actionTimer += dt;
        et.x += ev.vx * dt;
        ev.vx *= 0.88;
        if (ef.actionTimer >= ef.actionDuration && ef.y <= 0) {
          ef.action = "idle";
          ev.vx = 0;
        }
        continue;
      }

      if (!hero || !heroT) {
        ef.action = "idle";
        continue;
      }

      ef.aiCooldown = Math.max(0, ef.aiCooldown - dt);
      const specMeta = getEnemySpec(stage, ef.archetype);
      const dx = heroT.x - et.x;
      const dz = hero.z - ef.z;
      ef.facing = dx >= 0 ? 1 : -1;

      if (ef.telegraph > 0) {
        ef.telegraph -= dt;
        ef.action = "idle";
        if (ef.telegraph <= 0) {
          ef.action = "attack";
          ef.attackKind =
            ef.archetype === "boss"
              ? "boss_cleave"
              : ef.archetype === "signal"
                ? "enemy_kick"
                : "enemy_punch";
          ef.actionTimer = 0;
          ef.actionDuration = ef.archetype === "boss" ? 0.42 : 0.34;
          ef.hitApplied = false;
        }
        continue;
      }

      if (ef.action === "attack") {
        ef.actionTimer += dt;
        if (!ef.hitApplied && ef.actionTimer >= 0.08 && ef.actionTimer <= 0.22) {
          const reach = ef.archetype === "boss" ? 76 : ef.archetype === "signal" ? 62 : 52;
          const hit = checkBeatEmUpHit(
            { x: et.x, z: ef.z, y: ef.y, reachX: reach, depthZ: 28, heightY: 70, facing: ef.facing },
            { x: heroT.x, z: hero.z, y: hero.y, radiusX: 18, heightY: 74 }
          );
          if (hit && hero.invuln <= 0) {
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
            world.getEventBus().emit("streets:hit", {
              attackerTeam: "enemy",
              damage: specMeta.dmg,
              attackKind: ef.attackKind,
            });
            world.getEventBus().emit("streets:sfx", { name: "hurt" });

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
                world.getEventBus().emit("streets:defeat", { score: finalScore });
                world.getEventBus().emit("streets:sfx", { name: "gameover" });
              } else {
                hero.hp = hero.maxHp;
                hero.ghostHp = hero.maxHp;
                hero.invuln = 2.2;
                spawnFloatText(world, heroT.x, hero.z, 30, "¡OTRA VIDA!", semanticColors.warning);
              }
            }
          }
        }
        if (ef.actionTimer >= ef.actionDuration) {
          ef.action = "idle";
          ef.attackKind = "none";
          ef.aiCooldown =
            ef.archetype === "boss" ? 0.65 : 0.9 + world.gameplayRandom.nextFloat() * 0.6;
        }
        continue;
      }

      const desiredOffset = ef.archetype === "boss" ? 62 : ef.archetype === "signal" ? 56 : 50;
      const sideSign = ef.flankSide >= 0 ? 1 : -1;
      const targetX = heroT.x + sideSign * desiredOffset;
      const targetZ = clampLaneZ(hero.z + (ef.archetype === "signal" ? sideSign * 10 : 0));
      let steerX = targetX - et.x;
      let steerZ = targetZ - ef.z;

      for (let j = 0; j < enemies.length; j++) {
        const otherId = enemies[j]!;
        if (otherId === eid) continue;
        const ot = world.getComponent(otherId, "Transform");
        const of = world.getComponent(otherId, "Fighter");
        if (!ot || !of || of.action === "ko") continue;
        const ox = et.x - ot.x;
        const oz = ef.z - of.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 52) {
          const push = (52 - od) * 1.4;
          steerX += (ox / od) * push;
          steerZ += (oz / od) * push;
        }
      }

      const distX = Math.abs(dx);
      const distZ = Math.abs(dz);
      if (distX <= desiredOffset + 22 && distZ <= 24 && ef.aiCooldown <= 0 && activeTokens < 2) {
        ef.telegraph = ef.archetype === "boss" ? 0.48 : 0.42;
        activeTokens += 1;
        ef.action = "idle";
      } else {
        const spd = enemySpeed * specMeta.speedMult;
        const mag = Math.hypot(steerX, steerZ) || 1;
        et.x += (steerX / mag) * spd * dt;
        ef.z = clampLaneZ(ef.z + (steerZ / mag) * spd * 0.72 * dt);
        ef.action = "walk";
        ef.walkPhase += dt * (ef.archetype === "signal" ? 12 : 9);
      }
    }
  }
}
