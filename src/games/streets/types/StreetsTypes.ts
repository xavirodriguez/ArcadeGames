import type { CoreComponentRegistry, EventRegistry } from "@arcadekernel/core";
import type { AttackKind } from "../streetsRules";
import type { EnemyArchetype } from "../streetsStages";

export const STREETS_INPUT_BITS = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  UP: 1 << 2,
  DOWN: 1 << 3,
  ATTACK: 1 << 4,
  JUMP: 1 << 5,
  SPECIAL: 1 << 6,
} as const;

export type FighterTeam = "player" | "enemy";
export type FighterArchetype = "hero" | EnemyArchetype;
export type FighterAction = "idle" | "walk" | "jump" | "attack" | "hurt" | "knockdown" | "ko";
export type FighterAttackKind =
  | "none"
  | AttackKind
  | "boss_cleave"
  | "enemy_kick"
  | "enemy_punch";
export type StreetDropKind = "chicken" | "pipe" | "cash";
export type StreetOutcome = "none" | "victory" | "defeat";

export interface FighterComponent {
  type: "Fighter";
  team: FighterTeam;
  archetype: FighterArchetype;
  name: string;
  z: number;
  y: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ghostHp: number;
  action: FighterAction;
  attackKind: FighterAttackKind;
  actionTimer: number;
  actionDuration: number;
  hitApplied: boolean;
  comboStep: number;
  comboWindow: number;
  weaponHits: number;
  walkPhase: number;
  hitFlash: number;
  invuln: number;
  aiCooldown: number;
  telegraph: number;
  flankSide: number;
  squashX: number;
  squashY: number;
}

export interface StreetStateComponent {
  type: "StreetState";
  stageIndex: number;
  stageIntroTimer: number;
  stageTransitionTimer: number;
  cameraX: number;
  zoneIndex: number;
  zoneSpawned: boolean[];
  zoneCleared: boolean[];
  goArrowTimer: number;
  comboCount: number;
  comboTimer: number;
  lastHitEnemyId: number;
  lastHitTimer: number;
  isGameOver: boolean;
  outcome: StreetOutcome;
  inputMoveX: number;
  inputMoveZ: number;
  inputAttackEdge: boolean;
  inputJumpEdge: boolean;
  inputSpecialEdge: boolean;
  attackBufferTicks: number;
  jumpBufferTicks: number;
  prevAttackHeld: boolean;
  prevJumpHeld: boolean;
  prevSpecialHeld: boolean;
}

/**
 * Creates a fresh default `StreetStateComponent` for a given stage index.
 */
export function createDefaultStreetState(stageIndex = 0): StreetStateComponent {
  return {
    type: "StreetState",
    stageIndex,
    stageIntroTimer: 0,
    stageTransitionTimer: 0,
    cameraX: 0,
    zoneIndex: 0,
    zoneSpawned: [true, false, false],
    zoneCleared: [false, false, false],
    goArrowTimer: 0,
    comboCount: 0,
    comboTimer: 0,
    lastHitEnemyId: 0,
    lastHitTimer: 0,
    isGameOver: false,
    outcome: "none",
    inputMoveX: 0,
    inputMoveZ: 0,
    inputAttackEdge: false,
    inputJumpEdge: false,
    inputSpecialEdge: false,
    attackBufferTicks: 0,
    jumpBufferTicks: 0,
    prevAttackHeld: false,
    prevJumpHeld: false,
    prevSpecialHeld: false,
  };
}

/**
 * Localized HUD strings injected into the world for the canvas HUD drawer.
 */
export interface StreetsHudStrings {
  heroName: string;
  pipe: string;
  hits: string;
  stageLabel: string;
  stageBanner: string;
  ofTotal: string;
  advance: string;
  combo: string;
  hitSuffix: string;
}

export interface StreetPropComponent {
  type: "StreetProp";
  kind: "crate" | "barrel";
  z: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  drop: StreetDropKind | "none";
}

export interface StreetPickupComponent {
  type: "StreetPickup";
  kind: StreetDropKind;
  z: number;
  y: number;
  vy: number;
  bobPhase: number;
}

export interface FloatTextComponent {
  type: "FloatText";
  text: string;
  color: string;
  z: number;
  age: number;
  maxAge: number;
}

export interface MetaStateComponent {
  type: "MetaState";
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  wave: number;
  tick: number;
  outcome: StreetOutcome;
  combo: number;
  elapsed: number;
}

export type StreetsComponentRegistry = CoreComponentRegistry & {
  Fighter: FighterComponent;
  StreetState: StreetStateComponent;
  StreetProp: StreetPropComponent;
  StreetPickup: StreetPickupComponent;
  FloatText: FloatTextComponent;
  MetaState: MetaStateComponent;
};

export interface StreetsEventRegistry extends EventRegistry {
  "streets:hit": { attackerTeam: FighterTeam; damage: number; attackKind: FighterAttackKind };
  "streets:ko": { archetype: FighterArchetype; scoreAwarded: number };
  "streets:pickup": { kind: StreetDropKind };
  "streets:zone_clear": { stageId: number; zoneIndex: number };
  "streets:stage_clear": { stageId: number };
  "streets:victory": { score: number };
  "streets:defeat": { score: number };
  "streets:sfx": { name: string };
}

export interface StreetsInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  attack: boolean;
  jump: boolean;
  special: boolean;
  [key: string]: unknown;
}
