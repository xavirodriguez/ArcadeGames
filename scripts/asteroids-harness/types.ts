import type { AsteroidConfig } from "../../src/games/asteroids/types/AsteroidConfigSchema";

/** Input that the bot injects each tick via `game.setInputState`. */
export interface BotInput {
  rotateLeft: boolean;
  rotateRight: boolean;
  thrust: boolean;
  shoot: boolean;
  hyperspace: boolean;
}

/** Read-only snapshot of everything the bot may observe. */
export interface Observation {
  /** Current simulation tick (starts at 0). */
  tick: number;
  /** Simulated seconds elapsed = tick / 60. */
  simTimeSec: number;
  /** True if `game.isGameOver()`. */
  isGameOver: boolean;
  /** Ship state, undefined if dead/not yet spawned. */
  ship: ShipObservation | undefined;
  /** All live asteroids. */
  asteroids: AsteroidObservation[];
  /** All live UFOs (always empty in current code). */
  ufos: UfoObservation[];
  /** All live resource pickups. */
  drops: DropObservation[];
  /** Player inventory, undefined if no ship. */
  inventory: InventoryObservation | undefined;
  /** Active mission, if any. */
  activeMission: MissionObservation | undefined;
  /** GameConfig resource (worldWidth, worldHeight, physics constants). */
  config: Readonly<AsteroidConfig>;
}

/** Minimal ship state the bot needs. */
export interface ShipObservation {
  entity: number;
  x: number;
  y: number;
  rotation: number;
  vx: number;
  vy: number;
  /** Remaining hyperspace cooldown in seconds (0 = ready). */
  hyperspaceCooldownSec: number;
  /** Remaining shoot cooldown in seconds (0 = ready). */
  shootCooldownSec: number;
}

/** One asteroid. */
export interface AsteroidObservation {
  entity: number;
  size: "large" | "medium" | "small";
  x: number;
  y: number;
  vx: number;
  vy: number;
  angularVelocity: number;
  radius: number;
}

/** One UFO (unused today). */
export interface UfoObservation {
  entity: number;
  size: "large" | "small";
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One collectible resource pickup. */
export interface DropObservation {
  entity: number;
  resourceType: "energy" | "minerals" | "components";
  amount: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifetimeTicks: number;
}

/** Player inventory snapshot. */
export interface InventoryObservation {
  energy: number;
  maxEnergy: number;
  minerals: number;
  components: number;
  activeUpgrades: readonly string[];
}

/** Active mission snapshot. */
export interface MissionObservation {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  failed: boolean;
  currentCount: number;
  targetCount: number;
  currentTimer: number;
  targetTimer: number;
}

/** Bot policy: pure function from observation to input. */
export type BotPolicy = (obs: Observation) => BotInput;

/** Purchase policy. */
export type BuyPolicy = "none" | "cheapest-affordable";

/** Magnet policy. */
export type MagnetPolicy = "off" | "always-active" | "bot-decides";

/**
 * Collision source that removed the ship's final life.
 * `null` in `RunMetrics.deathCause` means the run did not end in a ship death.
 */
export type DeathCause = "asteroid-large" | "asteroid-medium" | "asteroid-small" | "ufo" | "unknown";

/** Configuration for a single run. */
export interface RunConfig {
  seed: number;
  bot: BotPolicy;
  botName: string;
  buyPolicy: BuyPolicy;
  magnetPolicy: MagnetPolicy;
  maxSimSeconds: number;
  reactionTicks: number;
}

/** Per-run metrics emitted as JSONL. */
export interface RunMetrics {
  seed: number;
  bot: string;
  buyPolicy: BuyPolicy;
  magnetPolicy: MagnetPolicy;
  durationSec: number;
  waveReached: number;
  score: number;
  timedOut: boolean;
  mineralsCollectedTotal: number;
  mineralsSpentTotal: number;
  mineralsUnspentAtEnd: number;
  componentsCollectedTotal: number;
  upgradesBought: Array<{ id: string; tSec: number }>;
  firstPurchaseSec: number | null;
  firstPurchaseFrac: number | null;
  allAffordablePurchasesSec: number | null;
  missionsCompleted: Array<{ id: string; tSec: number }>;
  ufosKilled: number;
  hyperspaceUses: number;
  mineralSamples: Array<{ tSec: number; minerals: number }>;
  /** Collision source of the fatal hit; `null` when the run did not end in a ship death. */
  deathCause: DeathCause | null;
  /** Highest combo multiplier reached during the run (starts at 1×). */
  maxComboMultiplier: number;
  /** Number of shoot inputs that transitioned false→true (proxy for shots fired). */
  shotsFired: number;
  /** Number of asteroids destroyed (proxy for shots that hit). */
  shotsHit: number;
  /** Kills broken down by asteroid size. */
  killsBySize: { large: number; medium: number; small: number };
  /** Live asteroid count sampled every 5 simulated seconds. */
  liveAsteroidsSamples: Array<{ tSec: number; count: number }>;
  /** Total distance traveled by the ship (toroidal-aware). */
  shipDistanceTraveled: number;
  /** Deltas between consecutive `GameState.level` transitions; empty with fewer than two transitions. */
  timeBetweenWavesSec: number[];
  /** Simulated seconds survived after the first purchase; `null` when nothing was purchased. */
  survivalAfterFirstPurchaseSec: number | null;
  structuralZeros: {
    missions: readonly string[];
    ufosKilled: boolean;
    componentsCollectedTotal: boolean;
  };
  wallClockMs: number;
}

/** A seed that threw before it could produce trustworthy metrics. */
export interface RunFailure {
  seed: number;
  bot: string;
  buyPolicy: BuyPolicy;
  magnetPolicy: MagnetPolicy;
  error: string;
  stack: string | null;
}

/** Result of executing a batch of run configs: successes and failures are never mixed. */
export interface HarnessExecution {
  runs: RunMetrics[];
  failures: RunFailure[];
}

/** Totals for an execution batch. */
export interface HarnessTotals {
  total: number;
  succeeded: number;
  failed: number;
}

/** Complete summary payload written as JSON and formatted as text. */
export interface HarnessSummary {
  totals: HarnessTotals;
  groups: SummaryMetrics[];
  failures: RunFailure[];
}

/** Summary across runs sharing (bot, buyPolicy, magnetPolicy). */
export interface SummaryMetrics {
  bot: string;
  buyPolicy: BuyPolicy;
  magnetPolicy: MagnetPolicy;
  n: number;
  durationSec: { p10: number; p50: number; p90: number };
  waveReached: { p10: number; p50: number; p90: number };
  purchaseRate: number;
  firstPurchaseFrac: { p50: number };
  componentDistribution: Record<string, number>;
  missionCompletionRate: Record<string, number>;
  timedOutRate: number;
  /** Counts keyed by `DeathCause` or `"survived"` when the run ended without a ship death. */
  deathCauseCounts: Record<string, number>;
  maxComboMultiplier: { p10: number; p50: number; p90: number };
  timeBetweenWavesSec: { count: number; p10: number; p50: number; p90: number };
  survivalAfterFirstPurchaseSec: { count: number; p10: number; p50: number; p90: number };
  shotsFired: { p10: number; p50: number; p90: number };
  shotsHit: { p10: number; p50: number; p90: number };
  hitRate: { p10: number; p50: number; p90: number };
  killsBySize: { large: number; medium: number; small: number };
  shipDistanceTraveled: { p10: number; p50: number; p90: number };
}