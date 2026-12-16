import {
  World,
  Entity,
  BoundaryComponent,
  ProjectilePool,
  ProjectileParams,
  PrefabConfig,
  Component,
  TransformComponent,
  VelocityComponent,
  RenderComponent,
  Collider2DComponent,
  CollisionEventsComponent,
  TTLComponent,
  ReclaimableComponent
} from "@tiny-aster/core";
import {
  CollisionLayers,
  createProjectilePoolConfig,
  SharedParticlePool,
  DamageComponent,
  FactionComponent
} from "@tiny-aster/gameplay-kit";
import { GAME_CONFIG } from "./types/SpaceInvadersTypes";

export type BulletPoolConfig = {
  shape: string;
  layer: number;
  mask: number;
  poolId: string;
  bulletType: "PlayerBullet" | "EnemyBullet";
  damageCategory: string;
  faction: "player" | "enemy";
};

/**
 * Component set attached to pooled Space Invaders projectiles.
 * Mirrors the base projectile components plus the SI-specific extras
 * (collision events, damage, faction, bullet tag and boundary) that the
 * pool factory and initializer attach to every pooled instance.
 */
export interface SpaceInvadersBulletComponents extends Record<string, Component> {
  position: TransformComponent;
  velocity: VelocityComponent;
  render: RenderComponent;
  collider: Collider2DComponent;
  collisionEvents: CollisionEventsComponent;
  damage: DamageComponent;
  faction: FactionComponent;
  bullet: { type: string };
  ttl: TTLComponent;
  boundary: BoundaryComponent;
  reclaimable: ReclaimableComponent;
}

function createBulletPoolConfig(config: BulletPoolConfig): PrefabConfig<SpaceInvadersBulletComponents, ProjectileParams> {
  const baseConfig = createProjectilePoolConfig({
    shape: config.shape,
    layer: config.layer,
    mask: config.mask,
    poolId: config.poolId,
    damageCategory: config.damageCategory,
    faction: config.faction,
    bulletType: config.bulletType,
    order: 10,
    extraComponents: (data: Record<string, unknown>) => {
      data.boundary = {
        type: "Boundary",
        width: GAME_CONFIG.worldWidth,
        height: GAME_CONFIG.worldHeight,
        mode: "destroy"
      };
    }
  });

  const baseFactory = baseConfig.factory;
  return {
    ...baseConfig,
    factory: (): SpaceInvadersBulletComponents => {
      const obj = baseFactory() as SpaceInvadersBulletComponents;
      obj.boundary = {
        type: "Boundary",
        width: GAME_CONFIG.worldWidth,
        height: GAME_CONFIG.worldHeight,
        mode: "destroy"
      };
      return obj;
    }
  };
}

/**
 * Abstract base bullet pool for Space Invaders projectiles.
 */
export abstract class SpaceInvadersBulletPool extends ProjectilePool<SpaceInvadersBulletComponents, ProjectileParams> {
  public acquireInvaderBullet(
    world: World,
    x: number,
    y: number,
    dx: number,
    dy: number,
    size: number,
    color: string,
    ttl: number
  ): Entity {
    return this.acquire(world, { x, y, dx, dy, size, color, ttl });
  }
}

/**
 * Standardized Player Bullet Pool for Space Invaders.
 */
export class PlayerBulletPool extends SpaceInvadersBulletPool {
  constructor() {
    super(createBulletPoolConfig({
      shape: "player_bullet",
      layer: CollisionLayers.PROJECTILE,
      mask: CollisionLayers.ENEMY | CollisionLayers.DEBRIS,
      poolId: "PlayerBulletPool",
      bulletType: "PlayerBullet",
      damageCategory: "player_bullet",
      faction: "player"
    }));
  }
}

/**
 * Standardized Enemy Bullet Pool for Space Invaders.
 */
export class EnemyBulletPool extends SpaceInvadersBulletPool {
  constructor() {
    super(createBulletPoolConfig({
      shape: "enemy_bullet",
      layer: CollisionLayers.ENEMY,
      mask: CollisionLayers.PLAYER | CollisionLayers.DEBRIS,
      poolId: "EnemyBulletPool",
      bulletType: "EnemyBullet",
      damageCategory: "enemy_bullet",
      faction: "enemy"
    }));
  }
}

/**
 * Standardized Particle Pool for Space Invaders.
 */
export class ParticlePool extends SharedParticlePool {
  constructor() {
    super({
      poolId: "ParticlePool",
      shape: "particle",
      order: 15,
      isTrigger: true
    });
  }
}
