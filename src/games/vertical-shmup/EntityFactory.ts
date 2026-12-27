import { World, Entity, EntityBuilder, ShapeType, CircleShape, BoundaryComponent, createDeferredEntity, createTransformComponent } from "@arcadekernel/core";
import { CollisionLayers } from "@arcadekernel/gameplay-kit";
import { BulletPatternComponent, ShmupComponentRegistry, ShmupEnemyArchetype, ShmupEnemyComponent } from "./types/ShmupTypes";
import type { BossPhase } from "./boss/bossPhase";
import { ShmupConfig } from "./types/ShmupConfigSchema";
import { PlayerBulletPool, EnemyBulletPool } from "./EntityPool";
import { getGameplayColor } from "../../theme/GameplayColorMap";
import { SHMUP_COLOR_TOKENS } from "./rendering/ShmupColorTokens";
import { computeBossHp } from "./boss/bossMath";
import { createBossPatternConfig } from "./boss/bossPatterns";
import type { BulletPatternConfig } from "../shared/BulletPatternSystem";
import {
  applyPowerLoss,
  applyPowerPickup,
  grantLives,
  optionOrbitOffset,
  DEFAULT_PLAYER_MAX_LIVES,
  DEFAULT_PLAYER_START_LIVES,
  type PowerLossResult,
  type PowerPickupResult,
  type ShmupPowerThresholds
} from "./player/powerMath";

function powerThresholdsFromConfig(c: ShmupConfig | undefined): ShmupPowerThresholds {
  return {
    level2: c?.POWER_THRESHOLD_L2 ?? 8,
    level3: c?.POWER_THRESHOLD_L3 ?? 24,
    level4: c?.POWER_THRESHOLD_L4 ?? 38
  };
}

/**
 * ECS seam for power pickups (ST-092A): mutates the player's ShmupPower
 * component and converts overflow beyond the L4 cap into ShmupGameState.score
 * (scoring v2 itself is ST-096A). Returns the pure result for callers/tests.
 */
export function grantPlayerPower(
  world: World<ShmupComponentRegistry>,
  player: Entity,
  amount: number
): PowerPickupResult | undefined {
  const power = world.getComponent(player, "ShmupPower");
  if (!power) return undefined;
  const config = world.getResource<ShmupConfig>("GameConfig");
  const result = applyPowerPickup(power.powerCount, amount, {
    thresholds: powerThresholdsFromConfig(config),
    overflowScorePerPoint: config?.POWER_OVERFLOW_SCORE
  });
  world.mutateComponent(player, "ShmupPower", (p) => {
    p.powerCount = result.powerCount;
    p.level = result.level;
  });
  if (result.overflowScore > 0 && world.getSingleton("ShmupGameState")) {
    world.mutateSingleton("ShmupGameState", (s) => {
      s.score += result.overflowScore;
    });
  }
  return result;
}

/**
 * ECS seam for the miss power-loss level transition (ST-092A; full miss
 * pipeline is ST-097A). Floors at L2 via `applyPowerLoss`.
 */
export function applyPlayerPowerLoss(
  world: World<ShmupComponentRegistry>,
  player: Entity
): PowerLossResult | undefined {
  const power = world.getComponent(player, "ShmupPower");
  if (!power) return undefined;
  const config = world.getResource<ShmupConfig>("GameConfig");
  const result = applyPowerLoss(power.powerCount, powerThresholdsFromConfig(config));
  world.mutateComponent(player, "ShmupPower", (p) => {
    p.powerCount = result.powerCount;
    p.level = result.level;
  });
  return result;
}

function nextGameplayRandom(world: World<ShmupComponentRegistry>): number {
  const random = world.gameplayRandom;
  const wasLocked = random.isLocked();
  if (wasLocked) random.unlock();
  try {
    return random.next();
  } finally {
    if (wasLocked) random.lock();
  }
}

export function createPlayer(world: World<ShmupComponentRegistry>, x: number, y: number): Entity {
  const c = world.getResource<ShmupConfig>("GameConfig")!;
  const e = world.createEntity();
  EntityBuilder.fromEntity(world, e)
    .withTransform({ x, y })
    .withVelocity()
    .withRender({ shape: "shmup_player", size: c.PLAYER_SIZE, color: SHMUP_COLOR_TOKENS.player.primary, order: 5 })
    .withCollider({ shape: { type: ShapeType.Circle, radius: c.PLAYER_COLLIDER_RADIUS } as CircleShape, layer: CollisionLayers.PLAYER, mask: CollisionLayers.ENEMY })
    .withCollisionEvents();
  world.addComponent(e, { type: "ShmupPlayer" });
  world.addComponent(e, { type: "ShmupPower", powerCount: 0, level: 1, focused: false, hitboxVisible: false });
  if (world.getResource("ShmupSumiEPlayerSpriteReady") === true) {
    world.addComponent(e, {
      type: "Sprite",
      assetKey: "shmup_sumi_e_player",
      anchor: { x: 0.5, y: 0.5 }
    } as never);
  }
  world.addComponent(e, { type: "Input", axes: {}, actions: [], shootCooldownRemaining: 0 });
  const startLives = grantLives(
    0,
    c.PLAYER_START_LIVES ?? DEFAULT_PLAYER_START_LIVES,
    c.PLAYER_MAX_LIVES ?? DEFAULT_PLAYER_MAX_LIVES
  );
  world.addComponent(e, {
    type: "Health",
    current: startLives,
    max: c.PLAYER_MAX_LIVES ?? DEFAULT_PLAYER_MAX_LIVES,
    invulnerableRemaining: 0
  });
  world.addComponent(e, { type: "Faction", faction: "player", value: "player" });
  world.addComponent(e, {
    type: "Combo",
    combo: 0,
    multiplier: 1,
    timerRemaining: 0,
    timerDuration: 2.5
  });
  world.addComponent(e, {
    type: "Boundary",
    minX: c.PLAYER_SIZE,
    maxX: c.WORLD_WIDTH - c.PLAYER_SIZE,
    minY: c.PLAYER_SIZE,
    maxY: c.WORLD_HEIGHT - c.PLAYER_SIZE,
    width: c.WORLD_WIDTH,
    height: c.WORLD_HEIGHT,
    mode: "bounce",
    bounceX: false,
    bounceY: false,
    clampX: true,
    clampY: true
  } as BoundaryComponent);
  world.addComponent(e, { type: "LocalPlayer" });
  return e;
}

/**
 * Spawns the player's 2 Type-A options (ST-092A). Options orbit the player via
 * tick counters stored on their ShmupOption component and fire from
 * ShmupOptionSystem. They intentionally carry no Health/Collider/Damage, so
 * enemy contact and graze can never damage them. Called from the scene spawn
 * path; ST-097A reuses these entities across the miss/respawn flow.
 */
export function createPlayerOptions(
  world: World<ShmupComponentRegistry>,
  player: Entity,
  x: number,
  y: number
): Entity[] {
  const c = world.getResource<ShmupConfig>("GameConfig");
  const orbitRadius = c?.OPTION_ORBIT_RADIUS ?? 44;
  const anglePerTick = c?.OPTION_ORBIT_ANGLE_PER_TICK ?? Math.PI / 60;
  const options: Entity[] = [];
  for (let index = 0; index < 2; index += 1) {
    const offset = optionOrbitOffset(0, index, orbitRadius, anglePerTick);
    const e = world.createEntity();
    EntityBuilder.fromEntity(world, e)
      .withTransform({ x: x + offset.x, y: y + offset.y })
      .withVelocity()
      .withRender({
        shape: "shmup_option",
        size: c?.OPTION_SIZE ?? 14,
        color: SHMUP_COLOR_TOKENS.player.primary,
        order: 6
      });
    world.addComponent(e, {
      type: "ShmupOption",
      owner: player,
      index,
      tick: 0,
      cooldownTicksRemaining: 0
    });
    world.addComponent(e, { type: "Faction", faction: "player", value: "player" });
    options.push(e);
  }
  return options;
}

export interface CreateEnemyOptions {
  /** Deterministic spawn id owning this enemy's pattern stream (ST-093A/AC-04). */
  spawnId?: number;
  /** Authored power carrier: drops one +1P pickup on death (ST-093A). */
  isCarrier?: boolean;
  /** Per-enemy derived initial pattern cooldown; skips the shared gameplayRandom draw when set. */
  patternCooldown?: number;
  /** Per-enemy derived pattern seed stored on the BulletPattern component. */
  patternSeed?: number;
  /** Boss health override within the authored range (Stage 1 mid-boss: 300-400). */
  bossHp?: number;
  /** Boss pattern-count cap (Stage 1 mid-boss: 2 patterns). */
  bossMaxPhase?: BossPhase;
}

export function createEnemy(world: World<ShmupComponentRegistry>, x: number, y: number, kind: "straight"|"sine"|"arc"|"armored"|"boss"|"spinner"|"kamikaze"|"turret" = "straight", wave: number = 1, archetype: ShmupEnemyArchetype = "scout", options?: CreateEnemyOptions): Entity {
  const c = world.getResource<ShmupConfig>("GameConfig")!;
  const isBoss = kind === "boss";
  const isArmored = kind === "armored";

  const speedFactor = isBoss ? 0.4 : isArmored ? 0.7 : kind === "kamikaze" ? 1.8 : kind === "turret" ? 0.35 : 1;
  const enemySpeed = c.ENEMY_SPEED * speedFactor * Math.min(2.0, 1 + (wave - 1) * 0.08);
  const flightDistance = c.WORLD_HEIGHT + c.OFFSCREEN_MARGIN * 2;
  const pathDuration = flightDistance / Math.max(1, enemySpeed);

  const { entity: e, add } = createDeferredEntity(world);

  const waveMult = 1 + (wave - 1) * 0.15;
  const baseBulletSpeed = c.ENEMY_BULLET_SPEED ?? 280;
  const patternConfigs: Record<string, BulletPatternConfig> = {
    straight: { kind: "aimed", bulletCount: 1, speed: baseBulletSpeed * Math.min(1.5, waveMult), ratePerSec: 0.8 * waveMult },
    sine: { kind: "spread", bulletCount: 3, speed: baseBulletSpeed * 0.9 * Math.min(1.5, waveMult), ratePerSec: 0.6 * waveMult, arcDegrees: 45 },
    arc: { kind: "ring", bulletCount: 6, speed: baseBulletSpeed * 0.8 * Math.min(1.5, waveMult), ratePerSec: 0.4 * waveMult },
    armored: { kind: "spread", bulletCount: 5, speed: baseBulletSpeed * 0.85 * Math.min(1.5, waveMult), ratePerSec: 0.5 * waveMult, arcDegrees: 60 },
    // ST-093A didactic roles (§2): spinner owns a rotating spiral volley, kamikaze
    // trades fire rate for dive speed, turret is a slow spread emplacement.
    spinner: { kind: "spiral", bulletCount: 6, speed: baseBulletSpeed * 0.8 * Math.min(1.5, waveMult), ratePerSec: 0.5 * waveMult, spinPerShot: Math.PI / 6 },
    kamikaze: { kind: "aimed", bulletCount: 1, speed: baseBulletSpeed * Math.min(1.5, waveMult), ratePerSec: 0.3 * waveMult },
    turret: { kind: "spread", bulletCount: 3, speed: baseBulletSpeed * 0.9 * Math.min(1.5, waveMult), ratePerSec: 0.4 * waveMult, arcDegrees: 30 }
  };
  // The boss owns a per-phase pattern; phase 1 is its opening ring attack.
  const patternConfig = isBoss
    ? createBossPatternConfig(1, baseBulletSpeed, wave)
    : (patternConfigs[kind] ?? patternConfigs.straight);
  const pathKind = kind === "armored" || kind === "spinner" ? "sine" : kind === "boss" ? "hover" : kind === "arc" ? "arc" : kind === "sine" ? "sine" : "straight";

  const entitySize = isBoss ? 85 : isArmored ? Math.floor(c.ENEMY_SIZE * 1.4) : c.ENEMY_SIZE;
  const colliderRadius = isBoss ? 42 : isArmored ? 22 : c.ENEMY_COLLIDER_RADIUS;

  add(createTransformComponent(x, y));
  add({
    type: "Velocity",
    vx: 0,
    vy: isBoss ? 0 : enemySpeed,
    angularVelocity: 0
  });
  add({
    type: "Render",
    visible: true,
    opacity: 1,
    order: 4,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    muzzleFlashFrames: 0,
    shape: "shmup_enemy",
    size: entitySize,
    color: isBoss ? SHMUP_COLOR_TOKENS.enemy.accent : SHMUP_COLOR_TOKENS.enemy.primary
  });
  add({
    type: "Collider",
    shape: { type: ShapeType.Circle, radius: colliderRadius } as CircleShape,
    layer: CollisionLayers.ENEMY,
    mask: CollisionLayers.PLAYER | CollisionLayers.PROJECTILE,
    enabled: true,
    isTrigger: false
  });
  add({
    type: "CollisionEvents",
    collisions: [],
    activeTriggers: [],
    triggersEntered: [],
    triggersExited: []
  });
  const scaledScore = Math.floor(c.ENEMY_SCORE * (1 + (wave - 1) * 0.2));
  const scaledHp = c.ENEMY_HP + Math.floor((wave - 1) / 3);
  // Bosses own their health curve: never reuse the trash-mob formula.
  const bossHp = computeBossHp(wave, {
    base: c.BOSS_HP_BASE,
    scalingStartWave: c.BOSS_HP_SCALING_START_WAVE,
    perExtraWave: c.BOSS_HP_PER_EXTRA_WAVE
  });
  const maxHp = isBoss ? (options?.bossHp ?? bossHp) : scaledHp;
  const enemyComponent: ShmupEnemyComponent = { type: "ShmupEnemy", score: scaledScore, archetype: isBoss ? "boss" : archetype };
  if (options?.spawnId !== undefined) enemyComponent.spawnId = options.spawnId;
  if (options?.isCarrier === true) enemyComponent.isCarrier = true;
  add(enemyComponent);
  add({ type: "Health", current: maxHp, max: maxHp });
  if (isBoss) {
    add(options?.bossMaxPhase !== undefined
      ? {
          type: "BossPhase",
          phase: 1,
          maxPhase: options.bossMaxPhase,
          phaseTick: 0,
          bossTick: 0,
          phaseMissed: false,
          phaseBombed: false,
          trackedPhase: 1
        }
      : {
          type: "BossPhase",
          phase: 1,
          phaseTick: 0,
          bossTick: 0,
          phaseMissed: false,
          phaseBombed: false,
          trackedPhase: 1
        });
  }
  add({ type: "Faction", faction: "enemy", value: "enemy" });
  add({
    type: "Damage",
    amount: 1,
    category: "shmup_body",
    friendlyFire: false,
    consumption: "none"
  });
  if (isBoss) {
    add({
      type: "EnemyPath",
      kind: "hover",
      elapsed: 0,
      duration: c.BOSS_HOVER_ENTRY_DURATION,
      speed: enemySpeed,
      amplitude: c.BOSS_HOVER_SWAY_AMPLITUDE,
      frequency: c.BOSS_HOVER_SWAY_FREQUENCY,
      originX: x,
      originY: y,
      hoverY: c.WORLD_HEIGHT * c.BOSS_HOVER_Y_RATIO,
      bobAmplitude: c.BOSS_HOVER_BOB_AMPLITUDE,
      bobFrequency: c.BOSS_HOVER_BOB_FREQUENCY
    });
  } else {
    add({ type: "EnemyPath", kind: pathKind, elapsed: 0, duration: pathDuration, speed: enemySpeed, amplitude: isBoss ? 80 : 120, frequency: isBoss ? 1.0 : 1.8, originX: x, originY: y });
  }
  if (isBoss) {
    // Boss-specific boundary policy: never self-destruct. The hover path owns
    // vertical placement; this clamp is only a safety net against runaway drift.
    add({
      type: "Boundary",
      minX: entitySize / 2,
      maxX: c.WORLD_WIDTH - entitySize / 2,
      minY: -c.OFFSCREEN_MARGIN * 2,
      maxY: c.WORLD_HEIGHT * 0.5,
      width: c.WORLD_WIDTH,
      height: c.WORLD_HEIGHT,
      mode: "bounce",
      bounceX: false,
      bounceY: false,
      clampX: true,
      clampY: true
    } as BoundaryComponent);
  } else {
    add({
      type: "Boundary",
      minX: -c.OFFSCREEN_MARGIN,
      maxX: c.WORLD_WIDTH + c.OFFSCREEN_MARGIN,
      minY: -c.OFFSCREEN_MARGIN * 2,
      maxY: c.WORLD_HEIGHT + c.OFFSCREEN_MARGIN,
      width: c.WORLD_WIDTH + c.OFFSCREEN_MARGIN,
      height: c.WORLD_HEIGHT + c.OFFSCREEN_MARGIN,
      mode: "destroy"
    } as BoundaryComponent);
  }
  const patternComponent: BulletPatternComponent = {
    type: "BulletPattern",
    config: patternConfig,
    // Director-spawned enemies pass a per-spawn derived cooldown so their pattern
    // stream is kill-order independent; other spawns keep the established draw.
    cooldownRemaining: options?.patternCooldown ?? 0.8 + nextGameplayRandom(world) * 0.5,
    phase: 0
  };
  if (options?.spawnId !== undefined) patternComponent.spawnId = options.spawnId;
  if (options?.patternSeed !== undefined) patternComponent.patternSeed = options.patternSeed;
  add(patternComponent);

  return e;
}

/**
 * Spawns a carrier power pickup (ST-093A): drifts downward, expires via TTL,
 * and is collected by proximity in `ShmupPowerPickupSystem` for +1P. Uses the
 * established deferred-creation path so it is safe to call mid-update from the
 * enemy-death processing in `ShmupCollisionSystem`.
 */
export function createPowerPickup(world: World<ShmupComponentRegistry>, x: number, y: number, amount: number = 1): Entity {
  // Same deferred-creation path as `createEnemy`: safe to call mid-update from
  // enemy-death processing in `ShmupCollisionSystem`.
  const { entity: e, add } = createDeferredEntity(world);
  add(createTransformComponent(x, y));
  add({ type: "Velocity", vx: 0, vy: 120, angularVelocity: 0 });
  add({
    type: "Render",
    visible: true,
    opacity: 1,
    order: 4,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    muzzleFlashFrames: 0,
    shape: "shmup_option",
    size: 18,
    color: SHMUP_COLOR_TOKENS.gold.sunlight
  });
  add({ type: "Faction", faction: "player", value: "player" });
  add({ type: "TTL", remaining: 6, timeLeft: 6 });
  add({ type: "ShmupPowerPickup", amount });

  return e;
}

export function createPlayerBullet(
  world: World<ShmupComponentRegistry>,
  x: number,
  y: number,
  pool: PlayerBulletPool,
  angleRadians: number = 0
): Entity {
  const c = world.getResource<ShmupConfig>("GameConfig");
  const speed = c?.PLAYER_BULLET_SPEED ?? 850;
  return pool.acquireBullet(world, {
    x,
    y,
    dx: Math.sin(angleRadians) * speed,
    dy: -Math.cos(angleRadians) * speed,
    size: c?.PLAYER_BULLET_SIZE ?? 6,
    color: SHMUP_COLOR_TOKENS.player.primary,
    ttl: c?.PLAYER_BULLET_TTL ?? 2.5
  });
}

/**
 * ADR-011 §3 (ST-094A) runtime spawn path for player bullets: returns `undefined`
 * when the player pool is at its active cap (128) instead of throwing. Callers
 * skip the spawn on `undefined`.
 */
export function tryCreatePlayerBullet(
  world: World<ShmupComponentRegistry>,
  x: number,
  y: number,
  pool: PlayerBulletPool,
  angleRadians: number = 0,
  patternId?: string | number
): Entity | undefined {
  const c = world.getResource<ShmupConfig>("GameConfig");
  const speed = c?.PLAYER_BULLET_SPEED ?? 850;
  return pool.tryAcquireBullet(world, {
    x,
    y,
    dx: Math.sin(angleRadians) * speed,
    dy: -Math.cos(angleRadians) * speed,
    size: c?.PLAYER_BULLET_SIZE ?? 6,
    color: SHMUP_COLOR_TOKENS.player.primary,
    ttl: c?.PLAYER_BULLET_TTL ?? 2.5
  }, patternId);
}

export function createEnemyBullet(
  world: World<ShmupComponentRegistry>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  pool: EnemyBulletPool,
  colorOverride?: string
): Entity {
  const c = world.getResource<ShmupConfig>("GameConfig");
  const bulletColor = colorOverride ?? SHMUP_COLOR_TOKENS.bullet.warm;
  return pool.acquireBullet(world, {
    x,
    y,
    dx,
    dy,
    size: c?.ENEMY_BULLET_SIZE ?? 6,
    color: bulletColor,
    ttl: c?.ENEMY_BULLET_TTL ?? 6
  });
}

/**
 * ADR-011 §3 (ST-094A) runtime spawn path for enemy bullets: returns `undefined`
 * when the enemy pool is at its active cap (512) instead of throwing. Pattern
 * emitters skip the bullet on `undefined` and continue the volley loop.
 */
export function tryCreateEnemyBullet(
  world: World<ShmupComponentRegistry>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  pool: EnemyBulletPool,
  colorOverride?: string,
  patternId?: string | number
): Entity | undefined {
  const c = world.getResource<ShmupConfig>("GameConfig");
  const bulletColor = colorOverride ?? SHMUP_COLOR_TOKENS.bullet.warm;
  return pool.tryAcquireBullet(world, {
    x,
    y,
    dx,
    dy,
    size: c?.ENEMY_BULLET_SIZE ?? 6,
    color: bulletColor,
    ttl: c?.ENEMY_BULLET_TTL ?? 6
  }, patternId);
}
