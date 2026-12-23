import { useMemo, useState } from "react";
import { useGame } from "@tiny-aster/react-native";
import { ShogunGame } from "../games/shogun/ShogunGame";
import { SHOGUN_BIOMES } from "../games/shogun/shogunRules";
import { DEFAULT_SHOGUN_CONFIG } from "../games/shogun/types/ShogunConfigSchema";
import {
  SHOGUN_INITIAL_TIME_SEC,
  SHOGUN_INITIAL_TIME_TICKS,
  type ShogunInput,
  type ShogunStateComponent,
} from "../games/shogun/types/ShogunTypes";

const INITIAL_SHOGUN_STATE: ShogunStateComponent = {
  type: "ShogunState",
  playerZ: 0,
  prevPlayerZ: 0,
  playerX: 0,
  speed: 2800,
  maxSpeed: DEFAULT_SHOGUN_CONFIG.maxSpeed,
  stamina: 100,
  boostTimer: 0,
  steer: 0,
  lean: 0,
  gallopPhase: 0,
  hoofAccum: 0,
  timeLeft: SHOGUN_INITIAL_TIME_SEC,
  timeLeftTicks: SHOGUN_INITIAL_TIME_TICKS,
  fugitiveZ: 16500,
  fugitiveX: 0.12,
  fugitiveSpeed: DEFAULT_SHOGUN_CONFIG.fugitiveSpeed,
  biomeIndex: 0,
  lastCheckpoint: 0,
  bannerText: SHOGUN_BIOMES[0]!.name,
  bannerTimer: 2.0,
  hitCooldown: 0,
  dustAccum: 0,
  caught: false,
  dodgedCount: 0,
  isGameOver: false,
  outcome: "none",
  inputThrottle: false,
  inputBrake: false,
  inputSteer: 0,
  inputBoost: false,
  prevBoostHeld: false,
};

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
