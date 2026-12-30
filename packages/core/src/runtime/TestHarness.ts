import type { BaseGame } from "./BaseGame";
import type { ComponentRegistry } from "../ecs/World";
import type { EventRegistry } from "../events/EventBus";

/**
 * Standardized automation contract exposed by {@link createGameTestHarness} for E2E and headless tests.
 * @public
 */
export interface GameTestHarness<
  TState = unknown,
  TInput extends object = Record<string, unknown>
> {
  /** Advances the simulation by `ticks` fixed steps of `dt` seconds (defaults to `1/60`, `1`). */
  step(dt?: number, ticks?: number): TState;
  /** Injects partial input state overrides into the game's input system. */
  setInput(input: Partial<TInput>): void;
  /** Returns the current game state snapshot and tick count. */
  getState(): { tick: number; state: TState; isGameOver: boolean };
  /** Restarts the game session deterministically with optional seed override. */
  restart(seed?: number): Promise<void>;
  /** Optional chapter switcher hook supplied by campaign hosts. */
  setChapter?(chapterIdOrIndex: string | number): void;
  /** Detaches the harness from any window global it was installed onto. */
  dispose(): void;
}

/**
 * Options configuring {@link createGameTestHarness}.
 * @public
 */
export interface GameTestHarnessOptions {
  readonly onSetChapter?: (chapterIdOrIndex: string | number) => void;
  readonly onAfterStep?: () => void;
}

/**
 * Creates a deterministic {@link GameTestHarness} around any {@link BaseGame} instance.
 * @public
 */
export function createGameTestHarness<
  TState,
  TInput extends object,
  TComponents extends ComponentRegistry,
  TEvents extends EventRegistry
>(
  game: BaseGame<TState, TInput, TComponents, TEvents, any>,
  options: GameTestHarnessOptions = {}
): GameTestHarness<TState, TInput> {
  let cleanupWindow: (() => void) | null = null;

  const harness: GameTestHarness<TState, TInput> = {
    step(dt = 1 / 60, ticks = 1): TState {
      const count = Math.max(1, Math.floor(ticks));
      for (let i = 0; i < count; i++) {
        game.update(dt);
      }
      options.onAfterStep?.();
      return game.getGameState();
    },
    setInput(input: Partial<TInput>): void {
      game.setInputState(input);
    },
    getState() {
      return {
        tick: game.tick,
        state: game.getGameState(),
        isGameOver: game.isGameOver(),
      };
    },
    async restart(seed?: number): Promise<void> {
      await game.restart(seed);
      options.onAfterStep?.();
    },
    ...(options.onSetChapter ? { setChapter: options.onSetChapter } : {}),
    dispose(): void {
      cleanupWindow?.();
      cleanupWindow = null;
    },
  };

  return harness;
}

/**
 * Attaches a {@link GameTestHarness} onto a global object (e.g. `window.__juego`) and returns
 * the harness whose `dispose()` removes the property.
 * @public
 */
export function installWindowTestHarness<
  TState,
  TInput extends object,
  TComponents extends ComponentRegistry,
  TEvents extends EventRegistry
>(
  game: BaseGame<TState, TInput, TComponents, TEvents, any>,
  target: Record<string, unknown> | undefined =
    typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : undefined,
  propertyName = "__arcadeTest",
  options: GameTestHarnessOptions = {}
): GameTestHarness<TState, TInput> {
  const harness = createGameTestHarness(game, options);
  const originalDispose = harness.dispose;

  if (target) {
    target[propertyName] = harness;
    harness.dispose = () => {
      if (target[propertyName] === harness) {
        delete target[propertyName];
      }
      originalDispose();
    };
  }

  return harness;
}
