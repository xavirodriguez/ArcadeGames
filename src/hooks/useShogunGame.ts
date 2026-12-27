import { useEffect, useMemo, useState } from "react";
import { useGame } from "@arcadekernel/react-native";
import { ShogunGame } from "../games/shogun/ShogunGame";
import { SHOGUN_BIOMES } from "../games/shogun/shogunRules";
import { DEFAULT_SHOGUN_CONFIG } from "../games/shogun/types/ShogunConfigSchema";
import {
  createDefaultShogunState,
  type ShogunInput,
  type ShogunStateComponent,
} from "../games/shogun/types/ShogunTypes";
import { useHighScore } from "./useHighScore";

const INITIAL_SHOGUN_STATE: ShogunStateComponent = createDefaultShogunState({
  maxSpeed: DEFAULT_SHOGUN_CONFIG.maxSpeed,
  fugitiveSpeed: DEFAULT_SHOGUN_CONFIG.fugitiveSpeed,
  bannerText: SHOGUN_BIOMES[0]!.name,
});

export function useShogunGame(started: boolean, seed?: number) {
  const [activeMutators] = useState<readonly never[]>([]);
  const options = useMemo(() => ({ activeMutators }), [activeMutators]);
  const { highScore, updateHighScore } = useHighScore("shogun-high-score");
  const { game, gameState, isPaused, isReady, togglePause, restart } =
    useGame<ShogunGame, ShogunStateComponent, ShogunInput>(
      started ? ShogunGame : null,
      false,
      { gameOptions: options, initialState: INITIAL_SHOGUN_STATE, seed }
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
    gameState: gameState ?? INITIAL_SHOGUN_STATE,
    isPaused,
    isReady,
    togglePause,
    restart,
    highScore,
  };
}
