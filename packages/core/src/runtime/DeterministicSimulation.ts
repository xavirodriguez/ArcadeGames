import { SeededRandom } from "../random/SeededRandom";

/**
 * Explicit three-clock counters separating application cadence, visual presentation,
 * and authoritative deterministic gameplay simulation.
 * @public
 */
export interface SimulationClocks {
  /** Monotonic step counter advancing on every application tick (including menus/pause). */
  readonly applicationStep: number;
  /** Monotonic visual counter advancing during presentation; never hashed into gameplay state. */
  readonly presentationTick: number;
  /** Authoritative gameplay counter advancing only when simulation is active. */
  readonly simulationTick: number;
}

/**
 * Optional deterministic base class formalizing the 3-clock model and isolated
 * `gameplayRng` / `presentationRng` streams for hybrid or non-ECS simulations.
 * @public
 */
export abstract class DeterministicSimulationBase {
  public readonly gameplayRng: SeededRandom;
  public readonly presentationRng: SeededRandom;

  private _applicationStep = 0;
  private _presentationTick = 0;
  private _simulationTick = 0;

  constructor(seed: number, presentationSalt = 0x9e3779b9) {
    const normalizedSeed = seed >>> 0;
    this.gameplayRng = new SeededRandom(normalizedSeed);
    this.presentationRng = new SeededRandom((normalizedSeed ^ presentationSalt) >>> 0);
  }

  public get applicationStep(): number {
    return this._applicationStep;
  }

  public get presentationTick(): number {
    return this._presentationTick;
  }

  public get simulationTick(): number {
    return this._simulationTick;
  }

  public getClocks(): SimulationClocks {
    return {
      applicationStep: this._applicationStep,
      presentationTick: this._presentationTick,
      simulationTick: this._simulationTick,
    };
  }

  /** Advances `applicationStep` (called once per fixed loop tick regardless of pause state). */
  protected advanceApplicationClock(): void {
    this._applicationStep++;
  }

  /** Advances `presentationTick` (safe to skip or throttle without affecting gameplay determinism). */
  protected advancePresentationClock(): void {
    this._presentationTick++;
  }

  /** Advances `simulationTick` (called only when authoritative gameplay advances). */
  protected advanceSimulationClock(): void {
    this._simulationTick++;
  }

  /** Resets clocks and re-seeds both isolated RNG streams deterministically. */
  protected resetClocksAndRng(seed: number, presentationSalt = 0x9e3779b9): void {
    const normalizedSeed = seed >>> 0;
    this._applicationStep = 0;
    this._presentationTick = 0;
    this._simulationTick = 0;
    this.gameplayRng.setSeed(normalizedSeed);
    this.presentationRng.setSeed((normalizedSeed ^ presentationSalt) >>> 0);
  }
}
