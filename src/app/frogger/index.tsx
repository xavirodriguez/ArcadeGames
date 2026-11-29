import { useState, useEffect, useCallback, useRef, FC } from "react";
import { StyleSheet, View, Text, TouchableOpacity, useWindowDimensions } from "react-native";
import { GestureDetector, Gesture, Directions } from "react-native-gesture-handler";
import { useSharedValue, useFrameCallback, runOnJS } from "react-native-reanimated";
import { GestureActionButton } from "@/components/controls/GestureActionButton";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useFroggerGame } from "@/hooks/useFroggerGame";
import { SeedWidget } from "@/components/SeedWidget";
import { DailyChallengeBanner } from "@/components/DailyChallengeBanner";
import { DailyResultsOverlay } from "@/components/DailyResultsOverlay";
import { MutatorService } from "@/services/MutatorService";
import { MutatorBadge } from "@/components/MutatorBadge";
import { Mutator } from "@/config/MutatorConfig";
import { FroggerInput } from "../../games/frogger";
import { FroggerHud } from "../../games/frogger/presentation/FroggerHud";
import { FROGGER_VISUAL_TOKENS } from "../../games/frogger/rendering/FroggerVisualTokens";
import {
  createFroggerE2EDebugApi,
  type FroggerE2EDebugApi,
} from "../../games/frogger/debug/FroggerE2EDebug";
import { DEFAULT_FROGGER_CONFIG } from "../../games/frogger/types/FroggerConfigSchema";
import type { FroggerConfig } from "../../games/frogger/types/FroggerConfigSchema";
import { getFroggerTimeLimit } from "../../games/frogger/presentation/FroggerHudModel";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { useGameSession } from "@/hooks/useGameSession";
import { useKeyboardControls } from "../../hooks/useKeyboardControls";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { neonTextGlow } from "../../theme/effects";
import {
  FROGGER_CONTROLS_RESERVED_HEIGHT,
  FROGGER_LAYOUT_TOKENS
} from "../../games/frogger/presentation/FroggerLayout";
import { hapticSelection } from "../../utils/haptics";
import { useTranslation } from "../../hooks/useTranslation";
import {
  GameScreen,
  GameInstructions,
  PlayerNameInput,
  HighScoreText,
  BackButton,
  NeonButton,
  GameLayoutShell,
} from "../../components/ui";

declare global {
  interface Window {
    __froggerDebug?: FroggerE2EDebugApi;
  }
}

export default function FroggerScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ seed?: string; isDaily?: string }>();
  const [playerName, setPlayerName] = useState("");
  const isE2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";
  const [debugSeed, setDebugSeed] = useState<number | undefined>(() => {
    if (!isE2E || typeof window === "undefined") return undefined;
    const raw = new URLSearchParams(window.location.search).get("seed");
    if (raw === null) return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  });
  const [initialSeed, setInitialSeed] = useState<number | undefined>(debugSeed);

  useEffect(() => {
    PlayerProfileService.getProfile().then((p) => {
      setPlayerName(p.displayName);
    });
  }, []);

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    PlayerProfileService.updateDisplayName(name);
  };

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const canvasHeight = Math.max(
    1,
    Math.floor(
      windowHeight -
        FROGGER_LAYOUT_TOKENS.hudReservedBottom -
        FROGGER_CONTROLS_RESERVED_HEIGHT
    )
  );

  const [started, setStarted] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const { game, gameState, handleInput, isReady, highScore, seed, restartWithSeed } = useFroggerGame(started || isE2E, false, initialSeed ?? debugSeed);

  useKeyboardControls(game, isReady);

  useEffect(() => {
    if (!isE2E || !game || !isReady) return;
    window.__froggerDebug = createFroggerE2EDebugApi(game, { setSeed: setDebugSeed });
    return () => {
      delete window.__froggerDebug;
    };
  }, [isE2E, game, isReady]);


  // The canvas occupies only the space between the HUD and the D-pad. ScreenConfig
  // must describe that same rect, otherwise the renderer letterboxes against the
  // full window and its backdrop is stretched when the canvas element is inset.
  useEffect(() => {
    if (!game || !isReady) return;
    game.getWorld().setResource("ScreenConfig", {
      width: windowWidth,
      height: canvasHeight,
      pixelRatio: typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1
    });
  }, [game, isReady, windowWidth, canvasHeight]);

  useEffect(() => {
    if (params.seed && params.isDaily === "true" && !started) {
      const dailySeed = parseInt(params.seed, 10);
      if (!isNaN(dailySeed)) {
        setIsDaily(true);
        setInitialSeed(dailySeed);
        setStarted(true);
      }
    }
  }, [params.seed, params.isDaily, started]);

  const requestedSeedRestartRef = useRef<number | undefined>(undefined);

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

  useEffect(() => {
    MutatorService.isMutatorModeEnabled().then((enabled) => {
      if (enabled) {
        setActiveMutators(MutatorService.getActiveMutatorsForGame("frogger"));
      }
    });
  }, []);

  const { showDailyResults, setShowDailyResults } = useGameSession({
    gameId: "frogger",
    isDaily,
    seed,
    gameState,
  });

  const handleGameInput = useCallback((input: Partial<FroggerInput>) => {
    handleInput(input);
    game?.setInputState(input);
  }, [handleInput, game]);

  if (!started && !isE2E) {
    return (
      <StartScreen
        title="FROGGER"
        highScore={highScore}
        onStart={() => {
          hapticSelection();
          setStarted(true);
        }}
        playerName={playerName}
        onPlayerNameChange={handlePlayerNameChange}
        instructions={t?.frogger?.instructions || "W/A/S/D or Arrows: Jump Up/Down/Left/Right"}
        onSeedChange={setInitialSeed}
        onStartDaily={(dailySeed) => {
          hapticSelection();
          restartWithSeed(dailySeed);
          setIsDaily(true);
          setStarted(true);
        }}
        activeMutators={activeMutators}
      />
    );
  }

  if (!game || !isReady) return null;

  const gameConfig =
    game.getWorld().getResource<FroggerConfig>("GameConfig") ?? DEFAULT_FROGGER_CONFIG;
  const timeLimit = getFroggerTimeLimit(gameConfig, gameState.level);

  return (
    <GameErrorBoundary gameId="frogger">
      <SafeAreaProvider>
        <GameLayoutShell
          style={sharedScreenStyles.container}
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
          hudSlot={
            <FroggerHud
              score={gameState.score}
              lives={gameState.lives}
              lifeSlots={gameConfig.INITIAL_LIVES}
              level={gameState.level}
              occupiedLilyPads={gameState.occupiedLilyPads}
              totalLilyPads={gameState.totalLilyPads}
              timeRemaining={gameState.timeRemaining ?? timeLimit}
              timeLimit={timeLimit}
            />
          }
          canvasSlot={
            <View
              style={[
                styles.canvasViewport,
                {
                  marginTop: FROGGER_LAYOUT_TOKENS.hudReservedBottom,
                  marginBottom: FROGGER_CONTROLS_RESERVED_HEIGHT
                }
              ]}
            >
              <CanvasRenderer
                world={game.getWorld()}
                gameLoop={game.getGameLoop()}
                onInitialize={(renderer) => game.initializeRenderer(renderer)}
              />
            </View>
          }
          controlsSlot={
            <FroggerTouchControls
              game={game}
              handleGameInput={handleGameInput}
              t={t}
            />
          }
          debugSlot={<DebugOverlay game={game} />}
          overlaySlot={
            <>
              {gameState.isGameOver && !isDaily && (
                <View style={styles.gameOverOverlay}>
                  <Text style={styles.gameOverText}>{t?.common?.game_over || "GAME OVER"}</Text>
                  <Text style={styles.finalScoreText}>FINAL SCORE: {gameState.score}</Text>
                  <TouchableOpacity
                    style={styles.restartButton}
                    onPress={() => {
                      hapticSelection();
                      game.restart();
                    }}
                  >
                    <Text style={styles.restartButtonText}>{t?.common?.retry || "RETRY"}</Text>
                  </TouchableOpacity>
                </View>
              )}
              {showDailyResults && seed !== undefined && (
                <View style={sharedScreenStyles.overlay}>
                  <DailyResultsOverlay
                    gameId="frogger"
                    score={gameState.score}
                    seed={seed}
                    onClose={() => setShowDailyResults(false)}
                  />
                </View>
              )}
            </>
          }
        />
      </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

const StartScreen: FC<{
  title: string;
  highScore: number;
  onStart: () => void;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  instructions: string;
  onSeedChange?: (seed: number) => void;
  onStartDaily?: (seed: number) => void;
  activeMutators?: Mutator[];
}> = ({
  title,
  highScore,
  onStart,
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
      <Text style={styles.title}>{title}</Text>

      <PlayerNameInput
        label={t?.accessibility?.player_name_label || "Player Name"}
        value={playerName}
        onChangeText={onPlayerNameChange}
        placeholder={t?.common?.your_name || "Your name"}
      />

      <GameInstructions>{instructions}</GameInstructions>
      <HighScoreText label={t?.common?.record || "Record"} score={highScore} />

      {onStartDaily && <DailyChallengeBanner gameId="frogger" onPlay={onStartDaily} />}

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
          accessibilityHint="Inicia una partida individual de Frogger"
        >
          {t?.common?.solo || "Solo"}
        </NeonButton>
      </View>
    </GameScreen>
  );
};

const styles = StyleSheet.create({
  canvasViewport: {
    flex: 1,
  },
  title: {
    fontSize: 32,
    color: FROGGER_VISUAL_TOKENS.ui.ivory,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 24,
    ...neonTextGlow(FROGGER_VISUAL_TOKENS.shadows.color, 4, 0, 2),
  },
  dpadContainer: {
    position: "absolute",
    bottom: FROGGER_LAYOUT_TOKENS.controlsBottom,
    alignSelf: "center",
    alignItems: "center",
    zIndex: 10,
  },
  dpadHorizontalRow: {
    flexDirection: "row",
    gap: 30,
    marginVertical: FROGGER_LAYOUT_TOKENS.dpadRowGap,
  },
  dpadButton: {
    width: 60,
    height: 60,
    backgroundColor: "rgba(15, 110, 122, 0.20)",
    borderWidth: 2,
    borderColor: FROGGER_VISUAL_TOKENS.ui.warm,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    userSelect: "none",
  },
  dpadUp: {},
  dpadDown: {},
  dpadLeft: {},
  dpadRight: {},
  dpadButtonPressed: {
    transform: [{ scale: 0.92 }],
    backgroundColor: "rgba(23, 163, 163, 0.36)",
    borderColor: FROGGER_VISUAL_TOKENS.ui.ivory,
  },
  dpadText: {
    color: FROGGER_VISUAL_TOKENS.ui.ivory,
    fontSize: 24,
    fontWeight: "bold",
    userSelect: "none",
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(27, 27, 46, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  gameOverText: {
    color: FROGGER_VISUAL_TOKENS.ui.danger,
    fontSize: 36,
    fontFamily: "monospace",
    fontWeight: "bold",
    marginBottom: 10,
  },
  finalScoreText: {
    color: FROGGER_VISUAL_TOKENS.ui.ivory,
    fontSize: 20,
    fontFamily: "monospace",
    marginBottom: 20,
  },
  restartButton: {
    backgroundColor: FROGGER_VISUAL_TOKENS.ui.accent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 6,
    userSelect: "none",
  },
  restartButtonText: {
    color: FROGGER_VISUAL_TOKENS.ui.ink,
    fontWeight: "bold",
    fontFamily: "monospace",
    userSelect: "none",
  },
  seedWidget: {
    marginBottom: 30,
  },
});

function FroggerTouchControls({
  game,
  handleGameInput,
  t,
}: {
  game: any;
  handleGameInput: (input: Partial<FroggerInput>) => void;
  t: any;
}) {
  const queue0 = useSharedValue<number>(-1);
  const queue1 = useSharedValue<number>(-1);
  const queueSize = useSharedValue(0);
  const isHopping = useSharedValue(false);
  const activeMove = useSharedValue<string | null>(null);
  const activeFrameCount = useSharedValue(0);

  const pushInput = (dirCode: number) => {
    "worklet";
    if (queueSize.value === 0) {
      queue0.value = dirCode;
      queueSize.value = 1;
    } else if (queueSize.value === 1) {
      queue1.value = dirCode;
      queueSize.value = 2;
    }
  };

  const flingUp = Gesture.Fling().direction(Directions.UP).runOnJS(false).onEnd(() => pushInput(0));
  const flingDown = Gesture.Fling().direction(Directions.DOWN).runOnJS(false).onEnd(() => pushInput(1));
  const flingLeft = Gesture.Fling().direction(Directions.LEFT).runOnJS(false).onEnd(() => pushInput(2));
  const flingRight = Gesture.Fling().direction(Directions.RIGHT).runOnJS(false).onEnd(() => pushInput(3));

  const flingGesture = Gesture.Race(flingUp, flingDown, flingLeft, flingRight);

  useFrameCallback(() => {
    if (!game) return;

    if (activeMove.value !== null) {
      activeFrameCount.value += 1;
      if (activeFrameCount.value >= 3) {
        runOnJS(handleGameInput)({
          moveUp: false,
          moveDown: false,
          moveLeft: false,
          moveRight: false,
        });
        activeMove.value = null;
        activeFrameCount.value = 0;
        isHopping.value = false;
      }
      return;
    }

    if (!isHopping.value && queueSize.value > 0) {
      const nextDir = queue0.value;
      if (queueSize.value === 2) {
        queue0.value = queue1.value;
        queue1.value = -1;
        queueSize.value = 1;
      } else {
        queue0.value = -1;
        queueSize.value = 0;
      }

      isHopping.value = true;
      activeFrameCount.value = 0;

      if (nextDir === 0) {
        activeMove.value = "up";
        runOnJS(handleGameInput)({ moveUp: true });
      } else if (nextDir === 1) {
        activeMove.value = "down";
        runOnJS(handleGameInput)({ moveDown: true });
      } else if (nextDir === 2) {
        activeMove.value = "left";
        runOnJS(handleGameInput)({ moveLeft: true });
      } else if (nextDir === 3) {
        activeMove.value = "right";
        runOnJS(handleGameInput)({ moveRight: true });
      }
    }
  });

  return (
    <GestureDetector gesture={flingGesture}>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="frogger-controls">
        <View style={styles.dpadContainer} pointerEvents="box-none" testID="frogger-dpad">
          <GestureActionButton
            label="▲"
            size={FROGGER_LAYOUT_TOKENS.dpadButtonSize}
            color="rgba(15, 110, 122, 0.20)"
            borderColor={FROGGER_VISUAL_TOKENS.ui.warm}
            pressedColor="rgba(23, 163, 163, 0.36)"
            pressedBorderColor={FROGGER_VISUAL_TOKENS.ui.ivory}
            haptic="medium"
            onPressIn={() => handleGameInput({ moveUp: true })}
            onPressOut={() => handleGameInput({ moveUp: false })}
            accessibilityLabel="Move Up"
            accessibilityHint="Mueve la rana hacia arriba"
          />
          <View style={styles.dpadHorizontalRow} pointerEvents="box-none">
            <GestureActionButton
              label="◀"
              size={FROGGER_LAYOUT_TOKENS.dpadButtonSize}
              color="rgba(15, 110, 122, 0.20)"
              borderColor={FROGGER_VISUAL_TOKENS.ui.warm}
              pressedColor="rgba(23, 163, 163, 0.36)"
              pressedBorderColor={FROGGER_VISUAL_TOKENS.ui.ivory}
              haptic="medium"
              onPressIn={() => handleGameInput({ moveLeft: true })}
              onPressOut={() => handleGameInput({ moveLeft: false })}
              accessibilityLabel={t?.accessibility?.move_left_label || "Move Left"}
              accessibilityHint="Mueve la rana a la izquierda"
            />
            <GestureActionButton
              label="▶"
              size={FROGGER_LAYOUT_TOKENS.dpadButtonSize}
              color="rgba(15, 110, 122, 0.20)"
              borderColor={FROGGER_VISUAL_TOKENS.ui.warm}
              pressedColor="rgba(23, 163, 163, 0.36)"
              pressedBorderColor={FROGGER_VISUAL_TOKENS.ui.ivory}
              haptic="medium"
              onPressIn={() => handleGameInput({ moveRight: true })}
              onPressOut={() => handleGameInput({ moveRight: false })}
              accessibilityLabel={t?.accessibility?.move_right_label || "Move Right"}
              accessibilityHint="Mueve la rana a la derecha"
            />
          </View>
          <GestureActionButton
            label="▼"
            size={FROGGER_LAYOUT_TOKENS.dpadButtonSize}
            color="rgba(15, 110, 122, 0.20)"
            borderColor={FROGGER_VISUAL_TOKENS.ui.warm}
            pressedColor="rgba(23, 163, 163, 0.36)"
            pressedBorderColor={FROGGER_VISUAL_TOKENS.ui.ivory}
            haptic="medium"
            onPressIn={() => handleGameInput({ moveDown: true })}
            onPressOut={() => handleGameInput({ moveDown: false })}
            accessibilityLabel="Move Down"
            accessibilityHint="Mueve la rana hacia abajo"
          />
        </View>
      </View>
    </GestureDetector>
  );
}
