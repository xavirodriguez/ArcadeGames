import { useCallback, useEffect, useMemo } from "react";
import { Platform } from "react-native";
import { useGame } from "@arcadekernel/react-native";
import {
  AsteroidsCampaignGame,
  ASTEROIDS_CAMPAIGN_CONFIG,
  ASTEROIDS_CAMPAIGN_SCENARIOS,
  type AsteroidsInputMap,
  type AsteroidsPlayMode,
  type AsteroidsStateSnapshot,
} from "@/games/asteroids/campaign20";
import { useHighScore } from "./useHighScore";

export const INITIAL_ASTEROIDS_CAMPAIGN_STATE: AsteroidsStateSnapshot = {
  phase: "playing",
  mode: "campaign",
  score: 0,
  bestScore: 0,
  lives: ASTEROIDS_CAMPAIGN_CONFIG.player.startingLives,
  maxLives: ASTEROIDS_CAMPAIGN_CONFIG.player.startingLives,
  level: 1,
  maxLevels: ASTEROIDS_CAMPAIGN_SCENARIOS.length,
  levelName: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.name ?? "",
  levelSubtitle: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.subtitle ?? "",
  family: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.family ?? "space",
  biome: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.biome ?? "deep-indigo",
  objectiveKind: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.objective.kind ?? "destroy_all",
  objectiveLabel: ASTEROIDS_CAMPAIGN_SCENARIOS[0]?.objective.label ?? "",
  objectiveProgress: 0,
  objectiveTarget: 1,
  survivalRemaining: 0,
  combo: 0,
  multiplier: 1,
  shieldEnergy: ASTEROIDS_CAMPAIGN_CONFIG.player.shieldMax,
  shieldMax: ASTEROIDS_CAMPAIGN_CONFIG.player.shieldMax,
  shieldActive: false,
  hyperspaceCooldown: 0,
  asteroidsRemaining: 0,
  enemiesRemaining: 0,
  interactablesRemaining: 0,
  asteroidsDestroyed: 0,
  saucersDestroyed: 0,
  enemiesDestroyed: 0,
  shardsCollected: 0,
  lastStars: 0,
  solarPhase: "calm",
  elapsedTime: 0,
  tick: 0,
  entityCount: 0,
  isVictory: false,
  isGameOver: false,
};

const KEY_TO_BUTTON: Record<string, keyof AsteroidsInputMap> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "thrust",
  KeyW: "thrust",
  ArrowDown: "brake",
  KeyS: "brake",
  Space: "fire",
  KeyE: "shield",
  KeyK: "shield",
  ShiftLeft: "hyperspace",
  ShiftRight: "hyperspace",
  KeyH: "hyperspace",
};

const ALL_CAMPAIGN_BUTTONS: readonly (keyof AsteroidsInputMap)[] = [
  "left",
  "right",
  "thrust",
  "brake",
  "fire",
  "shield",
  "hyperspace",
];

/**
 * Bridge hook for the 20-scenario combinatorial Asteroids campaign (`campaign20`).
 *
 * Writes keyboard state directly into `game.getTouchInput()` (zero React `setState`
 * per keypress) so keyboard and touch controls share a single `TouchInputState`.
 */
export function useAsteroidsCampaignGame(
  started: boolean,
  initialScenario: number,
  playMode: AsteroidsPlayMode,
  seed?: number,
) {
  const options = useMemo(
    () => ({ initialScenario, playMode }),
    [initialScenario, playMode],
  );
  const { highScore, updateHighScore } = useHighScore("asteroids-campaign20-high-score");

  const { game, gameState, isPaused, isReady, togglePause, restart } = useGame<
    AsteroidsCampaignGame,
    AsteroidsStateSnapshot,
    AsteroidsInputMap
  >(started ? AsteroidsCampaignGame : null, false, {
    gameOptions: options,
    initialState: INITIAL_ASTEROIDS_CAMPAIGN_STATE,
    seed,
  });

  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady || typeof window === "undefined") {
      return undefined;
    }

    const touchInput = game.getTouchInput();
    const pressedKeys = new Set<string>();

    const syncButtons = () => {
      for (const btn of ALL_CAMPAIGN_BUTTONS) {
        let active = false;
        for (const code of pressedKeys) {
          if (KEY_TO_BUTTON[code] === btn) {
            active = true;
            break;
          }
        }
        touchInput.setButton(btn, active);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.code in KEY_TO_BUTTON)) return;
      if (event.code === "Space" || event.code.startsWith("Arrow")) {
        event.preventDefault();
      }
      if (pressedKeys.has(event.code)) return;
      pressedKeys.add(event.code);
      syncButtons();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (!pressedKeys.has(event.code)) return;
      pressedKeys.delete(event.code);
      syncButtons();
    };

    const handleBlur = () => {
      pressedKeys.clear();
      syncButtons();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      pressedKeys.clear();
      syncButtons();
    };
  }, [game, isReady]);

  useEffect(() => {
    const score = gameState?.score ?? 0;
    if (score > highScore && (gameState?.isGameOver || gameState?.isVictory)) {
      updateHighScore(score);
    }
  }, [gameState?.isGameOver, gameState?.isVictory, gameState?.score, highScore, updateHighScore]);

  const selectScenario = useCallback(
    async (level: number, mode?: AsteroidsPlayMode) => {
      if (!game) return;
      await game.selectScenario(level, mode);
    },
    [game],
  );

  const setPlayMode = useCallback(
    (mode: AsteroidsPlayMode) => {
      game?.setPlayMode(mode);
    },
    [game],
  );

  return {
    game,
    gameState: gameState ?? INITIAL_ASTEROIDS_CAMPAIGN_STATE,
    isPaused,
    isReady,
    togglePause,
    restart,
    selectScenario,
    setPlayMode,
    scenarios: ASTEROIDS_CAMPAIGN_SCENARIOS,
    highScore,
  };
}
