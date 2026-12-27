import { Component, CoreComponentRegistry, CoreEvents, ComboComponent, RenderComponent, MultiplayerRegistry } from "@arcadekernel/core";
import { DEFAULT_FLAPPY_BIRD_CONFIG } from "./FlappyBirdConfigSchema";

export type FlappySectorEvent = "solar_flare" | "asteroid_storm" | "hyper_warp";

export interface FlappyBirdEventRegistry extends CoreEvents, Record<string, unknown> {
  "flappy:near_miss": { points: number };
  "flappy:near_miss_particles": { x: number; y: number; count: number; minSpeed: number; maxSpeed: number };
  "flappy:scenario_changed": { from: ScenarioId; to: ScenarioId };
  "flappy:sector_event_started": { event: FlappySectorEvent };
  "flappy:sector_event_ended": { event: FlappySectorEvent };
  "pipe:passed": Record<string, unknown>;
}

export interface FlappyBirdRenderComponent extends RenderComponent {
  text?: string;
}

// Extends MultiplayerRegistry so LocalPredictionSystem/RemoteInterpolationSystem
// accept this registry (and this game's NetworkManager<FlappyBirdComponentRegistry>)
// without casts; the extra Input/LocalPlayer/RemotePlayer keys are compile-time only here.
export interface FlappyBirdComponentRegistry extends MultiplayerRegistry {
  Render: FlappyBirdRenderComponent;
  FlappyInput: FlappyBirdInputComponent;
  Bird: BirdComponent;
  Pipe: PipeComponent;
  Ground: GroundComponent;
  FlappyState: FlappyBirdState;
  Combo: ComboComponent;
  GlideEnergy: GlideEnergyComponent;
}

/**
 * Represents the current state of user inputs for Flappy Bird.
 */
export interface FlappyBirdInput {
  flap: boolean;
  glide: boolean;
  [key: string]: unknown;
}

/**
 * Stores the current input state for the bird in Flappy Bird.
 */
export interface FlappyBirdInputComponent extends Component, FlappyBirdInput {
  type: "FlappyInput";
  flapCooldownRemaining: number;
  pressDuration?: number;
  isPressed?: boolean;
  /** Remaining time (seconds) the buffered flap action stays available. */
  flapBufferRemaining?: number;
}

/**
 * Component for the bird entity.
 */
export interface BirdComponent extends Component {
  type: "Bird";
  velocityY: number;
  isAlive: boolean;
  isGliding: boolean;
  nearMissTimer: number;
  coyoteTimer: number;
  nearMissParticleCount?: number;
  nearMissMinSpeed?: number;
  nearMissMaxSpeed?: number;
}

/**
 * Component to manage glide energy and overheat mechanics for the bird.
 */
export interface GlideEnergyComponent extends Component {
  type: "GlideEnergy";
  currentEnergy: number;
  maxEnergy: number;
  rechargeRate: number;
  drainRate: number;
  isOverheated: boolean;
  overheatCooldownTicks: number;
}

/**
 * Component marking the ground entity in Flappy Bird.
 *
 * The ground is a static, world-spanning collider that triggers instant
 * game over when the bird hits it (no coyote time).
 */
export interface GroundComponent extends Component {
  type: "Ground";
}

/**
 * Component for pipe entities.
 */
export interface PipeComponent extends Component {
  type: "Pipe";
  gapY: number;
  gapSize: number;
  scored: boolean;
  visualVariant?: "standard" | "damaged" | "rusted";

  // Dynamic Obstacle Fields
  movementType?: "static" | "oscillating" | "laser_gate";
  baseGapY?: number;
  oscillationSpeed?: number;      // rad/s
  oscillationAmplitude?: number;  // px
  oscillationPhase?: number;      // rad
  laserActive?: boolean;
  laserPulseFrequency?: number;   // Hz
  isNarrowGap?: boolean;
  narrowGapMultiplier?: number;
  pairId?: number;
  isTopPipe?: boolean;
}

export type ScenarioId = "open_space" | "asteroid_belt" | "solar_storm" | "warp_corridor";

/**
 * Component to track global game progress and state.
 */
export interface FlappyBirdState extends Component {
  type: "FlappyState";
  score: number;
  isGameOver: boolean;
  highScore: number;
  pipeSpawnTimer: number;
  gameOverLogged: boolean;

  /** Seconds remaining in the start-of-round grace period. 0 means grace is over. */
  graceTimeRemaining: number;

  pipesSpawnedCount?: number;
  currentSectorEvent?: "none" | FlappySectorEvent;
  sectorEventTicks?: number;
  sectorEventDuration?: number;
  pipeSpeedMultiplier?: number;
  /** Independent score bonus applied while a sector event is active. */
  sectorScoreMultiplier?: number;

  currentScenario: ScenarioId;
  previousScenario?: ScenarioId;
  scenarioTransitionTicks?: number;
}

/**
 * Factory for creating default FlappyBirdState with optional overrides.
 * @public
 */
export function createFlappyState(overrides?: Partial<FlappyBirdState>): FlappyBirdState {
  return {
    type: "FlappyState",
    score: 0,
    isGameOver: false,
    highScore: 0,
    pipeSpawnTimer: 0,
    gameOverLogged: false,
    graceTimeRemaining: DEFAULT_FLAPPY_BIRD_CONFIG.GRACE_PERIOD_SECONDS,
    pipesSpawnedCount: 0,
    currentSectorEvent: "none",
    sectorEventTicks: 0,
    sectorEventDuration: 0,
    pipeSpeedMultiplier: 1.0,
    sectorScoreMultiplier: 1,
    currentScenario: "open_space",
    scenarioTransitionTicks: 0,
    ...overrides,
  };
}

/**
 * Null Object for FlappyBirdState.
 */
export const INITIAL_FLAPPY_STATE: FlappyBirdState = Object.freeze(createFlappyState());

/**
 * Global game configuration constants for Flappy Bird.
 */
export const FLAPPY_CONFIG = DEFAULT_FLAPPY_BIRD_CONFIG;
