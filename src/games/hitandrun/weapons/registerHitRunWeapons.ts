import { SystemPhase, World, CoreComponentRegistry } from "@arcadekernel/core";
import { registerPlayerBulletPool } from "./HitRunBulletPool";
import { registerEnemyBulletPool } from "./HitRunEnemyBulletPool";
import { HitRunWeaponSystem } from "./HitRunWeaponSystem";
import { HitRunExplosionSystem } from "./HitRunExplosionSystem";
import { registerHitRunCombat } from "../systems/HitRunCombatBootstrap";
import { registerHitRunCameraScroll } from "../systems/HitRunCameraScrollSystem";

/**
 * Pool de balas + arma + combate + cámara side-scroll.
 */
export function registerHitRunWeapons(
  world: World<CoreComponentRegistry>,
  opts?: { bulletPoolSize?: number; enemyBulletPoolSize?: number }
): void {
  registerPlayerBulletPool(world, opts?.bulletPoolSize ?? 64);
  registerEnemyBulletPool(world, opts?.enemyBulletPoolSize ?? 128);
  registerHitRunCombat(world);
  registerHitRunCameraScroll(world);

  const weaponSys = new HitRunWeaponSystem();
  world.addSystem(weaponSys, { phase: SystemPhase.Simulation, priority: 20 });

  const explosionSys = new HitRunExplosionSystem();
  world.addSystem(explosionSys, { phase: SystemPhase.GameRules, priority: 20 });

  const bus = world.getEventBus();
  if (bus) {
    explosionSys.subscribe(bus);
  }
}
