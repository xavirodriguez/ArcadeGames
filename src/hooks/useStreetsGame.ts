import { useMemo, useState } from "react";
import { useGame } from "@tiny-aster/react-native";
import { StreetsGame } from "../games/streets/StreetsGame";
import type { StreetsInput, StreetStateComponent } from "../games/streets/types/StreetsTypes";

const INITIAL_STREETS_STATE: StreetStateComponent = {
  type: "StreetState",
  stageIndex: 0,
  stageIntroTimer: 0,
  stageTransitionTimer: 0,
  cameraX: 0,
  zoneIndex: 0,
  zoneSpawned: [true, false, false],
  zoneCleared: [false, false, false],
  goArrowTimer: 0,
  comboCount: 0,
  comboTimer: 0,
  lastHitEnemyId: 0,
  lastHitTimer: 0,
  isGameOver: false,
  outcome: "none",
  inputMoveX: 0,
  inputMoveZ: 0,
  inputAttackEdge: false,
  inputJumpEdge: false,
  inputSpecialEdge: false,
  prevAttackHeld: false,
  prevJumpHeld: false,
  prevSpecialHeld: false,
};

export function useStreetsGame(started: boolean, seed?: number) {
  const [activeMutators] = useState<readonly never[]>([]);
  const options = useMemo(() => ({ activeMutators }), [activeMutators]);
  const { game, gameState, isPaused, isReady, togglePause, restart, highScore } =
    useGame<StreetsGame, StreetStateComponent, StreetsInput>(
      started ? StreetsGame : null,
      false,
      { gameOptions: options, initialState: INITIAL_STREETS_STATE, seed }
    );

  return {
    game,
    gameState: gameState ?? INITIAL_STREETS_STATE,
    isPaused,
    isReady,
    togglePause,
    restart,
    highScore: highScore ?? 0,
  };
}
