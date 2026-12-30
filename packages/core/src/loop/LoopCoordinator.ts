import { normalizeError } from "../diagnostics";
import type { FrameScheduler } from "./FrameScheduler";
import { GameLoop, type RenderFrameMeta } from "./GameLoop";

/**
 * Execution stage reported by {@link LoopCoordinator} error isolation.
 * @public
 */
export type LoopStage = "simulation" | "render" | "hud";

/**
 * View-layer render sink attached to a {@link LoopCoordinator}.
 * Can be mounted and unmounted dynamically (e.g. tab switch, screen rotation,
 * Skia/WebGL2 unmount) without interrupting authoritative simulation or replay clocks.
 * @public
 */
export interface RenderSink<TInput = unknown> {
  /** Renders the current frame using real frame metadata and the latest sampled input. */
  render(meta: RenderFrameMeta, input: TInput): void;
  /** Optional continuous audio modulation update driven by `rawDt` in seconds. */
  onAudioUpdate?(rawDt: number): void;
  /** Optional cleanup hook invoked when the sink is detached or the coordinator stops. */
  onDetach?(): void;
}

/**
 * Configuration options for {@link LoopCoordinator}.
 * @public
 */
export interface LoopCoordinatorConfig<TInput = unknown> {
  /** Fixed simulation timestep in seconds (defaults to `1 / 60`). */
  readonly step?: number;
  /** Maximum frame delta clamp in seconds (defaults to `0.25`). */
  readonly maxDelta?: number;
  /** Timing/RAF scheduler implementation. */
  readonly scheduler?: FrameScheduler;
  /** When true, caller drives frames synchronously via {@link LoopCoordinator.stepFrame}. */
  readonly manual?: boolean;
  /** Cadence interval for the throttled HUD callback in seconds (defaults to `0.08`, ~12.5 Hz). */
  readonly hudIntervalSec?: number;
  /** When true (default), exceptions in the `simulation` stage are reported via `onError` instead of aborting the loop. */
  readonly isolateSimulationErrors?: boolean;
  /** Optional initial render sink to attach immediately. */
  readonly renderer?: RenderSink<TInput> | null;
}

/**
 * Lifecycle and stage callbacks wired into {@link LoopCoordinator}.
 * @public
 */
export interface LoopCoordinatorCallbacks<TInput = unknown> {
  /** Samples the current frame input state. */
  getInput: () => TInput;
  /** Advances authoritative simulation or replay by one fixed step `dt` (in seconds). */
  onSimulationStep: (dt: number, input: TInput) => void;
  /** Optional throttled HUD notification executed at `hudIntervalSec`. */
  onHudTick?: () => void;
  /** Optional non-fatal stage error reporter (`"simulation" | "render" | "hud"`). */
  onError?: (stage: LoopStage, error: Error) => void;
}

/**
 * Coordinates a fixed-timestep {@link GameLoop} independently from any mounted view/renderer.
 *
 * @remarks
 * - Keeps simulation/replay ticking even when no {@link RenderSink} is attached (`detachRenderer()`).
 * - Isolates failures per stage (`"simulation" | "render" | "hud"`) so view or HUD errors never
 *   freeze the authoritative clock.
 * - Exposes synchronous `stepFrame(nowMs)` for deterministic headless tests and custom drivers.
 * @public
 */
export class LoopCoordinator<TInput = unknown> {
  private readonly loop: GameLoop;
  private readonly callbacks: LoopCoordinatorCallbacks<TInput>;
  private readonly isolateSimulationErrors: boolean;
  private renderer: RenderSink<TInput> | null;
  private lastInput: TInput | undefined = undefined;
  private hasLastInput = false;

  constructor(
    config: LoopCoordinatorConfig<TInput>,
    callbacks: LoopCoordinatorCallbacks<TInput>
  ) {
    this.callbacks = callbacks;
    this.isolateSimulationErrors = config.isolateSimulationErrors ?? true;
    this.renderer = config.renderer ?? null;

    this.loop = new GameLoop({
      step: config.step,
      maxDelta: config.maxDelta,
      scheduler: config.scheduler,
      manual: config.manual,
      isolateStageErrors: true,
      onStageError: (stage, error) => {
        this.reportStageError(stage === "update" ? "simulation" : stage, error);
      },
    });

    this.loop.subscribeUpdate((dt) => this.runSimulationStep(dt));
    this.loop.subscribeRender((alpha, rawDt, meta) => {
      this.runRender(
        meta ?? { alpha, rawDt, nowMs: 0 }
      );
    });

    if (callbacks.onHudTick) {
      const hudIntervalSec = config.hudIntervalSec ?? 0.08;
      this.loop.subscribeCadenced(hudIntervalSec, () => {
        this.callbacks.onHudTick?.();
      });
    }
  }

  /** Whether the underlying loop is actively running. */
  public get isRunning(): boolean {
    return this.loop.running;
  }

  /** Whether a {@link RenderSink} is currently attached. */
  public get hasRenderer(): boolean {
    return this.renderer !== null;
  }

  /** Attaches (or replaces) the active {@link RenderSink}, calling `onDetach()` on the prior sink if replaced. */
  public attachRenderer(sink: RenderSink<TInput>): void {
    if (this.renderer && this.renderer !== sink) {
      this.safeDetach(this.renderer);
    }
    this.renderer = sink;
  }

  /** Detaches the active {@link RenderSink} and invokes `onDetach()` without stopping simulation. */
  public detachRenderer(): void {
    if (!this.renderer) return;
    const prev = this.renderer;
    this.renderer = null;
    this.safeDetach(prev);
  }

  /** Starts the coordinated loop. */
  public start(): void {
    this.loop.start();
  }

  /** Stops the coordinated loop and notifies the attached sink's `onDetach()` if present. */
  public stop(): void {
    this.loop.stop();
    if (this.renderer) {
      this.safeDetach(this.renderer);
    }
  }

  /** Pauses loop progression. */
  public pause(): void {
    this.loop.pause();
  }

  /** Resumes loop progression and resets HUD cadenced accumulators. */
  public resume(): void {
    this.loop.resume();
  }

  /** Executes a single deterministic frame at timestamp `nowMs` (ms). */
  public stepFrame(nowMs?: number): void {
    this.loop.stepFrame(nowMs);
  }

  private safeDetach(sink: RenderSink<TInput>): void {
    try {
      sink.onDetach?.();
    } catch (err) {
      this.reportStageError("render", normalizeError(err));
    }
  }

  private reportStageError(stage: LoopStage, error: Error): void {
    if (this.callbacks.onError) {
      try {
        this.callbacks.onError(stage, error);
        return;
      } catch {
        // Avoid masking original stage error if reporter throws.
      }
    }
    console.warn(`[LoopCoordinator] Error in ${stage} stage:`, error);
  }

  private runSimulationStep(dt: number): void {
    if (!this.isolateSimulationErrors) {
      const input = this.callbacks.getInput();
      this.lastInput = input;
      this.hasLastInput = true;
      this.callbacks.onSimulationStep(dt, input);
      return;
    }

    try {
      const input = this.callbacks.getInput();
      this.lastInput = input;
      this.hasLastInput = true;
      this.callbacks.onSimulationStep(dt, input);
    } catch (err) {
      this.reportStageError("simulation", normalizeError(err));
    }
  }

  private runRender(meta: RenderFrameMeta): void {
    const sink = this.renderer;
    if (!sink) return;

    const input = this.callbacks.getInput();
    this.lastInput = input;
    this.hasLastInput = true;

    sink.onAudioUpdate?.(meta.rawDt);
    sink.render(meta, this.hasLastInput ? (this.lastInput as TInput) : input);
  }
}
