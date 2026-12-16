import {
  ArcadeGameAdapter,
  MiniGameResult,
  MiniGameRunContext,
  EventBus,
  EventRegistry
} from "@tiny-aster/core";
import { applyStandardEncounterModifiers } from "../helpers/encounterHelpers";

/**
 * Minimal structural contract every minigame managed by an adapter must satisfy.
 * The base class only drives the lifecycle (`start`/`destroy`), binds completion
 * events through `getEventBus()`, and reads an optional `score` off the game
 * state (see `buildRunnerResult`). Concrete adapters parameterize `TGame` with
 * their real `BaseGame` subclass; a structural contract avoids coupling the
 * base to one game's registry variance.
 */
interface AnyBaseGame {
  start(): void;
  destroy(): void;
  getEventBus(): EventBus<EventRegistry>;
  /**
   * Typed as `object` (not `{ score?: number }`) because TypeScript's weak-type
   * rule rejects game states that share no property with an all-optional shape
   * (e.g. PongState exposes scoreP1/scoreP2 instead of score). `buildRunnerResult`
   * narrows `score` with an `in`-guard instead.
   */
  getGameState(): object;
}

/**
 * Abstract base class for ArcadeGameAdapter implementations in story/campaign encounters.
 * Encapsulates minigame initialization, modifier application, completion listener binding, and teardown.
 *
 * @typeParam TGame - The BaseGame subclass type managed by this adapter.
 * @public
 */
export abstract class BaseArcadeAdapter<TGame extends AnyBaseGame = AnyBaseGame> implements ArcadeGameAdapter {
  protected game: TGame | null = null;
  protected resultCallback: ((result: MiniGameResult) => void) | null = null;

  /**
   * Factory method implemented by subclasses to construct the minigame instance.
   *
   * @param context - The execution context containing seed and game options.
   * @returns New instance of TGame.
   */
  protected abstract createGame(context: MiniGameRunContext): TGame;

  /**
   * Formatting method implemented by subclasses to build the MiniGameResult payload.
   *
   * @param context - The run context.
   * @param payload - Optional event payload from game completion events.
   * @returns Formatted MiniGameResult.
   */
  protected abstract buildResult(context: MiniGameRunContext, payload?: Record<string, unknown>): MiniGameResult;

  /**
   * Custom hook to apply narrative modifiers to the game instance.
   *
   * @param game - The instantiated minigame.
   * @param context - The run context containing modifiers.
   */
  protected applyModifiers(game: TGame, context: MiniGameRunContext): void {
    applyStandardEncounterModifiers(game, context);
    const targetGame = game as Record<string, unknown>;
    for (const modifier of context.modifiers) {
      if (typeof modifier.targetProperty === "string" && modifier.value !== undefined) {
        targetGame[modifier.targetProperty] = modifier.value;
      }
    }
  }

  public initialize(context: MiniGameRunContext, _host: HTMLElement): void {
    const game = this.createGame(context);
    this.game = game;

    this.applyModifiers(game, context);

    game.start();

    const eventBus = game.getEventBus();
    if (eventBus) {
      const handleCompletion = (payload: unknown) => this.emitResult(context, payload);
      eventBus.on("game:over", handleCompletion);
      eventBus.on("level:completed", handleCompletion);
      eventBus.on("match:completed", handleCompletion);
    }
  }

  public onResult(callback: (result: MiniGameResult) => void): void {
    this.resultCallback = callback;
  }

  public emitResult(context: MiniGameRunContext, payload?: unknown): void {
    if (!this.resultCallback) return;
    const payloadRecord = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : undefined;
    const result = this.buildResult(context, payloadRecord);
    this.resultCallback(result);
  }

  public dispose(): void {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.resultCallback = null;
  }

  protected buildBaseEncounterResult(
    context: MiniGameRunContext,
    payload: Record<string, unknown> | undefined,
    defaultTargetScore: number,
    defaultDurationMs: number
  ): { score: number; completed: boolean; durationMs: number; secretsFound: string[] } {
    const score = typeof payload?.score === "number" ? payload.score : 0;
    const completed = typeof payload?.completed === "boolean" ? payload.completed : (score >= (context.config.targetScore ?? defaultTargetScore));
    const durationMs = typeof payload?.durationMs === "number" ? payload.durationMs : defaultDurationMs;
    const secretsFound: string[] = Array.isArray(payload?.secretsFound) ? (payload.secretsFound as string[]) : [];
    return { score, completed, durationMs, secretsFound };
  }

  protected buildRunnerResult(
    context: MiniGameRunContext,
    secretId: string,
    payload?: Record<string, unknown>
  ): MiniGameResult {
    const gameState = this.game?.getGameState();
    const rawStateScore =
      typeof gameState === "object" && gameState !== null && "score" in gameState
        ? gameState.score
        : undefined;
    const score = (payload?.score as number | undefined) ?? (typeof rawStateScore === "number" ? rawStateScore : 0);
    const completed = (payload?.completed as boolean | undefined) ?? (score >= (context.config.targetScore ?? 1500));
    const durationMs = (payload?.durationMs as number | undefined) ?? 35000;
    const collisions = (payload?.collisions as number | undefined) ?? 0;
    const distanceCovered = (payload?.distanceCovered as number | undefined) ?? 0;
    const secretsFound: string[] = Array.isArray(payload?.secretsFound)
      ? (payload.secretsFound as string[])
      : [];

    if (payload?.foundMemoryFragment) {
      secretsFound.push(secretId);
    }

    return {
      runId: context.runId,
      gameId: context.gameId,
      score,
      completed,
      durationMs,
      metrics: {
        collisions,
        distanceCovered
      },
      secretsFound
    };
  }
}
