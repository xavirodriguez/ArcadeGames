import type { CoreComponentRegistry, EventRegistry } from "@arcadekernel/core";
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
 * Creates a fresh default `ShogunStateComponent`.
 */
export function createDefaultShogunState(
  overrides: Partial<ShogunStateComponent> = {}
): ShogunStateComponent {
  return {
    type: "ShogunState",
    playerZ: 0,
    prevPlayerZ: 0,
    playerX: 0,
    speed: 2800,
    maxSpeed: 8800,
    stamina: 100,
    boostTimer: 0,
    steer: 0,
    lean: 0,
    gallopPhase: 0,
    hoofAccum: 0,
    timeLeft: SHOGUN_INITIAL_TIME_SEC,
    timeLeftTicks: SHOGUN_INITIAL_TIME_TICKS,
    fugitiveZ: 16500,
    fugitiveX: 0.12,
    fugitiveSpeed: 6400,
    biomeIndex: 0,
    lastCheckpoint: 0,
    bannerText: "",
    bannerTimer: 2.0,
    hitCooldown: 0,
    dustAccum: 0,
    caught: false,
    dodgedCount: 0,
    isGameOver: false,
    outcome: "none",
    inputThrottle: false,
    inputBrake: false,
    inputSteer: 0,
    inputBoost: false,
    prevBoostHeld: false,
    ...overrides,
  };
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

export interface ShogunInput {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  [key: string]: unknown;
}

/**
 * Localized HUD strings injected into the world for the Shogun canvas HUD drawer.
 */
export interface ShogunHudStrings {
  fugitivePrefix: string;
  captured: string;
  speedUnit: string;
}
