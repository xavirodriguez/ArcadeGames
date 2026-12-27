import { useEffect, useMemo, useState } from "react";
import { useGame } from "@arcadekernel/react-native";
import type { Theme } from "@arcadekernel/core";
import { useHighScore } from "./useHighScore";
import { SpaceInvadersGame, INITIAL_GAME_STATE, GameStateComponent, InputState } from "../games/space-invaders";
import { MutatorService } from "../services/MutatorService";
import type { Mutator } from "../config/MutatorConfig";

/**
 * Custom hook to manage the lifecycle of the Space Invaders game engine.
 * @param isMultiplayer - Whether to start in multiplayer mode.
 * @param seed - Optional seed intended to support reproducible gameplay.
 * @param theme - Optional Theme concept pack or reskin config.
 */
export function useSpaceInvadersGame(started: boolean, isMultiplayer: boolean = false, seed?: number, theme?: Theme) {
  const [activeMutators, setActiveMutators] = useState<Mutator[]>([]);

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then(enabled => {
      if (enabled) {
        setActiveMutators(MutatorService.getActiveMutatorsForGame("space-invaders"));
      }
    });
  }, []);

  const gameOptions = useMemo(() => ({ activeMutators }), [activeMutators]);

  const { game, gameState, isPaused, isReady, handleInput, togglePause, restart } =
    useGame<SpaceInvadersGame, GameStateComponent, InputState>(
      started ? SpaceInvadersGame : null,
      isMultiplayer,
      { theme, gameOptions, initialState: INITIAL_GAME_STATE, seed }
    );

  const { highScore, updateHighScore } = useHighScore("space-invaders-high-score");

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
