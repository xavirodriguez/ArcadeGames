import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { AppState, Platform } from "react-native";
import { useKeepAwake } from "./useKeepAwake";
import { useGameServices } from "../providers/GameServicesProvider";
import { ExpoAudioPlayer } from "../audio/ExpoAudioPlayer";
import { WebAudioPlayer } from "@arcadekernel/core";
import type { BaseGame, BaseGameConfig, IAssetProvider, IAudioPlayer, Theme } from "@arcadekernel/core";
import {
  createAudioAttempt,
  releaseAudioAfterFailedConstruction,
  releaseUnadoptedCreatedAudio
} from "./useGameAudioOwnership";
import { createAppStatePauseHandler } from "./useGameAppStatePause";

export type GameConfig = BaseGameConfig & {
  seed?: number;
  gameOptions?: Record<string, unknown>;
};

export interface GameOptions<TState> {
  seed?: number;
  theme?: Theme;
  gameOptions?: Record<string, unknown>;
  initialState?: TState | null;
  assetProvider?: IAssetProvider;
  /**
   * Audio player handed to the created game.
   *
   * @remarks
   * Ownership transfers to the game when it adopts this exact instance:
   * `BaseGame.destroy()` then disposes it exactly once, and the caller must
   * not dispose or reuse it afterwards. If the game subclass discards it
   * and creates its own player, ownership stays with the caller. If game
   * construction fails before adoption, the caller also retains ownership
   * and disposal responsibility. When omitted, the hook creates a fresh
   * platform player per game and transfers it the same way.
   */
  audio?: IAudioPlayer;
}

/** Creates the platform default audio player for one game attempt. */
function createDefaultAudioPlayer(): IAudioPlayer {
  return Platform.OS === "web" ? new WebAudioPlayer() : new ExpoAudioPlayer();
}

// Constructor type - accepts any class that extends BaseGame
type GameConstructor<TGame extends BaseGame<TState, TInput, any, any, any>, TState, TInput extends object = Record<string, unknown>> =
  new (config: BaseGameConfig<any, any, any, any>) => TGame;

export interface UseGameResult<TGame extends BaseGame<TState, TInput, any, any, any>, TState, TInput extends object = Record<string, unknown>> {
  game: TGame | null;
  gameState: TState | null;
  isPaused: boolean;
  isReady: boolean;
  handleInput: (input: Partial<TInput>) => void;
  togglePause: () => void;
  restart: (seed?: number) => void;
}

/**
 * Hook genérico para gestionar el ciclo de vida del juego y su estado en componentes React.
 *
 * @remarks
 * Facilita la integración entre el motor ECS (síncrono/fixed-step) y el sistema de renderizado
 * de React (asíncrono/bajo demanda).
 *
 * ### Responsabilidades:
 * 1. **Inicialización Asíncrona**: Ejecuta `game.init()` y `game.start()` de forma segura.
 * 2. **Throttling de UI**: Limita las actualizaciones del estado de React a 15 FPS para
 *    evitar sobrecargar el hilo principal con datos de simulación de alta frecuencia.
 * 3. **Gestión de Recursos**: Asegura que `game.destroy()` se llame al desmontar el componente,
 *    previniendo fugas de memoria (timers, event listeners). El audio adoptado por el juego
 *    se transfiere a `BaseGame` (único responsable de `dispose()` vía `destroy()`); el hook
 *    solo dispone el audio creado por él mismo cuando la construcción falla o la subclase
 *    lo descarta — ver `useGameAudioOwnership.ts`.
 * 4. **Keep Awake**: Mantiene la pantalla encendida mientras el juego está activo.
 */
export function useGame<
  TGame extends BaseGame<TState, TInput, any, any, any>,
  TState,
  TInput extends object = Record<string, unknown>
>(
  GameClass: GameConstructor<TGame, TState, TInput> | null,
  isMultiplayer: boolean = false,
  options: GameOptions<TState> = {}
): UseGameResult<TGame, TState, TInput> {
  const { seed, gameOptions, initialState = null } = options;

  const serializedGameOptions = useMemo(() => {
    try {
      return JSON.stringify(gameOptions ?? {});
    } catch {
      return "";
    }
  }, [gameOptions]);

  const externalAudio = options.audio;

  // NOTE: `audio` is intentionally NOT part of this memoized config. A fresh
  // ownership attempt is created per game construction inside the effect
  // below (see useGameAudioOwnership.ts), so a player disposed together
  // with a previous game instance is never reused by the next one.
  const config = useMemo(() => ({
    isMultiplayer,
    seed,
    theme: options.theme,
    gameOptions: { ...gameOptions, seed: seed ?? (gameOptions?.seed as number | undefined) },
    assetProvider: options.assetProvider
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [isMultiplayer, seed, options.theme, serializedGameOptions, options.assetProvider]);

  const [game, setGame] = useState<TGame | null>(null);
  const [isReady, setIsReady] = useState(false);
  const gameStateRef = useRef<TState | null>(initialState);
  const [gameState, setGameState] = useState<TState | null>(initialState);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const [error, setError] = useState<Error | null>(null);

  if (error) {
    throw error;
  }

  const services = useGameServices();

  // Principle 4: Use encapsulated hook for symmetric resource management
  // Fall back to direct hook only if no centralized GameServicesProvider context is available.
  useKeepAwake(services ? false : (!isPaused && isReady));

  useEffect(() => {
    if (services) {
      const gameId = GameClass ? GameClass.name : "unknown-game";
      services.requestKeepAwake(gameId, !isPaused && isReady);
      return () => {
        services.requestKeepAwake(gameId, false);
      };
    }
  }, [services, GameClass, isPaused, isReady]);

  useEffect(() => {
    if (!GameClass) {
      setGame(null);
      setIsReady(false);
      setGameState(initialState);
      gameStateRef.current = initialState;
      return;
    }

    let isMounted = true;
    const audioAttempt = createAudioAttempt(externalAudio, createDefaultAudioPlayer);
    let gameInstance: TGame;
    try {
      gameInstance = new GameClass({ ...config, audio: audioAttempt.player });
    } catch (err) {
      // Construction failed before ownership transferred: the hook disposes
      // only a player it created; external audio stays with its creator.
      releaseAudioAfterFailedConstruction(audioAttempt);
      console.error("Failed to construct game instance:", err);
      setIsReady(false);
      setError(err instanceof Error ? err : new Error(String(err)));
      return;
    }
    // If the game adopted the candidate, BaseGame.destroy() is its sole
    // disposer from now on. If the subclass discarded a hook-created
    // candidate, dispose that unused player here exactly once.
    releaseUnadoptedCreatedAudio(audioAttempt, gameInstance.audio);
    setIsReady(false);

    // Async initialization
    if (isMounted) {
      gameInstance.init().then(() => {
        if (isMounted) {
          gameInstance.start();
          setGame(gameInstance);
          setIsReady(true);
        } else {
          gameInstance.destroy();
        }
      }).catch((err) => {
        if (isMounted) {
          console.error(err);
          setError(err instanceof Error ? err : new Error(String(err)));
        } else {
          gameInstance.destroy();
        }
      });
    }

    let lastUpdateTime = 0;
    const UI_UPDATE_INTERVAL = 1000 / 15; // Throttled to 15 FPS for UI components

    const unsubscribe = gameInstance.subscribe((state) => {
      gameStateRef.current = state as TState;

      const now = performance.now();
      const isPausedNow = gameInstance.isPausedState();
      if (isPausedNow !== isPausedRef.current || now - lastUpdateTime >= UI_UPDATE_INTERVAL) {
        isPausedRef.current = isPausedNow;
        const nextState =
          state && typeof state === "object"
            ? ({ ...(state as object) } as TState)
            : state;
        setGameState(nextState);
        setIsPaused(isPausedNow);
        lastUpdateTime = now;
      }
    });

    const unsubscribeError = gameInstance.subscribeError((err) => {
      if (isMounted) {
        setError(err);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
      unsubscribeError();
      // Sole disposer of the adopted audio player (and of any player the
      // game created itself); the hook never disposes transferred audio.
      gameInstance.destroy();
    };
  // Re-initialize if game class, external audio, or config change
  }, [GameClass, config, initialState, externalAudio]);

  useEffect(() => {
    if (
      Platform.OS === "web" ||
      !game ||
      !isReady ||
      typeof AppState?.addEventListener !== "function"
    ) {
      return;
    }

    const controller = createAppStatePauseHandler(game);
    const subscription = AppState.addEventListener("change", controller.handleStateChange);

    return () => {
      controller.dispose();
      subscription.remove();
    };
  }, [game, isReady]);

  const handleInput = useCallback((input: Partial<TInput>) => {
    if (!game) return;
    if (typeof game.setInputState === "function") {
      game.setInputState(input);
    } else {
      Object.entries(input).forEach(([action, pressed]) => {
        game.getInputSystem().setOverride(action as keyof TInput & string, !!pressed);
      });
    }
  }, [game]);

  const togglePause = useCallback(() => {
    if (!game) {
      return;
    }
    if (game.isPausedState()) {
      game.resume();
    } else {
      game.pause();
    }
  }, [game]);

  const restart = useCallback((seed?: number) => {
    game?.restart(seed).catch(console.error);
  }, [game]);

  return {
    game,
    gameState,
    isPaused,
    isReady,
    handleInput,
    togglePause,
    restart,
  };
}
