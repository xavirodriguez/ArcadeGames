import { useEffect, useState, useMemo } from "react";
import { useGame } from "@arcadekernel/react-native";
import { useHighScore } from "./useHighScore";
import { AsteroidsGame } from "../games/asteroids";
import { INITIAL_GAME_STATE } from "../types/GameTypes";
import type { GameStateComponent, InputState } from "../types/GameTypes";
import { MutatorService } from "../services/MutatorService";
import { ExpoAssetProvider } from "../providers/ExpoAssetProvider";
import { Mutator } from "../config/MutatorConfig";
import type { StoryGraph } from "@arcadekernel/core";

const expoAssetProvider = new ExpoAssetProvider();

/**
 * Hook especializado para gestionar la instancia del juego Asteroids.
 *
 * @remarks
 * Actúa como puente (bridge) entre React y la clase `AsteroidsGame`. Encapsula
 * la lógica de inicialización de la escena, carga de assets específicos
 * y configuración del modo multijugador.
 */

export type AsteroidsUiMode = "deathmatch" | "story" | "sectors";

export function useAsteroidsGame(
  started: boolean,
  isMultiplayer: boolean = false,
  seed?: number,
  mode: AsteroidsUiMode = "deathmatch",
  visualMod: "classic" | "iceberg" = "classic",
  storyGraph?: StoryGraph,
  sectorId?: number
) {
  const [mutators, setMutators] = useState<Mutator[] | null>(null);

  useEffect(() => {
    async function loadOptions() {
      const enabled = await MutatorService.isMutatorModeEnabled();
      const weekly = enabled ? MutatorService.getActiveMutatorsForGame("asteroids") : [];
      setMutators(weekly);
    }
    loadOptions();
  }, []);

  const memoizedGameOptions = useMemo(() => ({
    mutators: mutators || [],
    mode: mode === "sectors" ? "deathmatch" : mode,
    mod: visualMod,
    ...(mode === "story" && storyGraph ? { storyGraph } : {}),
    ...(mode === "sectors" && typeof sectorId === "number" && sectorId >= 1
      ? { sectorId }
      : {})
  }), [mutators, mode, visualMod, storyGraph, sectorId]);

  const { game, gameState, isPaused, isReady, handleInput, togglePause, restart } =
    useGame<AsteroidsGame, GameStateComponent, InputState>(
      started && mutators !== null ? AsteroidsGame : null,
      isMultiplayer,
      {
        initialState: INITIAL_GAME_STATE,
        gameOptions: memoizedGameOptions,
        seed,
        assetProvider: expoAssetProvider
      }
    );

  const { highScore, updateHighScore } = useHighScore();

  // Update high score when game is over
  useEffect(() => {
    if (gameState?.isGameOver) {
      updateHighScore(gameState.score);
    }
  }, [gameState?.isGameOver, gameState?.score, updateHighScore]);

  return {
    game,
    gameState: gameState ?? INITIAL_GAME_STATE,
    handleInput,
    isPaused,
    isReady,
    togglePause,
    highScore,
    seed: game?.getSeed(),
    restartWithSeed: restart
  };
}
