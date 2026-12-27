import {
  World,
  getWorldSize,
  Entity,
  TransformComponent,
  VelocityComponent,
  RenderComponent,
  Collider2DComponent,
  ColliderComponent,
  ShapeType,
  ReclaimableComponent,
  BoundaryComponent,
  HealthComponent,
  CollisionEventsComponent,
  resolveThemeColorStrict,
  resolveThemeColorWithFallback,
  ProjectilePool,
  ProjectileParams,
  PrefabPool,
  PrefabConfig,
  Component,
  CollectibleComponent,
  CoreComponentRegistry,
  TrailComponent,
  createTrailComponent,
  resetTrailComponent
} from "@arcadekernel/core";
import { colors } from "@arcadekernel/gameplay-kit";
import { CollisionLayers, createProjectilePoolConfig, SharedParticlePool, FactionComponent, LootTableComponent } from "@arcadekernel/gameplay-kit";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "./types/AsteroidRegistry";
import type { GameStateComponent } from "./types/AsteroidTypes";
import { AsteroidConfig } from "./types/AsteroidConfigSchema";

/**
 * Parameters for acquiring an Asteroids bullet from the pool.
 * Extends ProjectileParams to remain fully compatible with ProjectilePool.
 * @public
 */
export interface AsteroidsBulletParams extends ProjectileParams {
  vx: number;
  vy: number;
  rotation?: number;
  ownerId?: string;
}

export interface PooledBulletComponents extends Record<string, Component> {
  position: TransformComponent;
  velocity: VelocityComponent;
  render: RenderComponent;
  collider: ColliderComponent;
  collisionEvents: CollisionEventsComponent;
  bullet: AsteroidsComponentRegistry["Bullet"];
  ttl: CoreComponentRegistry["TTL"];
  trail: TrailComponent;
  reclaimable: ReclaimableComponent;
}

function createAsteroidsBulletPoolConfig(): PrefabConfig<PooledBulletComponents, AsteroidsBulletParams> {
  const base = createProjectilePoolConfig<AsteroidsBulletParams, PooledBulletComponents>({
    shape: "bullet",
    layer: CollisionLayers.PROJECTILE,
    mask: CollisionLayers.ENEMY,
    poolId: "BulletPool",
    damageCategory: "player_bullet",
    faction: "player",
    order: 2,
    extraComponents: (data, p: AsteroidsBulletParams, world: World, entity: Entity) => {
      const tint = p.color || resolveThemeColorStrict(world, "bullet", "player-bullet");
      const gameConfig = world.getResource<AsteroidConfig>("GameConfig");

      data.position.rotation = p.rotation ?? 0;
      data.render.color = p.color || tint;
      data.render.rotation = 0;
      if (!data.bullet || Object.isFrozen(data.bullet)) {
        data.bullet = { type: "Bullet", ownerId: p.ownerId };
      } else {
        data.bullet.ownerId = p.ownerId;
      }

      const ttlVal = p.ttl ?? gameConfig?.BULLET_TTL ?? 2.0;
      data.ttl.remaining = ttlVal;
      data.ttl.timeLeft = ttlVal;

      if (!data.trail || Object.isFrozen(data.trail)) {
        data.trail = createTrailComponent({
          maxLength: 7,
          width: 2.2,
          color: data.render.color,
          innerColor: colors.white,
          minDistanceSq: 4,
          maxDiscontinuitySq: 16000,
          hotBlend: true
        });
      } else {
        resetTrailComponent(data.trail);
        data.trail.color = data.render.color;
        data.trail.innerColor = colors.white;
      }

      if (gameConfig?.BULLET_BOUNDARY_BEHAVIOR === "bounce") {
        const { width: worldWidth, height: worldHeight } = getWorldSize(world);
        const boundary: BoundaryComponent = {
          type: "Boundary",
          width: worldWidth,
          height: worldHeight,
          mode: "bounce"
        };
        if (world.isUpdating) {
          world.commands.addComponent(entity, boundary);
        } else {
          world.addComponent(entity, boundary);
        }
      }
    }
  });

  const baseFactory = base.factory;
  const baseReset = base.reset;

  return {
    ...base,
    factory: () => {
      const obj = baseFactory();
      obj.bullet = { type: "Bullet", ownerId: undefined };
      obj.trail = createTrailComponent({
        maxLength: 7,
        width: 2.2,
        innerColor: colors.white,
        minDistanceSq: 4,
        maxDiscontinuitySq: 16000,
        hotBlend: true
      });
      if (obj.collider.shape.type === ShapeType.Circle) {
        obj.collider.shape.radius = 2;
      }
      obj.render.size = 2;
      return obj;
    },
    reset: (data: PooledBulletComponents) => {
      baseReset(data);
      if (data.bullet) {
        data.bullet.ownerId = undefined;
      }
      if (data.trail && !Object.isFrozen(data.trail)) {
        resetTrailComponent(data.trail);
      }
    }
  };
}

/**
 * Standardized Bullet Pool for Asteroids.
 * Extends ProjectilePool from @arcadekernel/core.
 * @public
 */
export class BulletPool extends ProjectilePool<PooledBulletComponents, AsteroidsBulletParams> {
  constructor() {
    super(createAsteroidsBulletPoolConfig());
  }

  public acquireBullet(world: World, params: AsteroidsBulletParams): Entity {
    return this.acquire(world, params);
  }
}

/**
 * Standardized, zero-allocation Particle Pool for Asteroids.
 * Extends SharedParticlePool for cross-game consistency.
 * @public
 */
export class ParticlePool extends SharedParticlePool {
  constructor() {
    super({
      poolId: "ParticlePool",
      shape: "particle",
      order: 10,
      isTrigger: true
    });
  }
}

/**
 * Component set required for pooled Asteroid entities.
 * @public
 */
export interface AsteroidComponents extends Record<string, Component> {
  position: TransformComponent;
  velocity: VelocityComponent;
  render: RenderComponent;
  collider: Collider2DComponent;
  collisionEvents: CollisionEventsComponent;
  asteroid: AsteroidsComponentRegistry["Asteroid"];
  boundary: BoundaryComponent;
  health: HealthComponent;
  faction: FactionComponent;
  lootTable: LootTableComponent;
  reclaimable: ReclaimableComponent;
}

/**
 * Parameters for acquiring an Asteroid from the pool.
 * @public
 */
export interface AsteroidParams {
  x: number;
  y: number;
  size: string;
  vx?: number;
  vy?: number;
  angularVelocity?: number;
}

function createAsteroidsPoolConfig(): PrefabConfig<AsteroidComponents, AsteroidParams> {
  return {
    factory: () => {
      return {
        position: { type: "Transform", x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, worldX: 0, worldY: 0, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: true },
        velocity: { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 },
        render: { type: "Render", shape: "asteroid", size: 80, color: "", visible: true, opacity: 1, order: 0, rotation: 0, angularVelocity: 0, hitFlashFrames: 0 },
        collider: {
          type: "Collider2D",
          shape: { type: "circle", radius: 40 },
          layer: CollisionLayers.ENEMY,
          mask: CollisionLayers.PLAYER | CollisionLayers.PROJECTILE,
          offsetX: 0,
          offsetY: 0,
          isTrigger: false,
          enabled: true
        },
        collisionEvents: {
          type: "CollisionEvents",
          collisions: [],
          activeTriggers: [],
          triggersEntered: [],
          triggersExited: []
        },
        asteroid: { type: "Asteroid", size: "large" },
        boundary: { type: "Boundary", width: 800, height: 600, mode: "wrap" },
        health: { type: "Health", current: 1, max: 1 },
        faction: { type: "Faction", faction: "enemy", value: "enemy" },
        lootTable: { type: "LootTable", tableId: "default" },
        reclaimable: { type: "Reclaimable", poolId: "AsteroidPool", poolName: "AsteroidPool" }
      };
    },
    reset: (data: AsteroidComponents) => {
      data.position.x = 0;
      data.position.y = 0;
      data.position.rotation = 0;
      data.position.dirty = true;
      data.velocity.vx = 0;
      data.velocity.vy = 0;
      data.velocity.angularVelocity = 0;
      data.render.color = "";
      data.health.current = 1;
      data.health.max = 1;
      if (data.collisionEvents) {
        data.collisionEvents.collisions.length = 0;
        data.collisionEvents.activeTriggers.length = 0;
        data.collisionEvents.triggersEntered.length = 0;
        data.collisionEvents.triggersExited.length = 0;
      }
    },
    initializer: (data: AsteroidComponents, p: AsteroidParams, world: World, entity: Entity) => {
      const { width: worldWidth, height: worldHeight } = getWorldSize(world);
      const randVx = (world.gameplayRandom.next() - 0.5) * 100;
      const randVy = (world.gameplayRandom.next() - 0.5) * 100;
      const randAng = (world.gameplayRandom.next() - 0.5) * 2;

      let radius = 40;
      if (p.size === "medium") radius = 20;
      else if (p.size === "small") radius = 10;

      const logicalRole = p.size === "large" ? "asteroid-large" : p.size === "medium" ? "asteroid-medium" : "asteroid-small";
      const tint = resolveThemeColorWithFallback(world, "", logicalRole, "asteroid", "enemy");

      data.position.x = p.x;
      data.position.y = p.y;
      data.velocity.vx = p.vx !== undefined ? p.vx : randVx;
      data.velocity.vy = p.vy !== undefined ? p.vy : randVy;
      data.velocity.angularVelocity = p.angularVelocity !== undefined ? p.angularVelocity : randAng;

      data.render.size = radius * 2;
      data.render.color = tint;

      const shape = data.collider.shape;
      if (shape && shape.type === "circle") {
        shape.radius = radius;
      } else {
        data.collider.shape = { type: "circle", radius };
      }
      data.asteroid.size = p.size;

      data.boundary.width = worldWidth;
      data.boundary.height = worldHeight;

      data.health.current = 1;
      data.health.max = 1;

      // Framework boundary: `PrefabConfig.initializer` receives a bare `World`
      // (World<CoreComponentRegistry>), but this pool only ever runs in the
      // asteroids-typed world (AsteroidsRoom declares
      // World<AsteroidsComponentRegistry, AsteroidsEventRegistry>). Narrow once so
      // `getSingleton("GameState")` is typed. This is the single assertion in this
      // file — a targeted registry narrowing, never a blanket cast.
      const typedWorld = world as World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
      const gameState: GameStateComponent | undefined = typedWorld.getSingleton("GameState");
      const isStory = gameState?.mode === "story" || world.getResource("StoryRuntime") !== undefined;
      if (isStory) {
        // `CollectibleComponent` extends `Component`, so it is accepted directly by
        // `world.addComponent` / the command buffer without a recovery cast.
        const collectibleComp: CollectibleComponent = {
          type: "Collectible",
          kind: "story_fragment",
          value: 1,
          persistent: true,
          collectOnce: true,
          id: `asteroid_fragment_${p.size}_${p.x}_${p.y}`
        };
        if (world.isUpdating) {
          world.getCommandBuffer().addComponent(entity, collectibleComp);
        } else {
          world.addComponent(entity, collectibleComp);
        }
      } else if (world.hasComponent(entity, "Collectible")) {
        if (world.isUpdating) {
          world.getCommandBuffer().removeComponent(entity, "Collectible");
        } else {
          world.removeComponent(entity, "Collectible");
        }
      }
    }
  };
}

/**
 * Standardized Asteroid Pool for Asteroids.
 * Extends PrefabPool from @arcadekernel/core.
 * @public
 */
export class AsteroidPool extends PrefabPool<AsteroidComponents, AsteroidParams> {
  constructor() {
    super(createAsteroidsPoolConfig());
  }

  public acquireAsteroid(world: World, params: AsteroidParams): Entity {
    return this.acquire(world, params);
  }
}
