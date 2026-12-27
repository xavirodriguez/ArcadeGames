import { System, World } from "@arcadekernel/core";
import { GRAVITY, clampLaneZ } from "../streetsRules";
import { getStreetStage } from "../streetsStages";
import type { StreetsConfig } from "../types/StreetsConfigSchema";
import type {
  FighterComponent,
  StreetsComponentRegistry,
  StreetsEventRegistry,
} from "../types/StreetsTypes";
import { findPlayerEntity, getEnemySpec } from "./StreetsSpawnUtils";

/**
 * Updates enemy AI (flanking, separation, 2-token attack budget, telegraphing)
 * and KO/hurt/knockdown physics. Enemy-to-player damage is resolved separately
 * in `StreetsEnemyCombatSystem` (`SystemPhase.GameRules`).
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

    const enemyIds: number[] = [];
    const enemyTransforms: Array<NonNullable<ReturnType<typeof world.getMutableComponent<"Transform">>>> = [];
    const enemyVelocities: Array<NonNullable<ReturnType<typeof world.getMutableComponent<"Velocity">>>> = [];
    const enemyFighters: FighterComponent[] = [];

    let activeTokens = 0;
    for (const eid of world.query("Fighter")) {
      const ef = world.getMutableComponent(eid, "Fighter");
      if (!ef || ef.team !== "enemy") continue;
      const et = world.getMutableComponent(eid, "Transform");
      const ev = world.getMutableComponent(eid, "Velocity");
      if (!et || !ev) continue;
      enemyIds.push(eid);
      enemyTransforms.push(et);
      enemyVelocities.push(ev);
      enemyFighters.push(ef);
      if (ef.telegraph > 0 || ef.action === "attack") activeTokens += 1;
    }

    const playerEntity = findPlayerEntity(world);
    const heroT = playerEntity !== undefined ? world.getComponent(playerEntity, "Transform") : undefined;
    const hero = playerEntity !== undefined ? world.getComponent(playerEntity, "Fighter") : undefined;

    for (let i = 0; i < enemyIds.length; i++) {
      const eid = enemyIds[i]!;
      const et = enemyTransforms[i]!;
      const ev = enemyVelocities[i]!;
      const ef = enemyFighters[i]!;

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
        et.dirty = true;
        ev.vx *= 0.9;
        if (ef.actionTimer >= ef.actionDuration) world.commands.removeEntity(eid);
        continue;
      }

      if (ef.action === "hurt" || ef.action === "knockdown") {
        ef.actionTimer += dt;
        et.x += ev.vx * dt;
        et.dirty = true;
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

      for (let j = 0; j < enemyIds.length; j++) {
        if (j === i) continue;
        const of = enemyFighters[j]!;
        if (of.action === "ko") continue;
        const ot = enemyTransforms[j]!;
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
        et.y = ef.z;
        et.dirty = true;
        ef.action = "walk";
        ef.walkPhase += dt * (ef.archetype === "signal" ? 12 : 9);
      }
    }
  }
}
