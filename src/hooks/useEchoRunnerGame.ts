import { useEffect, useMemo } from "react";
import { useGame } from "@arcadekernel/react-native";
import { useHighScore } from "./useHighScore";
import { EchoRunnerGame, EchoRunnerGameState, EchoRunnerInput } from "../games/echorunner";
import { createEchoRunnerTheme, EchoRunnerSkinId } from "../games/echorunner/rendering/EchoRunnerPalette";

const INITIAL_ECHO_STATE: EchoRunnerGameState = {
  type: "EchoRunnerGameState",
  score: 0,
  isGameOver: false,
  attempts: 1,
  deaths: 0,
  fragments: 0,
  coins: 0,
  cores: 0,
  activeCheckpoint: null,
  elapsedTime: 0
};

export function useEchoRunnerGame(started: boolean, seed?: number, skin?: EchoRunnerSkinId) {
  const gameOptions = useMemo(() => {
    return {
      theme: createEchoRunnerTheme(skin ?? "dark")
    };
  }, [skin]);

  const { game, gameState, isPaused, isReady, handleInput, togglePause, restart } =
    useGame<EchoRunnerGame, EchoRunnerGameState, EchoRunnerInput>(
      started ? EchoRunnerGame : null,
      false,
      { gameOptions, initialState: INITIAL_ECHO_STATE, seed }
    );

  const { highScore, updateHighScore } = useHighScore("echorunner-high-score");

  useEffect(() => {
    if (gameState?.isGameOver) {
      updateHighScore(gameState.score);
    }
  }, [gameState?.isGameOver, gameState?.score, updateHighScore]);

  return {
    game,
    gameState: gameState ?? INITIAL_ECHO_STATE,
    handleInput,
    isPaused,
    isReady,
    togglePause,
    highScore,
    seed: game?.getSeed(),
    restartWithSeed: restart
  };
}
