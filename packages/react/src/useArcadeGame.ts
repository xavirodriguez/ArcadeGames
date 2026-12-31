import { useEffect, useRef, useState, useCallback, type RefObject } from "react";
import {
  GamePresentationShell,
  installWindowTestHarness,
  ManifestAudioController,
  type BaseGame,
  type BaseGameConfig,
  type BlueprintRegistryMap,
  type CoreComponentRegistry,
  type EventRegistry,
  type GameTestHarness,
  type ManifestAudioData,
} from "@arcadekernel/core";
import type { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { WebInputController, type WebInputControllerOptions } from "./WebInputController";

/** Constructor signature accepted by {@link useArcadeGame} and {@link mountArcadeCanvasGame}. @public */
export type ArcadeGameConstructor<
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = TGame extends BaseGame<infer S, infer _I, infer _C, infer _E, infer _B> ? S : unknown,
  TInput extends object = TGame extends BaseGame<infer _S, infer I, infer _C, infer _E, infer _B>
    ? I
    : Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
> = new (config: BaseGameConfig<TComponents, TEvents, TInput, TBlueprints>) => TGame;

/**
 * Options for mounting a Web Canvas game via {@link useArcadeGame} or {@link mountArcadeCanvasGame}.
 * @public
 */
export interface UseArcadeGameOptions<
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = unknown,
  TInput extends object = Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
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
  readonly onConfigureRenderer?: (renderer: CanvasRenderer<TComponents>, game: TGame) => void;
  readonly onFrameInput?: (input: WebInputController, game: TGame, dt: number) => void;
}

/**
 * Headless/imperative Web Canvas game mount controller shared by {@link useArcadeGame}.
 * @public
 */
export interface MountedArcadeCanvasGame<
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = unknown,
  TInput extends object = Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
> {
  readonly game: TGame;
  readonly renderer: CanvasRenderer<TComponents>;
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
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = TGame extends BaseGame<infer S, infer _I, infer _C, infer _E, infer _B> ? S : unknown,
  TInput extends object = TGame extends BaseGame<infer _S, infer I, infer _C, infer _E, infer _B>
    ? I
    : Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
>(
  GameClass: ArcadeGameConstructor<TGame, TState, TInput, TComponents, TEvents, TBlueprints>,
  canvas: HTMLCanvasElement,
  options: UseArcadeGameOptions<TGame, TState, TInput, TComponents, TEvents, TBlueprints> & {
    onHudState?: (state: TState) => void;
    onReady?: (
      mounted: MountedArcadeCanvasGame<TGame, TState, TInput, TComponents, TEvents, TBlueprints>
    ) => void;
  } = {}
): MountedArcadeCanvasGame<TGame, TState, TInput, TComponents, TEvents, TBlueprints> {
  const renderer = new CanvasRenderer<TComponents>();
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

  const shell = new GamePresentationShell<TComponents, TEvents, TInput, TBlueprints>(game, {
    canvas,
  });
  game.getWorld().setResource("TouchInputState", input.getTouchState());

  const syncSize = () => {
    shell.handleScreenResize();
    const screenConfig = shell.calculateScreenConfig();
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
      input.applyToGame<TInput>(game, dt);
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

  const mounted: MountedArcadeCanvasGame<TGame, TState, TInput, TComponents, TEvents, TBlueprints> = {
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
      shell.destroy();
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
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = unknown,
  TInput extends object = Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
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
  TGame extends BaseGame<TState, TInput, TComponents, TEvents, TBlueprints>,
  TState = TGame extends BaseGame<infer S, infer _I, infer _C, infer _E, infer _B> ? S : unknown,
  TInput extends object = TGame extends BaseGame<infer _S, infer I, infer _C, infer _E, infer _B>
    ? I
    : Record<string, unknown>,
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry,
  TBlueprints extends BlueprintRegistryMap<TComponents> = BlueprintRegistryMap<TComponents>
>(
  GameClass: ArcadeGameConstructor<TGame, TState, TInput, TComponents, TEvents, TBlueprints> | null,
  options: UseArcadeGameOptions<TGame, TState, TInput, TComponents, TEvents, TBlueprints> = {}
): UseArcadeGameResult<TGame, TState, TInput, TComponents, TEvents, TBlueprints> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef<MountedArcadeCanvasGame<
    TGame,
    TState,
    TInput,
    TComponents,
    TEvents,
    TBlueprints
  > | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const {
    seed,
    gameOptions,
    hudIntervalMs,
    useSyncInit,
    inputOptions,
    layerRegistry,
    audioController,
    audioManifest,
    testHarnessKey,
  } = options;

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

    const mounted = mountArcadeCanvasGame<
      TGame,
      TState,
      TInput,
      TComponents,
      TEvents,
      TBlueprints
    >(GameClass, canvas, {
      seed,
      gameOptions,
      hudIntervalMs,
      useSyncInit,
      inputOptions,
      layerRegistry,
      audioController,
      audioManifest,
      testHarnessKey,
      onConfigureRenderer: (renderer, g) => optionsRef.current.onConfigureRenderer?.(renderer, g),
      onFrameInput: (inp, g, dt) => {
        if (optionsRef.current.onFrameInput) {
          optionsRef.current.onFrameInput(inp, g, dt);
        } else {
          inp.applyToGame<TInput>(g, dt);
        }
      },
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
  }, [
    GameClass,
    seed,
    gameOptions,
    hudIntervalMs,
    useSyncInit,
    inputOptions,
    layerRegistry,
    audioController,
    audioManifest,
    testHarnessKey,
  ]);

  const restart = useCallback(async (restartSeed?: number) => {
    const mounted = mountedRef.current;
    if (!mounted) return;
    await mounted.game.restart(restartSeed);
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
