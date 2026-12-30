import { useEffect, useRef, useState, useCallback, type RefObject } from "react";
import {
  installWindowTestHarness,
  ManifestAudioController,
  type BaseGame,
  type BaseGameConfig,
  type GameTestHarness,
  type ManifestAudioData,
} from "@arcadekernel/core";
import type { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { WebInputController, type WebInputControllerOptions } from "./WebInputController";

/** Constructor signature accepted by {@link useArcadeGame} and {@link mountArcadeCanvasGame}. @public */
export type ArcadeGameConstructor<
  TGame extends BaseGame<TState, TInput, any, any, any>,
  TState = TGame extends BaseGame<infer S, any, any, any, any> ? S : unknown,
  TInput extends object = TGame extends BaseGame<any, infer I, any, any, any> ? I : Record<string, unknown>
> = new (config: BaseGameConfig<any, any, TInput, any>) => TGame;

/**
 * Options for mounting a Web Canvas game via {@link useArcadeGame} or {@link mountArcadeCanvasGame}.
 * @public
 */
export interface UseArcadeGameOptions<
  TGame extends BaseGame<TState, TInput, any, any, any>,
  TState,
  TInput extends object = Record<string, unknown>
> {
  readonly seed?: number;
  readonly gameOptions?: Record<string, unknown>;
  readonly hudIntervalMs?: number;
  readonly useSyncInit?: boolean;
  readonly inputOptions?: WebInputControllerOptions;
  readonly layerRegistry?: RenderLayerToggleRegistry;
  readonly audioController?: ManifestAudioController;
  readonly audioManifest?: string | ManifestAudioData;
  readonly testHarnessKey?: string;
  readonly onConfigureRenderer?: (renderer: CanvasRenderer, game: TGame) => void;
  readonly onFrameInput?: (input: WebInputController, game: TGame, dt: number) => void;
}

/**
 * Headless/imperative Web Canvas game mount controller shared by {@link useArcadeGame}.
 * @public
 */
export interface MountedArcadeCanvasGame<
  TGame extends BaseGame<TState, TInput, any, any, any>,
  TState,
  TInput extends object = Record<string, unknown>
> {
  readonly game: TGame;
  readonly renderer: CanvasRenderer;
  readonly input: WebInputController;
  readonly harness?: GameTestHarness<TState, TInput>;
  syncSize(): void;
  dispose(): void;
}

/**
 * Imperatively mounts an {@link ArcadeGameConstructor} onto an `HTMLCanvasElement`,
 * wiring resize observation, DPR `ScreenConfig` sync, `CanvasRenderer`, `WebInputController`,
 * throttled HUD snapshot emission, and optional `TestHarness` cleanup.
 * @public
 */
export function mountArcadeCanvasGame<
  TGame extends BaseGame<any, any, any, any, any>,
  TState = TGame extends BaseGame<infer S, any, any, any, any> ? S : unknown,
  TInput extends object = TGame extends BaseGame<any, infer I, any, any, any> ? I : Record<string, unknown>
>(
  GameClass: new (config: BaseGameConfig<any, any, any, any>) => TGame,
  canvas: HTMLCanvasElement,
  options: UseArcadeGameOptions<TGame, TState, TInput> & {
    onHudState?: (state: TState) => void;
    onReady?: (mounted: MountedArcadeCanvasGame<TGame, TState, TInput>) => void;
  } = {}
): MountedArcadeCanvasGame<TGame, TState, TInput> {
  const renderer = new CanvasRenderer();
  if (options.layerRegistry) {
    renderer.setLayerRegistry(options.layerRegistry);
  }

  const input = new WebInputController(options.inputOptions);
  if (typeof window !== "undefined") {
    input.attach();
  }

  const game = new GameClass({
    canvas,
    headless: false,
    seed: options.seed,
    gameOptions: options.gameOptions,
    autoStart: true,
  });

  game.getWorld().setResource("TouchInputState", input.getTouchState());

  const syncSize = () => {
    const rect = typeof canvas.getBoundingClientRect === "function"
      ? canvas.getBoundingClientRect()
      : { width: canvas.width || 800, height: canvas.height || 600 };
    const width = Math.max(1, Math.round(rect.width || canvas.width || 800));
    const height = Math.max(1, Math.round(rect.height || canvas.height || 600));
    const pixelRatio = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const screenConfig = { width, height, pixelRatio };
    game.getWorld().setResource("ScreenConfig", screenConfig);
    renderer.syncSize(canvas, screenConfig);
  };

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => syncSize());
    resizeObserver.observe(canvas);
  }

  const hudIntervalMs = options.hudIntervalMs ?? 80;
  let lastHudMs = 0;

  const loop = game.getGameLoop();
  const unsubUpdate = loop.subscribeUpdate((dt) => {
    if (options.onFrameInput) {
      options.onFrameInput(input, game, dt);
    } else {
      input.applyToGame(game, dt);
    }
  });

  const ctx = canvas.getContext("2d");
  const unsubRender = loop.subscribeRender(() => {
    if (ctx) {
      renderer.render(game.getWorld(), ctx);
    }
    if (options.onHudState) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now - lastHudMs >= hudIntervalMs) {
        lastHudMs = now;
        options.onHudState(game.getGameState());
      }
    }
  });

  let audioUnlockCleanup: (() => void) | undefined;
  if (options.audioController) {
    audioUnlockCleanup = options.audioController.installGestureUnlock();
    if (options.audioManifest !== undefined) {
      void options.audioController.loadManifest(options.audioManifest);
    }
  }

  const harness = options.testHarnessKey
    ? installWindowTestHarness(game, undefined, options.testHarnessKey)
    : undefined;

  const mounted: MountedArcadeCanvasGame<TGame, TState, TInput> = {
    game,
    renderer,
    input,
    harness,
    syncSize,
    dispose: () => {
      resizeObserver?.disconnect();
      unsubUpdate();
      unsubRender();
      audioUnlockCleanup?.();
      harness?.dispose();
      input.dispose();
      game.destroy();
    },
  };

  options.onConfigureRenderer?.(renderer, game);
  syncSize();

  if (options.useSyncInit) {
    game.initSync();
    options.onHudState?.(game.getGameState());
    options.onReady?.(mounted);
  } else {
    void game.init().then(() => {
      syncSize();
      options.onHudState?.(game.getGameState());
      options.onReady?.(mounted);
    });
  }

  return mounted;
}

/**
 * Result returned by {@link useArcadeGame}.
 * @public
 */
export interface UseArcadeGameResult<
  TGame extends BaseGame<TState, TInput, any, any, any>,
  TState,
  TInput extends object = Record<string, unknown>
> {
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  readonly game: TGame | null;
  readonly hudState: TState | null;
  readonly input: WebInputController | null;
  readonly isReady: boolean;
  readonly restart: (seed?: number) => Promise<void>;
}

/**
 * Pure Web React hook mounting an ArcadeKernel game onto a `<canvas>` with automatic
 * resize/DPR synchronization, unified input edge tracking, throttled HUD snapshots,
 * and clean unmount disposal.
 * @public
 */
export function useArcadeGame<
  TGame extends BaseGame<any, any, any, any, any>,
  TState = TGame extends BaseGame<infer S, any, any, any, any> ? S : unknown,
  TInput extends object = TGame extends BaseGame<any, infer I, any, any, any> ? I : Record<string, unknown>
>(
  GameClass: (new (config: BaseGameConfig<any, any, any, any>) => TGame) | null,
  options: UseArcadeGameOptions<TGame, TState, TInput> = {}
): UseArcadeGameResult<TGame, TState, TInput> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef<MountedArcadeCanvasGame<TGame, TState, TInput> | null>(null);
  const [game, setGame] = useState<TGame | null>(null);
  const [hudState, setHudState] = useState<TState | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!GameClass || !canvas) {
      setGame(null);
      setIsReady(false);
      return;
    }

    const mounted = mountArcadeCanvasGame(GameClass, canvas, {
      ...options,
      onHudState: (state) => setHudState(state),
      onReady: (m) => {
        setGame(m.game);
        setIsReady(true);
      },
    });
    mountedRef.current = mounted;

    return () => {
      mounted.dispose();
      mountedRef.current = null;
      setGame(null);
      setIsReady(false);
    };
  }, [GameClass, options.seed]);

  const restart = useCallback(async (seed?: number) => {
    const mounted = mountedRef.current;
    if (!mounted) return;
    await mounted.game.restart(seed);
    mounted.syncSize();
    setHudState(mounted.game.getGameState());
  }, []);

  return {
    canvasRef,
    game,
    hudState,
    input: mountedRef.current?.input ?? null,
    isReady,
    restart,
  };
}
