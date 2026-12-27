import {
  World,
  Entity,
  ProjectilePool,
  CoreComponentRegistry
} from "@arcadekernel/core";
import { createProjectilePoolConfig } from "@arcadekernel/gameplay-kit";
import type { HitRunBulletParams, ExplosivePayloadComponent } from "./HitRunWeaponTypes";
import {
  applyCommonHitRunBulletParams,
  attachBulletBeltElevation
} from "./HitRunBulletPoolShared";

/** Layers de colisión sugeridos (ajustar a tu máscara de Hit&Run). */
export const HIT_RUN_BULLET_LAYER = 1 << 3;
export const HIT_RUN_ENEMY_LAYER = 1 << 4;

const poolHooks = createProjectilePoolConfig<HitRunBulletParams>({
  shape: "bullet_hmg",
  layer: HIT_RUN_BULLET_LAYER,
  mask: HIT_RUN_ENEMY_LAYER,
  poolId: "PlayerBulletPool",
  damageCategory: "bullet",
  faction: "player",
  isTrigger: true,
  order: 5,
  bulletType: "PlayerBullet",
  extraComponents: (data, params) => {
    applyCommonHitRunBulletParams(data, params);

    // Carga explosiva (cohete)
    if (params.explosive) {
      const payload: ExplosivePayloadComponent = {
        type: "ExplosivePayload",
        radius: params.explosive.radius,
        damage: params.explosive.damage,
        detonated: false
      };
      data.explosivePayload = payload;
    } else {
      delete data.explosivePayload;
    }
  }
});

/**
 * Pool de balas del jugador para Hit&Run.
 * Resource key recomendado: "PlayerBulletPool".
 */
export class HitRunBulletPool extends ProjectilePool<any, HitRunBulletParams> {
  constructor(initialSize = 64) {
    super(poolHooks);
  }

  /**
   * Adquiere un proyectil con parámetros de arma completos.
   */
  public acquireBullet(world: World<CoreComponentRegistry>, params: HitRunBulletParams): Entity {
    const entity = this.acquire(world, params);
    attachBulletBeltElevation(world, entity, params.z);
    return entity;
  }
}

/**
 * Crea el pool y lo registra como resource del world.
 */
export function registerPlayerBulletPool(
  world: World,
  initialSize = 64
): HitRunBulletPool {
  const existing = world.getResource<HitRunBulletPool>("PlayerBulletPool");
  if (existing) return existing;

  const pool = new HitRunBulletPool(initialSize);
  world.setResource("PlayerBulletPool", pool);
  return pool;
}
