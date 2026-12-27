import { useState, useEffect, useCallback, useRef, FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
} from "react-native";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TouchVirtualJoystick, TouchActionButton } from "@/components/controls";
import { TouchInputState } from "@arcadekernel/core";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { SpaceInvadersHud, extractSpaceInvadersHudData } from "../../games/space-invaders/presentation/SpaceInvadersHud";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useSpaceInvadersGame } from "@/hooks/useSpaceInvadersGame";
import { useMultiplayerGame } from "@/hooks/useMultiplayerGame";
import { SeedWidget } from "@/components/SeedWidget";
import { DailyChallengeBanner } from "@/components/DailyChallengeBanner";
import { DailyResultsOverlay } from "@/components/DailyResultsOverlay";
import { MutatorService } from "@/services/MutatorService";
import { MutatorBadge } from "@/components/MutatorBadge";
import { Mutator } from "@/config/MutatorConfig";
import { SpaceInvadersGame, InputState } from "@/games/space-invaders";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { MULTIPLAYER_CONFIG } from "@/config/MultiplayerConfig";
import { useGameSession } from "@/hooks/useGameSession";
import { useKeyboardControls } from "../../hooks/useKeyboardControls";
import { RadialBackground } from "@/components/RadialBackground";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { AttractModeController } from "@arcadekernel/gameplay-kit";
import { useTranslation } from "@/hooks/useTranslation";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";
import { hapticSelection } from "@/utils/haptics";
import { colors, neonTextGlow, availableConceptPacks, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS } from "../../theme";
import { GameThemeProvider } from "@/context/GameThemeProvider";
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

export default function SpaceInvadersScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const [isAttractMode, setIsAttractMode] = useState(false);
  const [idleTime, setIdleTime] = useState(0);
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
  const [started, setStarted] = useState(false);
  const [isMulti, setIsMulti] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const selectedTheme = selectedThemeId
    ? availableConceptPacks[selectedThemeId]
    : undefined;
  const {
    game,
    gameState,
    handleInput,
    isPaused,
    isReady,
    togglePause,
    highScore,
    seed,
    restartWithSeed,
  } = useSpaceInvadersGame(
    started,
    isMulti && started,
    initialSeed,
    selectedTheme
  );

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  useTouchInputStateResource(game, touchStateRef);

  const [activeMutators, setActiveMutators] = useState<Mutator[]>([]);

  // 1. Idle Activity tracking for Attract Mode
  useEffect(() => {
    if (started) {
      setIdleTime(0);
      return;
    }

    const timer = setInterval(() => {
      setIdleTime((prev) => {
        if (prev >= 9) {
          clearInterval(timer);
          setIsAttractMode(true);
          setStarted(true);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    const resetIdle = () => setIdleTime(0);

    if (Platform.OS === "web") {
      window.addEventListener("mousemove", resetIdle);
      window.addEventListener("keydown", resetIdle);
    }

    return () => {
      clearInterval(timer);
      if (Platform.OS === "web") {
        window.removeEventListener("mousemove", resetIdle);
        window.removeEventListener("keydown", resetIdle);
      }
    };
  }, [started]);

  // 2. Drive game via AttractModeController during Attract Mode
  useEffect(() => {
    if (isAttractMode && game) {
      const controller = new AttractModeController(game);
      controller.start();

      const unsubscribe = game.getGameLoop().subscribeUpdate((dt) => {
        controller.update(dt);
      });

      return () => {
        unsubscribe();
        controller.stop();
      };
    }
  }, [isAttractMode, game]);

  const {
    room,
    connected,
    handleMultiplayerInput: sendNetInput,
  } = useMultiplayerGame<SpaceInvadersGame, InputState>({
    game,
    roomName: "space-invaders",
    playerName,
    active: isMulti && started,
  });

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then((enabled) => {
      if (enabled) {
        setActiveMutators(
          MutatorService.getActiveMutatorsForGame("space-invaders")
        );
      }
    });
  }, []);

  const { showDailyResults, setShowDailyResults } = useGameSession({
    gameId: "space-invaders",
    isDaily,
    seed,
    gameState: gameState ?? { isGameOver: false },
  });

  const handleMultiplayerInput = useCallback(
    (input: Partial<InputState>) => {
      if (isMulti && room) {
        sendNetInput(input);
      } else {
        handleInput(input);
        game?.setInputState(input);
      }
    },
    [isMulti, room, sendNetInput, handleInput, game]
  );

  // Activate keyboard controls for Web
  useKeyboardControls(game, isReady, handleMultiplayerInput);

  const handleShootPress = useCallback(() => {
    handleMultiplayerInput({ shoot: true });
  }, [handleMultiplayerInput]);

  const handleShootRelease = useCallback(() => {
    handleMultiplayerInput({ shoot: false });
  }, [handleMultiplayerInput]);

  if (!started) {
    return (
      <GameThemeProvider gameKey="space-invaders">
        <StartScreen
          title="SPACE INVADERS"
          highScore={highScore}
          onStart={() => {
            hapticSelection();
            setIsMulti(false);
            setStarted(true);
          }}
          onStartMulti={() => {
            hapticSelection();
            setIsMulti(true);
            setStarted(true);
          }}
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          instructions={
            Platform.OS === "web"
              ? (t["space-invaders"] as Record<string, string>)?.instructions
              : t.common?.touch_controls
          }
          onSeedChange={setInitialSeed}
          onStartDaily={(dailySeed) => {
            hapticSelection();
            setInitialSeed(dailySeed);
            setIsDaily(true);
            setIsMulti(false);
            setStarted(true);
          }}
          activeMutators={activeMutators}
          selectedThemeId={selectedThemeId}
          onSelectTheme={setSelectedThemeId}
        />
      </GameThemeProvider>
    );
  }

  if (!game || !isReady) return null;

  const hudData = extractSpaceInvadersHudData(game.getWorld());

  return (
    <GameErrorBoundary gameId="space-invaders">
      <SafeAreaProvider>
        <GameThemeProvider gameKey="space-invaders">
          <GameLayoutShell
            style={sharedScreenStyles.container}
            backgroundSlot={<RadialBackground />}
            topLeftSlot={<BackButton label={t.common?.menu} />}
            centerHudSlot={
              <SpaceInvadersHud
                world={game.getWorld()}
                score={hudData.score}
                highScore={hudData.highScore}
                lives={hudData.lives}
                level={hudData.level}
                multiplier={hudData.multiplier}
                timerRemaining={hudData.timerRemaining}
                timerDuration={hudData.timerDuration}
                activeMutators={hudData.activeMutators}
                activeWaveEvent={hudData.activeWaveEvent}
                playerRoles={hudData.playerRoles}
                kamikazeCounts={hudData.kamikazeCounts}
                empCharge={hudData.empCharge}
              />
            }
            topRightSlot={
              <View style={styles.topRightHud}>
                <Text style={styles.topRightLabel}>NIVEL</Text>
                <Text style={styles.topRightValue}>{hudData.level}</Text>
              </View>
            }
            canvasSlot={
              <CanvasRenderer
                world={game.getWorld()}
                gameLoop={game.getGameLoop()}
                onInitialize={(renderer) => game.initializeRenderer(renderer)}
              />
            }
            controlsSlot={
              showTouchControls && !gameState?.isGameOver ? (
                <View style={styles.controls} pointerEvents="box-none">
                  <View
                    style={{ flex: 1, height: "100%" }}
                    pointerEvents="box-none"
                  >
                    <TouchVirtualJoystick
                      touchState={touchStateRef.current ?? undefined}
                      floating={true}
                      onMove={(x, y) => {
                        handleMultiplayerInput({
                          moveLeft: x < -0.25,
                          moveRight: x > 0.25,
                        });
                      }}
                      onRelease={() => {
                        handleMultiplayerInput({
                          moveLeft: false,
                          moveRight: false,
                        });
                      }}
                    />
                  </View>
                  <View
                    style={{
                      width: 120,
                      height: "100%",
                      justifyContent: "flex-end",
                      alignItems: "center",
                    }}
                    pointerEvents="box-none"
                  >
                    <TouchActionButton
                      label="🔥"
                      buttonName="shoot"
                      touchState={touchStateRef.current ?? undefined}
                      size={80}
                      onPressIn={() => handleMultiplayerInput({ shoot: true })}
                      onPressOut={() =>
                        handleMultiplayerInput({ shoot: false })
                      }
                    />
                  </View>
                </View>
              ) : null
            }
            debugSlot={<DebugOverlay game={game} room={room} />}
            overlaySlot={
              <>
                {isAttractMode && (
                  <TouchableOpacity
                    style={styles.attractOverlay}
                    activeOpacity={1}
                    onPress={() => {
                      setIsAttractMode(false);
                      setStarted(false);
                    }}
                  >
                    <Text style={styles.attractTitle}>DEMO MODE</Text>
                    <Text style={styles.attractSubtitle}>
                      TAP ANYWHERE TO PLAY
                    </Text>
                  </TouchableOpacity>
                )}
                {isMulti && !connected && (
                  <View style={sharedScreenStyles.overlay}>
                    <Text style={sharedScreenStyles.overlayText}>
                      {t.common?.connecting}
                    </Text>
                  </View>
                )}
                {showDailyResults && seed !== undefined && (
                  <View style={sharedScreenStyles.overlay}>
                    <DailyResultsOverlay
                      gameId="space-invaders"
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
  onStart: () => void;
  onStartMulti: () => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  instructions: string;
  onSeedChange?: (seed: number) => void;
  onStartDaily?: (seed: number) => void;
  activeMutators?: Mutator[];
  selectedThemeId?: string | null;
  onSelectTheme?: (id: string | null) => void;
}> = ({
  title,
  highScore,
  onStart,
  onStartMulti,
  playerName,
  onPlayerNameChange,
  instructions,
  onSeedChange,
  onStartDaily,
  activeMutators = [],
  selectedThemeId = null,
  onSelectTheme,
}) => {
  const { t } = useTranslation();
  return (
    <GameScreen>
      <BackButton label={t.common?.menu} />
      <GameTitle glowColor={colors.cyan}>{title}</GameTitle>

      <PlayerNameInput
        label={t.accessibility?.player_name_label}
        value={playerName}
        onChangeText={onPlayerNameChange}
        placeholder={t.common?.your_name}
      />

      <GameInstructions>{instructions}</GameInstructions>
      <HighScoreText label={t.common?.record} score={highScore} />

      {onSelectTheme && (
        <View style={styles.themeSelectorContainer}>
          <Text style={styles.themeSelectorLabel}>TEMA / CONCEPT PACK:</Text>
          <View style={styles.themeSelectorRow}>
            <TouchableOpacity
              style={[
                styles.themeOptionButton,
                selectedThemeId === null && styles.themeOptionSelected,
              ]}
              onPress={() => {
                hapticSelection();
                onSelectTheme(null);
              }}
            >
              <Text
                style={[
                  styles.themeOptionText,
                  selectedThemeId === null && styles.themeOptionTextSelected,
                ]}
              >
                Clásico
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeOptionButton,
                selectedThemeId === "siege_shield_wall" &&
                  styles.themeOptionSelected,
              ]}
              onPress={() => {
                hapticSelection();
                onSelectTheme("siege_shield_wall");
              }}
            >
              <Text
                style={[
                  styles.themeOptionText,
                  selectedThemeId === "siege_shield_wall" &&
                    styles.themeOptionTextSelected,
                ]}
              >
                Asedio de la Muralla
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeOptionButton,
                selectedThemeId === "aqui_hay_dragones" &&
                  styles.themeOptionSelected,
              ]}
              onPress={() => {
                hapticSelection();
                onSelectTheme("aqui_hay_dragones");
              }}
            >
              <Text
                style={[
                  styles.themeOptionText,
                  selectedThemeId === "aqui_hay_dragones" &&
                    styles.themeOptionTextSelected,
                ]}
              >
                Aquí hay dragones
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {onStartDaily && (
        <DailyChallengeBanner gameId="space-invaders" onPlay={onStartDaily} />
      )}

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
          accessibilityLabel={t.common?.solo}
          accessibilityHint="Inicia una partida individual de Space Invaders"
        >
          {t.common?.solo}
        </NeonButton>

        {MULTIPLAYER_CONFIG.STATE !== "hidden" && (
          <>
            <View style={styles.spacerHorizontal20} />
            <NeonButton
              variant="cyan"
              onPress={() => {
                hapticSelection();
                onStartMulti();
              }}
              accessibilityLabel={t.common?.multi}
              accessibilityHint="Inicia una sesión multijugador en línea"
            >
              {t.common?.multi}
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
  attractOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: HUD_SURFACE_TOKENS.scrim40,
    zIndex: 2000,
  },
  attractTitle: {
    color: colors.cyan,
    fontSize: 54,
    fontWeight: "bold",
    fontFamily: "monospace",
    ...neonTextGlow(colors.cyan, 15),
  },
  attractSubtitle: {
    color: colors.white,
    fontSize: 20,
    fontFamily: "monospace",
    marginTop: 20,
    letterSpacing: 2,
  },
  seedWidget: {
    marginBottom: 30,
  },
  spacerHorizontal20: {
    width: 20,
  },
  themeSelectorContainer: {
    marginVertical: 10,
    alignItems: "center",
  },
  themeSelectorLabel: {
    color: colors.cyan,
    fontSize: 12,
    fontFamily: "monospace",
    letterSpacing: 1,
    marginBottom: 6,
  },
  themeSelectorRow: {
    flexDirection: "row",
    gap: 8,
  },
  themeOptionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.neutral,
    backgroundColor: HUD_SURFACE_TOKENS.scrim30,
  },
  themeOptionSelected: {
    borderColor: colors.gold,
    backgroundColor: HUD_ACCENT_TOKENS.amberSoft20,
  },
  themeOptionText: {
    color: colors.white,
    fontSize: 12,
    fontFamily: "monospace",
  },
  themeOptionTextSelected: {
    color: colors.gold,
    fontWeight: "bold",
  },
  topRightHud: {
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 2,
  },
  topRightLabel: {
    color: colors.cyan,
    fontSize: 10,
    fontFamily: "monospace",
    fontWeight: "700",
    letterSpacing: 1,
  },
  topRightValue: {
    color: colors.gold,
    fontSize: 18,
    fontFamily: "monospace",
    fontWeight: "800",
  },
});
