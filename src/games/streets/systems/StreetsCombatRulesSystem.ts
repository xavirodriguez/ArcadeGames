import { System, World } from "@arcadekernel/core";
import { HitStopPriority, isHitStopSystemRegistered, requestHitStop, semanticColors } from "@arcadekernel/gameplay-kit";
import { checkBeatEmUpHit, getComboAttackSpec, type AttackKind } from "../streetsRules";
import type { StreetsConfig } from "../types/StreetsConfigSchema";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";
import { findPlayerEntity, spawnFloatText, spawnPickup } from "./StreetsSpawnUtils";

/**
 * Resolves 2.5D player melee hitboxes against living enemies and breakable street props.
 */
export class StreetsCombatRulesSystem extends System<
  StreetsComponentRegistry,
  StreetsEventRegistry
> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    _deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    if (!ss || ss.isGameOver || ss.stageTransitionTimer > 0) return;

    const playerEntity = findPlayerEntity(world);
    if (playerEntity === undefined) return;
    const heroT = world.getComponent(playerEntity, "Transform");
    const hero = world.getMutableComponent(playerEntity, "Fighter");
    if (!hero || !heroT || hero.action !== "attack") return;

    const config = world.getResource<StreetsConfig>("GameConfig");
    const damageMult = config?.damageMult ?? 1;
    const kind: AttackKind =
      hero.attackKind === "none" ||
      hero.attackKind === "boss_cleave" ||
      hero.attackKind === "enemy_kick" ||
      hero.attackKind === "enemy_punch"
        ? "jab"
        : hero.attackKind;

    const spec = getComboAttackSpec(
      kind,
      damageMult,
      hero.weaponHits > 0 && kind !== "special"
    );

    if (!hero.hitApplied && hero.actionTimer >= 0.04 && hero.actionTimer <= spec.activeTime + 0.08) {
      const symmetric = kind === "special";
      let struckSomething = false;

      for (const eid of world.query("Fighter")) {
        const et = world.getComponent(eid, "Transform");
        const ev = world.getMutableComponent(eid, "Velocity");
        const ef = world.getMutableComponent(eid, "Fighter");
        if (!et || !ev || !ef || ef.team !== "enemy" || ef.action === "ko") continue;

        const hit = checkBeatEmUpHit(
          {
            x: heroT.x,
            z: hero.z,
            y: hero.y,
            reachX: spec.reachX,
            depthZ: spec.depthZ,
            heightY: 74,
            facing: hero.facing,
          },
          {
            x: et.x,
            z: ef.z,
            y: ef.y,
            radiusX: ef.archetype === "boss" ? 28 : 20,
            heightY: 82,
          },
          symmetric
        );

        if (hit) {
          struckSomething = true;
          ef.hp -= spec.damage;
          ef.hitFlash = 0.08;
          ef.telegraph = 0;
          ef.squashX = 0.86;
          ef.squashY = 1.14;
          const pushDir = symmetric ? (et.x >= heroT.x ? 1 : -1) : hero.facing;
          ev.vx = pushDir * spec.knockbackX * (ef.archetype === "boss" ? 0.45 : 1);
          ef.actionTimer = 0;

          world.mutateSingleton("StreetState", (s) => {
            s.comboCount += 1;
            s.comboTimer = 2.6;
            s.lastHitEnemyId = eid;
            s.lastHitTimer = 4.2;
          });
          world.mutateSingleton("MetaState", (m) => {
            m.score += spec.damage * 4;
            m.bestScore = Math.max(m.bestScore, m.score);
          });

          spawnFloatText(
            world,
            et.x,
            ef.z,
            ef.y,
            `${spec.damage}`,
            kind === "uppercut" ? semanticColors.warning : semanticColors.neutral[100]
          );
          world.getEventBus().emitDeferred("streets:hit", {
            attackerTeam: "player",
            damage: spec.damage,
            attackKind: kind,
          });

          if (ef.hp <= 0) {
            ef.hp = 0;
            ef.action = "ko";
            ef.actionDuration = 0.9;
            ef.vy = 260;
            ev.vx = pushDir * 240;
            const bonus =
              ef.archetype === "boss" ? 1000 : ef.archetype === "donovan" ? 300 : 150;
            world.mutateSingleton("MetaState", (m) => {
              m.score += bonus;
              m.bestScore = Math.max(m.bestScore, m.score);
            });
            world.getEventBus().emitDeferred("streets:ko", {
              archetype: ef.archetype,
              scoreAwarded: bonus,
            });
            world.getEventBus().emitDeferred("streets:sfx", { name: "ko" });
          } else if (spec.launchY > 0 && ef.archetype !== "boss") {
            ef.action = "knockdown";
            ef.actionDuration = 0.72;
            ef.vy = spec.launchY;
            world.getEventBus().emitDeferred("streets:sfx", { name: "heavy" });
          } else {
            ef.action = "hurt";
            ef.actionDuration = 0.24;
            world.getEventBus().emitDeferred("streets:sfx", { name: "hit" });
          }
        }
      }

      for (const pid of [...world.query("StreetProp", "Transform")]) {
        const pt = world.getComponent(pid, "Transform");
        const prop = world.getMutableComponent(pid, "StreetProp");
        if (!pt || !prop) continue;

        const hit = checkBeatEmUpHit(
          {
            x: heroT.x,
            z: hero.z,
            y: hero.y,
            reachX: spec.reachX,
            depthZ: spec.depthZ + 8,
            heightY: 60,
            facing: hero.facing,
          },
          { x: pt.x, z: prop.z, y: 0, radiusX: 22, heightY: 50 },
          symmetric
        );

        if (hit) {
          struckSomething = true;
          prop.hp -= spec.damage;
          prop.hitFlash = 0.09;
          world.getEventBus().emitDeferred("streets:sfx", { name: "hit" });
          if (prop.hp <= 0) {
            if (prop.drop !== "none") spawnPickup(world, pt.x, prop.z, prop.drop);
            world.commands.removeEntity(pid);
            world.mutateSingleton("MetaState", (m) => {
              m.score += 100;
              m.bestScore = Math.max(m.bestScore, m.score);
            });
          }
        }
      }

      if (struckSomething) {
        hero.hitApplied = true;
        if (hero.weaponHits > 0 && kind !== "special") {
          hero.weaponHits = Math.max(0, hero.weaponHits - 1);
        }
        if (isHitStopSystemRegistered(world)) {
          requestHitStop(world, Math.round(spec.hitstop * 1000), HitStopPriority.NORMAL);
        }
      }
    }

    if (hero.actionTimer >= hero.actionDuration) {
      hero.action = hero.y > 0 ? "jump" : "idle";
      hero.attackKind = "none";
      if (hero.comboStep > 0 && hero.comboStep < 3) {
        hero.comboWindow = 0.48;
      }
    }
  }
}
