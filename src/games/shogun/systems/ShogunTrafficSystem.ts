import { System, World } from "@tiny-aster/core";
import { HitStopPriority, isHitStopSystemRegistered, requestHitStop } from "@tiny-aster/gameplay-kit";
import { checkRoadObstacleCollision } from "../shogunRules";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import {
  SHOGUN_FINISH_Z,
  type ShogunComponentRegistry,
  type ShogunEventRegistry,
  type ShogunObstacleKind,
} from "../types/ShogunTypes";
import { pickShogunObstacleSpec } from "./ShogunObstacleUtils";

/**
 * Advances road traffic (carts, walkers, merchants), resolves collisions,
 * awards clean dodge bonuses, and recycles passed obstacles deterministically.
 */
export class ShogunTrafficSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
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

    let hitTriggered: { kind: ShogunObstacleKind; speed: number } | null = null;
    const dodgeEvents: Array<{ kind: ShogunObstacleKind; dodgedCount: number; combo: number }> = [];

    let playerX = shogun.playerX;
    const playerZ = shogun.playerZ;
    let speed = shogun.speed;
    let stamina = shogun.stamina;
    let boostTimer = shogun.boostTimer;
    let hitCooldown = shogun.hitCooldown;
    let dodgedCount = shogun.dodgedCount;
    let combo = meta.combo;
    let scoreDelta = 0;

    const obsEntities = world.query("RoadObstacle");
    for (let i = 0; i < obsEntities.length; i++) {
      const eid = obsEntities[i]!;
      const obs = world.getMutableComponent(eid, "RoadObstacle");
      if (!obs || obs.kind === "fugitive") continue;

      obs.z += obs.speed * dt;
      if (obs.kind !== "cart") {
        obs.laneX += obs.walkDir * dt * 0.16;
        if (Math.abs(obs.laneX) > 0.92) obs.walkDir *= -1;
      }

      if (
        hitCooldown <= 0 &&
        checkRoadObstacleCollision(playerX, playerZ, obs.laneX, obs.z, 0.18, obs.halfWidth, 235)
      ) {
        hitCooldown = 0.85;
        speed = Math.max(950, speed * 0.42);
        stamina = Math.max(0, stamina - 18);
        boostTimer = 0;
        const pushDir = playerX >= obs.laneX ? 1 : -1;
        playerX = Math.max(-1.25, Math.min(1.25, playerX + pushDir * 0.28));
        combo = 0;
        hitTriggered = { kind: obs.kind, speed };
      }

      if (!obs.passed && obs.z < playerZ - 260) {
        obs.passed = true;
        dodgedCount += 1;
        combo += 1;
        scoreDelta += obs.kind === "cart" ? 100 : 60;
        dodgeEvents.push({ kind: obs.kind, dodgedCount, combo });
      }

      if (obs.z < playerZ - 1400) {
        const spec = pickShogunObstacleSpec(world);
        const ahead = playerZ + 15000 + world.gameplayRandom.nextFloat() * 18000;
        if (ahead < SHOGUN_FINISH_Z - 400) {
          obs.kind = spec.kind;
          obs.laneX = spec.laneX;
          obs.speed = spec.speed;
          obs.halfWidth = spec.halfWidth;
          obs.variant = spec.variant;
          obs.walkDir = spec.walkDir;
          obs.passed = false;
          obs.z = ahead;
        }
      }
    }

    if (hitTriggered !== null || dodgeEvents.length > 0) {
      world.mutateSingleton("ShogunState", (s) => {
        s.playerX = playerX;
        s.speed = speed;
        s.stamina = stamina;
        s.boostTimer = boostTimer;
        s.hitCooldown = hitCooldown;
        s.dodgedCount = dodgedCount;
      });
      world.mutateSingleton("MetaState", (m) => {
        m.combo = combo;
        m.score += scoreDelta;
      });
    }

    if (hitTriggered !== null) {
      if (isHitStopSystemRegistered(world)) {
        requestHitStop(world, 60, HitStopPriority.NORMAL);
      }
      world.getEventBus().emit("shogun:collision", {
        obstacleKind: hitTriggered.kind,
        speed: hitTriggered.speed,
      });
      world.getEventBus().emit("shogun:sfx", { name: "crash" });
    }

    for (const ev of dodgeEvents) {
      world.getEventBus().emit("shogun:dodge", {
        obstacleKind: ev.kind,
        dodgedCount: ev.dodgedCount,
        combo: ev.combo,
      });
    }
  }
}
