import { Component, CoreComponentRegistry, CoreEvents, MultiplayerRegistry, ComboComponent, CanonicalActionName } from "@arcadekernel/core";
import { DamageComponent, FactionComponent, SpawnDirectorComponent, WaveMemberComponent, CombatHitEvent, CombatDeathEvent } from "@arcadekernel/gameplay-kit";
import type { BulletPatternConfig } from "../../shared/BulletPatternSystem";
import type { BossPhase } from "../boss/bossPhase";

/** Stage-machine sections for slice mode. A/B/C are authored sections; the rest are runtime phases. */
export type ShmupStageSectionId = "A" | "B" | "C" | "WARNING" | "BOSS" | "CLEAR";
/** Terminal stage outcome, consumed from the boss result (ST-095A owns the rules). */
export type ShmupStageResult = "CAPTURED" | "TIMEOUT";
/** Visual theme choices exposed by the Vertical Shmup app shell. */
export type ShmupVisualThemeOption = "sumi-e" | "aerial-fantasy";

export interface ShmupEventRegistry extends CoreEvents, Record<string, unknown> {
  "combat:hit": CombatHitEvent;
  "combat:death": CombatDeathEvent;
  "shmup:kill": { entity: number; score: number };
  "shmup:wave_complete": { wave: number };
  "shmup:graze": { bullet: number; score: number };
  "shmup:bomb": { bulletsCleared: number; enemiesHit: number; bombsRemaining: number };
  /** Deathbomb cancelled a lethal hit within the 12-tick window (ST-097A). */
  "shmup:deathbomb": { bombsRemaining: number; stageTick: number };
  "shmup:stage_section": { section: ShmupStageSectionId; stageTick: number };
  "shmup:boss_warning": { section: "WARNING"; stageTick: number; warningTicks: number };
  "shmup:boss_entry": { bossRef: string; stageTick: number };
  "shmup:stage_clear": { result: ShmupStageResult; stageTick: number };
  "shmup:mid_boss_entry": { stageTick: number; spawnId: number; hp: number };
  "shmup:power_pickup": { amount: number; powerCount: number };
  /** Boss phase clear bonus (ST-095A emits; ScoringSystem awards 25000 × phase). */
  "shmup:boss_phase_clear": { phase: number };
  /** No-miss bonus for a completed boss phase (50000 × phase). */
  "shmup:boss_no_miss": { phase: number };
  /** No-bomb bonus for a completed boss phase (25000 × phase). */
  "shmup:boss_no_bomb": { phase: number };
  /** Time bonus for a boss phase (250 × secondsRemaining). */
  "shmup:boss_time_bonus": { secondsRemaining: number };
  /** Boss captured: final hp and phase at capture (ST-095A; seam for ST-097A bomb reward). */
  "shmup:boss_captured": { hp: number; phase: number };
  /** Emitted when a continue is used; score reset, run marked CONTINUE. */
  "shmup:continue_used": { continueCount: number };
  /** First death of the run (ST-103A telemetry). */
  "shmup:first_death": {};
  /** Stage terminal outcome (ST-103A telemetry). */
  "shmup:capture_or_timeout": { result: "CAPTURED" | "TIMEOUT" };
  /** ADR-011 §5 (ST-094A): a bullet spawn was rejected at the pool's active cap. Rate-limited to 1 per pattern per 60 ticks. */
  "shmup:bullet_rejected": ShmupBulletRejectedEvent;
}
/**
 * ADR-011 §5 payload for `shmup:bullet_rejected` (ST-094A).
 */
export interface ShmupBulletRejectedEvent {
  pool: "enemy" | "player";
  patternId: string;
  tick: number;
  active: number;
  cap: number;
}
/**
 * ADR-011 §2 bullet budget resource (ST-094A). Plain serializable data set at
 * scene init. `enemyActive`/`playerActive` are DERIVED counters: ShmupBulletBudgetSystem
 * reconciles them once per tick in SystemPhase.Input by counting bullet entities,
 * so the resource is intentionally NOT registered as a snapshot resource and a
 * stale counter never survives more than one tick.
 */
export interface ShmupBulletBudget {
  enemyActive: number;
  playerActive: number;
  enemyCap: number;
  playerCap: number;
  /**
   * Telemetry rate-limit bookkeeping: last tick at which `shmup:bullet_rejected`
   * was emitted per pattern key. Plain `Record<string, number>`: snapshot-safe,
   * excluded from snapshots (telemetry only; writes are skipped while resimulating).
   */
  lastRejectedTickByPattern: Record<string, number>;
}
export interface ShmupInputState { axes: { moveX?: number; moveY?: number }; actions: readonly CanonicalActionName[]; }
export interface ShmupKeyboardInputState {
  moveX?: number;
  moveY?: number;
  moveLeft?: boolean;
  moveRight?: boolean;
  moveUp?: boolean;
  moveDown?: boolean;
  shoot?: boolean;
  bomb?: boolean;
  /** Focus (precision move) held state; ST-099A owns full input arbitration. */
  focus?: boolean;
}
export type ShmupInputUpdate = Partial<ShmupInputState> | ShmupKeyboardInputState;
export interface ShmupInputComponent extends Component { type:"Input"; axes:Record<string,number>; actions:readonly CanonicalActionName[]; shootCooldownRemaining:number; }
export interface ShmupPlayerComponent extends Component { type:"ShmupPlayer"; /** True while a lethal hit is pending deathbomb resolution; skips further damage processing. */ deathPending?:boolean; }
/** Power levels L1-L4 (slice thresholds 8/24/38; see player/powerMath). */
export type ShmupPowerLevel = 1 | 2 | 3 | 4;
/**
 * Snapshot-safe player power/focus state (ST-092A). `level` is always derived
 * from `powerCount` via the thresholds in powerMath; it is stored on the
 * component so renderers/HUD can read it without recomputation.
 */
export interface ShmupPowerComponent extends Component { type:"ShmupPower"; powerCount:number; level:ShmupPowerLevel; focused:boolean; hitboxVisible:boolean; }
/**
 * Satellite option (ST-092A). Plain data only: `tick` counts fixed simulation
 * ticks since spawn and drives the orbit angle, `cooldownTicksRemaining` is a
 * tick-based fire cooldown. Options intentionally have no Health/Collider.
 */
export interface ShmupOptionComponent extends Component { type:"ShmupOption"; owner:number; index:number; tick:number; cooldownTicksRemaining:number; }
export type ShmupEnemyArchetype = "scout" | "interceptor" | "armored" | "support" | "boss";
export interface ShmupEnemyComponent extends Component { type:"ShmupEnemy"; score:number; archetype:ShmupEnemyArchetype; /** Guards one-shot kill rewards across deferred removal / resimulation. */ bombRewardGranted?:boolean; /** Authored power carrier (ST-093A): drops one power pickup on death. */ isCarrier?:boolean; /** Guards the one-shot carrier pickup drop across deferred removal / resimulation. */ powerDropGranted?:boolean; /** Deterministic per-spawn id from `(stageSeed, spawnId, purpose)` derivation (ST-093A/AC-04). */ spawnId?:number; }
/** Dropped by a carrier on death (ST-093A). Collected by proximity; grants `amount` power (+1P per carrier pickup). */
export interface ShmupPowerPickupComponent extends Component { type:"ShmupPowerPickup"; amount:number; }
export interface ShmupPlayerBulletComponent extends Component { type:"ShmupPlayerBullet"; }
/** Per-projectile graze credit is serializable so rollback cannot duplicate it. */
export interface ShmupEnemyBulletComponent extends Component { type:"ShmupEnemyBullet"; grazed?:boolean; }
export interface EnemyPathComponent extends Component { type:"EnemyPath"; kind:"straight"|"sine"|"arc"|"hover"; elapsed:number; duration:number; speed:number; amplitude:number; frequency:number; originX:number; originY:number; /** Boss hover target altitude. */ hoverY?:number; /** Vertical bob amplitude while hovering. */ bobAmplitude?:number; /** Vertical bob angular frequency (rad/s). */ bobFrequency?:number; }
export interface BulletPatternComponent extends Component { type:"BulletPattern"; config:BulletPatternConfig; cooldownRemaining:number; phase:number; /** Spawn that owns this pattern stream (ST-093A/AC-04); pattern state never lives on the system. */ spawnId?:number; /** Per-enemy derived pattern seed; the volley itself draws no shared RNG. */ patternSeed?:number; }
/** Current (monotonic) attack phase of a boss. Pure serializable state. */
export interface BossPhaseComponent extends Component {
  type:"BossPhase";
  phase:BossPhase;
  /** Optional pattern-count cap (Stage 1 mid-boss: 2 patterns, ST-093A). */
  maxPhase?:BossPhase;
  /** Ticks elapsed in the current phase. Reset on any phase transition. */
  phaseTick:number;
  /** Total ticks elapsed in the BOSS section. */
  bossTick:number;
  /** Player took damage during the current phase (suppresses no-miss bonus). */
  phaseMissed:boolean;
  /** Player used a bomb during the current phase (suppresses no-bomb bonus). */
  phaseBombed:boolean;
  /** Last phase processed by ShmupBossSystem; detects HP-driven transitions from ShmupBossPhaseSystem. */
  trackedPhase:BossPhase;
}
export interface ShmupGameStateComponent extends Component {
  type:"ShmupGameState";
  score:number;
  wave:number;
  lives:number;
  scrollDistance:number;
  isGameOver:boolean;
  spawnTimer:number;
  /** Session graze credits (AUD-P2-01). */
  grazeCount?: number;
  /** Remaining bombs (AUD-P2-01). */
  bombsRemaining?: number;
  /** Deathbomb is pending: a lethal hit occurred and the player may cancel it with a bomb within the window. */
  deathbombPending?: boolean;
  /** Fixed tick at which the deathbomb pending state was entered. */
  deathbombPendingTick?: number;
  /** Active stage id in slice mode; absent in endless mode. Plain data: snapshot-safe. */
  stageId?: string;
  /** Current stage section/phase in slice mode; absent in endless mode. */
  stageSection?: ShmupStageSectionId;
  /** Total fixed ticks elapsed since the stage started (slice mode only). */
  stageTick?: number;
  /** Fixed ticks elapsed inside the current section/phase (slice mode only). */
  sectionTick?: number;
  /** Terminal stage outcome; `null` while the boss result is still pending. */
  stageResult?: ShmupStageResult | null;
  /** A boss-archetype enemy was observed during section B (the mid-boss). */
  midBossSeen?: boolean;
  /** The section-B mid-boss gate has been satisfied. */
  midBossResolved?: boolean;
  /** Next deterministic spawn id for the Stage 1 wave director (ST-093A). Plain number: snapshot-safe. */
  spawnId?: number;
  /** Stage seed captured at slice-mode start; spawn sub-seeds derive from `(stageSeed, spawnId, purpose)`. */
  stageSeed?: number;
  /** Scoring v2 (ST-096A, Model B). Graze streak and its basis-point multiplier. */
  grazeStreak?: number;
  grazeMultiplierBP?: number;
  /** Fixed tick of the most recent processed graze (drives 120-tick streak decay). */
  grazeLastTick?: number;
  /** Cumulative graze count already converted into score by ScoringSystem. */
  processedGrazeCount?: number;
  /** Number of extends already granted (drives nextExtendThreshold). */
  extendsGranted?: number;
  /** Continue counter; set when the run used a continue (score reset, ranking-excluded). */
  continueCount?: number;
  /** True once a continue has been used; excludes the run from the top-10 ranking. */
  isContinueRun?: boolean;
  /** Practice sub-mode: "arcade" (3 lives/3 bombs, ghost recorded) or "training" (infinite, no ghost, no ranking). */
  practiceMode?: "arcade" | "training";
  /** Whether this run is eligible for ghost recording (Arcade rules only). */
  ghostEligible?: boolean;
  /** Whether this run is eligible for ranking publication (ST-102A isolation: Training is not). */
  rankingEligible?: boolean;
}
export interface ShmupComponentRegistry extends CoreComponentRegistry {
  Input:ShmupInputComponent; ShmupPlayer:ShmupPlayerComponent; ShmupPower:ShmupPowerComponent; ShmupOption:ShmupOptionComponent; ShmupEnemy:ShmupEnemyComponent; ShmupPlayerBullet:ShmupPlayerBulletComponent; ShmupEnemyBullet:ShmupEnemyBulletComponent; EnemyPath:EnemyPathComponent; BulletPattern:BulletPatternComponent; BossPhase:BossPhaseComponent; ShmupGameState:ShmupGameStateComponent; ShmupPowerPickup:ShmupPowerPickupComponent; Damage:DamageComponent; Faction:FactionComponent; SpawnDirector:SpawnDirectorComponent; WaveMember:WaveMemberComponent; Combo:ComboComponent; LocalPlayer:{type:"LocalPlayer"}; RemotePlayer:{type:"RemotePlayer";sessionId?:string};
}
