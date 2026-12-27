import {
  World,
  CoreComponentRegistry
} from "@arcadekernel/core";
import { createProjectilePoolConfig } from "@arcadekernel/gameplay-kit";
import type { HitRunBulletParams, ExplosivePayloadComponent } from "./HitRunWeaponTypes";
import {
  HitRunBeltBulletPool,
  applyCommonHitRunBulletParams,
  registerBulletPoolResource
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
export class HitRunBulletPool extends HitRunBeltBulletPool {
  constructor(_initialSize = 64) {
    super(poolHooks);
  }
}

/**
 * Crea el pool y lo registra como resource del world.
 */
export function registerPlayerBulletPool(
  world: World,
  initialSize = 64
): HitRunBulletPool {
  return registerBulletPoolResource(world, "PlayerBulletPool", () => new HitRunBulletPool(initialSize));
}
