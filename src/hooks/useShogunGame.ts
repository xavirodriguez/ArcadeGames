import { useMemo, useState } from "react";
import { useGame } from "@tiny-aster/react-native";
import { ShogunGame } from "../games/shogun/ShogunGame";
import { SHOGUN_BIOMES } from "../games/shogun/shogunRules";
import { DEFAULT_SHOGUN_CONFIG } from "../games/shogun/types/ShogunConfigSchema";
import {
  createDefaultShogunState,
  type ShogunInput,
  type ShogunStateComponent,
} from "../games/shogun/types/ShogunTypes";

const INITIAL_SHOGUN_STATE: ShogunStateComponent = createDefaultShogunState({
  maxSpeed: DEFAULT_SHOGUN_CONFIG.maxSpeed,
  fugitiveSpeed: DEFAULT_SHOGUN_CONFIG.fugitiveSpeed,
  bannerText: SHOGUN_BIOMES[0]!.name,
});

export function useShogunGame(started: boolean, seed?: number) {
  const [activeMutators] = useState<readonly never[]>([]);
  const options = useMemo(() => ({ activeMutators }), [activeMutators]);
  const { game, gameState, isPaused, isReady, togglePause, restart, highScore } =
    useGame<ShogunGame, ShogunStateComponent, ShogunInput>(
      started ? ShogunGame : null,
      false,
      { gameOptions: options, initialState: INITIAL_SHOGUN_STATE, seed }
    );

  return {
    game,
    gameState: gameState ?? INITIAL_SHOGUN_STATE,
    isPaused,
    isReady,
    togglePause,
    restart,
    highScore: highScore ?? 0,
  };
}
