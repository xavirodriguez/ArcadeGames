import { World, ProjectilePool, ProjectileParams, ProjectileComponents, Entity, BoundaryComponent, PrefabConfig } from "@tiny-aster/core";
import { CollisionLayers, createProjectilePoolConfig, SharedParticlePool } from "@tiny-aster/gameplay-kit";
import { ShmupBulletBudget } from "./types/ShmupTypes";
import {
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_POOL_IDLE,
  PLAYER_BULLET_CAP,
  PLAYER_BULLET_POOL_IDLE,
  SHMUP_BULLET_BUDGET_RESOURCE,
  emitBulletRejected
} from "./bullets/ShmupBulletBudget";

export const SHMUP_PLAYER_BULLET_POOL_ID = "PlayerBulletPool";
export const SHMUP_ENEMY_BULLET_POOL_ID = "EnemyBulletPool";
export const SHMUP_PARTICLE_POOL_ID = "ParticlePool";

const config = (player: boolean, prewarm: number, idleMax: number): PrefabConfig<ProjectileComponents, ProjectileParams> => ({
  ...createProjectilePoolConfig({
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
  }),
  // ADR-011 §6: prewarm (initialSize) at construction — i.e. at game onInit, never
  // on the first tick — and cap idle retention (maxSize) so releases beyond it are
  // discarded instead of growing the idle pool without bound.
  initialSize: prewarm,
  maxSize: idleMax
}) as never;

/**
 * ADR-011 §3 shared acquisition contract for both shmup bullet pools.
 *
 * The active-bullet cap lives on the `ShmupBulletBudget` world resource
 * (reconciled once per tick by `ShmupBulletBudgetSystem`). `tryAcquireBullet`
 * is the runtime path: at the cap it returns `undefined` — it never throws, never
 * recycles the oldest bullet (no FIFO), has no per-type priority, and consumes
 * no RNG, so the accepted/rejected set is deterministic for identical
 * seed/inputs/state. `acquireBullet` is kept as a test-only alias that fails
 * with an explicit message at the cap.
 */
abstract class ShmupBulletPool extends ProjectilePool<ProjectileComponents, ProjectileParams> {
  private readonly poolKind: "player" | "enemy";

  constructor(poolKind: "player" | "enemy", prewarm: number, idleMax: number) {
    super(config(poolKind === "player", prewarm, idleMax));
    this.poolKind = poolKind;
  }

  private activeCount(budget: ShmupBulletBudget): number {
    return this.poolKind === "player" ? budget.playerActive : budget.enemyActive;
  }

  private capOf(budget: ShmupBulletBudget): number {
    return this.poolKind === "player" ? budget.playerCap : budget.enemyCap;
  }

  private incrementActive(budget: ShmupBulletBudget): void {
    if (this.poolKind === "player") {
      budget.playerActive += 1;
    } else {
      budget.enemyActive += 1;
    }
  }

  /**
   * ADR-011 §3 runtime acquisition: returns `undefined` when the pool is at its
   * active cap (emitting the rate-limited `shmup:bullet_rejected` event), otherwise
   * acquires and increments the derived counter. Deterministic and snapshot-safe:
   * the counter is reconciled from a query at the start of every tick, so it can
   * never be stale by more than one tick.
   */
  public tryAcquireBullet(world: World, params: ProjectileParams, patternId?: string | number): Entity | undefined {
    const budget = world.getResource<ShmupBulletBudget>(SHMUP_BULLET_BUDGET_RESOURCE);
    if (budget !== undefined) {
      const active = this.activeCount(budget);
      const cap = this.capOf(budget);
      if (active >= cap) {
        emitBulletRejected(world, budget, this.poolKind, patternId, active, cap);
        return undefined;
      }
    }
    return this.acquireBullet(world, params);
  }

  /**
   * Test-only alias (ADR-011 §3): throws an explicit error at the active cap.
   * Runtime spawn paths must use {@link tryAcquireBullet} and handle `undefined`.
   */
  public acquireBullet(world: World, params: ProjectileParams): Entity {
    const budget = world.getResource<ShmupBulletBudget>(SHMUP_BULLET_BUDGET_RESOURCE);
    if (budget !== undefined) {
      const active = this.activeCount(budget);
      const cap = this.capOf(budget);
      if (active >= cap) {
        throw new Error(
          `[ADR-011] ${this.poolKind} bullet pool at active cap (${active}/${cap}); runtime spawn paths must use tryAcquireBullet(), which returns undefined at the cap`
        );
      }
    }
    const entity = this.acquire(world, params);
    if (budget !== undefined) {
      this.incrementActive(budget);
    }
    return entity;
  }
}

export class PlayerBulletPool extends ShmupBulletPool {
  constructor(prewarm: number = PLAYER_BULLET_CAP, idleMax: number = PLAYER_BULLET_POOL_IDLE) {
    super("player", prewarm, idleMax);
  }
}
export class EnemyBulletPool extends ShmupBulletPool {
  constructor(prewarm: number = ENEMY_BULLET_CAP, idleMax: number = ENEMY_BULLET_POOL_IDLE) {
    super("enemy", prewarm, idleMax);
  }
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
