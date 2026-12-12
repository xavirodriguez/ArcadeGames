import { Component, CoreComponentRegistry, CoreEvents, MultiplayerRegistry, ComboComponent, CanonicalActionName } from "@tiny-aster/core";
import { DamageComponent, FactionComponent, SpawnDirectorComponent, WaveMemberComponent, CombatHitEvent, CombatDeathEvent } from "@tiny-aster/gameplay-kit";
import type { BulletPatternConfig } from "../../shared/BulletPatternSystem";
import type { BossPhase } from "../boss/bossPhase";

/** Stage-machine sections for slice mode. A/B/C are authored sections; the rest are runtime phases. */
export type ShmupStageSectionId = "A" | "B" | "C" | "WARNING" | "BOSS" | "CLEAR";
/** Terminal stage outcome, consumed from the boss result (ST-095A owns the rules). */
export type ShmupStageResult = "CAPTURED" | "TIMEOUT";

export interface ShmupEventRegistry extends CoreEvents, Record<string, unknown> {
  "combat:hit": CombatHitEvent;
  "combat:death": CombatDeathEvent;
  "shmup:kill": { entity: number; score: number };
  "shmup:wave_complete": { wave: number };
  "shmup:graze": { bullet: number; score: number };
  "shmup:bomb": { bulletsCleared: number; enemiesHit: number; bombsRemaining: number };
  "shmup:stage_section": { section: ShmupStageSectionId; stageTick: number };
  "shmup:boss_warning": { section: "WARNING"; stageTick: number; warningTicks: number };
  "shmup:boss_entry": { bossRef: string; stageTick: number };
  "shmup:stage_clear": { result: ShmupStageResult; stageTick: number };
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
}
export type ShmupInputUpdate = Partial<ShmupInputState> | ShmupKeyboardInputState;
export interface ShmupInputComponent extends Component { type:"Input"; axes:Record<string,number>; actions:readonly CanonicalActionName[]; shootCooldownRemaining:number; }
export interface ShmupPlayerComponent extends Component { type:"ShmupPlayer"; }
export type ShmupEnemyArchetype = "scout" | "interceptor" | "armored" | "support" | "boss";
export interface ShmupEnemyComponent extends Component { type:"ShmupEnemy"; score:number; archetype:ShmupEnemyArchetype; /** Guards one-shot kill rewards across deferred removal / resimulation. */ bombRewardGranted?:boolean; }
export interface ShmupPlayerBulletComponent extends Component { type:"ShmupPlayerBullet"; }
/** Per-projectile graze credit is serializable so rollback cannot duplicate it. */
export interface ShmupEnemyBulletComponent extends Component { type:"ShmupEnemyBullet"; grazed?:boolean; }
export interface EnemyPathComponent extends Component { type:"EnemyPath"; kind:"straight"|"sine"|"arc"|"hover"; elapsed:number; duration:number; speed:number; amplitude:number; frequency:number; originX:number; originY:number; /** Boss hover target altitude. */ hoverY?:number; /** Vertical bob amplitude while hovering. */ bobAmplitude?:number; /** Vertical bob angular frequency (rad/s). */ bobFrequency?:number; }
export interface BulletPatternComponent extends Component { type:"BulletPattern"; config:BulletPatternConfig; cooldownRemaining:number; phase:number; }
/** Current (monotonic) attack phase of a boss. Pure serializable state. */
export interface BossPhaseComponent extends Component { type:"BossPhase"; phase:BossPhase; }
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
}
export interface ShmupComponentRegistry extends CoreComponentRegistry {
  Input:ShmupInputComponent; ShmupPlayer:ShmupPlayerComponent; ShmupEnemy:ShmupEnemyComponent; ShmupPlayerBullet:ShmupPlayerBulletComponent; ShmupEnemyBullet:ShmupEnemyBulletComponent; EnemyPath:EnemyPathComponent; BulletPattern:BulletPatternComponent; BossPhase:BossPhaseComponent; ShmupGameState:ShmupGameStateComponent; Damage:DamageComponent; Faction:FactionComponent; SpawnDirector:SpawnDirectorComponent; WaveMember:WaveMemberComponent; Combo:ComboComponent; LocalPlayer:{type:"LocalPlayer"}; RemotePlayer:{type:"RemotePlayer";sessionId?:string};
}
