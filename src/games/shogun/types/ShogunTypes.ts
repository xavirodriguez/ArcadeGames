import type { CoreComponentRegistry, EventRegistry } from "@tiny-aster/core";
import { SHOGUN_SEG_LENGTH, SHOGUN_TOTAL_SEGMENTS } from "../shogunRules";

export const SHOGUN_FINISH_Z = (SHOGUN_TOTAL_SEGMENTS - 25) * SHOGUN_SEG_LENGTH;
export const SHOGUN_INITIAL_TIME_SEC = 78;
export const SHOGUN_INITIAL_TIME_TICKS = SHOGUN_INITIAL_TIME_SEC * 60; // 4680 ticks
export const SHOGUN_CHECKPOINT_BONUS_SEC = 18;
export const SHOGUN_CHECKPOINT_BONUS_TICKS = SHOGUN_CHECKPOINT_BONUS_SEC * 60; // 1080 ticks
export const SHOGUN_BASE_TRAFFIC_COUNT = 20;

export const SHOGUN_INPUT_BITS = {
  ACCELERATE: 1 << 0,
  BRAKE: 1 << 1,
  LEFT: 1 << 2,
  RIGHT: 1 << 3,
  BOOST: 1 << 4,
} as const;

export type ShogunObstacleKind = "cart" | "walker" | "merchant" | "fugitive";
export type ShogunOutcome = "none" | "victory" | "defeat";

/**
 * Snapshot-safe singleton state for Senda del Samurái (Shogun).
 */
export interface ShogunStateComponent {
  type: "ShogunState";
  playerZ: number;
  prevPlayerZ: number;
  playerX: number;
  speed: number;
  maxSpeed: number;
  stamina: number;
  boostTimer: number;
  steer: number;
  lean: number;
  gallopPhase: number;
  hoofAccum: number;
  timeLeft: number;
  timeLeftTicks: number;
  fugitiveZ: number;
  fugitiveX: number;
  fugitiveSpeed: number;
  biomeIndex: number;
  lastCheckpoint: number;
  bannerText: string;
  bannerTimer: number;
  hitCooldown: number;
  dustAccum: number;
  caught: boolean;
  dodgedCount: number;
  isGameOver: boolean;
  outcome: ShogunOutcome;
  /** Parsed per-tick input state written by ShogunInputSystem */
  inputThrottle: boolean;
  inputBrake: boolean;
  inputSteer: number;
  inputBoost: boolean;
  prevBoostHeld: boolean;
}

/**
 * Road obstacle or fugitive entity component.
 */
export interface RoadObstacleComponent {
  type: "RoadObstacle";
  kind: ShogunObstacleKind;
  laneX: number;
  z: number;
  speed: number;
  halfWidth: number;
  variant: number;
  passed: boolean;
  walkDir: number;
}

/**
 * Meta/HUD state singleton component.
 */
export interface MetaStateComponent {
  type: "MetaState";
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  wave: number;
  tick: number;
  outcome: ShogunOutcome;
  combo: number;
  secondaryValue: number;
  elapsed: number;
}

export type ShogunComponentRegistry = CoreComponentRegistry & {
  ShogunState: ShogunStateComponent;
  RoadObstacle: RoadObstacleComponent;
  MetaState: MetaStateComponent;
};

export interface ShogunEventRegistry extends EventRegistry {
  "shogun:checkpoint": {
    biomeIndex: number;
    biomeName: string;
    timeBonus: number;
    timeLeft: number;
  };
  "shogun:collision": {
    obstacleKind: ShogunObstacleKind;
    speed: number;
  };
  "shogun:dodge": {
    obstacleKind: ShogunObstacleKind;
    dodgedCount: number;
    combo: number;
  };
  "shogun:victory": {
    score: number;
    timeLeft: number;
  };
  "shogun:defeat": {
    score: number;
    reason: "timeout" | "escaped";
  };
  "shogun:sfx": {
    name: string;
  };
}

export type ShogunInput = {
  actions: readonly ["accelerate", "brake", "left", "right", "boost"];
  axes: readonly ["steer", "throttle"];
};
