import { Component, CoreComponentRegistry, CoreEvents, ComboComponent, MultiplayerRegistry, CanonicalActionName } from "@arcadekernel/core";
import { LootTableComponent, PowerUpComponent, CombatHitEvent, CombatDeathEvent, DamageComponent, FactionComponent, SpawnDirectorComponent, WaveMemberComponent } from "@arcadekernel/gameplay-kit";
import { DialogueBoxComponent } from "../../shared/story/DialogueBoxComponent";
import { EnemyTagComponent } from "../components/EnemyTagComponent";

export type { SpawnDirectorComponent, WaveMemberComponent };

export interface WaveDefinition {
  id: string;
  totalInvaders: number;
  spawns: unknown[];
  isBossWave?: boolean;
}

/**
 * Event registry mapping for Space Invaders.
 * @public
 */
export interface SpaceInvadersEventRegistry extends CoreEvents, Record<string, unknown> {
  "combat:hit": CombatHitEvent;
  "combat:death": CombatDeathEvent;
  "si:boss_defeated": Record<string, unknown>;
  "stage:cleared": { level: number };
  "si:kill": { chain: number };
  "entity:destroyed": { entity: number; type: string };
}

/**
 * Component for Boss entities.
 */
export interface BossComponent extends Component {
  type: "Boss";
  hp: number;
  maxHp: number;
  timer: number;
  phase: number;
  fury?: number;
  furyDuration?: number;
  counterFirePending?: boolean;
}

/**
 * Component for Kamikaze entities.
 */
export interface KamikazeComponent extends Component {
  type: "Kamikaze";
  variant?: "standard" | "splitter" | "trail";
  phase: "warning" | "telegraphing" | "diving" | "returning";
  warningRemaining: number;
  telegraphRemaining?: number;
  targetX?: number;
  targetY?: number;
  originX: number;
  originY: number;
  diveSpeed: number;
}

export interface EmpAbilityComponent extends Component {
  type: "EmpAbility";
  charge: number;
  cooldownRemaining: number;
  radius: number;
  chargePerKill: number;
}

export interface TeleporterComponent extends Component {
  type: "Teleporter";
  phasingState: "visible" | "phasing_out" | "phasing_in";
  timer: number;
  teleportInterval: number;
}

export type PlayerRole = "Pioneer" | "Hunter" | "Sentinel" | "Support";

export interface PlayerRoleComponent extends Component {
  type: "PlayerRole";
  role: PlayerRole;
  abilityCooldownRemaining: number;
  abilityActive: boolean;
}

/**
 * Component for UI Text rendering.
 */
export interface UITextComponent extends Component {
  type: "UIText";
  content: string;
  wordWrap: boolean;
  maxLines: number;
}

export interface DraftStateComponent extends Component {
  type: "DraftState";
  options: string[];
  hasChosen: boolean;
  selectedMutatorId: string | null;
}

/**
 * Component registry mapping for Space Invaders.
 */
export interface SpaceInvadersComponentRegistry extends CoreComponentRegistry, MultiplayerRegistry {
  Input: InputComponent;
  Player: PlayerComponent;
  Invader: InvaderComponent;
  EnemyBullet: EnemyBulletComponent;
  PlayerBullet: PlayerBulletComponent;
  Shield: ShieldComponent;
  Formation: FormationComponent;
  GameState: GameStateComponent;
  Boss: BossComponent;
  Kamikaze: KamikazeComponent;
  Teleporter: TeleporterComponent;
  PlayerRole: PlayerRoleComponent;
  EmpAbility: EmpAbilityComponent;
  UIText: UITextComponent;
  Combo: ComboComponent;
  Damage: DamageComponent;
  Faction: FactionComponent;
  SpawnDirector: SpawnDirectorComponent;
  WaveMember: WaveMemberComponent;
  LootTable: LootTableComponent;
  PowerUp: PowerUpComponent;
  DialogueBox: DialogueBoxComponent;
  EnemyTag: EnemyTagComponent;
  DraftState: DraftStateComponent;
  LocalPlayer: { type: "LocalPlayer" };
  RemotePlayer: { type: "RemotePlayer"; sessionId?: string; targetX?: number; targetY?: number; targetRotation?: number };
}

/**
 * Represents the current state of user inputs for Space Invaders.
 */
export interface InputState {
  moveLeft: boolean;
  moveRight: boolean;
  shoot: boolean;
  actions?: readonly CanonicalActionName[];
  axes?: Record<string, number>;
  [key: string]: unknown;
}

/**
 * Stores the current input state for the player in Space Invaders.
 */
export interface InputComponent extends Component, InputState {
  type: "Input";
  shootCooldownRemaining: number;
  actions: readonly CanonicalActionName[];
  axes: Record<string, number>;
}

/**
 * Marker component for the player.
 */
export interface PlayerComponent extends Component {
  type: "Player";
  role?: "pioneer" | "hunter" | "sentinel" | "support";
  playerIndex?: number;
}

/**
 * Component for invaders.
 */
export interface InvaderComponent extends Component {
  type: "Invader";
  row: number;
  col: number;
  points: number;
}

/**
 * Marker component for enemy bullets.
 */
export interface EnemyBulletComponent extends Component {
  type: "EnemyBullet";
}

/**
 * Marker component for player bullets.
 */
export interface PlayerBulletComponent extends Component {
  type: "PlayerBullet";
}

/**
 * Component for shield segments.
 */
export interface ShieldComponent extends Component {
  type: "Shield";
  hp: number;
  maxHp: number;
  segment?: { row: number; col: number };
}

/**
 * Singleton entity to control the invader formation.
 */
export interface FormationComponent extends Component {
  type: "Formation";
  direction: 1 | -1;
  stepDownPending: boolean;
  speed: number;
  descentStep: number;
  leftBound?: number;
  rightBound?: number;
  fireCooldownRemaining: number;
  totalInvaders: number;
  stunnedRemaining?: number;
}

/**
 * Component to track global game progress and state.
 */
export interface GameStateComponent extends Component {
  type: "GameState";
  lives: number;
  score: number;
  level: number;
  invadersRemaining: number;
  isGameOver: boolean;
  highScoreCandidate?: number;
  screenShake?: { intensity: number; duration: number; elapsed?: number; totalDuration?: number } | null;
  kamikazesActive: number;
  gameOverLogged?: boolean;
  readyRemaining: number;
  intermissionRemaining: number;
  continueCountdownRemaining: number;
  continuesRemaining: number;
  /** Current active gameplay or transition phase. */
  phase?: "PLAYING" | "WAVE_TRANSITION" | "MUTATOR_DRAFT" | "GAME_OVER";
  /** Remaining duration for wave transition intermission in seconds. */
  waveTransitionRemaining?: number;
  /** Populated dynamically in getGameState() for backward compatibility. */
  combo?: number;
  /** Populated dynamically in getGameState() for backward compatibility. */
  multiplier?: number;
  /** Populated dynamically in getGameState() for backward compatibility. */
  comboTimerRemaining?: number;
  /** Roguelite run mutator choices currently pending selection. */
  runMutatorChoices?: string[] | null;
  /** Roguelite active run mutator ids currently active in this run. */
  activeRunMutators?: string[];
  isDialogueActive?: boolean;
  dialogueText?: string;
  bossPhase?: number;
  upcomingEventName?: string;
  teleportedFeedback?: boolean;
  friendlyFireFeedback?: boolean;
  activeWaveEvent?: {
    name: string;
    type: "formation" | "obstacle" | "kamikaze" | "time";
    phase: "incoming" | "active" | "cleared";
    remainingTimer?: number;
  } | null;
}

/**
 * Null Object for GameStateComponent.
 */
export const INITIAL_GAME_STATE: GameStateComponent = Object.freeze({
  type: "GameState",
  lives: 0,
  score: 0,
  level: 0,
  invadersRemaining: 0,
  isGameOver: false,
  kamikazesActive: 0,
  readyRemaining: 0,
  intermissionRemaining: 0,
  continueCountdownRemaining: 0,
  continuesRemaining: 3,
});

import { DEFAULT_SPACE_INVADERS_CONFIG } from "./SpaceInvadersConfigSchema";

/**
 * Global game configuration constants.
 */
export const GAME_CONFIG = DEFAULT_SPACE_INVADERS_CONFIG;
