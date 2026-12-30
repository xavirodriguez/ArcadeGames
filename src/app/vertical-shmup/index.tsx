/**
 * ST-102A — Vertical Shmup app shell with screen flow.
 *
 * Flow: title → mode select → playing → results (CAPTURED/TIMEOUT) → ranking
 * entry → rankings → title. Pause overlay sits on top of playing.
 *
 * All player-facing text is externalized to src/locales/{en,es}.ts
 * (namespace "vertical-shmup"). The HUD reads sim state only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useVerticalShmupGame } from "@/hooks/useVerticalShmupGame";
import type { ShmupVisualThemeOption } from "../../games/vertical-shmup";
import { useKeyboardControls } from "@/hooks/useKeyboardControls";
import { TouchVirtualJoystick, TouchActionButton } from "@/components/controls";
import { TouchInputState } from "@arcadekernel/core";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { GameLayoutShell, GameTitle, GameInstructions, BackButton, NeonButton } from "@/components/ui";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { hapticSelection } from "@/utils/haptics";
import { useTranslation } from "@/hooks/useTranslation";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";

import {
  ShmupHUD,
} from "../../games/vertical-shmup/presentation/ShmupHUD";
import { ShmupTitleScreen } from "../../games/vertical-shmup/presentation/ShmupTitleScreen";
import { ShmupModeSelect } from "../../games/vertical-shmup/presentation/ShmupModeSelect";
import { ShmupResultsScreen } from "../../games/vertical-shmup/presentation/ShmupResultsScreen";
import { ShmupRankingScreen } from "../../games/vertical-shmup/presentation/ShmupRankingScreen";
import { ShmupPauseOverlay } from "../../games/vertical-shmup/presentation/ShmupPauseOverlay";
import { ShmupSettingsScreen } from "../../games/vertical-shmup/presentation/ShmupSettingsScreen";

import stage1Raw from "../../games/vertical-shmup/config/stage-1.json";
import stage1WavesRaw from "../../games/vertical-shmup/config/stage1-waves.json";

import { SHMUP_THEME_OPTIONS } from "../../games/vertical-shmup/presentation/themeOptions";

type Screen = "title" | "modeSelect" | "playing" | "results" | "ranking" | "settings";

interface RunResult {
  result: "CAPTURED" | "TIMEOUT";
  score: number;
  stageId: string;
  extendsGranted: number;
  continueCount: number;
  isContinueRun: boolean;
  practiceMode: "arcade" | "training" | undefined;
  seed: number;
}

export default function VerticalShmupScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const ts = t["vertical-shmup"];
  const [screen, setScreen] = useState<Screen>("title");
  const [selectedTheme, setSelectedTheme] = useState<ShmupVisualThemeOption>("sumi-e");
  const [practiceMode, setPracticeMode] = useState<"arcade" | "training" | undefined>(undefined);
  const [settings, setSettings] = useState({
    autoFire: true,
    haptics: true,
    reducedMotion: false,
  });
  const [runResult, setRunResult] = useState<RunResult | null>(null);

  const seedRef = useRef<number>(1);
  const hasCapturedResult = useRef(false);

  const started = screen === "playing";
  const {
    game,
    gameState,
    handleInput,
    isReady,
    isPaused,
    togglePause,
    restart,
  } = useVerticalShmupGame(started, seedRef.current, selectedTheme, {
    sliceMode: true,
    practiceMode,
    stageConfig: stage1Raw,
    wavesConfig: stage1WavesRaw,
  });

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  const getActiveWorld = useActiveWorldGetter(game, "[VerticalShmupScreen]");
  useTouchInputStateResource(game, touchStateRef);
  useKeyboardControls(game, isReady);

  // Generate a fresh seed when entering play mode.
  useEffect(() => {
    if (screen === "playing") {
      seedRef.current = Math.floor(Math.random() * 1_000_000) + 1;
      hasCapturedResult.current = false;
    }
  }, [screen]);

  // Capture final run state when the run ends and transition to results.
  useEffect(() => {
    if (screen !== "playing") return;
    if (!gameState?.isGameOver) return;
    if (hasCapturedResult.current) return;

    const state = gameState;
    const result: RunResult = {
      result: (state.stageResult ?? "TIMEOUT") as "CAPTURED" | "TIMEOUT",
      score: state.score ?? 0,
      stageId: state.stageId ?? "stage-1",
      extendsGranted: state.extendsGranted ?? 0,
      continueCount: state.continueCount ?? 0,
      isContinueRun: state.isContinueRun === true,
      practiceMode: state.practiceMode,
      seed: seedRef.current,
    };
    hasCapturedResult.current = true;
    setRunResult(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, gameState?.isGameOver, gameState?.stageResult, gameState?.score]);

  const setInput = useCallback(
    (patch: Partial<{ moveX: number; moveY: number; shoot: boolean; bomb: boolean }>) => {
      handleInput(patch as never);
      if (game) {
        const inputUpdate: Partial<import("../../games/vertical-shmup/types/ShmupTypes").ShmupInputState> & { bomb?: boolean; shoot?: boolean } = {};
        const axes: { moveX?: number; moveY?: number } = {};
        if (patch.moveX !== undefined) axes.moveX = patch.moveX;
        if (patch.moveY !== undefined) axes.moveY = patch.moveY;
        if (Object.keys(axes).length > 0) inputUpdate.axes = axes;
        if (patch.shoot !== undefined || patch.bomb !== undefined) {
          game.setInputState({
            ...(patch.shoot !== undefined ? { shoot: patch.shoot } : {}),
            ...(patch.bomb !== undefined ? { bomb: patch.bomb } : {}),
          });
          return;
        }
        if (Object.keys(inputUpdate).length > 0) game.setInputState(inputUpdate);
      }
    },
    [game, handleInput]
  );

  const handleStartArcade = useCallback(() => {
    setPracticeMode(undefined);
    setScreen("playing");
  }, []);

  const handleStartPractice = useCallback((mode: "arcade" | "training") => {
    setPracticeMode(mode);
    setScreen("playing");
  }, []);

  const handleRestart = useCallback(() => {
    hapticSelection();
    if (game) {
      void game.restart();
    }
    setRunResult(null);
    hasCapturedResult.current = false;
  }, [game]);

  const handleResume = useCallback(() => {
    hapticSelection();
    togglePause();
  }, [togglePause]);

  const handleQuitToTitle = useCallback(() => {
    hapticSelection();
    setScreen("title");
    setRunResult(null);
    hasCapturedResult.current = false;
  }, []);

  const handleContinueToRanking = useCallback(() => {
    setScreen("ranking");
  }, []);

  const handleBackToTitle = useCallback(() => {
    hapticSelection();
    setScreen("title");
    setRunResult(null);
    hasCapturedResult.current = false;
  }, []);

  const handleOpenSettings = useCallback(() => {
    setScreen("settings");
  }, []);

  const handleSettingsBack = useCallback(() => {
    setScreen("title");
  }, []);

  const handleToggleAutoFire = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, autoFire: v }));
  }, []);
  const handleToggleHaptics = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, haptics: v }));
  }, []);
  const handleToggleReducedMotion = useCallback((v: boolean) => {
    setSettings((s) => ({ ...s, reducedMotion: v }));
  }, []);

  const world = game ? game.getWorld() : undefined;

  // Title screen
  if (screen === "title") {
    return (
      <SafeAreaProvider>
        <ShmupTitleScreen
          menuTitle={t.menu.title}
          strings={ts}
          onStartArcade={handleStartArcade}
          onOpenPractice={() => setScreen("modeSelect")}
          onOpenRankings={() => setScreen("ranking")}
          onOpenSettings={handleOpenSettings}
        />
      </SafeAreaProvider>
    );
  }

  // Mode select screen
  if (screen === "modeSelect") {
    return (
      <SafeAreaProvider>
        <ShmupModeSelect
          strings={ts}
          onStartArcade={handleStartArcade}
          onStartPractice={handleStartPractice}
          onBack={() => setScreen("title")}
        />
      </SafeAreaProvider>
    );
  }

  // Settings screen
  if (screen === "settings") {
    return (
      <SafeAreaProvider>
        <ShmupSettingsScreen
          strings={ts}
          autoFire={settings.autoFire}
          haptics={settings.haptics}
          reducedMotion={settings.reducedMotion}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleHaptics={handleToggleHaptics}
          onToggleReducedMotion={handleToggleReducedMotion}
          onBack={handleSettingsBack}
        />
      </SafeAreaProvider>
    );
  }

  // Ranking screen (standalone from title, or after results)
  if (screen === "ranking") {
    const eligible = runResult ? runResult.practiceMode !== "training" : false;
    return (
      <SafeAreaProvider>
        <ShmupRankingScreen
          strings={ts}
          eligible={eligible && !!runResult}
          score={runResult?.score ?? 0}
          stageId={runResult?.stageId ?? "stage-1"}
          stageResult={runResult?.result ?? "TIMEOUT"}
          continueCount={runResult?.continueCount ?? 0}
          isContinueRun={runResult?.isContinueRun ?? false}
          practiceMode={runResult?.practiceMode}
          seed={runResult?.seed ?? seedRef.current}
          onBackToTitle={handleBackToTitle}
        />
      </SafeAreaProvider>
    );
  }

  // Results screen
  if (screen === "results") {
    return (
      <SafeAreaProvider>
        <ShmupResultsScreen
          strings={ts}
          result={runResult?.result ?? "TIMEOUT"}
          score={runResult?.score ?? 0}
          stageId={runResult?.stageId ?? "stage-1"}
          extendsGranted={runResult?.extendsGranted ?? 0}
          onContinueRanking={handleContinueToRanking}
          onBackToTitle={handleBackToTitle}
        />
      </SafeAreaProvider>
    );
  }

  // Playing
  if (!game || !isReady) return null;

  const lives = Math.max(0, gameState?.lives ?? 3);
  const bombs = Math.max(0, gameState?.bombsRemaining ?? 3);
  const isGameOver = gameState?.isGameOver === true;
  const showControls = !isGameOver && !isPaused;
  const bossEntity = world
    ? world.query("ShmupEnemy", "Health").find((e) => world.getComponent(e, "ShmupEnemy")?.archetype === "boss")
    : undefined;
  const bossHealth = bossEntity ? world!.getComponent(bossEntity, "Health") : undefined;
  const bossHealthPercent = bossHealth && bossHealth.max > 0
    ? Math.max(0, Math.min(100, (bossHealth.current / bossHealth.max) * 100))
    : 0;

  return (
    <GameErrorBoundary gameId="vertical-shmup">
      <SafeAreaProvider>
        <GameLayoutShell
          style={sharedScreenStyles.container}
          topLeftSlot={
            <BackButton label={ts.back} onPress={handleQuitToTitle} />
          }
          topRightSlot={
            <TouchableOpacity
              style={styles.pauseChip}
              onPress={togglePause}
              accessibilityRole="button"
              accessibilityLabel={isPaused ? ts.resume : ts.pause}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.pauseChipText}>{isPaused ? "▶" : "❚❚"}</Text>
            </TouchableOpacity>
          }
          centerHudSlot={
            <ShmupHUD world={world!} strings={ts} />
          }
          canvasSlot={
            <CanvasRenderer
              world={getActiveWorld}
              gameLoop={game.getGameLoop()}
              onInitialize={(renderer) => game.initializeRenderer(renderer)}
            />
          }
          controlsSlot={
            showTouchControls && showControls ? (
              <View style={styles.controls} pointerEvents="box-none">
                <View style={styles.leftControlArea} pointerEvents="box-none">
                  <TouchVirtualJoystick
                    touchState={touchStateRef.current ?? undefined}
                    floating={true}
                    onMove={(x, y) => setInput({ moveX: x, moveY: y })}
                    onRelease={() => setInput({ moveX: 0, moveY: 0 })}
                    accessibilityLabel={ts.moveJoystickLabel}
                  />
                </View>
                <View style={styles.rightControlArea} pointerEvents="box-none">
                  <TouchActionButton
                    label="💣"
                    buttonName="bomb"
                    touchState={touchStateRef.current ?? undefined}
                    accessibilityLabel={ts.detonateBombLabel}
                    onPressIn={() => setInput({ bomb: true })}
                    onPressOut={() => setInput({ bomb: false })}
                    haptic="medium"
                    color="rgba(255, 209, 102, 0.25)"
                    borderColor="#FFD166"
                  />
                  <TouchActionButton
                    label="🔥"
                    buttonName="shoot"
                    touchState={touchStateRef.current ?? undefined}
                    accessibilityLabel={ts.firePrimaryLabel}
                    onPressIn={() => setInput({ shoot: true })}
                    onPressOut={() => setInput({ shoot: false })}
                    haptic="light"
                    color="rgba(255,42,109,0.25)"
                    borderColor="#ff2a6d"
                  />
                </View>
              </View>
            ) : null
          }
          debugSlot={<DebugOverlay game={game} />}
          overlaySlot={
            isPaused ? (
              <ShmupPauseOverlay
                strings={ts}
                onResume={handleResume}
                onRestart={handleRestart}
                onQuit={handleQuitToTitle}
              />
            ) : null
          }
        />
      </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  pauseChip: {
    marginLeft: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(85, 232, 255, 0.55)",
    backgroundColor: "rgba(8, 17, 42, 0.85)",
  },
  pauseChipText: { color: "#55E8FF", fontFamily: "monospace", fontSize: 12, fontWeight: "bold" },
  controls: { ...StyleSheet.absoluteFill, flexDirection: "row", justifyContent: "space-between", alignItems: "stretch", padding: 24 },
  leftControlArea: { flex: 1 },
  rightControlArea: { width: 120, flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: 24, gap: 12 },
});
