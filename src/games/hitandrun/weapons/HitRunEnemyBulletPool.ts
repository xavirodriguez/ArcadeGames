import {
  World,
  Entity,
  ProjectilePool,
  CoreComponentRegistry
} from "@arcadekernel/core";
import { createProjectilePoolConfig } from "@arcadekernel/gameplay-kit";
import type { HitRunBulletParams } from "./HitRunWeaponTypes";
import {
  applyCommonHitRunBulletParams,
  attachBulletBeltElevation
} from "./HitRunBulletPoolShared";

export const HIT_RUN_ENEMY_BULLET_LAYER = 1 << 5;
export const HIT_RUN_PLAYER_LAYER = 1;

const enemyPoolHooks = createProjectilePoolConfig<HitRunBulletParams>({
  shape: "enemy_bullet",
  layer: HIT_RUN_ENEMY_BULLET_LAYER,
  mask: HIT_RUN_PLAYER_LAYER,
  poolId: "EnemyBulletPool",
  damageCategory: "enemy_bullet",
  faction: "enemy",
  isTrigger: true,
  order: 4,
  bulletType: "EnemyBullet",
  extraComponents: applyCommonHitRunBulletParams
});

export class HitRunEnemyBulletPool extends ProjectilePool<any, HitRunBulletParams> {
  constructor(initialSize = 128) {
    // PrefabPool includes its factory template as one available slot.
    // Subtract it here so this pool exposes exactly the requested capacity.
    super({ ...enemyPoolHooks, initialSize: Math.max(0, initialSize - 1) });
  }

  public acquireBullet(world: World<CoreComponentRegistry>, params: HitRunBulletParams): Entity {
    const entity = this.acquire(world, params);
    attachBulletBeltElevation(world, entity, params.z);
    return entity;
  }
}

export function registerEnemyBulletPool(
  world: World<CoreComponentRegistry>,
  initialSize = 128
): HitRunEnemyBulletPool {
  const existing = world.getResource<HitRunEnemyBulletPool>("EnemyBulletPool");
  if (existing) return existing;

  const pool = new HitRunEnemyBulletPool(initialSize);
  world.setResource("EnemyBulletPool", pool);
  return pool;
}
