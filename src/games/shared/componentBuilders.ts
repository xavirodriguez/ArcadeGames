import {
  TransformComponent,
  VelocityComponent,
  EntityBuilder,
  World,
  Entity,
  CoreComponentRegistry,
  SystemPhase,
  JuiceSystem,
  ScreenShakeSystem,
  RenderUpdateSystem,
  ShapeType,
  BoxShape,
  Component,
  SegmentGenerator,
  SegmentTemplate,
  TileDefinition,
  LOCOMOTION_PROFILE_PRESETS,
  PHYSICS_MATERIAL_PRESETS,
  createTransformComponent,
  resolveViewportDimensions
} from "@arcadekernel/core";
import { CollisionLayers, ArcadeEntityBuilder } from "@arcadekernel/gameplay-kit";

/**
 * Audit of Player Blueprints Across Games:
 * ---------------------------------------
 * 1. SpaceInvadersGame:
 *    - Transform: { x, y }
 *    - Velocity: { vx: 0, vy: 0 }
 *    - Collider: CircleShape (radius: config.PLAYER_COLLIDER_RADIUS)
 *    - Gameplay: Health, Faction ("player"), Boundary, Input (moveLeft, moveRight, shoot), Combo
 *
 * 2. EchoRunnerGame:
 *    - Transform: { x, y }
 *    - Velocity: { vx: 0, vy: 0 }
 *    - Collider2D: AABB shape ({ halfWidth: 10, halfHeight: 15 })
 *    - Gameplay: Health, Hurtbox, PlatformerMovementConfig, PlatformerGravityConfig, PlatformerJumper, PlatformerGroundState
 *
 * 3. GeometryWars (Entities):
 *    - Transform: { x, y, rotation: 0, scaleX: 1, scaleY: 1, ... }
 *    - Velocity: { vx: 0, vy: 0 }
 *    - Collider: None
 *    - Gameplay: Player (twin-stick), Aim (aimX, aimY, isFiring), Health (1)
 *
 * Conclusion:
 * `Transform` and `Velocity` share identical structural definitions across all games.
 * In contrast, `Collider` / `Collider2D` (Circle vs AABB vs Box), inputs, and gameplay
 * components vary significantly by game mechanics and must remain defined locally in each game's blueprints.
 */

/**
 * Creates a standard Transform component object initialized with default spatial properties.
 *
 * @deprecated Use `EntityBuilder.fromEntity(...).withTransform(...)` or `ArcadeEntityBuilder.fromEntity(...).withTransform(...)` instead.
 * @param x - Initial X position in world space. Defaults to 0.
 * @param y - Initial Y position in world space. Defaults to 0.
 * @param options - Optional rotation (radians) and scale factors.
 * @returns Fully populated `TransformComponent`.
 * @public
 */
export function createStandardTransform(
  x = 0,
  y = 0,
  options: { rotation?: number; scaleX?: number; scaleY?: number } = {}
): TransformComponent {
  const rotation = options.rotation ?? 0;
  const scaleX = options.scaleX ?? 1;
  const scaleY = options.scaleY ?? 1;

  return {
    type: "Transform",
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    worldX: x,
    worldY: y,
    worldRotation: rotation,
    worldScaleX: scaleX,
    worldScaleY: scaleY,
    dirty: false
  };
}

/**
 * Creates a standard Velocity component object initialized with default or given 2D velocity vectors.
 *
 * @deprecated Use `EntityBuilder.fromEntity(...).withVelocity(...)` or `ArcadeEntityBuilder.fromEntity(...).withVelocity(...)` instead.
 * @param vx - Linear velocity along X axis. Defaults to 0.
 * @param vy - Linear velocity along Y axis. Defaults to 0.
 * @param angularVelocity - Angular velocity in radians per second. Defaults to 0.
 * @returns Fully populated `VelocityComponent`.
 * @public
 */
export function createStandardVelocity(
  vx = 0,
  vy = 0,
  angularVelocity = 0
): VelocityComponent {
  return {
    type: "Velocity",
    vx,
    vy,
    angularVelocity
  };
}

/**
 * Common configuration properties for platformer/runner physics.
 * @public
 */
export interface CommonPlatformerConfig {
  PLAYER_ACCEL: number;
  PLAYER_SPEED: number;
  PLAYER_DECEL: number;
  PLAYER_AIR_ACCEL: number;
  PLAYER_AIR_DECEL: number;
  PLAYER_JUMP_VEL: number;
  PLAYER_MIN_JUMP_VEL: number;
  RISE_GRAVITY: number;
  FALL_GRAVITY: number;
  APEX_THRESHOLD?: number;
  APEX_GRAVITY_MULTIPLIER?: number;
  COYOTE_TIME_MAX?: number;
  JUMP_BUFFER_MAX?: number;
  TILE_SIZE?: number;
  [key: string]: unknown;
}

/**
 * Constructs a PlatformerMovementConfig component object from a game configuration object.
 *
 * @param config - Game configuration containing platformer speed parameters.
 * @returns PlatformerMovementConfig component definition object.
 * @public
 */
export function createPlatformerMovementConfig(config: {
  PLAYER_ACCEL: number;
  PLAYER_SPEED: number;
  PLAYER_DECEL: number;
  PLAYER_AIR_ACCEL: number;
  PLAYER_AIR_DECEL: number;
}) {
  return {
    type: "PlatformerMovementConfig" as const,
    acceleration: config.PLAYER_ACCEL,
    maxSpeed: config.PLAYER_SPEED,
    deceleration: config.PLAYER_DECEL,
    airAcceleration: config.PLAYER_AIR_ACCEL,
    airDeceleration: config.PLAYER_AIR_DECEL
  };
}

/**
 * Attaches common platformer movement, gravity, and ground-state components to a player entity.
 *
 * @param world - Simulation world.
 * @param entity - Entity ID.
 * @param config - Platformer physics configuration.
 * @public
 */
export function setupPlatformerMovementComponents(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  config: CommonPlatformerConfig
): void {
  world.addComponent(entity, createPlatformerMovementConfig(config));
  world.addComponent(entity, {
    type: "PlatformerGravityConfig",
    riseGravity: config.RISE_GRAVITY,
    fallGravity: config.FALL_GRAVITY,
    jumpVelocity: config.PLAYER_JUMP_VEL,
    minJumpVelocity: config.PLAYER_MIN_JUMP_VEL,
    ...(config.APEX_THRESHOLD !== undefined ? { apexThreshold: config.APEX_THRESHOLD } : {}),
    ...(config.APEX_GRAVITY_MULTIPLIER !== undefined ? { apexGravityMultiplier: config.APEX_GRAVITY_MULTIPLIER } : {})
  });
  world.addComponent(entity, {
    type: "PlatformerGroundState",
    isGrounded: false,
    iceMultiplier: 1.0
  });
  world.addComponent(entity, {
    type: "PhysicsContactState",
    contacts: [],
    isGrounded: false
  });

  // Opt the shared Platformer/Echo Runner player into the common locomotion
  // controller. Clone nested profile data so entities never share mutable state.
  const profile = LOCOMOTION_PROFILE_PRESETS.responsive;
  world.addComponent(entity, {
    type: "LocomotionProfile",
    ground: {
      ...profile.ground,
      maxSpeed: config.PLAYER_SPEED,
      acceleration: config.PLAYER_ACCEL,
      deceleration: config.PLAYER_DECEL
    },
    air: {
      ...profile.air,
      maxSpeed: config.PLAYER_SPEED,
      acceleration: config.PLAYER_AIR_ACCEL,
      deceleration: config.PLAYER_AIR_DECEL
    },
    momentum: { ...profile.momentum },
    ...(profile.slide ? { slide: { ...profile.slide } } : {})
  });

  const collider2D = world.getComponent(entity, "Collider2D") as
    { shape?: { type: string | number; halfHeight?: number } } | undefined;
  const collider = world.getComponent(entity, "Collider") as
    { shape?: { type: string | number; height?: number } } | undefined;
  const standingHeight = collider2D?.shape?.type === "aabb"
    ? (collider2D.shape.halfHeight ?? 0) * 2
    : collider?.shape?.type === ShapeType.Box
      ? (collider.shape.height ?? 0)
      : 0;

  if (standingHeight > 0 && profile.slide) {
    world.addComponent(entity, {
      type: "PlatformerPosture",
      current: "standing",
      desired: "standing",
      standingHeight,
      slidingHeight: Math.max(8, standingHeight * 0.6),
      slideElapsed: 0,
      slideMinimumDuration: profile.slide.minimumDuration,
      slideMaximumDuration: profile.slide.maximumDuration
    });
  }
}

/**
 * Configures an entity with tilemap rendering and data components.
 *
 * @param world - Target simulation world.
 * @param entity - Target entity ID.
 * @param tileSize - Width/height of each grid tile in pixels.
 * @param data - 2D tile layout index array.
 * @param tileDefinitions - Tile definitions metadata dictionary.
 * @public
 */
export function setupTilemapEntity(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  tileSize: number,
  data: number[][],
  tileDefinitions: Record<number, TileDefinition>
): void {
  EntityBuilder.fromEntity(world, entity)
    .withTransform({ x: 0, y: 0 })
    .withRender({ shape: "tilemap", size: tileSize, order: 0 });

  world.addComponent(entity, {
    type: "Tilemap",
    data,
    tileSize,
    tileDefinitions,
    physicsMaterials: Object.fromEntries(
      Object.entries(PHYSICS_MATERIAL_PRESETS).map(([id, material]) => [
        id,
        {
          ...material,
          ...(material.conveyorVelocity ? { conveyorVelocity: { ...material.conveyorVelocity } } : {})
        }
      ])
    )
  });
}

/**
 * Interface representing any blueprint registry capable of registering blueprints.
 * @public
 */
export interface RegistrableBlueprintRegistry {
  register(name: string, definition: unknown): void;
}

/**
 * Registers the standard 'tilemap' blueprint in the provided blueprint map.
 *
 * @param blueprints - Blueprint registry instance.
 * @param defaultConfig - Fallback config containing default TILE_SIZE.
 * @public
 */
export function registerPlatformerTilemapBlueprint(
  blueprints: RegistrableBlueprintRegistry,
  defaultConfig: { TILE_SIZE: number }
): void {
  blueprints.register("tilemap", {
    spawn: (world: World<CoreComponentRegistry>, entity: Entity, args: { data: number[][]; tileDefinitions: Record<number, TileDefinition> }) => {
      const config = world.getResource<{ TILE_SIZE: number }>("GameConfig") || defaultConfig;
      setupTilemapEntity(world, entity, config.TILE_SIZE, args.data, args.tileDefinitions);
    }
  });
}

/**
 * Internal helper establishing a 2D AABB trigger entity with transform and collision events.
 */
function setupTriggerEntity(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  x: number,
  y: number,
  halfSize: number,
  renderShape: string,
  renderSize: number
): void {
  ArcadeEntityBuilder.fromEntity(world, entity)
    .withTransform({ x, y })
    .withCollider2D({
      shape: { type: "aabb", halfWidth: halfSize, halfHeight: halfSize },
      isTrigger: true
    })
    .withCollisionEvents()
    .withRender({
      shape: renderShape,
      size: renderSize,
      order: 1
    });
}

/**
 * Helper to register power-up blueprints with trigger colliders in a blueprint registry.
 *
 * @param blueprints - Blueprint registry instance.
 * @param id - Blueprint ID name.
 * @param powerUpKind - Power-up kind identifier.
 * @param halfSize - Trigger collider AABB half size (defaults to 12).
 * @param renderShape - Render shape (defaults to "fragment").
 * @param renderSize - Render size (defaults to 18).
 * @public
 */
export function registerPowerUpTriggerBlueprint(
  blueprints: RegistrableBlueprintRegistry,
  id: string,
  powerUpKind: string,
  halfSize = 12,
  renderShape = "fragment",
  renderSize = 18
): void {
  blueprints.register(id, {
    spawn: (world: World<CoreComponentRegistry>, entity: Entity, args: { x: number; y: number }) => {
      setupTriggerEntity(world, entity, args.x, args.y, halfSize, renderShape, renderSize);
      world.addComponent(entity, {
        type: "PowerUp",
        kind: powerUpKind
      } as { type: string; [key: string]: unknown });
    }
  });
}

/**
 * Configuration options for creating a main 2D follow camera entity.
 * @public
 */
export interface Camera2DOptions {
  zoom?: number;
  lookAheadX?: number;
  lookAheadMaxSpeed?: number;
  smoothingX?: number;
  smoothingY?: number;
  verticalDeadzone?: number;
}

/**
 * Creates and initializes a main Camera2D entity tracking a target entity.
 *
 * @param world - Simulation world.
 * @param followEntity - Target entity to track.
 * @param options - Camera tuning options.
 * @returns Spawned camera entity ID.
 * @public
 */
export function createMainCamera2D(
  world: World<CoreComponentRegistry>,
  followEntity: Entity,
  options: Camera2DOptions = {}
): Entity {
  const cameraEntity = world.createEntity();
  world.addComponent(cameraEntity, {
    type: "Camera2D",
    zoom: options.zoom ?? 1.0,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    isMain: true,
    followEntity,
    lookAheadX: options.lookAheadX ?? 40,
    ...(options.lookAheadMaxSpeed !== undefined ? { lookAheadMaxSpeed: options.lookAheadMaxSpeed } : {}),
    smoothingX: options.smoothingX ?? 3.5,
    smoothingY: options.smoothingY ?? 3.5,
    verticalDeadzone: options.verticalDeadzone ?? 45
  });
  return cameraEntity;
}

/**
 * Creates a static main Camera2D entity at the origin (for fixed/pseudo-3D viewports).
 * @public
 */
export function createStaticMainCamera2D(
  world: World<CoreComponentRegistry>,
  zoom = 1
): Entity {
  const cameraEntity = world.createEntity();
  world.addComponent(cameraEntity, {
    type: "Camera2D",
    zoom,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    isMain: true,
  });
  return cameraEntity;
}

/**
 * Creates an origin-anchored Render entity for scene/HUD layer custom drawers.
 * @public
 */
export function createRenderLayerEntity(
  world: World<CoreComponentRegistry>,
  shape: string,
  order: number,
  ignoreCamera = false
): Entity {
  const entity = world.createEntity();
  world.addComponent(entity, createTransformComponent(0, 0));
  world.addComponent(entity, {
    type: "Render",
    shape,
    order,
    visible: true,
    opacity: 1,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    ...(ignoreCamera ? { ignoreCamera: true } : {}),
  });
  return entity;
}

/**
 * Registers standard presentation systems (Juice, ScreenShake, RenderUpdate) to the world.
 *
 * @param world - Target simulation world.
 * @public
 */
export function registerPresentationSystems<TReg extends CoreComponentRegistry = CoreComponentRegistry>(
  world: World<TReg>
): void {
  world.addSystem(new JuiceSystem<TReg>(), { phase: SystemPhase.Presentation });
  world.addSystem(new ScreenShakeSystem<TReg>(), { phase: SystemPhase.Presentation });
  world.addSystem(new RenderUpdateSystem<TReg>(), { phase: SystemPhase.Presentation });
}

/**
 * Creates a standard BoxShape collider configuration for paddle entities.
 *
 * @param width - Paddle width.
 * @param height - Paddle height.
 * @public
 */
export function createPaddleColliderConfig(width: number, height: number) {
  return {
    shape: { type: ShapeType.Box, width, height } as BoxShape,
    layer: CollisionLayers.PLAYER,
    mask: CollisionLayers.PROJECTILE
  };
}

/**
 * Shared tile definitions for platformer / runner games (EchoRunner, HitAndRun, Platformer).
 * @public
 */
export const COMMON_PLATFORMER_TILE_DEFINITIONS = {
  1: { solid: true, kind: "normal" as const, materialId: "normal" },
  2: { solid: true, kind: "ice" as const, materialId: "ice" },
  3: { solid: true, kind: "bounce" as const, bounce: 1.5, materialId: "normal" },
  4: { solid: true, kind: "spike" as const, materialId: "normal" },
  5: { solid: true, oneWay: true, kind: "normal" as const, materialId: "normal" },
  6: {
    solid: true,
    kind: "normal" as const,
    materialId: "normal",
    slope: {
      start: { x: 0, y: 40 },
      end: { x: 40, y: 0 },
      maxWalkableAngleDegrees: 45,
      snapDistance: 8
    }
  }
};

/**
 * Generates and instantiates a procedural platformer level plan, syncing world dimensions and player start point.
 *
 * @param world - Simulation world.
 * @param customLevelData - Optional custom level templates & grammar.
 * @param defaultLevelData - Fallback level templates & grammar data.
 * @param seed - Random seed.
 * @param config - Game config containing TILE_SIZE.
 * @param startPoint - Player spawn coordinate.
 * @param tileDefinitions - Tile definitions mapping (defaults to COMMON_PLATFORMER_TILE_DEFINITIONS).
 * @returns Generated LevelPlan object.
 * @public
 */
export function generateAndInstantiatePlatformerLevel(
  world: World<CoreComponentRegistry>,
  customLevelData: { templates?: unknown[]; grammar?: unknown[] } | undefined,
  defaultLevelData: { templates: unknown[]; grammar: unknown[] },
  seed: number,
  config: Record<string, unknown> & { TILE_SIZE: number; worldWidth?: number; worldHeight?: number },
  startPoint: { x: number; y: number },
  tileDefinitions: Record<number, TileDefinition> = COMMON_PLATFORMER_TILE_DEFINITIONS
) {
  const rawData = customLevelData ?? defaultLevelData;
  const levelPlan = SegmentGenerator.generatePlan(
    rawData.templates as SegmentTemplate[],
    rawData.grammar as string[],
    seed
  );

  syncLevelWorldDimensions(world, levelPlan, config);
  world.setResource("LevelPlan", levelPlan);
  world.setResource("PlayerStartPoint", startPoint);

  SegmentGenerator.instantiatePlan(world, levelPlan, config.TILE_SIZE, tileDefinitions);

  return levelPlan;
}

/**
 * Updates the 'GameConfig' resource in the world with total level dimensions calculated from a LevelPlan.
 *
 * @param world - Target simulation world.
 * @param levelPlan - Generated level plan containing total tile dimensions.
 * @param defaultConfig - Fallback config object.
 * @public
 */
interface LevelWorldConfig {
  TILE_SIZE: number;
  worldWidth?: number;
  worldHeight?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  aspectRatioPolicy?: "contain" | "cover" | "stretch";
}

export function syncLevelWorldDimensions<TConfig extends LevelWorldConfig>(
  world: World<CoreComponentRegistry>,
  levelPlan: { totalWidth: number; totalHeight: number },
  defaultConfig: TConfig
): void {
  const config = world.getResource<TConfig>("GameConfig") ?? defaultConfig;
  const worldWidth = levelPlan.totalWidth * config.TILE_SIZE;
  const worldHeight = levelPlan.totalHeight * config.TILE_SIZE;
  const { viewportWidth, viewportHeight } = resolveViewportDimensions(
    {
      viewportWidth: config.viewportWidth ?? config.worldWidth,
      viewportHeight: config.viewportHeight ?? config.worldHeight,
    },
    world.getResource<{ width?: number; height?: number }>("ScreenConfig")
  );

  world.setResource("GameConfig", {
    ...config,
    viewportWidth,
    viewportHeight,
    aspectRatioPolicy: config.aspectRatioPolicy ?? "contain",
    worldWidth,
    worldHeight
  });
}

/**
 * Collectible categories supported by shared platformer blueprints.
 * @public
 */
export type CollectibleKind = "fragment" | "core" | "coin";

/**
 * Configuration options for registering a collectible trigger blueprint.
 * @public
 */
export interface CollectibleBlueprintOptions {
  readonly id: string;
  readonly kind: CollectibleKind;
  readonly value: number;
  readonly size: number;
  readonly halfSize: number;
  readonly shape: "fragment" | "core";
  readonly persistent?: boolean;
  readonly collectOnce?: boolean;
}

/**
 * Helper to register collectible blueprints with trigger colliders in a blueprint registry.
 *
 * @param blueprints - Blueprint registry instance.
 * @param options - Collectible blueprint options configuration object.
 * @public
 */
export function registerCollectibleTriggerBlueprint(
  blueprints: RegistrableBlueprintRegistry,
  options: CollectibleBlueprintOptions
): void {
  const {
    id,
    kind,
    value,
    size,
    halfSize,
    shape,
    persistent = false,
    collectOnce = false
  } = options;

  blueprints.register(id, {
    spawn: (world: World<CoreComponentRegistry>, entity: Entity, args: { x: number; y: number; id: string }) => {
      setupTriggerEntity(world, entity, args.x, args.y, halfSize, shape, size);

      world.addComponent(entity, {
        type: "Collectible",
        kind,
        value,
        persistent,
        collectOnce,
        id: args.id
      });
    }
  });
}

/**
 * Registers standard platformer collectibles (collectible_fragment and collectible_core) on a blueprint registry.
 * @param blueprints - Target blueprint registry.
 * @public
 */
export function registerStandardPlatformerCollectibles(
  blueprints: RegistrableBlueprintRegistry
): void {
  registerCollectibleTriggerBlueprint(blueprints, {
    id: "collectible_fragment",
    kind: "fragment",
    value: 10,
    size: 16,
    halfSize: 10,
    shape: "fragment",
    persistent: false,
    collectOnce: false
  });

  registerCollectibleTriggerBlueprint(blueprints, {
    id: "collectible_core",
    kind: "core",
    value: 100,
    size: 24,
    halfSize: 12,
    shape: "core",
    persistent: true,
    collectOnce: true
  });
}
