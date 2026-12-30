import { FrameScheduler, browserFrameScheduler } from "./FrameScheduler";
import { GameErrorReporter, normalizeError, ENGINE_VERSION, GameErrorPhase } from "../diagnostics";

declare global {
  var __ACTIVE_GAME_LOOPS__: Array<{ stop: () => void }> | undefined;
}

/**
 * Diagnostic context options provided to GameLoop for error reporting.
 * @public
 */
export interface GameLoopErrorContext {
  gameId?: string;
  sessionId?: string;
  gitCommit?: string;
  deploymentId?: string;
  environment?: string;
}

/**
 * Execution stage emitted by {@link GameLoop} stage error isolation.
 * @public
 */
export type GameLoopStage = "update" | "render" | "hud";

/**
 * Metadata passed to render subscribers alongside `(alpha, rawDeltaSeconds)`.
 * @remarks
 * Note that the passed object may be reused across frames to avoid per-frame allocations;
 * consumers should read its fields synchronously rather than retaining the reference.
 * @public
 */
export interface RenderFrameMeta {
  /** Fractional leftover accumulator ratio in `[0, 1)`. */
  readonly alpha: number;
  /** Real elapsed frame delta in seconds, clamped to `[0, maxDelta]`. */
  readonly rawDt: number;
  /** Monotonic scheduler timestamp in milliseconds for this frame. */
  readonly nowMs: number;
}

/**
 * Callback function signature executed on render frame updates.
 *
 * @param alpha - Fractional leftover accumulator ratio between 0.0 and 1.0 for sub-frame visual interpolation.
 * @param rawDeltaSeconds - Clamped real frame delta in seconds for visual-only FX/audio modulation.
 * @param meta - Optional frame metadata object (`alpha`, `rawDt`, `nowMs`).
 * @public
 */
export type RenderCallback = (
  alpha: number,
  rawDeltaSeconds: number,
  meta?: RenderFrameMeta
) => void;

/**
 * Callback function signature executed on fixed simulation update steps.
 *
 * @param dt - Fixed delta time step strictly in seconds (e.g. 1/60 ~ 0.01667).
 * @public
 */
export type UpdateCallback = (dt: number) => void;

/**
 * Configuration options for the GameLoop.
 * @public
 */
export interface GameLoopConfig {
  /**
   * The fixed timestep in seconds. Defaults to 1/60.
   */
  step?: number;
  /**
   * The maximum allowed delta time per frame in seconds to prevent "spiral of death".
   */
  maxDelta?: number;
  /**
   * The scheduler used for timing and frame requests.
   */
  scheduler?: FrameScheduler;
  /**
   * If true, the loop will not automatically schedule frames.
   * Useful when an external driver (like Reanimated) calls `tick()` manually.
   */
  manual?: boolean;
  /**
   * Optional callback triggered when the loop is manual, running, and no tick has been received for the timeout duration.
   */
  onWatchdogTimeout?: () => void;
  /**
   * Watchdog timeout in milliseconds. Defaults to 5000.
   */
  watchdogTimeout?: number;
  /**
   * Optional error reporter for recording critical loop exceptions.
   */
  errorReporter?: GameErrorReporter;
  /**
   * When true, exceptions thrown in `render` or `hud` subscribers are reported
   * via `onStageError` without stopping the simulation loop.
   */
  isolateStageErrors?: boolean;
  /** Optional callback invoked when a loop stage throws under `isolateStageErrors`. */
  onStageError?: (stage: GameLoopStage, error: Error) => void;
  gameId?: string;
  sessionId?: string;
  gitCommit?: string;
  deploymentId?: string;
  environment?: string;
}

/**
 * A platform-agnostic game loop implementation using a fixed-timestep accumulator.
 *
 * @remarks
 * The `GameLoop` decouples internal physics/simulation updates from rendering frame rates using a fixed-timestep accumulator.
 *
 * **Key Architectural Modes & Lifecycle Rules**:
 * - **Automatic Mode (`manual: false`)**: Uses a {@link FrameScheduler} (e.g. `browserFrameScheduler` or `requestAnimationFrame`) to continuously run `tick()`.
 * - **Manual Mode (`manual: true`)**: Allows external drivers (such as React Native Reanimated or custom tickers) to call `tick()` directly.
 * - **Watchdog Protection**: In manual mode, a watchdog timer monitors tick intervals. If no `tick()` is received within `watchdogTimeout` ms (default 5000ms), `onWatchdogTimeout` fires to alert of driver stalls.
 * - **Spiral of Death Mitigation**: Clamps `deltaTime` to `maxDelta` (default 0.25s) to avoid unrecoverable simulation lag cascades under heavy loads.
 * - **Delta Units**: Update callbacks receive delta time strictly in seconds (e.g. `1/60 ~ 0.01667`).
 * - **Render Interpolation**: Render callbacks receive an `alpha` factor (`0.0 \<= alpha \< 1.0`) representing fractional leftover time in the accumulator for sub-frame visual interpolation.
 *
 * @public
 */
export class GameLoop {
  private renderSubscribers: Set<RenderCallback> = new Set();
  private attachedRenderer: RenderCallback | null = null;
  private updateSubscribers: Set<UpdateCallback> = new Set();
  private hudSubscribers: Set<{ intervalMs: number; elapsedMs: number; callback: () => void }> = new Set();
  private errorSubscribers: Set<(err: Error) => void> = new Set();
  private readonly isolateStageErrors: boolean;
  private readonly onStageError?: (stage: GameLoopStage, error: Error) => void;
  private lastError: Error | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private readonly step: number;
  private readonly maxDelta: number;
  private readonly scheduler: FrameScheduler;
  public manual: boolean;
  private isRunning = false;
  private isPaused = false;
  private frameHandle: unknown;
  private readonly frameMetaScratch: { alpha: number; rawDt: number; nowMs: number } = {
    alpha: 0,
    rawDt: 0,
    nowMs: 0,
  };

  private lastTickTime = 0;
  private watchdogIntervalId: ReturnType<typeof setInterval> | undefined = undefined;
  private readonly watchdogTimeout: number;
  private readonly onWatchdogTimeout?: () => void;

  private errorReporter?: GameErrorReporter;
  private gameId?: string;
  private sessionId?: string;
  private gitCommit?: string;
  private deploymentId?: string;
  private environment?: string;

  constructor(config: GameLoopConfig = {}) {
    this.step = config.step ?? 1 / 60;
    this.maxDelta = config.maxDelta ?? 0.25;
    this.scheduler = config.scheduler ?? browserFrameScheduler;
    this.manual = config.manual ?? false;
    // A browser-only consumer may not provide Node's process global.
    const isTestEnvironment =
      typeof process !== "undefined" && process.env.NODE_ENV === "test";
    // In test mode allow a larger watchdog timeout to avoid false positives.
    const defaultTimeout = isTestEnvironment ? 60_000 : 5000;
    this.watchdogTimeout = config.watchdogTimeout ?? defaultTimeout;
    this.onWatchdogTimeout = config.onWatchdogTimeout;
    this.errorReporter = config.errorReporter;
    this.isolateStageErrors = config.isolateStageErrors ?? false;
    this.onStageError = config.onStageError;
    this.gameId = config.gameId;
    this.sessionId = config.sessionId;
    this.gitCommit = config.gitCommit;
    this.deploymentId = config.deploymentId;
    this.environment = config.environment;

    // Register this GameLoop globally for Jest teardown (test mode only).
    if (isTestEnvironment) {
      const activeLoops = (globalThis.__ACTIVE_GAME_LOOPS__ ??= []);
      activeLoops.push(this);
    }
  }

  /**
   * Sets error reporter and context details for loop tick exception reporting.
   */
  public setErrorReporter(reporter: GameErrorReporter, context: GameLoopErrorContext = {}): void {
    this.errorReporter = reporter;
    this.gameId = context.gameId;
    this.sessionId = context.sessionId;
    this.gitCommit = context.gitCommit;
    this.deploymentId = context.deploymentId;
    this.environment = context.environment;
  }

  /**
   * Whether the loop is currently active.
   */
  public get running(): boolean {
    return this.isRunning;
  }

  private resetHudAccumulators(): void {
    this.hudSubscribers.forEach((entry) => {
      entry.elapsedMs = 0;
    });
  }

  /**
   * Starts the game loop.
   */
  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = this.scheduler.now();
    this.lastTickTime = Date.now();
    this.resetHudAccumulators();
    if (!this.manual) {
      this.frameHandle = this.scheduler.requestFrame(this.loop);
    } else {
      this.startWatchdog();
    }
  }

  /**
   * Stops the game loop.
   */
  public stop() {
    this.isRunning = false;
    if (this.frameHandle !== undefined) {
      this.scheduler.cancelFrame(this.frameHandle);
      this.frameHandle = undefined;
    }
    this.stopWatchdog();
  }

  /**
   * Pauses the game loop.
   */
  public pause() {
    this.isPaused = true;
    this.stopWatchdog();
  }

  /**
   * Resumes the game loop.
   */
  public resume() {
    this.isPaused = false;
    this.lastTime = this.scheduler.now();
    this.lastTickTime = Date.now();
    this.resetHudAccumulators();
    if (this.manual) {
      this.startWatchdog();
    }
  }

  /**
   * Stops the internal automatic loop and switches to manual mode.
   */
  public stopInternalLoop() {
    this.manual = true;
    if (this.frameHandle !== undefined) {
      this.scheduler.cancelFrame(this.frameHandle);
      this.frameHandle = undefined;
    }
    this.startWatchdog();
  }

  private startWatchdog() {
    this.stopWatchdog();
    if (!this.manual || !this.isRunning || this.isPaused) return;

    this.watchdogIntervalId = setInterval(() => {
      if (this.isRunning && !this.isPaused) {
        const elapsed = Date.now() - this.lastTickTime;
        if (elapsed > this.watchdogTimeout) {
          console.warn(`[GameLoop] Watchdog alert: No tick received in manual mode for ${elapsed}ms (timeout: ${this.watchdogTimeout}ms). External driver might be stalled.`);
          if (this.onWatchdogTimeout) {
            this.onWatchdogTimeout();
          }
        }
      }
    }, 1000);

    if (
      typeof this.watchdogIntervalId === "object" &&
      this.watchdogIntervalId !== null &&
      "unref" in this.watchdogIntervalId &&
      typeof (this.watchdogIntervalId as { unref?: () => void }).unref === "function"
    ) {
      (this.watchdogIntervalId as { unref: () => void }).unref();
    }
  }

  private stopWatchdog() {
    if (this.watchdogIntervalId !== undefined) {
      clearInterval(this.watchdogIntervalId);
      this.watchdogIntervalId = undefined;
    }
  }

  /**
   * Executes a single tick of the game loop.
   * @param currentTime - The current time in milliseconds. If not provided, the scheduler's time is used.
   */
  public tick(currentTime?: number) {
    if (!this.isRunning) return;

    this.lastTickTime = Date.now();
    let currentPhase: GameErrorPhase = "update";

    try {
      // Use scheduler time if not provided
      const now = currentTime ?? this.scheduler.now();

      if (this.isPaused) {
        this.lastTime = now;
        return;
      }

      let deltaTime = (now - this.lastTime) / 1000;
      this.lastTime = now;

      // Clamp backwards clock jumps and prevent spiral of death
      if (deltaTime < 0) {
        deltaTime = 0;
      } else if (deltaTime > this.maxDelta) {
        deltaTime = this.maxDelta;
      }

      this.accumulator += deltaTime;

      while (this.isRunning && this.accumulator >= this.step) {
        // NOTE: The update subscriber receives deltaTime strictly in seconds (e.g. 1/60 ~ 0.01667 seconds).
        // Systems in this engine (such as AnimationSystem, TTLSystem, JuiceSystem, ComboSystem, ScreenShakeSystem, ParticleSystem)
        // must expect and process delta time consistently in seconds.
        this.updateSubscribers.forEach(sub => sub(this.step));
        this.accumulator -= this.step;
      }

      if (!this.isRunning) return;

      currentPhase = "render";
      const alpha = this.accumulator / this.step;
      this.frameMetaScratch.alpha = alpha;
      this.frameMetaScratch.rawDt = deltaTime;
      this.frameMetaScratch.nowMs = now;
      const runRender = (sub: RenderCallback) => {
        if (!this.isolateStageErrors) {
          sub(alpha, deltaTime, this.frameMetaScratch);
          return;
        }
        try {
          sub(alpha, deltaTime, this.frameMetaScratch);
        } catch (renderErr) {
          const normalized = normalizeError(renderErr);
          this.lastError = normalized;
          this.onStageError?.("render", normalized);
          this.errorSubscribers.forEach(s => s(normalized));
        }
      };

      this.renderSubscribers.forEach(runRender);
      if (this.attachedRenderer) {
        runRender(this.attachedRenderer);
      }

      if (this.hudSubscribers.size > 0) {
        const deltaMs = deltaTime * 1000;
        this.hudSubscribers.forEach((entry) => {
          entry.elapsedMs += deltaMs;
          if (entry.elapsedMs >= entry.intervalMs) {
            entry.elapsedMs = 0;
            if (!this.isolateStageErrors) {
              entry.callback();
            } else {
              try {
                entry.callback();
              } catch (hudErr) {
                const normalized = normalizeError(hudErr);
                this.lastError = normalized;
                this.onStageError?.("hud", normalized);
                this.errorSubscribers.forEach(s => s(normalized));
              }
            }
          }
        });
      }
    } catch (error: unknown) {
      this.stop();
      this.lastError = normalizeError(error);

      if (this.errorReporter) {
        this.errorReporter.report({
          timestamp: Date.now(),
          error: this.lastError,
          context: {
            gameId: this.gameId ?? "unknown",
            engineVersion: ENGINE_VERSION,
            sessionId: this.sessionId ?? "unknown",
            phase: currentPhase,
            gitCommit: this.gitCommit,
            deploymentId: this.deploymentId,
            environment: this.environment
          }
        });
      } else {
        console.error("[GameLoop] Critical exception in tick, stopping loop:", this.lastError);
      }

      this.errorSubscribers.forEach(sub => sub(this.lastError!));
      throw error;
    }
  }

  private loop = (currentTime: number) => {
    this.tick(currentTime);

    if (this.isRunning && !this.manual) {
      this.frameHandle = this.scheduler.requestFrame(this.loop);
    }
  };

  /**
   * Subscribes a callback to be called every fixed update step.
   * @param callback - The callback receiving the fixed delta time.
   * @returns A function to unsubscribe.
   */
  public subscribeUpdate(callback: UpdateCallback): () => void {
    this.updateSubscribers.add(callback);
    return () => this.updateSubscribers.delete(callback);
  }

  /**
   * Subscribes a callback to be called every frame for rendering.
   * @param callback - The callback receiving the interpolation alpha and clamped raw frame delta in seconds.
   * @returns A function to unsubscribe.
   */
  public subscribeRender(callback: RenderCallback): () => void {
    this.renderSubscribers.add(callback);
    return () => this.renderSubscribers.delete(callback);
  }

  /**
   * Attaches a single active view renderer callback (replacing any previous attachment).
   * Allows headless simulation/replay ticking when views are unmounted via {@link detachRenderer}.
   */
  public attachRenderer(callback: RenderCallback): void {
    this.attachedRenderer = callback;
  }

  /** Detaches the active view renderer without stopping the simulation loop. */
  public detachRenderer(): void {
    this.attachedRenderer = null;
  }

  /**
   * Executes a single synchronous frame advance; alias for {@link tick} suited for manual/headless drivers.
   * @param nowMs - Optional monotonic timestamp in milliseconds.
   */
  public stepFrame(nowMs?: number): void {
    this.tick(nowMs);
  }

  /**
   * Subscribes a cadenced callback executed at most once every `intervalSec` seconds.
   * @returns A function to unsubscribe.
   */
  public subscribeCadenced(intervalSec: number, callback: () => void): () => void {
    return this.subscribeHud(Math.max(0, intervalSec) * 1000, callback);
  }

  /**
   * Subscribes a throttled UI/HUD callback executed at most once every `intervalMs` milliseconds.
   * @returns A function to unsubscribe.
   */
  public subscribeHud(intervalMs: number, callback: () => void): () => void {
    const entry = { intervalMs: Math.max(0, intervalMs), elapsedMs: 0, callback };
    this.hudSubscribers.add(entry);
    return () => this.hudSubscribers.delete(entry);
  }

  /**
   * Returns the last encountered error, if any.
   */
  public getLastError(): Error | null {
    return this.lastError;
  }

  /**
   * Subscribes a callback to be notified of critical loop exceptions.
   * @param callback - The callback receiving the error.
   * @returns A function to unsubscribe.
   */
  public subscribeError(callback: (err: Error) => void): () => void {
    this.errorSubscribers.add(callback);
    return () => this.errorSubscribers.delete(callback);
  }
}
