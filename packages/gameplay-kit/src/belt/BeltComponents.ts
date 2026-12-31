import type { Component, CoreComponentRegistry, Entity, EventRegistry } from "@arcadekernel/core";

/**
 * Standard component registry slice used by 2.5D belt-scroller systems.
 * @public
 */
export interface BeltComponentRegistry extends CoreComponentRegistry {
  BeltBody: BeltBodyComponent;
  BeltActorState: BeltActorStateComponent;
  BeltEnemyAI: BeltEnemyAIComponent;
  BeltSectionEnemy: BeltSectionEnemyComponent;
  BeltThrownProjectile: BeltThrownProjectileComponent;
}

/**
 * Standard event registry slice emitted by 2.5D belt-scroller systems.
 * @public
 */
export interface BeltEventRegistry extends EventRegistry {
  "belt:zone_locked": { zoneId: string; zoneIndex: number };
  "belt:wave_spawned": { zoneId: string; waveIndex: number };
  "belt:zone_cleared": { zoneId: string; allCleared: boolean };
  "belt:combat_hit": {
    attacker: Entity;
    defender: Entity;
    damage: number;
    knockdown: boolean;
    remainingHp: number;
  };
  "belt:boss_phase_changed": { entity: Entity; phase: number; hpRatio: number };
}

/** Resource key for {@link BeltPhysicsConfig}. @public */
export const BELT_PHYSICS_CONFIG_RESOURCE = "BeltPhysicsConfig";
/** Resource key for {@link BeltCameraConfig}. @public */
export const BELT_CAMERA_CONFIG_RESOURCE = "BeltCameraConfig";
/** Resource key for {@link BeltCameraState}. @public */
export const BELT_CAMERA_STATE_RESOURCE = "BeltCameraState";
/** Resource key for {@link BeltZoneDefinition} array. @public */
export const BELT_ZONES_RESOURCE = "BeltZones";
/** Resource key for {@link BeltZoneDirectorState}. @public */
export const BELT_ZONE_STATE_RESOURCE = "BeltZoneState";
/** Resource key for {@link BeltSpawnCallback}. @public */
export const BELT_SPAWN_CALLBACK_RESOURCE = "BeltSpawnCallback";

/**
 * Physical dimensions, depth corridor, and bounce properties for a 2.5D belt-scroller entity.
 * @public
 */
export interface BeltBodyComponent extends Component {
  type: "BeltBody";
  /** Minimum ground-plane Z coordinate (mapped to `Transform.y`). */
  zMin: number;
  /** Maximum ground-plane Z coordinate (mapped to `Transform.y`). */
  zMax: number;
  /** Relative mass used by {@link SoftSeparationSystem}. */
  weight: number;
  /** Horizontal separation/collision radius. */
  radiusX: number;
  /** Ground-depth separation radius. */
  radiusZ: number;
  /** Exponential ground damping rate (1/s). */
  groundFriction: number;
  /** Vertical gravity acceleration along elevation axis (px/s^2). */
  gravity: number;
  /** Bounce restitution `[0, 1]` when hitting `z <= 0` while airborne. */
  bounceRestitution: number;
  /** Facing direction (`1` = right, `-1` = left). */
  facing: -1 | 1;
  /** Whether horizontal position clamps to active camera corridor bounds. */
  corridorClamp: boolean;
}

/**
 * Action state machine and combo/grapple counters for belt-scroller actors.
 * @public
 */
export type BeltActionKind =
  | "idle"
  | "move"
  | "attack"
  | "telegraph"
  | "recovery"
  | "hitstun"
  | "knockdown"
  | "getup"
  | "grab"
  | "grabbed"
  | "thrown"
  | "dead";

/**
 * Component tracking an actor's belt-scroller action, combo window, and grapple link.
 * @public
 */
export interface BeltActorStateComponent extends Component {
  type: "BeltActorState";
  action: BeltActionKind;
  timer: number;
  duration: number;
  comboStep: number;
  comboWindow: number;
  hitApplied: boolean;
  bufferedAttack: boolean;
  grabTarget?: Entity;
  grabbedBy?: Entity;
  grabStrikes: number;
  attackId?: string;
  team: "player" | "enemy" | "ally";
}

/**
 * Tags an entity spawned by a belt-scroller zone wave.
 * Extends the canonical `BeltSectionEnemy` shape in `CoreComponentRegistry`.
 * @public
 */
export interface BeltSectionEnemyComponent extends Component {
  type: "BeltSectionEnemy";
  sectionIndex: number;
  zoneId: string;
  waveIndex: number;
}

/**
 * Marks a thrown actor acting as a bowling projectile against other enemies.
 * @public
 */
export interface BeltThrownProjectileComponent extends Component {
  type: "BeltThrownProjectile";
  thrower: Entity;
  damage: number;
  knockdown: boolean;
  hitEntities: Entity[];
}

/**
 * AI role and phase/telegraph parameters for belt-scroller enemies and allies.
 * @public
 */
export interface BeltEnemyAIComponent extends Component {
  type: "BeltEnemyAI";
  role: "grunt" | "flanker" | "ranged" | "boss" | "ally";
  flankSide: -1 | 1;
  preferredRangeX: number;
  preferredRangeZ: number;
  moveSpeedX: number;
  moveSpeedZ: number;
  telegraphDuration: number;
  attackDuration: number;
  recoveryDuration: number;
  cooldownTimer: number;
  phase: number;
  phaseThresholds: number[];
  attackDamage: number;
  attackKnockdown: boolean;
}

/**
 * Global tuning parameters for {@link BeltPhysics25DSystem}.
 * @public
 */
export interface BeltPhysicsConfig {
  /** Multiplier converting elevation `z` (world units up) to `VisualOffset.offsetY` (`-z * yElevationScale`). */
  readonly yElevationScale: number;
  /** Default vertical gravity if entity doesn't override. */
  readonly defaultGravity: number;
  /** Minimum bounce impact speed required to trigger a bounce. */
  readonly minBounceVelocity: number;
}

/** @public */
export const DEFAULT_BELT_PHYSICS_CONFIG: BeltPhysicsConfig = {
  yElevationScale: 1.0,
  defaultGravity: 980,
  minBounceVelocity: 85,
};

/**
 * Specification for a single melee swing in a combo chain or enemy attack.
 * @public
 */
export interface BeltWeaponAttackSpec {
  readonly id: string;
  readonly duration: number;
  /** Normalized progress `[0, 1]` at which the active hit check fires once. */
  readonly impactProgress: number;
  readonly damage: number;
  readonly hitstun: number;
  readonly knockbackX: number;
  readonly knockbackZUp: number;
  readonly reachX: number;
  readonly reachZ: number;
  readonly reachY: number;
  readonly knockdown?: boolean;
  readonly hitstopMs?: number;
  readonly invulnSeconds?: number;
}

/**
 * Combo chain + grapple parameters stored as a resource (`BeltMeleeComboProfile`) or config.
 * @public
 */
export interface BeltMeleeComboProfile {
  readonly chain: readonly BeltWeaponAttackSpec[];
  readonly comboWindowSeconds: number;
  readonly grabRangeX: number;
  readonly grabRangeZ: number;
  readonly maxGrabStrikes: number;
  readonly grabStrikeDamage: number;
  readonly throwSpeedX: number;
  readonly throwSpeedUp: number;
  readonly throwDamage: number;
}

/** @public */
export const DEFAULT_BELT_COMBO_PROFILE: BeltMeleeComboProfile = {
  chain: [
    {
      id: "jab1",
      duration: 0.22,
      impactProgress: 0.45,
      damage: 12,
      hitstun: 0.24,
      knockbackX: 55,
      knockbackZUp: 0,
      reachX: 56,
      reachZ: 22,
      reachY: 48,
      hitstopMs: 35,
    },
    {
      id: "jab2",
      duration: 0.24,
      impactProgress: 0.45,
      damage: 16,
      hitstun: 0.28,
      knockbackX: 70,
      knockbackZUp: 0,
      reachX: 60,
      reachZ: 24,
      reachY: 48,
      hitstopMs: 45,
    },
    {
      id: "finisher",
      duration: 0.34,
      impactProgress: 0.5,
      damage: 28,
      hitstun: 0.45,
      knockbackX: 190,
      knockbackZUp: 240,
      reachX: 70,
      reachZ: 28,
      reachY: 56,
      knockdown: true,
      hitstopMs: 75,
    },
  ],
  comboWindowSeconds: 0.42,
  grabRangeX: 34,
  grabRangeZ: 18,
  maxGrabStrikes: 3,
  grabStrikeDamage: 10,
  throwSpeedX: 340,
  throwSpeedUp: 180,
  throwDamage: 30,
};

/**
 * Camera configuration for {@link BeltCameraSystem}.
 * @public
 */
export interface BeltCameraConfig {
  readonly viewportWidth: number;
  readonly worldMinX: number;
  readonly worldMaxX: number;
  readonly followSpeed: number;
  readonly lookAheadX: number;
  readonly forwardOnly: boolean;
}

/** @public */
export const DEFAULT_BELT_CAMERA_CONFIG: BeltCameraConfig = {
  viewportWidth: 800,
  worldMinX: 0,
  worldMaxX: 3200,
  followSpeed: 8,
  lookAheadX: 40,
  forwardOnly: true,
};

/**
 * Live belt-scroller camera state stored in {@link BELT_CAMERA_STATE_RESOURCE}.
 * @public
 */
export interface BeltCameraState {
  cameraX: number;
  minAllowedX: number;
  maxAllowedX: number;
  locked: boolean;
  lockMinX: number;
  lockMaxX: number;
}

/**
 * Wave entry spawned inside a {@link BeltZoneDefinition}.
 * @public
 */
export interface BeltWaveSpawnEntry {
  readonly archetype: string;
  readonly x: number;
  readonly z: number;
  readonly count?: number;
  readonly role?: BeltEnemyAIComponent["role"];
}

/**
 * Sequential wave inside a belt-scroller zone.
 * @public
 */
export interface BeltWaveDefinition {
  readonly spawns: readonly BeltWaveSpawnEntry[];
}

/**
 * Zone definition driving horizontal camera lock and wave progression.
 * @public
 */
export interface BeltZoneDefinition {
  readonly id: string;
  readonly triggerX: number;
  readonly lockMinX: number;
  readonly lockMaxX: number;
  readonly waves: readonly BeltWaveDefinition[];
}

/**
 * Persistent director progress stored in {@link BELT_ZONE_STATE_RESOURCE}.
 * @public
 */
export interface BeltZoneDirectorState {
  nextZoneIndex: number;
  activeZoneId: string | null;
  activeZoneIndex: number;
  waveIndex: number;
  spawnedInActiveWave: boolean;
  clearedZoneIds: string[];
  goArrowActive: boolean;
}

/**
 * Spawn callback invoked by {@link BeltZoneDirectorSystem} to materialize zone enemies.
 * @public
 */
export type BeltSpawnCallback = (
  world: unknown,
  entry: BeltWaveSpawnEntry,
  zoneId: string,
  waveIndex: number,
  spawnOrdinal: number
) => Entity | undefined;

/** Creates a {@link BeltBodyComponent} with sensible 2.5D defaults. @public */
export function createBeltBodyComponent(
  overrides: Partial<Omit<BeltBodyComponent, "type">> = {}
): BeltBodyComponent {
  return {
    type: "BeltBody",
    zMin: overrides.zMin ?? 280,
    zMax: overrides.zMax ?? 520,
    weight: overrides.weight ?? 1.0,
    radiusX: overrides.radiusX ?? 20,
    radiusZ: overrides.radiusZ ?? 12,
    groundFriction: overrides.groundFriction ?? 10,
    gravity: overrides.gravity ?? 980,
    bounceRestitution: overrides.bounceRestitution ?? 0.35,
    facing: overrides.facing ?? 1,
    corridorClamp: overrides.corridorClamp ?? true,
  };
}

/** Creates a {@link BeltActorStateComponent} with sensible defaults. @public */
export function createBeltActorStateComponent(
  team: BeltActorStateComponent["team"] = "player",
  overrides: Partial<Omit<BeltActorStateComponent, "type" | "team">> = {}
): BeltActorStateComponent {
  return {
    type: "BeltActorState",
    action: overrides.action ?? "idle",
    timer: overrides.timer ?? 0,
    duration: overrides.duration ?? 0,
    comboStep: overrides.comboStep ?? 0,
    comboWindow: overrides.comboWindow ?? 0,
    hitApplied: overrides.hitApplied ?? false,
    bufferedAttack: overrides.bufferedAttack ?? false,
    grabTarget: overrides.grabTarget,
    grabbedBy: overrides.grabbedBy,
    grabStrikes: overrides.grabStrikes ?? 0,
    attackId: overrides.attackId,
    team,
  };
}

/** Creates a {@link BeltEnemyAIComponent} with sensible defaults. @public */
export function createBeltEnemyAIComponent(
  overrides: Partial<Omit<BeltEnemyAIComponent, "type">> = {}
): BeltEnemyAIComponent {
  return {
    type: "BeltEnemyAI",
    role: overrides.role ?? "flanker",
    flankSide: overrides.flankSide ?? 1,
    preferredRangeX: overrides.preferredRangeX ?? 48,
    preferredRangeZ: overrides.preferredRangeZ ?? 14,
    moveSpeedX: overrides.moveSpeedX ?? 120,
    moveSpeedZ: overrides.moveSpeedZ ?? 80,
    telegraphDuration: overrides.telegraphDuration ?? 0.35,
    attackDuration: overrides.attackDuration ?? 0.3,
    recoveryDuration: overrides.recoveryDuration ?? 0.5,
    cooldownTimer: overrides.cooldownTimer ?? 0,
    phase: overrides.phase ?? 0,
    phaseThresholds: overrides.phaseThresholds ?? [],
    attackDamage: overrides.attackDamage ?? 10,
    attackKnockdown: overrides.attackKnockdown ?? false,
  };
}
