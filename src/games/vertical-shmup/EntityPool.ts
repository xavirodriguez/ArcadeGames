import { World, ProjectilePool, ProjectileParams, ProjectileComponents, Entity, BoundaryComponent, PrefabConfig } from "@tiny-aster/core";
import { CollisionLayers, createProjectilePoolConfig, SharedParticlePool } from "@tiny-aster/gameplay-kit";

export const SHMUP_PLAYER_BULLET_POOL_ID = "PlayerBulletPool";
export const SHMUP_ENEMY_BULLET_POOL_ID = "EnemyBulletPool";
export const SHMUP_PARTICLE_POOL_ID = "ParticlePool";

const config = (player: boolean): PrefabConfig<ProjectileComponents, ProjectileParams> => createProjectilePoolConfig({
  shape: player ? "shmup_player_bullet" : "shmup_enemy_bullet",
  layer: player ? CollisionLayers.PROJECTILE : CollisionLayers.ENEMY,
  mask: player ? CollisionLayers.ENEMY : CollisionLayers.PLAYER,
  poolId: player ? SHMUP_PLAYER_BULLET_POOL_ID : SHMUP_ENEMY_BULLET_POOL_ID,
  // Must match the component names declared in ShmupComponentRegistry.
  // Graze and bomb systems query these exact tags; the generic arcade names
  // silently made both systems no-ops on real pooled projectiles.
  bulletType: player ? "ShmupPlayerBullet" : "ShmupEnemyBullet",
  damageCategory: player ? "shmup_player_bullet" : "shmup_enemy_bullet",
  faction: player ? "player" : "enemy",
  order: 10,
  boundary: {
    type: "Boundary",
    minX: -60,
    maxX: 540,
    minY: -60,
    maxY: 914,
    width: 600,
    height: 974,
    mode: "destroy"
  },
  resetExtraComponents: (data: Record<string, unknown>) => {
    if (!player) {
      const bullet = data.bullet as { grazed?: boolean } | undefined;
      if (bullet) {
        bullet.grazed = false;
      }
    }
  },
  extraComponents: (data: Record<string, unknown>, _params: unknown, world: World, _entity: Entity) => {
    const gameConfig = world.getResource<{ WORLD_WIDTH?: number; WORLD_HEIGHT?: number; OFFSCREEN_MARGIN?: number }>("GameConfig");
    const width = gameConfig?.WORLD_WIDTH ?? 480;
    const height = gameConfig?.WORLD_HEIGHT ?? 854;
    const margin = gameConfig?.OFFSCREEN_MARGIN ?? 60;
    const boundary = data.boundary as BoundaryComponent;
    boundary.minX = -margin;
    boundary.maxX = width + margin;
    boundary.minY = -margin;
    boundary.maxY = height + margin;
    boundary.width = width + margin * 2;
    boundary.height = height + margin * 2;
    boundary.mode = "destroy";
    // Graze credit lives on the projectile component (snapshot state), not in
    // the graze system. Mutate the pooled component directly so deferred
    // acquisitions during World.update() also start with grazed = false.
    if (!player) {
      const bullet = data.bullet as { grazed?: boolean } | undefined;
      if (bullet) {
        bullet.grazed = false;
      }
    }
  }
}) as never;

export class PlayerBulletPool extends ProjectilePool<ProjectileComponents, ProjectileParams> {
  constructor() { super(config(true)); }
  acquireBullet(world: World, params: ProjectileParams): Entity { return this.acquire(world, params); }
}
export class EnemyBulletPool extends ProjectilePool<ProjectileComponents, ProjectileParams> {
  constructor() { super(config(false)); }
  acquireBullet(world: World, params: ProjectileParams): Entity { return this.acquire(world, params); }
}

/**
 * ECS particle pool for layered explosions (`spawnLayeredExplosion` reads `ParticlePool`).
 * Matches Asteroids / Space Invaders: SharedParticlePool with poolId "ParticlePool".
 */
export class ParticlePool extends SharedParticlePool {
  constructor() {
    super({
      poolId: SHMUP_PARTICLE_POOL_ID,
      shape: "particle",
      order: 12,
      isTrigger: true
    });
  }
}
