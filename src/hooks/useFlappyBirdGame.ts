import { useEffect, useMemo, useState } from "react";
import { useGame } from "@arcadekernel/react-native";
import { useHighScore } from "./useHighScore";
import { FlappyBirdGame, INITIAL_FLAPPY_STATE, FlappyBirdState, FlappyBirdInput } from "../games/flappybird";
import { MutatorService } from "../services/MutatorService";
import type { Mutator } from "../config/MutatorConfig";
import type { Theme } from "@arcadekernel/core";

/**
 * Custom hook to manage the lifecycle of the Flappy Bird game engine.
 */
export function useFlappyBirdGame(started: boolean, seed?: number, theme?: Theme) {
  const [activeMutators, setActiveMutators] = useState<Mutator[]>([]);

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then(enabled => {
      if (enabled) {
        setActiveMutators(MutatorService.getActiveMutatorsForGame("flappybird"));
      }
    });
  }, []);

  const gameOptions = useMemo(() => ({ activeMutators }), [activeMutators]);

  const { game, gameState, isPaused, isReady, handleInput, togglePause, restart } =
    useGame<FlappyBirdGame, FlappyBirdState, FlappyBirdInput>(
      started ? FlappyBirdGame : null,
      false,
      { gameOptions, initialState: INITIAL_FLAPPY_STATE, seed, theme }
    );

  const { highScore, updateHighScore } = useHighScore("flappy-high-score");

  // Update high score when game is over
  useEffect(() => {
    if (gameState?.isGameOver) {
      updateHighScore(gameState.score);
    }
  }, [gameState?.isGameOver, gameState?.score, updateHighScore]);

  return {
    game,
    gameState: gameState ?? INITIAL_FLAPPY_STATE,
    handleInput,
    isPaused,
    isReady,
    togglePause,
    highScore,
    seed: game?.getSeed(),
    restartWithSeed: restart
  };
}
