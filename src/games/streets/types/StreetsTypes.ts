import type { CoreComponentRegistry, EventRegistry } from "@tiny-aster/core";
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
  prevAttackHeld: boolean;
  prevJumpHeld: boolean;
  prevSpecialHeld: boolean;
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

export type StreetsInput = {
  actions: readonly ["left", "right", "up", "down", "attack", "jump", "special"];
  axes: readonly ["moveX", "moveY"];
};
