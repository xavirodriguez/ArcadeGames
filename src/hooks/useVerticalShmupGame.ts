import { useMemo, useState } from "react";
import { useGame } from "@tiny-aster/react-native";
import { VerticalShmupGame } from "../games/vertical-shmup";
import type { ShmupGameStateComponent, ShmupInputState } from "../games/vertical-shmup";

const INITIAL_STATE: ShmupGameStateComponent = {
  type: "ShmupGameState", score: 0, wave: 1, lives: 3, scrollDistance: 0, isGameOver: false, spawnTimer: 0
};

export type ShmupVisualThemeOption = "sumi-e" | "aerial-fantasy";

export function useVerticalShmupGame(
  started: boolean,
  seed?: number,
  visualTheme: ShmupVisualThemeOption = "sumi-e",
  gameOptions?: Record<string, unknown>
) {
  const [activeMutators] = useState<readonly never[]>([]);
  const options = useMemo(
    () => ({ activeMutators, visualTheme, ...(gameOptions ?? {}) }),
    [activeMutators, visualTheme, gameOptions]
  );
  return useGame<VerticalShmupGame, ShmupGameStateComponent, ShmupInputState>(
    started ? VerticalShmupGame : null,
    false,
    { gameOptions: options, initialState: INITIAL_STATE, seed }
  );
}
