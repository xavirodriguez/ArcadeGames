import { useEffect, useState, useCallback, useMemo } from "react";
import { useGame } from "@arcadekernel/react-native";
import { useHighScore } from "./useHighScore";
import { PersistenceService } from "../services/PersistenceService";
import { PlatformerGame, PlatformerGameState, PlatformerInput, PlatformerLevelSet } from "../games/platformer";

const ONBOARDING_STORAGE_KEY = "platformer-onboarding-status";

interface OnboardingPersistenceRecord {
  completed: boolean;
  skipped: boolean;
}

const DEFAULT_ONBOARDING_RECORD: OnboardingPersistenceRecord = {
  completed: false,
  skipped: false
};

const INITIAL_PLATFORMER_STATE: PlatformerGameState = {
  type: "PlatformerGameState",
  score: 0,
  lives: 3,
  attempts: 1,
  level: 1,
  totalLevels: 1,
  isGameOver: false,
  isVictory: false
};

export type { PlatformerLevelSet };

export function usePlatformerGame(started: boolean, seed?: number, levelSet: PlatformerLevelSet = "campaign") {
  const [onboardingRecord, setOnboardingRecord] = useState<OnboardingPersistenceRecord>(DEFAULT_ONBOARDING_RECORD);
  const [onboardingLoaded, setOnboardingLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    PersistenceService.load<OnboardingPersistenceRecord>(
      ONBOARDING_STORAGE_KEY,
      DEFAULT_ONBOARDING_RECORD
    ).then((saved) => {
      if (mounted) {
        setOnboardingRecord(saved);
        setOnboardingLoaded(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const includeOnboarding =
    onboardingLoaded &&
    levelSet === "campaign" &&
    !onboardingRecord.completed &&
    !onboardingRecord.skipped;

  const gameOptions = useMemo(
    () => ({ levelSet, includeOnboarding }),
    [levelSet, includeOnboarding]
  );

  const { game, gameState, isPaused, isReady, handleInput, togglePause, restart } =
    useGame<PlatformerGame, PlatformerGameState, PlatformerInput>(
      started ? PlatformerGame : null,
      false,
      { gameOptions, initialState: INITIAL_PLATFORMER_STATE, seed }
    );

  const { highScore, updateHighScore } = useHighScore("platformer-high-score");

  useEffect(() => {
    if (gameState?.isGameOver) {
      updateHighScore(gameState.score);
    }
  }, [gameState?.isGameOver, gameState?.score, updateHighScore]);

  useEffect(() => {
    if (!game) return;
    const bus = game.getEventBus();
    if (!bus) return;

    const onCompleted = () => {
      if (levelSet === "onboarding") return;
      const next: OnboardingPersistenceRecord = { completed: true, skipped: false };
      setOnboardingRecord(next);
      void PersistenceService.save(ONBOARDING_STORAGE_KEY, next);
    };
    const onSkipped = () => {
      if (levelSet === "onboarding") return;
      const next: OnboardingPersistenceRecord = { completed: true, skipped: true };
      setOnboardingRecord(next);
      void PersistenceService.save(ONBOARDING_STORAGE_KEY, next);
    };

    bus.on("onboarding:completed", onCompleted);
    bus.on("onboarding:skipped", onSkipped);
    return () => {
      bus.off("onboarding:completed", onCompleted);
      bus.off("onboarding:skipped", onSkipped);
    };
  }, [game, levelSet]);

  const skipOnboarding = useCallback(() => {
    game?.skipOnboarding();
  }, [game]);

  return {
    game,
    gameState: gameState ?? INITIAL_PLATFORMER_STATE,
    handleInput,
    isPaused,
    isReady,
    togglePause,
    highScore,
    seed: game?.getSeed(),
    restartWithSeed: restart,
    skipOnboarding
  };
}
