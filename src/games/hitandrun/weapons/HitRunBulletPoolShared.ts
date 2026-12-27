import {
  World,
  Entity,
  ProjectilePool,
  CoreComponentRegistry
} from "@arcadekernel/core";
import type { HitRunBulletParams } from "./HitRunWeaponTypes";

type BulletDamageLike = {
  amount: number;
  category?: string;
  consumption?: unknown;
  friendlyFire?: boolean;
  sourceEntity?: number;
};

/**
 * Applies shared damage, render, and position overrides for Hit & Run projectile pools.
 */
export function applyCommonHitRunBulletParams(
  data: Record<string, unknown>,
  params: HitRunBulletParams
): void {
  const damageComp = data.damage as BulletDamageLike | undefined;
  if (damageComp) {
    damageComp.amount = params.damageAmount;
    damageComp.category = params.damageCategory;
    damageComp.consumption = params.consumption;
    damageComp.friendlyFire = false;
    if (params.sourceEntity !== undefined) {
      damageComp.sourceEntity = params.sourceEntity;
    }
  }

  const renderComp = data.render as { shape?: string; color?: string } | undefined;
  if (renderComp) {
    if (params.shape) renderComp.shape = params.shape;
    if (params.color) renderComp.color = params.color;
  }

  const posComp = data.position as { rotation?: number; worldRotation?: number } | undefined;
  if (params.rotation !== undefined && posComp) {
    posComp.rotation = params.rotation;
    posComp.worldRotation = params.rotation;
  }
}

/**
 * Attaches BeltElevation to a newly acquired Hit & Run bullet entity,
 * deferring via command buffer when called inside a world update.
 */
export function attachBulletBeltElevation(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  z = 16
): void {
  const elev = {
    type: "BeltElevation",
    z,
    vz: 0,
    grounded: true
  } satisfies CoreComponentRegistry["BeltElevation"];

  if (world.isUpdating) {
    world.commands.addComponent(entity, elev);
  } else {
    world.addComponent(entity, elev);
  }
}

/**
 * Shared Hit & Run projectile pool base that attaches BeltElevation on acquire.
 */
export class HitRunBeltBulletPool extends ProjectilePool<any, HitRunBulletParams> {
  public acquireBullet(world: World<CoreComponentRegistry>, params: HitRunBulletParams): Entity {
    const entity = this.acquire(world, params);
    attachBulletBeltElevation(world, entity, params.z);
    return entity;
  }
}

/**
 * Idempotently creates and registers a Hit & Run bullet pool resource on the world.
 */
export function registerBulletPoolResource<TPool>(
  world: World<CoreComponentRegistry>,
  resourceKey: string,
  createPool: () => TPool
): TPool {
  const existing = world.getResource<TPool>(resourceKey);
  if (existing) return existing;

  const pool = createPool();
  world.setResource(resourceKey, pool);
  return pool;
}
