import {
  World,
  getWorldSize,
  getForwardVector,
  ShapeType,
  BlueprintRegistry,
  CircleShape,
  Theme,
  resolveThemeColorWithFallback,
  EntityBuilder,
  HealthComponent,
  BoundaryComponent,
  SpriteComponent,
  spawnBlueprintEntity,
  createTrailComponent
} from "@arcadekernel/core";
import { CollisionLayers } from "@arcadekernel/gameplay-kit";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap } from "./types/AsteroidRegistry";
import { AsteroidConfig } from "./types/AsteroidConfigSchema";
import { LOCAL_HUMAN_PLAYER_ID } from "./types/AsteroidTypes";
import { DamageComponent, FactionComponent } from "@arcadekernel/gameplay-kit";
import { attachEnemyDefaults } from "../../../../src/games/shared/enemyHelpers";
import { PowerUpComponent } from "@arcadekernel/gameplay-kit";
import { BulletPool, AsteroidPool } from "./EntityPool";
import { colors } from "@arcadekernel/gameplay-kit";
import { getGameplayColor } from "@arcadekernel/gameplay-kit";
import { ResourceType, CollectibleResourceComponent, PlayerInventoryComponent, MagneticCollectorComponent } from "./types/EconomyTypes";

/**
 * @param lootType - Loot/power-up identifier (e.g. "shield", "speed_boost").
 * @param world - Optional World instance to resolve theme tokens.
 * @returns The hex color used to tint the power-up's visual bubble.
 */
function getPowerUpColor(
  lootType: string,
  world?: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>
): string {
  if (world) {
    const fallback = lootType === "shield" ? colors.cyan : lootType === "speed_boost" ? colors.orange : getGameplayColor("Pickup", world);
    return resolveThemeColorWithFallback(world, fallback, `powerup-${lootType}`);
  }
  if (lootType === "shield") return colors.cyan;
  if (lootType === "speed_boost") return colors.orange;
  return getGameplayColor("Pickup");
}

interface MovingCircularEnemyParams {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angularVelocity?: number;
  shape: string;
  radius: number;
  color: string;
  order?: number;
}

function buildMovingCircularEnemy(
  w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  entity: number,
  params: MovingCircularEnemyParams
): void {
  EntityBuilder.fromEntity(w, entity)
    .withTransform({
      x: params.x,
      y: params.y,
      dirty: true
    })
    .withVelocity({
      vx: params.vx,
      vy: params.vy,
      ...(params.angularVelocity !== undefined ? { angularVelocity: params.angularVelocity } : {})
    })
    .withRender({
      shape: params.shape,
      size: params.radius * 2,
      color: params.color,
      ...(params.order !== undefined ? { order: params.order } : {})
    })
    .withCollider({
      shape: { type: ShapeType.Circle, radius: params.radius } as CircleShape,
      layer: CollisionLayers.ENEMY,
      mask: CollisionLayers.PLAYER | CollisionLayers.PROJECTILE
    })
    .withCollisionEvents();
}

/**
 * Registers ship, bullet, asteroid, and powerup blueprints.
 * Keeping them in a single place allows unifying test world runs with game runs.
 *
 * @remarks
 * The "ship" blueprint's initial Combo values are conditioned on the
 * "HasComboHeadStart" resource — used by story/tutorial modes to start
 * players with a pre-built combo. If that resource is absent, combo starts at 0.
 * @public
 */
export function registerAsteroidsBlueprints(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>,
  customRegistry?: BlueprintRegistry<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>
): void {
  const registry = customRegistry || world.getResource<BlueprintRegistry<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>>("BlueprintRegistry") || new BlueprintRegistry<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>();

  registry.register("ship", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; playerId?: string; sessionId?: string }) => {
      const gameConfig = w.getResource<AsteroidConfig>("GameConfig");
      const { width: worldWidth, height: worldHeight } = getWorldSize(w);
      const theme = w.getResource<Theme>("Theme");
      const useSprites = gameConfig?.USE_SPRITES !== false;

      const assetKey = theme?.spriteMap["player-ship"] ?? theme?.spriteMap["player"] ?? "ship_sprite";
      const tint = resolveThemeColorWithFallback(w, getGameplayColor("Player", w), "ship", "player-ship", "player");

      EntityBuilder.fromEntity(w, entity)
        .withTransform({
          x: args.x,
          y: args.y,
          dirty: true
        })
        .withVelocity()
        .withRender({
          shape: useSprites ? "sprite" : "player_ship",
          size: 15,
          color: tint,
          order: 1
        })
        .withCollider({
          shape: { type: ShapeType.Circle, radius: 15 } as CircleShape,
          layer: CollisionLayers.PLAYER,
          mask: CollisionLayers.ENEMY
        })
        .withCollisionEvents();

      if (useSprites) {
        w.addComponent(entity, {
          type: "Sprite",
          assetKey,
          anchor: { x: 0.5, y: 0.5 }
        } as SpriteComponent);
      }

      w.addComponent(entity, {
        type: "Health",
        current: 3,
        max: 3
      } as HealthComponent);
      w.addComponent(entity, {
        type: "Boundary",
        width: worldWidth,
        height: worldHeight,
        mode: "wrap"
      } as BoundaryComponent);
      w.addComponent(entity, {
        type: "Ship",
        // Transport-only compatibility value (client self-tagging); not gameplay identity.
        sessionId: args.sessionId ?? "",
        shootCooldownRemaining: 0
      } as AsteroidsComponentRegistry["Ship"]);
      // Gameplay ownership (C1). Authoritative bootstraps pass an explicit
      // unique playerId (single: "local-0"; server: "player-N"). The default
      // keeps legacy single-ship fixtures (createShip without playerId)
      // working as the local slot; multiplayer callers MUST pass unique ids.
      w.addComponent(entity, {
        type: "PlayerOwner",
        playerId: args.playerId ?? LOCAL_HUMAN_PLAYER_ID
      } as AsteroidsComponentRegistry["PlayerOwner"]);
      w.addComponent(
        entity,
        createTrailComponent({
          maxLength: 14,
          width: 4,
          color: tint,
          innerColor: colors.white,
          minDistanceSq: 9,
          maxDiscontinuitySq: 16000,
          hotBlend: true
        })
      );

      // Initial Roguelite Inventory & Magnetic Collector
      w.addComponent(entity, {
        type: "PlayerInventory",
        energy: 100,
        maxEnergy: 100,
        minerals: 0,
        components: 0,
        activeUpgrades: []
      } as PlayerInventoryComponent);

      w.addComponent(entity, {
        type: "MagneticCollector",
        mode: "active",
        baseRadius: gameConfig?.MAGNETIC_BASE_RADIUS ?? 120,
        overchargeRadiusMultiplier: 2.0,
        pullForce: gameConfig?.MAGNETIC_BASE_FORCE ?? 180,
        energyDrainPerSecond: 0
      } as MagneticCollectorComponent);

      const hasComboHeadStart = w.getResource("HasComboHeadStart") === true;
      const initialCombo = hasComboHeadStart ? 5 : 0;
      const initialMultiplier = hasComboHeadStart ? 2 : 1;
      const initialTimerRemaining = hasComboHeadStart ? (gameConfig?.COMBO_TIMEOUT ?? 2000) / 1000 : 0;

      w.addComponent(entity, {
        type: "Combo",
        combo: initialCombo,
        multiplier: initialMultiplier,
        timerRemaining: initialTimerRemaining,
        timerDuration: (gameConfig?.COMBO_TIMEOUT ?? 2000) / 1000
      } as AsteroidsComponentRegistry["Combo"]);
    }
  });

  registry.register("bullet", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; vx: number; vy: number; rotation?: number; ownerId?: string; ttl?: number }) => {
      const tint = resolveThemeColorWithFallback(w, getGameplayColor("PlayerProjectile", w), "bullet", "player-bullet");
      const gameConfig = w.getResource<AsteroidConfig>("GameConfig");

      EntityBuilder.fromEntity(w, entity)
        .withTransform({
          x: args.x,
          y: args.y,
          rotation: args.rotation ?? 0,
          dirty: true
        })
        .withVelocity({
          vx: args.vx,
          vy: args.vy
        })
        .withRender({
          shape: "bullet",
          size: 2,
          color: tint,
          order: 2,
          rotation: 0
        })
        .withTTL(args.ttl ?? 2.0)
        .withCollider({
          shape: { type: ShapeType.Circle, radius: 2 } as CircleShape,
          layer: CollisionLayers.PROJECTILE,
          mask: CollisionLayers.ENEMY
        })
        .withCollisionEvents();

      w.addComponent(entity, {
        type: "Bullet",
        ownerId: args.ownerId
      } as AsteroidsComponentRegistry["Bullet"]);
      w.addComponent(entity, {
        type: "Damage",
        amount: 1,
        category: "player_bullet",
        friendlyFire: false,
        consumption: "destroy-entity"
      } as DamageComponent);
      w.addComponent(entity, {
        type: "Faction",
        faction: "player",
        value: "player"
      } as FactionComponent);
      w.addComponent(
        entity,
        createTrailComponent({
          maxLength: 7,
          width: 2.2,
          color: tint,
          innerColor: colors.white,
          minDistanceSq: 4,
          maxDiscontinuitySq: 16000,
          hotBlend: true
        })
      );

      if (gameConfig?.BULLET_BOUNDARY_BEHAVIOR === "bounce") {
        const { width: worldWidth, height: worldHeight } = getWorldSize(w);
        w.addComponent(entity, {
          type: "Boundary",
          width: worldWidth,
          height: worldHeight,
          mode: "bounce"
        } as BoundaryComponent);
      }
    }
  });

  registry.register("asteroid", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; size: string; vx?: number; vy?: number; angularVelocity?: number }) => {
      const gameConfig = w.getResource<AsteroidConfig>("GameConfig");
      const { width: worldWidth, height: worldHeight } = getWorldSize(w);
      const randVx = (w.gameplayRandom.next() - 0.5) * 100;
      const randVy = (w.gameplayRandom.next() - 0.5) * 100;
      const randAng = (w.gameplayRandom.next() - 0.5) * 2;

      // Radius by size tier — queried from ASTEROID_TIERS table
      const tier = gameConfig?.ASTEROID_TIERS?.find((t) => t.size === args.size);
      const radius = tier ? tier.radius : (args.size === "medium" ? 20 : args.size === "small" ? 10 : 40);

      const logicalRole = args.size === "large" ? "asteroid-large" : args.size === "medium" ? "asteroid-medium" : "asteroid-small";
      const tint = resolveThemeColorWithFallback(w, getGameplayColor("Enemy", w), logicalRole, "asteroid", "enemy");

      buildMovingCircularEnemy(w, entity, {
        x: args.x,
        y: args.y,
        vx: args.vx !== undefined ? args.vx : randVx,
        vy: args.vy !== undefined ? args.vy : randVy,
        angularVelocity: args.angularVelocity !== undefined ? args.angularVelocity : randAng,
        shape: "asteroid",
        radius,
        color: tint
      });

      w.addComponent(entity, {
        type: "Asteroid",
        size: args.size
      } as AsteroidsComponentRegistry["Asteroid"]);
      w.addComponent(entity, {
        type: "Boundary",
        width: worldWidth,
        height: worldHeight,
        mode: "wrap"
      } as BoundaryComponent);
      attachEnemyDefaults(w, entity, {
        currentHp: 1,
        maxHp: 1,
        faction: "enemy",
        tableId: "default"
      });
      // AST-004 & AST-005: Decouple story Collectible from deathmatch asteroids
      const gameState = w.getSingleton("GameState");
      const isStory = gameState?.mode === "story" || w.getResource("StoryRuntime") !== undefined;
      if (isStory) {
        w.addComponent(entity, {
          type: "Collectible",
          kind: "story_fragment",
          value: 1,
          persistent: true,
          collectOnce: true,
          id: `asteroid_fragment_${args.size}_${args.x}_${args.y}`
        });
      }
    }
  });

  registry.register("powerup", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; lootType: string }) => {
      EntityBuilder.fromEntity(w, entity)
        .withTransform({
          x: args.x,
          y: args.y,
          dirty: true
        })
        .withRender({
          shape: "shield_bubble",
          size: 15,
          color: getPowerUpColor(args.lootType, w),
          order: 5,
          angularVelocity: 1.0
        })
        .withCollider({
          shape: { type: ShapeType.Circle, radius: 15 } as CircleShape,
          layer: CollisionLayers.ENEMY,
          mask: CollisionLayers.PLAYER,
          isTrigger: true
        })
        .withCollisionEvents()
        .withTTL(10.0);

      w.addComponent(entity, {
        type: "PowerUp",
        powerUpType: args.lootType
      } as PowerUpComponent);
    }
  });

  registry.register("ufo", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; size?: "large" | "small"; vx?: number; vy?: number }) => {
      const { width: worldWidth, height: worldHeight } = getWorldSize(w);
      const tint = resolveThemeColorWithFallback(w, getGameplayColor("Enemy", w), "ufo", "enemy");
      const ufoSize = args.size ?? "large";
      const radius = ufoSize === "large" ? 18 : 10;
      const speed = ufoSize === "large" ? 100 : 160;

      buildMovingCircularEnemy(w, entity, {
        x: args.x,
        y: args.y,
        vx: args.vx ?? (w.gameplayRandom.next() > 0.5 ? speed : -speed),
        vy: args.vy ?? (w.gameplayRandom.next() - 0.5) * (speed * 0.5),
        shape: "ufo",
        radius,
        color: tint,
        order: 3
      });

      w.addComponent(entity, {
        type: "Ufo",
        size: ufoSize
      } as AsteroidsComponentRegistry["Ufo"]);

      w.addComponent(entity, {
        type: "Boundary",
        width: worldWidth,
        height: worldHeight,
        mode: "wrap"
      } as BoundaryComponent);

      attachEnemyDefaults(w, entity, {
        currentHp: ufoSize === "large" ? 2 : 1,
        maxHp: ufoSize === "large" ? 2 : 1,
        faction: "enemy",
        tableId: "ufo"
      });

      const eventBus = w.getEventBus();
      if (eventBus) {
        eventBus.emitDeferred("ufo:spawned", { entity });
      }
    }
  });

  registry.register("resource", {
    spawn: (w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, entity: number, args: { x: number; y: number; resourceType: ResourceType; amount: number; vx?: number; vy?: number; lifetimeTicks?: number }) => {
      const gameConfig = w.getResource<AsteroidConfig>("GameConfig");
      const { width: worldWidth, height: worldHeight } = getWorldSize(w);
      const lifetime = args.lifetimeTicks ?? (gameConfig?.RESOURCE_LIFETIME_TICKS ?? 600);

      const colorMap: Record<ResourceType, string> = {
        energy: colors.cyan,
        minerals: colors.gold,
        components: colors.purple
      };
      const tint = colorMap[args.resourceType] || colors.white;

      EntityBuilder.fromEntity(w, entity)
        .withTransform({
          x: args.x,
          y: args.y,
          dirty: true
        })
        .withVelocity({
          vx: args.vx ?? 0,
          vy: args.vy ?? 0
        })
        .withRender({
          shape: "diamond",
          size: 8,
          color: tint,
          order: 4
        })
        .withCollider({
          shape: { type: ShapeType.Circle, radius: 10 } as CircleShape,
          layer: CollisionLayers.ENEMY, // Collides with player
          mask: CollisionLayers.PLAYER,
          isTrigger: true
        })
        .withCollisionEvents();

      w.addComponent(entity, {
        type: "Boundary",
        width: worldWidth,
        height: worldHeight,
        mode: "wrap"
      } as BoundaryComponent);

      w.addComponent(entity, {
        type: "CollectibleResource",
        resourceType: args.resourceType,
        amount: args.amount,
        lifetimeTicks: lifetime,
        maxLifetimeTicks: lifetime,
        collectionRadius: 16,
        isCollected: false
      } as CollectibleResourceComponent);

      const eventBus = w.getEventBus();
      if (eventBus) {
        eventBus.emitDeferred("resource:spawned", {
          entity,
          resourceType: args.resourceType,
          amount: args.amount,
          x: args.x,
          y: args.y
        });
      }
    }
  });

  world.setResource("BlueprintRegistry", registry);
}

/**
 * Spawns a physical collectible resource with inherited momentum.
 * @public
 */
export const createResourcePickup = (config: {
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
  x: number;
  y: number;
  resourceType: ResourceType;
  amount: number;
  vx?: number;
  vy?: number;
  lifetimeTicks?: number;
}): number => {
  return spawnBlueprintEntity(config.world, "resource", {
    x: config.x,
    y: config.y,
    resourceType: config.resourceType,
    amount: config.amount,
    vx: config.vx,
    vy: config.vy,
    lifetimeTicks: config.lifetimeTicks
  });
};

/**
 * @public
 * @remarks Thin wrapper around the "powerup" blueprint. Prefer calling this over
 * `spawnBlueprintEntity(world, "powerup", ...)` directly so call sites stay
 * typed against the blueprint's real argument shape.
 */
export const createPowerUp = (config: {
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
  x: number;
  y: number;
  lootType: string;
}): number => {
  return spawnBlueprintEntity(config.world, "powerup", {
    x: config.x,
    y: config.y,
    lootType: config.lootType
  });
};

/**
 * @public
 * @remarks Thin wrapper around the "ship" blueprint — see registerAsteroidsBlueprints
 * for the actual component setup (Health, Boundary, Combo, etc.).
 */
export const createShip = (config: { world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, x: number, y: number, playerId?: string, sessionId?: string }): number => {
    return spawnBlueprintEntity(config.world, "ship", { x: config.x, y: config.y, playerId: config.playerId, sessionId: config.sessionId });
};

/**
 * Factory function to create and initialize a Bullet entity in the Asteroids game.
 * Sets up components: Transform, Velocity, Render, Bullet (with ownerId), TTL, Collider, CollisionEvents.
 *
 * @remarks
 * If a "BulletPool" resource is registered, bullets are acquired from the pool
 * instead of spawned fresh — this is transparent to callers.
 *
 * Note: Forward vectors and rotation conventions follow `ForwardVector.ts`.
 * @public
 */
export function createBullet(config: {
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  rotation?: number;
  speed?: number;
  ownerId?: string;
  ttl?: number;
}): number {
  const world = config.world;
  const posX = config.x;
  const posY = config.y;
  const owner = config.ownerId;

  let vxVal: number;
  let vyVal: number;
  let rotVal: number;

  if (config.vx !== undefined && config.vy !== undefined) {
    vxVal = config.vx;
    vyVal = config.vy;
    rotVal = config.rotation ?? Math.atan2(vyVal, vxVal);
  } else {
    rotVal = config.rotation ?? 0;
    const spd = config.speed ?? 0;
    const forward = getForwardVector(rotVal);
    vxVal = forward.x * spd;
    vyVal = forward.y * spd;
  }

  const gameConfig = world.getResource<AsteroidConfig>("GameConfig");
  const bulletTtl = gameConfig?.BULLET_TTL ?? 2.0;
  const life = config.ttl ?? bulletTtl;

  const bulletParams = {
    x: posX,
    y: posY,
    dx: vxVal,
    dy: vyVal,
    vx: vxVal,
    vy: vyVal,
    size: 2,
    color: "",
    rotation: rotVal,
    ownerId: owner,
    ttl: life
  };

  const pool = world.getResource<BulletPool>("BulletPool");
  if (pool) {
    return pool.acquire(world, bulletParams);
  }

  return spawnBlueprintEntity(world, "bullet", bulletParams);
}

/**
 * Factory function to spawn a UFO entity.
 * Emits "ufo:spawned" on eventBus upon spawn.
 * @public
 */
export const createUfo = (config: {
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
  x: number;
  y: number;
  size?: "large" | "small";
  vx?: number;
  vy?: number;
}): number => {
  return spawnBlueprintEntity(config.world, "ufo", {
    x: config.x,
    y: config.y,
    size: config.size,
    vx: config.vx,
    vy: config.vy
  });
};

/** @public
 * @remarks Thin wrapper around the "asteroid" blueprint.
 */
export const createAsteroid = (config: {
    world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
    x: number;
    y: number;
    size: string;
    vx?: number;
    vy?: number;
    angularVelocity?: number;
}): number => {
    const pool = config.world.getResource<AsteroidPool>("AsteroidPool");
    if (pool) {
      return pool.acquireAsteroid(config.world, config);
    }
    return spawnBlueprintEntity(config.world, "asteroid", {
        x: config.x,
        y: config.y,
        size: config.size,
        vx: config.vx,
        vy: config.vy,
        angularVelocity: config.angularVelocity
    });
};

/**
 * Splits a destroyed asteroid into two smaller asteroids.
 *
 * @remarks
 * The two child asteroids are projected in exactly opposite directions (180 degrees apart)
 * relative to each other, using a deterministic angle calculated via world.gameplayRandom.
 *
 * @public
 */
export const fragmentAsteroid = (world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, parentAsteroid: number): void => {
    const asteroid = world.getComponent(parentAsteroid, "Asteroid");
    const transform = world.getComponent(parentAsteroid, "Transform");
    const velocity = world.getComponent(parentAsteroid, "Velocity");
    if (!asteroid || !transform) return;

    const config = world.getResource<AsteroidConfig>("GameConfig");
    const tiers = config?.ASTEROID_TIERS ?? [
      { size: "large", radius: 40, score: 20, splitsInto: "medium", splitCount: 2, speedRange: [-50, 50] },
      { size: "medium", radius: 20, score: 50, splitsInto: "small", splitCount: 2, speedRange: [-50, 50] },
      { size: "small", radius: 10, score: 100, splitsInto: null, splitCount: 0, speedRange: [-50, 50] }
    ];

    const currentTier = tiers.find((t) => t.size === asteroid.size);
    const nextSize = currentTier ? currentTier.splitsInto : (asteroid.size === "large" ? "medium" : asteroid.size === "medium" ? "small" : null);

    if (nextSize) {
        const maxAsteroids = config?.MAX_ASTEROIDS ?? 50;
        const currentAsteroidsCount = world.query("Asteroid").length;
        if (currentAsteroidsCount >= maxAsteroids) {
            return;
        }

        const splitCount = currentTier ? currentTier.splitCount : 2;
        const rand = world.gameplayRandom;
        const baseAngle = rand.next() * Math.PI * 2;
        const speed = config?.FRAGMENT_IMPULSE_SPEED ?? 80;

        for (let i = 0; i < splitCount; i++) {
            const angle = baseAngle + (i * Math.PI * 2) / splitCount;
            const vx = (velocity ? velocity.vx : 0) + Math.cos(angle) * speed;
            const vy = (velocity ? velocity.vy : 0) + Math.sin(angle) * speed;

            createAsteroid({
                world,
                x: transform.x,
                y: transform.y,
                size: nextSize,
                vx,
                vy
            });
        }
    }
};

/**
 * Spawns a wave of `large` asteroids scaled by level.
 * @remarks Count = INITIAL_ASTEROID_COUNT + (level - 1); each spawn point is
 * rejection-sampled to stay at least 150px from screen center (where the ship
 * starts), using `world.gameplayRandom` for determinism.
 * @public
 */
export const spawnAsteroidWave = (world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, level: number): void => {
    const config = world.getResource<AsteroidConfig>("GameConfig");
    const count = (config?.INITIAL_ASTEROID_COUNT ?? 3) + (level - 1);
    const { width: worldWidth, height: worldHeight } = getWorldSize(world);

    const rand = world.gameplayRandom;
    const MAX_SPAWN_ATTEMPTS = 20;

    for (let i = 0; i < count; i++) {
        let x = rand.next() * worldWidth;
        let y = rand.next() * worldHeight;

        const centerX = worldWidth / 2;
        const centerY = worldHeight / 2;
        let attempts = 0;
        while (Math.hypot(x - centerX, y - centerY) < 150 && attempts < MAX_SPAWN_ATTEMPTS) {
            x = rand.next() * worldWidth;
            y = rand.next() * worldHeight;
            attempts++;
        }

        createAsteroid({
            world,
            x,
            y,
            size: "large"
        });
    }
};
