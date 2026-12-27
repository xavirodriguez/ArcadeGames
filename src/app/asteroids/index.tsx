import { useState, useEffect, useCallback, useRef, FC } from "react";
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Platform, ActivityIndicator, BackHandler } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { router, useLocalSearchParams } from "expo-router";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameHudLives, GameHudScore, formatLevel } from "@/components/ui/hud/GameHudTop";
import { ReadyOverlay, IntermissionOverlay, GameOverOverlay, DialogueOverlay, LevelUpOverlay } from "@/components/ui/overlays";
import { HudCombo, HudNotification } from "@/components/ui/hud";
import { useMissionHud } from "@/hooks/useMissionHud";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useAsteroidsGame, type AsteroidsUiMode } from "@/hooks/useAsteroidsGame";
import { SectorPicker } from "@/components/asteroids/SectorPicker";
import { useMultiplayerGame } from "@/hooks/useMultiplayerGame";
import { AsteroidsGame } from "@/games/asteroids";
import { resolveAsteroidsThemeId } from "@/games/asteroids/presentation/themeRegistry";
import { useTranslation } from "@/hooks/useTranslation";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";
import { VirtualJoystick } from "../../components/controls/VirtualJoystick";
import { GestureActionButton } from "../../components/controls/GestureActionButton";
import { DEFAULT_ROTATE_THRESHOLD, DEFAULT_THRUST_THRESHOLD } from "../../components/controls/MobileControlsOverlay";
import { SeedWidget } from "@/components/SeedWidget";
import { DailyChallengeBanner } from "@/components/DailyChallengeBanner";
import { DailyResultsOverlay } from "@/components/DailyResultsOverlay";
import { MutatorService } from "@/services/MutatorService";
import { MutatorBadge } from "@/components/MutatorBadge";
import { Mutator } from "@/config/MutatorConfig";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { InputState } from "../../types/GameTypes";
import { MULTIPLAYER_CONFIG } from "@/config/MultiplayerConfig";
import { GameStateComponent } from "@/games/asteroids";
import { keplersGhostStoryGraph } from "@/games/asteroids";
import { useGameSession } from "@/hooks/useGameSession";
import { useKeyboardControls } from "../../hooks/useKeyboardControls";
import { RadialBackground } from "@/components/RadialBackground";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { hapticSelection } from "@/utils/haptics";
import { colors, spacing, typography, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS } from "../../theme";
import { ArcadeProvider } from "@/context/ArcadeProvider";
import { GameThemeProvider } from "@/context/GameThemeProvider";
import { useArcadeTransition } from "@/hooks/useArcadeTransition";
import { TransitionOverlay } from "@/components/TransitionOverlay";
import { TouchInputState } from "@arcadekernel/core";
import { ScorePulse } from "@/components/ScorePulse";
import { createAsteroidsHudDebugApi } from "@/debug/HudE2EDebug";
import {
  isStandaloneGameBuild,
  resolveStandaloneHardwareBackAction,
  shouldShowArcadeMenuButton,
} from "@/games/shared/standaloneNavigation";
import {
  GameScreen,
  GameTitle,
  GameInstructions,
  PlayerNameInput,
  HighScoreText,
  BackButton,
  NeonButton,
  GameLayoutShell,
} from "../../components/ui";

export default function AsteroidsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ seed?: string; isDaily?: string; theme?: string; mod?: string }>();
  const requestedTheme = params.theme ?? params.mod;
  const [started, setStarted] = useState(false);
  const [isMulti, setIsMulti] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [initialSeed, setInitialSeed] = useState<number | undefined>();

  // Sync player name from profile
  useEffect(() => {
    PlayerProfileService.getProfile().then((p) => {
      setPlayerName(p.displayName);
    });
  }, []);

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    PlayerProfileService.updateDisplayName(name);
  };
  const [selectedMode, setSelectedMode] = useState<AsteroidsUiMode>("deathmatch");
  const [selectedSectorId, setSelectedSectorId] = useState<number>(1);
  const [selectedVisualMod, setSelectedVisualMod] = useState<"classic" | "iceberg">(() => resolveAsteroidsThemeId(requestedTheme));

  const storyGraph = selectedMode === "story" ? keplersGhostStoryGraph : undefined;

  const { game, gameState, handleInput, isPaused, isReady, togglePause, highScore, seed, restartWithSeed } = useAsteroidsGame(
    started,
    isMulti && started && selectedMode !== "sectors",
    initialSeed,
    selectedMode,
    selectedVisualMod,
    storyGraph,
    selectedMode === "sectors" ? selectedSectorId : undefined
  );

  useEffect(() => {
    if (!requestedTheme) return;
    const requestedVisualMod = resolveAsteroidsThemeId(requestedTheme);
    if (started && game && isReady) {
      game.setVisualMod(requestedVisualMod);
      return;
    }
    setSelectedVisualMod(requestedVisualMod);
  }, [game, isReady, requestedTheme, started]);

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  useTouchInputStateResource(game, touchStateRef);

  // Activate keyboard controls for Web
  useKeyboardControls(game, isReady);

  const isE2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";
  useEffect(() => {
    if (!isE2E || !game || !isReady) return;
    window.__hudDebug = createAsteroidsHudDebugApi(() => game.getWorld());
    return () => {
      delete window.__hudDebug;
    };
  }, [isE2E, game, isReady]);

  // Handle incoming daily challenge parameters
  useEffect(() => {
    if (params.seed && params.isDaily === "true" && !started) {
      const dailySeed = parseInt(params.seed, 10);
      if (!isNaN(dailySeed)) {
        setIsDaily(true);
        setIsMulti(false);
        setInitialSeed(dailySeed);
        setStarted(true);
      }
    }
  }, [params.seed, params.isDaily, started]);

  const requestedSeedRestartRef = useRef<number | undefined>(undefined);

  // Ensure game starts with the correct seed if set via params
  useEffect(() => {
    if (
      started &&
      isDaily &&
      initialSeed !== undefined &&
      isReady &&
      seed !== initialSeed &&
      requestedSeedRestartRef.current !== initialSeed
    ) {
      requestedSeedRestartRef.current = initialSeed;
      restartWithSeed(initialSeed);
    }
  }, [started, isDaily, initialSeed, isReady, seed, restartWithSeed]);

  const [activeMutators, setActiveMutators] = useState<Mutator[]>([]);

  const { room, connected, handleMultiplayerInput: sendNetInput } = useMultiplayerGame<AsteroidsGame, InputState>({
    game,
    roomName: "asteroids",
    playerName,
    active: isMulti && started,
  });

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then(enabled => {
      if (enabled) {
        setActiveMutators(MutatorService.getActiveMutatorsForGame("asteroids"));
      }
    });
  }, []);

  const { showDailyResults, setShowDailyResults } = useGameSession({
    gameId: "asteroids",
    isDaily,
    seed,
    gameState,
  });

  const handleMultiplayerInput = useCallback((input: Partial<InputState>) => {
    if (isMulti && room) {
      sendNetInput(input);
    } else {
      handleInput(input);

      // Task 3: Decoupled Integration with ECS world for touch controls via Input Bridge
      game?.setInputState(input);
    }
  }, [isMulti, room, sendNetInput, game, handleInput]);

  const handleShootPress = useCallback(() => {
    if (touchStateRef.current) touchStateRef.current.setButton("shoot", true);
    handleMultiplayerInput({ shoot: true });
  }, [handleMultiplayerInput]);

  const handleShootRelease = useCallback(() => {
    if (touchStateRef.current) touchStateRef.current.setButton("shoot", false);
    handleMultiplayerInput({ shoot: false });
  }, [handleMultiplayerInput]);

  const handleHyperspacePress = useCallback(() => {
    if (touchStateRef.current) touchStateRef.current.setButton("hyperspace", true);
    handleMultiplayerInput({ hyperspace: true });
  }, [handleMultiplayerInput]);

  const handleHyperspaceRelease = useCallback(() => {
    if (touchStateRef.current) touchStateRef.current.setButton("hyperspace", false);
    handleMultiplayerInput({ hyperspace: false });
  }, [handleMultiplayerInput]);

  const isStandalone = isStandaloneGameBuild();

  const handleExitToTitle = useCallback(() => {
    setStarted(false);
    setIsMulti(false);
    setIsDaily(false);
  }, []);

  useEffect(() => {
    if (!isStandalone || Platform.OS === "web") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      const action = resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started,
        isReady,
        isPaused,
        isGameOver: gameState?.isGameOver ?? false,
      });
      if (action === "allow-system-exit") {
        return false;
      }
      if (action === "pause-game") {
        togglePause();
        return true;
      }
      if (action === "exit-to-title") {
        handleExitToTitle();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [isStandalone, started, isReady, isPaused, gameState?.isGameOver, togglePause, handleExitToTitle]);

  if (!started) {
    return (
      <GameThemeProvider gameKey="asteroids">
        <StartScreen
          title={t.menu.asteroids}
          highScore={highScore ?? 0}
          showMenuButton={shouldShowArcadeMenuButton(isStandalone)}
          onStart={() => {
            if (initialSeed !== undefined) {
              restartWithSeed(initialSeed);
            }
            setIsMulti(false);
            setStarted(true);
          }}
          onStartMulti={() => { setIsMulti(true); setStarted(true); }}
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          instructions={Platform.OS === "web" ? t.asteroids.instructions : t.common.touch_controls}
          onSeedChange={setInitialSeed}
          onStartDaily={(dailySeed) => {
            restartWithSeed(dailySeed);
            setIsDaily(true);
            setIsMulti(false);
            setStarted(true);
          }}
          activeMutators={activeMutators}
          selectedMode={selectedMode}
          onModeChange={setSelectedMode}
          selectedSectorId={selectedSectorId}
          onSectorChange={setSelectedSectorId}
          onOpenCampaign={() => router.push("/asteroids/campaign")}
          selectedVisualMod={selectedVisualMod}
          onVisualModChange={setSelectedVisualMod}
        />
      </GameThemeProvider>
    );
  }

  if (!game || !isReady) {
    return (
      <GameThemeProvider gameKey="asteroids">
        <View style={sharedScreenStyles.container}>
          <RadialBackground />
          <ActivityIndicator size="large" color={colors.cyan} />
          <Text style={styles.loadingText}>
            Cargando motor físico...
          </Text>
        </View>
      </GameThemeProvider>
    );
  }

  return (
    <GameErrorBoundary gameId="asteroids">
      <SafeAreaProvider>
        <AsteroidsGameContent
          game={game}
          gameState={gameState}
          isPaused={isPaused}
          highScore={highScore ?? 0}
          seed={seed ?? 0}
          restartWithSeed={restartWithSeed}
          isMulti={isMulti}
          room={room}
          connected={connected}
          togglePause={togglePause}
          handleMultiplayerInput={handleMultiplayerInput}
          handleShootPress={handleShootPress}
          handleShootRelease={handleShootRelease}
          handleHyperspacePress={handleHyperspacePress}
          handleHyperspaceRelease={handleHyperspaceRelease}
          showDailyResults={showDailyResults}
          setShowDailyResults={setShowDailyResults}
          touchState={touchStateRef.current}
          onExitToTitle={isStandalone ? handleExitToTitle : undefined}
        />
      </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

interface AsteroidsGameContentProps {
  game: AsteroidsGame;
  gameState: GameStateComponent | null;
  isPaused: boolean;
  highScore: number;
  seed: number;
  restartWithSeed: (newSeed?: number) => void;
  isMulti: boolean;
  room: { send: (type: string, data?: unknown) => void } | null;
  connected: boolean;
  togglePause: () => void;
  handleMultiplayerInput: (input: Partial<InputState>) => void;
  handleShootPress: () => void;
  handleShootRelease: () => void;
  handleHyperspacePress: () => void;
  handleHyperspaceRelease: () => void;
  showDailyResults: boolean;
  setShowDailyResults: (show: boolean) => void;
  touchState: TouchInputState | null;
  onExitToTitle?: () => void;
}

function AsteroidsGameContent({
  game,
  gameState,
  isPaused,
  highScore,
  seed,
  restartWithSeed,
  isMulti,
  room,
  connected,
  togglePause,
  handleMultiplayerInput,
  handleShootPress,
  handleShootRelease,
  handleHyperspacePress,
  handleHyperspaceRelease,
  showDailyResults,
  setShowDailyResults,
  touchState,
  onExitToTitle,
}: AsteroidsGameContentProps) {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const kernel = game.kernel;
  const eventBus = game.getEventBus();
  const { canvasBlur, pauseOverlayOpacity } = useArcadeTransition(kernel, eventBus);
  const getActiveWorld = useActiveWorldGetter(game, "[AsteroidsScreen]");
  const missionModel = useMissionHud({ world: getActiveWorld });
  const missionSignature = missionModel?.statusText ?? null;
  const [dismissedMissionKey, setDismissedMissionKey] = useState<string | null>(null);
  const prevMissionSignatureRef = useRef<string | null>(null);

  const [sectorBanner, setSectorBanner] = useState<string | null>(null);
  const prevLevelRef = useRef<number>(gameState?.level ?? 1);

  const [recordBanner, setRecordBanner] = useState<string | null>(null);
  const recordStageRef = useRef<"none" | "approaching" | "beaten">("none");

  useEffect(() => {
    if (missionSignature && missionSignature !== prevMissionSignatureRef.current) {
      setDismissedMissionKey(null);
    }
    prevMissionSignatureRef.current = missionSignature;
  }, [missionSignature]);

  const handleMissionDismiss = useCallback(() => {
    if (missionSignature) {
      setDismissedMissionKey(missionSignature);
    }
  }, [missionSignature]);

  useEffect(() => {
    const level = gameState?.level ?? 1;
    if (level > prevLevelRef.current) {
      setSectorBanner(`${t.asteroids.sectors.sector_short.toUpperCase()} ${formatLevel(level)}`);
      const timer = setTimeout(() => setSectorBanner(null), 2500);
      prevLevelRef.current = level;
      return () => clearTimeout(timer);
    }
    prevLevelRef.current = level;
    return undefined;
  }, [gameState?.level, t.asteroids.sectors.sector_short]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = eventBus.on("sector:completed", (payload: { sectorId: number; unlockLabel: string }) => {
      const sectorCopy = t.asteroids.sectors.items[String(payload.sectorId) as keyof typeof t.asteroids.sectors.items];
      const unlockLabel = sectorCopy?.unlockLabel ?? payload.unlockLabel;
      const text = t.asteroids.sectors.completed_banner
        .replace("{id}", String(payload.sectorId))
        .replace("{unlock}", unlockLabel);
      setSectorBanner(text);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setSectorBanner(null), 3500);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [eventBus, t.asteroids.sectors]);

  useEffect(() => {
    const currentScore = gameState?.score ?? 0;
    if (highScore <= 0) return undefined;

    if (currentScore > highScore && recordStageRef.current !== "beaten") {
      recordStageRef.current = "beaten";
      setRecordBanner("¡NUEVO RÉCORD!");
      const timer = setTimeout(() => setRecordBanner(null), 2500);
      return () => clearTimeout(timer);
    }

    if (
      currentScore >= highScore * 0.85 &&
      currentScore <= highScore &&
      recordStageRef.current === "none"
    ) {
      recordStageRef.current = "approaching";
      setRecordBanner("CERCA DEL RÉCORD");
      const timer = setTimeout(() => setRecordBanner(null), 2500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [gameState?.score, highScore]);

  const showMissionNotification =
    Boolean(missionModel && missionSignature) && dismissedMissionKey !== missionSignature;
  const hasActiveAlerts =
    showMissionNotification ||
    Boolean(recordBanner) ||
    (gameState?.multiplier ?? 1) > 1 ||
    Boolean(sectorBanner);

  return (
    <ArcadeProvider kernel={kernel} eventBus={eventBus}>
      <GameThemeProvider gameKey="asteroids">
        <GameLayoutShell
          style={sharedScreenStyles.container}
          backgroundSlot={<RadialBackground />}
          topLeftSlot={
            <GameHudLives
              lives={gameState?.lives ?? 0}
              isGameOver={gameState?.isGameOver ?? false}
              isPaused={isPaused}
              onPause={togglePause}
            />
          }
          centerHudSlot={
            <GameHudScore score={gameState?.score ?? 0} />
          }
          topRightSlot={
            <BackButton
              label={t.common.menu}
              onPress={onExitToTitle}
              accessibilityLabel={t.common.back}
              accessibilityHint={onExitToTitle ? "Regresa a la pantalla de título" : "Regresa a la pantalla principal"}
            />
          }
          missionSlot={
            hasActiveAlerts ? (
              <>
                {showMissionNotification && missionModel && missionSignature && (
                  <HudNotification
                    key={missionSignature}
                    model={missionModel}
                    variant="mission"
                    duration={3000}
                    onDismiss={handleMissionDismiss}
                  />
                )}
                {recordBanner && (
                  <View testID="hud-record-alert" style={[styles.railBanner, styles.railBannerGold]}>
                    <Text style={[styles.railBannerText, styles.railBannerGoldText]}>{recordBanner}</Text>
                  </View>
                )}
                {(gameState?.multiplier ?? 1) > 1 && (
                  <HudCombo
                    multiplier={gameState?.multiplier || 1}
                    tiers={[2, 4, 8, 16, 32]}
                  />
                )}
                {sectorBanner && (
                  <View testID="hud-sector-alert" style={[styles.railBanner, styles.railBannerCyan]}>
                    <Text style={[styles.railBannerText, styles.railBannerCyanText]}>{sectorBanner}</Text>
                  </View>
                )}
              </>
            ) : undefined
          }
          canvasSlot={
            <CanvasRenderer
              world={getActiveWorld}
              gameLoop={game.getGameLoop()}
              onInitialize={(renderer) => game.initializeRenderer(renderer)}
            />
          }
          controlsSlot={
            showTouchControls && !gameState?.isGameOver ? (
              <View style={styles.controls} pointerEvents="box-none">
                <View style={styles.leftControlArea} pointerEvents="box-none">
                  <VirtualJoystick
                    joystickId="movement_joystick"
                    type="movement"
                    floating={true}
                    onMove={(x, y) => {
                      if (touchState) {
                        touchState.setMoveAxis(x, y);
                      }
                      const rotateLeft = x < -DEFAULT_ROTATE_THRESHOLD;
                      const rotateRight = x > DEFAULT_ROTATE_THRESHOLD;
                      const thrust = y < DEFAULT_THRUST_THRESHOLD;
                      handleMultiplayerInput({
                        rotateLeft,
                        rotateRight,
                        thrust,
                        rotationAmount: x,
                      });
                    }}
                    onRelease={() => {
                      if (touchState) {
                        touchState.setMoveAxis(0, 0);
                      }
                      handleMultiplayerInput({
                        rotateLeft: false,
                        rotateRight: false,
                        thrust: false,
                        rotationAmount: 0,
                      });
                    }}
                  />
                </View>
                <View style={styles.rightControlArea} pointerEvents="box-none">
                  <GestureActionButton
                    label="⚡"
                    accessibilityLabel={t?.accessibility?.hyperspace_button_label || "Hyperspace jump"}
                    onPressIn={handleHyperspacePress}
                    onPressOut={handleHyperspaceRelease}
                    haptic="heavy"
                    color={HUD_ACCENT_TOKENS.playerBlueSurface25}
                  />
                  <View style={styles.spacer20} />
                  <GestureActionButton
                    label="🔥"
                    accessibilityLabel={t?.accessibility?.shoot_button_label || "Fire weapon"}
                    onPressIn={handleShootPress}
                    onPressOut={handleShootRelease}
                    haptic="light"
                    color={HUD_ACCENT_TOKENS.playerRedSurface25}
                  />
                </View>
              </View>
            ) : null
          }
          debugSlot={<DebugOverlay game={game} room={room} />}
          overlaySlot={
            <>
              {isMulti && !connected && (
                <View style={sharedScreenStyles.overlay}>
                  <Text style={sharedScreenStyles.overlayText}>{t.common.connecting}</Text>
                </View>
              )}
              <TransitionOverlay
                blurRadius={canvasBlur}
                overlayOpacity={pauseOverlayOpacity}
              />
              {gameState?.readyRemaining && gameState?.readyRemaining > 0 && (
                <ReadyOverlay
                  remaining={gameState.readyRemaining}
                  level={gameState.level}
                  message={gameState.storyBeatText}
                />
              )}
              {gameState?.intermissionRemaining && gameState?.intermissionRemaining > 0 && (
                <IntermissionOverlay
                  remaining={gameState.intermissionRemaining}
                  level={gameState.level}
                  title={gameState.chapterTitle}
                  message={gameState.storyBeatText}
                />
              )}
              {gameState?.isGameOver && (
                <GameOverOverlay
                  score={gameState.score}
                  highScore={highScore}
                  onRestart={() => {
                    isMulti ? room?.send("start_game") : game.restart();
                  }}
                  mode={gameState.mode}
                  level={gameState.level}
                />
              )}
              {gameState?.isDialogueActive && gameState?.dialogueText && (
                <DialogueOverlay
                  dialogueText={gameState.dialogueText}
                  onAdvanceDialogue={() => {
                    game.getEventBus().emit("dialogue:advance", {});
                  }}
                />
              )}
              {gameState?.storyBeatText && gameState.level && gameState.level > 1 && (
                <LevelUpOverlay text={`SECTOR ${formatLevel(gameState.level)}`} />
              )}
              {showDailyResults && seed !== undefined && (
                <View style={sharedScreenStyles.overlay}>
                  <DailyResultsOverlay
                    gameId="asteroids"
                    score={gameState?.score || 0}
                    seed={seed}
                    onClose={() => setShowDailyResults(false)}
                  />
                </View>
              )}
            </>
          }
        />
      </GameThemeProvider>
    </ArcadeProvider>
  );
}

const StartScreen: FC<{
  title: string;
  highScore: number;
  showMenuButton?: boolean;
  onStart: () => void;
  onStartMulti: () => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  instructions: string;
  onSeedChange?: (seed: number) => void;
  onStartDaily?: (seed: number) => void;
  activeMutators?: Mutator[];
  selectedMode: AsteroidsUiMode;
  onModeChange: (mode: AsteroidsUiMode) => void;
  selectedSectorId: number;
  onSectorChange: (sectorId: number) => void;
  onOpenCampaign: () => void;
  selectedVisualMod: "classic" | "iceberg";
  onVisualModChange: (mod: "classic" | "iceberg") => void;
}> = ({
  title,
  highScore,
  showMenuButton = true,
  onStart,
  onStartMulti,
  playerName,
  onPlayerNameChange,
  instructions,
  onSeedChange,
  onStartDaily,
  activeMutators = [],
  selectedMode,
  onModeChange,
  selectedSectorId,
  onSectorChange,
  onOpenCampaign,
  selectedVisualMod,
  onVisualModChange,
}) => {
  const { t } = useTranslation();
  return (
    <GameScreen>
      <ScrollView
        testID="asteroids-start-scroll"
        style={styles.startScreenScroll}
        contentContainerStyle={styles.startScreenContent}
        showsVerticalScrollIndicator={false}
      >
      {showMenuButton && <BackButton label={t.common.menu} />}
      <GameTitle glowColor={colors.cyan}>{title}</GameTitle>

      <PlayerNameInput
        label={t.accessibility.player_name_label}
        value={playerName}
        onChangeText={onPlayerNameChange}
        placeholder={t.common.your_name}
      />

      {/* Mode Selector (2x2 grid: Classic / Story / 10 Sectors / 20-Scenario Campaign) */}
      <View testID="asteroids-mode-selector" style={styles.modeSelectorGrid}>
        <View style={styles.modeSelectorRow}>
          <TouchableOpacity
            style={[
              sharedScreenStyles.startButton,
              styles.modeButton,
              {
                backgroundColor: selectedMode === "deathmatch" ? colors.cyan : HUD_ACCENT_TOKENS.cyanOverlay20,
              }
            ]}
            onPress={() => {
              hapticSelection();
              onModeChange("deathmatch");
            }}
            accessibilityRole="button"
            accessibilityLabel={t.asteroids.modes.deathmatch_a11y}
            accessibilityState={{ selected: selectedMode === "deathmatch" }}
            accessibilityHint={t.asteroids.modes.deathmatch_hint}
          >
            <Text style={[sharedScreenStyles.startButtonText, { color: selectedMode === "deathmatch" ? colors.background : colors.cyan, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {t.asteroids.modes.deathmatch}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              sharedScreenStyles.startButton,
              styles.modeButton,
              {
                backgroundColor: selectedMode === "story" ? colors.cyan : HUD_ACCENT_TOKENS.cyanOverlay20,
              }
            ]}
            onPress={() => {
              hapticSelection();
              onModeChange("story");
            }}
            accessibilityRole="button"
            accessibilityLabel={t.asteroids.modes.story_a11y}
            accessibilityState={{ selected: selectedMode === "story" }}
            accessibilityHint={t.asteroids.modes.story_hint}
          >
            <Text style={[sharedScreenStyles.startButtonText, { color: selectedMode === "story" ? colors.background : colors.cyan, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {t.asteroids.modes.story}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.modeSelectorRow}>
          <TouchableOpacity
            testID="asteroids-mode-sectors"
            style={[
              sharedScreenStyles.startButton,
              styles.modeButton,
              {
                backgroundColor: selectedMode === "sectors" ? colors.cyan : HUD_ACCENT_TOKENS.cyanOverlay20,
              }
            ]}
            onPress={() => {
              hapticSelection();
              onModeChange("sectors");
            }}
            accessibilityRole="button"
            accessibilityLabel={t.asteroids.modes.sectors_a11y}
            accessibilityState={{ selected: selectedMode === "sectors" }}
            accessibilityHint={t.asteroids.modes.sectors_hint}
          >
            <Text style={[sharedScreenStyles.startButtonText, { color: selectedMode === "sectors" ? colors.background : colors.cyan, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {t.asteroids.modes.sectors}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="asteroids-mode-campaign20"
            style={[
              sharedScreenStyles.startButton,
              styles.modeButton,
              styles.campaignButton,
            ]}
            onPress={() => {
              hapticSelection();
              onOpenCampaign();
            }}
            accessibilityRole="button"
            accessibilityLabel={t.asteroids.modes.campaign_a11y}
            accessibilityHint={t.asteroids.modes.campaign_hint}
          >
            <Text style={[sharedScreenStyles.startButtonText, { color: colors.gold, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {t.asteroids.modes.campaign}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {selectedMode === "sectors" && (
        <SectorPicker
          selectedSectorId={selectedSectorId}
          onSelectSector={onSectorChange}
        />
      )}

      {/* Visual Mod Selector */}
      <View testID="asteroids-visual-selector" style={styles.modeSelector}>
        <TouchableOpacity
          style={[
            sharedScreenStyles.startButton,
            styles.modeButton,
            {
              backgroundColor: selectedVisualMod === "classic" ? colors.cyan : HUD_ACCENT_TOKENS.cyanOverlay20,
            }
          ]}
          onPress={() => {
            hapticSelection();
            onVisualModChange("classic");
          }}
          accessibilityRole="button"
          accessibilityLabel={t.asteroids.visualMods.classic_a11y}
          accessibilityState={{ selected: selectedVisualMod === "classic" }}
          accessibilityHint={t.asteroids.visualMods.classic_hint}
        >
          <Text style={[sharedScreenStyles.startButtonText, { color: selectedVisualMod === "classic" ? colors.background : colors.cyan, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {t.asteroids.visualMods.classic}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            sharedScreenStyles.startButton,
            styles.modeButton,
            {
              backgroundColor: selectedVisualMod === "iceberg" ? colors.cyan : HUD_ACCENT_TOKENS.cyanOverlay20,
            }
          ]}
          onPress={() => {
            hapticSelection();
            onVisualModChange("iceberg");
          }}
          accessibilityRole="button"
          accessibilityLabel={t.asteroids.visualMods.iceberg_a11y}
          accessibilityState={{ selected: selectedVisualMod === "iceberg" }}
          accessibilityHint={t.asteroids.visualMods.iceberg_hint}
        >
          <Text style={[sharedScreenStyles.startButtonText, { color: selectedVisualMod === "iceberg" ? colors.background : colors.cyan, fontSize: 13 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {t.asteroids.visualMods.iceberg}
          </Text>
        </TouchableOpacity>
      </View>

      <HighScoreText label={t.common.record} score={highScore} />

      <View testID="asteroids-start-actions" style={[sharedScreenStyles.buttonRow, styles.primaryActionsRow]}>
        <NeonButton
          variant="white"
          onPress={() => {
            hapticSelection();
            onStart();
          }}
          accessibilityLabel={t.common.solo}
          accessibilityHint="Inicia una partida individual en el modo seleccionado"
        >
          {t.common.solo}
        </NeonButton>

        {MULTIPLAYER_CONFIG.STATE !== 'hidden' && selectedMode !== "sectors" && (
          <>
            <View style={styles.spacerHorizontal20} />
            <NeonButton
              variant="cyan"
              onPress={() => {
                hapticSelection();
                onStartMulti();
              }}
              accessibilityLabel={t.common.multi}
              accessibilityHint="Inicia una sesión multijugador en línea"
            >
              {t.common.multi}
            </NeonButton>
          </>
        )}
      </View>

      <GameInstructions>{instructions}</GameInstructions>

      {onStartDaily && <DailyChallengeBanner gameId="asteroids" onPlay={onStartDaily} />}

      <MutatorBadge mutators={activeMutators} />

      {onSeedChange && (
        <SeedWidget
          seed={0}
          onSeedEnter={onSeedChange}
          style={styles.seedWidget}
        />
      )}
      </ScrollView>
    </GameScreen>
  );
};

const styles = StyleSheet.create({
  startScreenScroll: {
    flex: 1,
    width: "100%",
  },
  startScreenContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  scorePulseHeader: {
    position: "absolute",
    top: 50,
    alignSelf: "center",
    zIndex: 15,
  },
  controls: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 10,
  },
  leftControlArea: {
    flex: 1,
    height: "100%",
  },
  rightControlArea: {
    width: 150,
    height: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 40,
    paddingRight: 20,
  },
  loadingText: {
    color: colors.white,
    marginTop: 20,
    fontFamily: "monospace",
    fontSize: 18,
  },
  spacer20: {
    height: 20,
  },
  modeSelector: {
    flexDirection: "row",
    marginBottom: 12,
    gap: 10,
    width: "100%",
    justifyContent: "center",
  },
  primaryActionsRow: {
    marginBottom: spacing.sm,
  },
  modeSelectorGrid: {
    width: "100%",
    gap: 10,
    marginBottom: 16,
    alignItems: "center",
  },
  modeSelectorRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    justifyContent: "center",
  },
  modeButton: {
    flex: 1,
    maxWidth: 160,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: 12,
  },
  campaignButton: {
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  seedWidget: {
    marginBottom: 30,
  },
  spacerHorizontal20: {
    width: 20,
  },
  railBanner: {
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  railBannerGold: {
    borderColor: colors.gold,
  },
  railBannerCyan: {
    borderColor: colors.cyan,
  },
  railBannerText: {
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: "700",
    letterSpacing: 1,
  },
  railBannerGoldText: {
    color: colors.gold,
  },
  railBannerCyanText: {
    color: colors.cyan,
  },
});
