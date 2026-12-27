import { useEffect, useMemo, useState } from "react";
import { useGame } from "@arcadekernel/react-native";
import { StreetsGame } from "../games/streets/StreetsGame";
import {
  createDefaultStreetState,
  type StreetsInput,
  type StreetStateComponent,
} from "../games/streets/types/StreetsTypes";
import { useHighScore } from "./useHighScore";

const INITIAL_STREETS_STATE: StreetStateComponent = createDefaultStreetState(0);

export function useStreetsGame(started: boolean, seed?: number) {
  const [activeMutators] = useState<readonly never[]>([]);
  const options = useMemo(() => ({ activeMutators }), [activeMutators]);
  const { highScore, updateHighScore } = useHighScore("streets-high-score");
  const { game, gameState, isPaused, isReady, togglePause, restart } =
    useGame<StreetsGame, StreetStateComponent, StreetsInput>(
      started ? StreetsGame : null,
      false,
      { gameOptions: options, initialState: INITIAL_STREETS_STATE, seed }
    );

  useEffect(() => {
    if (!game || !isReady) return;
    const score = game.world.getSingleton("MetaState")?.score ?? 0;
    if (score > highScore) {
      updateHighScore(score);
    }
  }, [game, isReady, gameState, highScore, updateHighScore]);

  return {
    game,
    gameState: gameState ?? INITIAL_STREETS_STATE,
    isPaused,
    isReady,
    togglePause,
    restart,
    highScore,
  };
}
