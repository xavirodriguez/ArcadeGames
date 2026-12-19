import { useState, useEffect, useCallback, useRef, useMemo, FC } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Platform } from "react-native";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { HudCombo, HudSlot } from "@/components/ui/hud";
import { GameHudTop } from "@/components/ui/hud/GameHudTop";
import { ReadyOverlay, GameOverOverlay, ContinueOverlay } from "@/components/ui/overlays";
import { GameThemeProvider } from "@/context/GameThemeProvider";
import { VirtualJoystick } from "../../components/controls/VirtualJoystick";
import { ShootButton } from "../../components/ShootButton";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useFlappyBirdGame } from "@/hooks/useFlappyBirdGame";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { useMultiplayer, isServerRecordState } from "@/hooks/useMultiplayer";
import { SeedWidget } from "@/components/SeedWidget";
import { DailyChallengeBanner } from "@/components/DailyChallengeBanner";
import { DailyResultsOverlay } from "@/components/DailyResultsOverlay";
import { MutatorService } from "@/services/MutatorService";
import { MutatorBadge } from "@/components/MutatorBadge";
import { Mutator } from "@/config/MutatorConfig";
import { FlappyBirdInput } from "../../games/flappybird";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { MULTIPLAYER_CONFIG } from "@/config/MultiplayerConfig";
import { useGameSession } from "@/hooks/useGameSession";
import { useKeyboardControls } from "../../hooks/useKeyboardControls";
import { RadialBackground } from "@/components/RadialBackground";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { hapticSelection } from "../../utils/haptics";
import { useTranslation } from "../../hooks/useTranslation";
import { useShowTouchControls } from "../../hooks/useShowTouchControls";
import { officePaperTheme, createThemeFromGameAccents } from "../../theme";
import { Theme, TouchInputState } from "@tiny-aster/core";

export interface FlappyThemeOption {
  key: string;
  label: string;
  theme: Theme;
}

export const FLAPPY_BIRD_THEME_REGISTRY: Record<string, FlappyThemeOption> = {
  neon: {
    key: "neon",
    label: "Neon Void",
    theme: createThemeFromGameAccents("flappy-bird"),
  },
  office: {
    key: "office",
    label: "Oficina 8:47",
    theme: officePaperTheme,
  },
};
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

export const NEON_VOID_THEME = {
  title: "NEON VOID",
  subTitle: "INTERCEPTOR // TELEMETRY",
  sectorLabel: "CONTAINMENT",
  scoreLabel: "DISTANCE",
};

export default function FlappyBirdScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const params = useLocalSearchParams<{ seed?: string; isDaily?: string }>();
  const [playerName, setPlayerName] = useState("");
  const [initialSeed, setInitialSeed] = useState<number | undefined>();
  const [isBooting, setIsBooting] = useState(false);
  const sessionBootedRef = useRef(false);
  const [selectedThemeKey, setSelectedThemeKey] = useState<string>("neon");

  const selectedTheme = useMemo(() => {
    return FLAPPY_BIRD_THEME_REGISTRY[selectedThemeKey]?.theme ?? FLAPPY_BIRD_THEME_REGISTRY.neon.theme;
  }, [selectedThemeKey]);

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
  const [started, setStarted] = useState(false);
  const [isMulti, setIsMulti] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const { game, gameState, handleInput, isPaused, isReady, togglePause, highScore, seed, restartWithSeed } = useFlappyBirdGame(started, isMulti && started, initialSeed, selectedTheme);

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  const getActiveWorld = useActiveWorldGetter(game, "[FlappyBirdScreen]");

  useTouchInputStateResource(game, touchStateRef);

  // Activate keyboard controls for Web
  useKeyboardControls(game, isReady);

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

  const { room, connected, serverState } = useMultiplayer("flappybird", playerName, isMulti && started);

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then(enabled => {
      if (enabled) {
        setActiveMutators(MutatorService.getActiveMutatorsForGame("flappybird"));
      }
    });
  }, []);

  const { showDailyResults, setShowDailyResults } = useGameSession({
    gameId: "flappybird",
    isDaily,
    seed,
    gameState,
  });

  useEffect(() => {
    if (isMulti && connected && game) {
      game.setMultiplayerMode(true);
    }
  }, [isMulti, connected, game]);

  useEffect(() => {
    if (isMulti && serverState && game && isServerRecordState(serverState)) {
      game.updateFromServer(serverState);
    }
  }, [isMulti, serverState, game]);

  const handleInputState = useCallback((input: Partial<FlappyBirdInput>) => {
    if (isMulti && room) {
      if (input.flap) room.send("flap");
    } else {
      handleInput(input);
      game?.setInputState(input);
    }
  }, [isMulti, room, handleInput, game]);

  const handleRestart = useCallback(() => {
    if (isMulti) {
      room?.send("start_game");
    } else {
      game?.restart();
    }
  }, [isMulti, room, game]);

  useEffect(() => {
    if (Platform.OS !== "web" || !started || !gameState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.code === "Escape" || e.code === "KeyP") && !gameState.isGameOver) {
        e.preventDefault();
        hapticSelection();
        togglePause();
      } else if (gameState.isGameOver && (e.code === "KeyR" || e.code === "Enter")) {
        e.preventDefault();
        hapticSelection();
        handleRestart();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [started, gameState, togglePause, handleRestart]);

  const handleShootPress = useCallback(() => {
    handleInputState({ flap: true });
  }, [handleInputState]);

  const handleShootRelease = useCallback(() => {
    handleInputState({ flap: false });
  }, [handleInputState]);

  if (isBooting) {
    return (
      <SafeAreaProvider>
        <View style={[sharedScreenStyles.container, styles.bootContainer]}>
          <Text style={styles.bootTitle}>NEON VOID // INTERCEPTOR</Text>
          <Text style={styles.bootSub}>INITIALIZING FLIGHT TELEMETRY...</Text>
          <Text style={styles.bootCode}>SYSTEM_OK [CONTAINMENT_SECTOR_7]</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!started) {
    return (
      <StartScreen
        title="NEON VOID"
        highScore={highScore}
        selectedThemeKey={selectedThemeKey}
        onThemeChange={setSelectedThemeKey}
        onStart={() => {
          hapticSelection();
          if (initialSeed !== undefined) {
            restartWithSeed(initialSeed);
          }
          setIsMulti(false);
          if (!sessionBootedRef.current) {
            setIsBooting(true);
            setTimeout(() => {
              sessionBootedRef.current = true;
              setIsBooting(false);
              setStarted(true);
            }, 800);
          } else {
            setStarted(true);
          }
        }}
        onStartMulti={() => {
          hapticSelection();
          setIsMulti(true);
          setStarted(true);
        }}
        playerName={playerName}
        onPlayerNameChange={handlePlayerNameChange}
        instructions={Platform.OS === "web" ? (t?.flappybird?.instructions || "Space to jump") : (t?.flappybird?.touch_instructions || "Touch screen to jump")}
        onSeedChange={setInitialSeed}
        onStartDaily={(dailySeed) => {
          hapticSelection();
          restartWithSeed(dailySeed);
          setIsDaily(true);
          setIsMulti(false);
          setStarted(true);
        }}
        activeMutators={activeMutators}
      />
    );
  }

  if (!game || !isReady) return null;

  const flappyState = gameState as {
    score?: number;
    lives?: number;
    level?: number;
    isGameOver?: boolean;
    readyRemaining?: number;
    continueCountdownRemaining?: number;
    continuesRemaining?: number;
    comboMultiplier?: number;
    multiplier?: number;
  };
  const comboMultiplier = flappyState?.comboMultiplier || flappyState?.multiplier || 1;

  return (
    <GameErrorBoundary gameId="flappybird">
    <SafeAreaProvider>
      <GameThemeProvider gameKey="flappy-bird">
        <GameLayoutShell
        style={sharedScreenStyles.container}
        backgroundSlot={<RadialBackground />}
        topLeftSlot={
          <TouchableOpacity
            style={sharedScreenStyles.backButton}
            onPress={() => {
              hapticSelection();
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/");
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={t?.common?.back || "Back"}
            accessibilityHint="Regresa a la pantalla principal"
          >
            <Text style={sharedScreenStyles.backButtonText}>← {t?.common?.menu || "Menu"}</Text>
          </TouchableOpacity>
        }
        centerHudSlot={
          <GameHudTop
            lives={flappyState?.lives ?? 0}
            score={flappyState?.score ?? 0}
            level={flappyState?.level ?? 1}
            highScore={highScore}
            isGameOver={Boolean(flappyState?.isGameOver)}
            isPaused={isPaused}
            onPause={togglePause}
            theme={NEON_VOID_THEME}
          />
        }
        missionSlot={
          comboMultiplier > 1 ? (
            <HudSlot element="combo">
              <HudCombo multiplier={comboMultiplier} tiers={[2, 3, 5, 10]} />
            </HudSlot>
          ) : undefined
        }
        canvasSlot={
          <CanvasRenderer
            world={getActiveWorld}
            gameLoop={game.getGameLoop()}
            onInitialize={(renderer) => game.initializeRenderer(renderer)}
          />
        }
        controlsSlot={showTouchControls ? (
          <View style={styles.controls} pointerEvents="box-none">
            <View style={{ flex: 1, height: '100%' }} pointerEvents="box-none">
              <VirtualJoystick
                joystickId="movement_joystick"
                type="movement"
                onMove={(x, y) => {
                  if (touchStateRef.current) {
                    touchStateRef.current.setMoveAxis(x, y);
                  }
                  handleInputState({
                    flap: y < -0.25,
                  });
                }}
                onRelease={() => {
                  if (touchStateRef.current) {
                    touchStateRef.current.setMoveAxis(0, 0);
                  }
                  handleInputState({
                    flap: false,
                  });
                }}
              />
            </View>
            <ShootButton
              onPressIn={() => {
                if (touchStateRef.current) {
                  touchStateRef.current.setButton("flap", true);
                }
                handleShootPress();
              }}
              onPressOut={() => {
                if (touchStateRef.current) {
                  touchStateRef.current.setButton("flap", false);
                }
                handleShootRelease();
              }}
            />
          </View>
        ) : null}
        debugSlot={<DebugOverlay game={game} room={room} />}
        overlaySlot={
          <>
            {isMulti && !connected && (
              <View style={sharedScreenStyles.overlay}>
                <Text style={sharedScreenStyles.overlayText}>{t?.common?.connecting || "Connecting..."}</Text>
              </View>
            )}
            {(flappyState?.readyRemaining ?? 0) > 0 && (
              <ReadyOverlay
                remaining={flappyState.readyRemaining ?? 0}
                level={flappyState.level ?? 1}
              />
            )}
            {(flappyState?.continueCountdownRemaining ?? 0) > 0 && (
              <ContinueOverlay
                continueCountdownRemaining={flappyState.continueCountdownRemaining ?? 0}
                continuesRemaining={flappyState.continuesRemaining ?? 0}
                onRestart={handleRestart}
              />
            )}
            {flappyState?.isGameOver && (
              <GameOverOverlay
                score={flappyState.score ?? 0}
                highScore={highScore}
                onRestart={handleRestart}
                level={flappyState.level}
              />
            )}
            {showDailyResults && seed !== undefined && (
              <View style={sharedScreenStyles.overlay}>
                <DailyResultsOverlay
                  gameId="flappybird"
                  score={gameState.score}
                  seed={seed}
                  onClose={() => setShowDailyResults(false)}
                />
              </View>
            )}
          </>
        }
      />
      </GameThemeProvider>
    </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

const StartScreen: FC<{
  title: string;
  highScore: number;
  selectedThemeKey: string;
  onThemeChange: (themeKey: string) => void;
  onStart: () => void;
  onStartMulti: () => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  instructions: string;
  onSeedChange?: (seed: number) => void;
  onStartDaily?: (seed: number) => void;
  activeMutators?: Mutator[];
}> = ({
  title,
  highScore,
  selectedThemeKey,
  onThemeChange,
  onStart,
  onStartMulti,
  playerName,
  onPlayerNameChange,
  instructions,
  onSeedChange,
  onStartDaily,
  activeMutators = [],
}) => {
  const { t } = useTranslation();
  return (
    <GameScreen>
      <BackButton label={t?.common?.menu || "Menu"} />
      <GameTitle glowColor="#00F3FF">{title}</GameTitle>
      <Text style={styles.startSub}>INTERCEPTOR // CONTAINMENT SECTOR 07</Text>

      <PlayerNameInput
        label={t?.accessibility?.player_name_label || "Player Name"}
        value={playerName}
        onChangeText={onPlayerNameChange}
        placeholder={t?.common?.your_name || "Your name"}
      />

      <View style={styles.themeSelectorContainer}>
        <Text style={styles.themeSelectorLabel}>THEME:</Text>
        <View style={styles.themeSelectorRow}>
          {Object.values(FLAPPY_BIRD_THEME_REGISTRY).map((option) => (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.themeOptionButton,
                selectedThemeKey === option.key && styles.themeOptionActive,
              ]}
              onPress={() => {
                hapticSelection();
                onThemeChange(option.key);
              }}
              accessibilityRole="button"
              accessibilityLabel={option.label}
            >
              <Text
                style={[
                  styles.themeOptionText,
                  selectedThemeKey === option.key && styles.themeOptionTextActive,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <GameInstructions>{instructions}</GameInstructions>
      <HighScoreText label={t?.common?.record || "Record"} score={highScore} />

      {onStartDaily && <DailyChallengeBanner gameId="flappybird" onPlay={onStartDaily} />}

      <MutatorBadge mutators={activeMutators} />

      {onSeedChange && (
        <SeedWidget
          seed={0}
          onSeedEnter={onSeedChange}
          style={styles.seedWidget}
        />
      )}

      <View style={sharedScreenStyles.buttonRow}>
        <NeonButton
          variant="white"
          onPress={() => {
            hapticSelection();
            onStart();
          }}
          accessibilityLabel={t?.common?.solo || "Solo"}
          accessibilityHint="Inicia una partida individual de Flappy Bird"
        >
          {t?.common?.solo || "Solo"}
        </NeonButton>

        {MULTIPLAYER_CONFIG.STATE !== 'hidden' && (
          <>
            <View style={styles.spacerHorizontal20} />
            <NeonButton
              variant="cyan"
              onPress={() => {
                hapticSelection();
                onStartMulti();
              }}
              accessibilityLabel={t?.common?.multi || "Multi"}
              accessibilityHint="Inicia una sesión multijugador en línea"
            >
              {t?.common?.multi || "Multi"}
            </NeonButton>
          </>
        )}
      </View>
    </GameScreen>
  );
};

const styles = StyleSheet.create({
  controls: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 40,
    paddingBottom: 40,
  },
  seedWidget: {
    marginBottom: 30,
  },
  spacerHorizontal20: {
    width: 20,
  },
  bootContainer: {
    backgroundColor: "#050510",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  bootTitle: {
    fontFamily: "monospace",
    fontSize: 22,
    fontWeight: "bold",
    color: "#00F3FF",
    letterSpacing: 2,
    marginBottom: 10,
  },
  bootSub: {
    fontFamily: "monospace",
    fontSize: 14,
    color: "#8B93A5",
    letterSpacing: 1,
    marginBottom: 15,
  },
  bootCode: {
    fontFamily: "monospace",
    fontSize: 12,
    color: "#FF0000",
    letterSpacing: 1,
  },
  startSub: {
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "700",
    color: "#5A6173",
    letterSpacing: 2.5,
    marginTop: -20,
    marginBottom: 20,
    textAlign: "center",
  },
  themeSelectorContainer: {
    marginVertical: 12,
    alignItems: "center",
  },
  themeSelectorLabel: {
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "700",
    color: "#8B93A5",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  themeSelectorRow: {
    flexDirection: "row",
    gap: 10,
  },
  themeOptionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: "rgba(15, 23, 42, 0.6)",
  },
  themeOptionActive: {
    borderColor: "#00F3FF",
    backgroundColor: "rgba(0, 243, 255, 0.15)",
  },
  themeOptionText: {
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "600",
    color: "#94A3B8",
  },
  themeOptionTextActive: {
    color: "#00F3FF",
    fontWeight: "bold",
  },
});
