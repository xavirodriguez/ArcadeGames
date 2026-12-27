import { System, World } from "@arcadekernel/core";
import { semanticColors } from "@arcadekernel/gameplay-kit";
import {
  GRAVITY,
  STREET_VIEW_WIDTH,
  STREET_WORLD_WIDTH,
  clampLaneZ,
  computeSpecialHpCost,
  getComboAttackSpec,
  nextComboStep,
  type AttackKind,
} from "../streetsRules";
import { getStreetStage } from "../streetsStages";
import type { StreetsConfig } from "../types/StreetsConfigSchema";
import type {
  FighterComponent,
  StreetsComponentRegistry,
  StreetsEventRegistry,
} from "../types/StreetsTypes";
import { findPlayerEntity, spawnFloatText } from "./StreetsSpawnUtils";

function startPlayerAttack(
  hero: FighterComponent,
  kind: AttackKind,
  damageMult: number,
  world: World<StreetsComponentRegistry, StreetsEventRegistry>
): void {
  const spec = getComboAttackSpec(
    kind,
    damageMult,
    hero.weaponHits > 0 && kind !== "special"
  );
  hero.action = "attack";
  hero.attackKind = kind;
  hero.actionTimer = 0;
  hero.actionDuration = spec.duration;
  hero.hitApplied = false;
  hero.squashX = kind === "uppercut" ? 0.9 : 1.1;
  hero.squashY = kind === "uppercut" ? 1.15 : 0.92;
  if (kind === "special") {
    const cost = computeSpecialHpCost(hero.hp);
    hero.hp = Math.max(1, hero.hp - cost);
    hero.invuln = 0.55;
    world.getEventBus().emitDeferred("streets:sfx", { name: "kick" });
  } else if (kind === "jump_kick") {
    world.getEventBus().emitDeferred("streets:sfx", { name: "kick" });
  } else if (kind === "uppercut") {
    world.getEventBus().emitDeferred("streets:sfx", { name: "heavy" });
  } else {
    world.getEventBus().emitDeferred("streets:sfx", { name: "punch" });
  }
}

/**
 * Updates player movement, jumping, buffered attack initiation, pickups,
 * breakable prop hit flashes, and floating combat text.
 */
export class StreetsFighterSystem extends System<StreetsComponentRegistry, StreetsEventRegistry> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    deltaTime: number
  ): void {
    const initialSs = world.getSingleton("StreetState");
    const meta = world.getSingleton("MetaState");
    if (!initialSs || !meta || initialSs.isGameOver) return;

    const config = world.getResource<StreetsConfig>("GameConfig");
    const rawDt = Math.min(Math.max(0, deltaTime), 0.05);
    const dt = rawDt * Math.max(0.25, Math.min(2, config?.timeScale ?? 1));

    world.mutateSingleton("MetaState", (m) => {
      m.tick += 1;
      m.elapsed += dt;
    });

    // Age and remove FloatText entities
    for (const e of [...world.query("FloatText", "Transform")]) {
      const ft = world.getMutableComponent(e, "FloatText");
      const t = world.getMutableComponent(e, "Transform");
      if (!ft || !t) continue;
      ft.age += rawDt;
      t.y -= 36 * rawDt;
      t.dirty = true;
      if (ft.age >= ft.maxAge) world.commands.removeEntity(e);
    }

    // Update timers on StreetState
    world.mutateSingleton("StreetState", (s) => {
      if (s.stageIntroTimer > 0) s.stageIntroTimer = Math.max(0, s.stageIntroTimer - dt);
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) s.comboCount = 0;
      }
      if (s.lastHitTimer > 0) s.lastHitTimer -= dt;
      if (s.goArrowTimer > 0) s.goArrowTimer -= dt;
    });

    const ss = world.getSingleton("StreetState");
    if (!ss || ss.stageTransitionTimer > 0) return;

    const stage = getStreetStage(ss.stageIndex);
    const playerEntity = findPlayerEntity(world);
    if (playerEntity === undefined) return;

    const heroT = world.getMutableComponent(playerEntity, "Transform");
    const heroV = world.getMutableComponent(playerEntity, "Velocity");
    const hero = world.getMutableComponent(playerEntity, "Fighter");
    if (!hero || !heroT || !heroV) return;

    hero.hitFlash = Math.max(0, hero.hitFlash - rawDt);
    hero.invuln = Math.max(0, hero.invuln - dt);
    hero.comboWindow = Math.max(0, hero.comboWindow - dt);
    hero.ghostHp += (hero.hp - hero.ghostHp) * Math.min(1, rawDt * 4.5);
    hero.squashX += (1 - hero.squashX) * Math.min(1, rawDt * 12);
    hero.squashY += (1 - hero.squashY) * Math.min(1, rawDt * 12);

    if (hero.y > 0 || hero.vy !== 0) {
      hero.y += hero.vy * dt;
      hero.vy -= GRAVITY * dt;
      if (hero.y <= 0) {
        hero.y = 0;
        hero.vy = 0;
        hero.squashX = 1.18;
        hero.squashY = 0.84;
        if (hero.action === "jump" || (hero.action === "attack" && hero.attackKind === "jump_kick")) {
          hero.action = "idle";
          hero.attackKind = "none";
        }
      }
    }

    const damageMult = config?.damageMult ?? 1;
    const playerSpeed = config?.playerSpeed ?? 215;

    if (hero.action === "hurt" || hero.action === "knockdown") {
      hero.actionTimer += dt;
      heroT.x += heroV.vx * dt;
      heroT.dirty = true;
      heroV.vx *= 0.88;
      if (hero.actionTimer >= hero.actionDuration) {
        hero.action = "idle";
        heroV.vx = 0;
        hero.invuln = Math.max(hero.invuln, 0.45);
      }
    } else if (hero.action === "attack") {
      hero.actionTimer += dt;
      if (hero.attackKind === "jump_kick") {
        heroT.x += heroV.vx * dt;
        heroT.dirty = true;
      }
    } else {
      const wantAttack = ss.inputAttackEdge || ss.attackBufferTicks > 0;
      const wantJump = ss.inputJumpEdge || ss.jumpBufferTicks > 0;

      if (ss.inputSpecialEdge) {
        startPlayerAttack(hero, "special", damageMult, world);
      } else if (wantAttack && hero.y > 0) {
        startPlayerAttack(hero, "jump_kick", damageMult, world);
        world.mutateSingleton("StreetState", (s) => {
          s.attackBufferTicks = 0;
        });
      } else if (wantAttack) {
        hero.comboStep = nextComboStep(hero.comboStep, hero.comboWindow > 0);
        const kind: AttackKind =
          hero.comboStep === 1 ? "jab" : hero.comboStep === 2 ? "cross" : "uppercut";
        startPlayerAttack(hero, kind, damageMult, world);
        world.mutateSingleton("StreetState", (s) => {
          s.attackBufferTicks = 0;
        });
      } else if (wantJump && hero.y <= 0) {
        hero.vy = 470;
        hero.y = 1;
        hero.action = "jump";
        hero.squashX = 0.85;
        hero.squashY = 1.18;
        world.mutateSingleton("StreetState", (s) => {
          s.jumpBufferTicks = 0;
        });
        world.getEventBus().emitDeferred("streets:sfx", { name: "kick" });
      } else {
        const dx = ss.inputMoveX;
        const dz = ss.inputMoveZ;
        const len = dx !== 0 && dz !== 0 ? Math.SQRT1_2 : 1;
        heroV.vx = dx * len * playerSpeed;
        heroV.vy = dz * len * playerSpeed * 0.72;
        heroT.x += heroV.vx * dt;
        hero.z = clampLaneZ(hero.z + heroV.vy * dt);
        heroT.y = hero.z;
        heroT.dirty = true;
        if (dx !== 0) hero.facing = dx > 0 ? 1 : -1;
        if (hero.y <= 0) {
          if (dx !== 0 || dz !== 0) {
            hero.action = "walk";
            hero.walkPhase += dt * 11;
          } else {
            hero.action = "idle";
          }
        }
      }
    }

    const zInfo = stage.zones[ss.zoneIndex]!;
    const minX = ss.zoneCleared[ss.zoneIndex] ? ss.cameraX + 24 : zInfo.lockX + 24;
    const maxX = ss.zoneCleared[ss.zoneIndex]
      ? STREET_WORLD_WIDTH - 28
      : zInfo.lockX + STREET_VIEW_WIDTH - 28;
    const clampedX = Math.max(minX, Math.min(maxX, heroT.x));
    if (clampedX !== heroT.x || heroT.y !== hero.z) {
      heroT.x = clampedX;
      heroT.y = hero.z;
      heroT.dirty = true;
    }

    // Update Pickups & player collection
    for (const pid of [...world.query("StreetPickup", "Transform")]) {
      const pt = world.getMutableComponent(pid, "Transform");
      const pk = world.getMutableComponent(pid, "StreetPickup");
      if (!pt || !pk) continue;
      pk.bobPhase += dt;
      if (pk.y > 0 || pk.vy !== 0) {
        pk.y += pk.vy * dt;
        pk.vy -= GRAVITY * 0.85 * dt;
        if (pk.y <= 0) {
          pk.y = 0;
          pk.vy = 0;
        }
      }
      if (Math.abs(pt.x - heroT.x) < 34 && Math.abs(pk.z - hero.z) < 28 && hero.y < 30) {
        if (pk.kind === "chicken") {
          hero.hp = Math.min(hero.maxHp, hero.hp + 45);
          spawnFloatText(world, pt.x, pk.z, 20, "+45 HP", semanticColors.success);
        } else if (pk.kind === "pipe") {
          hero.weaponHits = 14;
          spawnFloatText(world, pt.x, pk.z, 20, "TUBERÍA", semanticColors.neutral[300]);
        } else {
          world.mutateSingleton("MetaState", (m) => {
            m.score += 500;
            m.bestScore = Math.max(m.bestScore, m.score);
          });
          spawnFloatText(world, pt.x, pk.z, 20, "+500", semanticColors.boss);
        }
        world.getEventBus().emitDeferred("streets:pickup", { kind: pk.kind });
        world.getEventBus().emitDeferred("streets:sfx", { name: "pickup" });
        world.commands.removeEntity(pid);
      }
    }

    // Update Props hit flash
    for (const pid of world.query("StreetProp")) {
      const prop = world.getMutableComponent(pid, "StreetProp");
      if (prop && prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - rawDt);
    }
  }
}
