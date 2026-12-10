import { useState, useEffect, useRef } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Platform, ActivityIndicator } from "react-native";
import { TouchDragZone, TouchActionButton } from "@/components/controls";
import { TouchInputState } from "@tiny-aster/core";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router } from "expo-router";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { useTranslation } from "@/hooks/useTranslation";
import { usePlatformerGame, PlatformerLevelSet } from "@/hooks/usePlatformerGame";
import { useTouchDevice } from "@/hooks/useTouchDevice";
import { RadialBackground } from "@/components/RadialBackground";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { hapticSelection } from "@/utils/haptics";
import { colors, spacing, typography, effects } from "../../theme";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import {
  GameScreen,
  BackButton,
  GameTitle,
  GameInstructions,
  PlayerNameInput,
  HighScoreText,
  NeonButton,
  GameLayoutShell,
} from "../../components/ui";
import { neonTextGlow } from "../../theme/effects";

function PlatformerContent() {
  const { t } = useTranslation();
  const [started, setStarted] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [initialSeed, setInitialSeed] = useState<number | undefined>();
  const [levelSet, setLevelSet] = useState<PlatformerLevelSet>("campaign");
  const [confirmingSkip, setConfirmingSkip] = useState(false);

  useEffect(() => {
    PlayerProfileService.getProfile().then((p) => {
      setPlayerName(p.displayName);
    });
  }, []);

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    PlayerProfileService.updateDisplayName(name);
  };
  const isTouchDevice = useTouchDevice();

  const { game, gameState, isReady, togglePause, highScore, restartWithSeed, skipOnboarding } =
    usePlatformerGame(started, initialSeed, levelSet);

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  useEffect(() => {
    if (game && touchStateRef.current) {
      game.getWorld().setResource("TouchInputState", touchStateRef.current);
    }
  }, [game]);

  // Keyboard controls for Web platforms
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) return;

    const activeKeys = new Set<string>();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "KeyP") {
        togglePause();
        return;
      }
      activeKeys.add(e.code);
      updateInput();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyP") return;
      activeKeys.delete(e.code);
      updateInput();
    };

    const handleBlur = () => {
      activeKeys.clear();
      updateInput();
    };

    const updateInput = () => {
      const moveLeft = activeKeys.has("ArrowLeft") || activeKeys.has("KeyA");
      const moveRight = activeKeys.has("ArrowRight") || activeKeys.has("KeyD");
      const jump = activeKeys.has("ArrowUp") || activeKeys.has("KeyW") || activeKeys.has("Space");
      const dash = activeKeys.has("KeyK") || activeKeys.has("ShiftLeft");
      const slide = activeKeys.has("KeyS") || activeKeys.has("ArrowDown");

      game.setInputState({
        moveLeft,
        moveRight,
        jump,
        dash,
        slide
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [game, isReady, togglePause]);

  // Touch handlers
  const handleTouchLeft = (pressed: boolean) => {
    game?.setInputState({ moveLeft: pressed });
  };

  const handleTouchRight = (pressed: boolean) => {
    game?.setInputState({ moveRight: pressed });
  };

  const handleTouchJump = (pressed: boolean) => {
    game?.setInputState({ jump: pressed });
  };

  const handleTouchSlide = (pressed: boolean) => {
    game?.setInputState({ slide: pressed });
  };

  const handleTouchDash = () => {
    game?.setInputState({ dash: true });
    setTimeout(() => game?.setInputState({ dash: false }), 50);
  };

  if (!started) {
    return (
      <GameScreen>
        <BackButton label={t.common.menu} />

        <GameTitle glowColor={colors.cyan}>{t.menu.platformer || "PLATAFORMAS // 2D"}</GameTitle>

        <PlayerNameInput
          label={t.accessibility.player_name_label}
          value={playerName}
          onChangeText={handlePlayerNameChange}
          placeholder={t.common.your_name}
        />

        <GameInstructions>
          {Platform.OS === "web"
            ? (t.platformer?.instructions || "A/D o Flechas: Mover | W/Espacio: Saltar | Shift/K: Dash | S/Abajo: Deslizar")
            : t.common.touch_controls}
        </GameInstructions>

        <View style={styles.levelSetSelector} accessibilityRole="radiogroup">
          {(
            [
              { id: "campaign", title: t.platformer.level_sets.campaign_title, desc: t.platformer.level_sets.campaign_desc },
              { id: "onboarding", title: t.platformer.level_sets.onboarding_title, desc: t.platformer.level_sets.onboarding_desc },
              { id: "classic", title: t.platformer.level_sets.classic_title, desc: t.platformer.level_sets.classic_desc },
              { id: "level-02", title: t.platformer.level_sets.level_02_title, desc: t.platformer.level_sets.level_02_desc },
              { id: "level-03", title: t.platformer.level_sets.level_03_title, desc: t.platformer.level_sets.level_03_desc },
              { id: "level-04", title: t.platformer.level_sets.level_04_title, desc: t.platformer.level_sets.level_04_desc },
              { id: "locomotion", title: t.platformer.level_sets.locomotion_title, desc: t.platformer.level_sets.locomotion_desc }
            ] as const
          ).map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[styles.levelSetButton, levelSet === option.id && styles.levelSetButtonActive]}
              onPress={() => setLevelSet(option.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: levelSet === option.id }}
            >
              <Text style={styles.levelSetButtonText}>{option.title}</Text>
              <Text style={styles.levelSetDescription}>{option.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <HighScoreText label={t.common.record} score={highScore} />

        <NeonButton
          variant="cyan"
          onPress={() => {
            hapticSelection();
            setStarted(true);
          }}
          accessibilityLabel={t.platformer.start_run}
          accessibilityHint={t.platformer.start_run_hint}
        >
          {t.platformer.start_run}
        </NeonButton>
      </GameScreen>
    );
  }

  if (!game || !isReady) {
    return (
      <View style={sharedScreenStyles.container}>
        <RadialBackground />
        <ActivityIndicator size="large" color={colors.cyan} />
        <Text style={styles.loadingText}>
          {t.platformer?.syncing_level || "Cargando Nivel de Plataformas..."}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <GameLayoutShell
        style={sharedScreenStyles.container}
        backgroundSlot={<RadialBackground />}
        topLeftSlot={<BackButton label={t.common.menu} />}
        centerHudSlot={
          gameState.onboarding?.active ? (
            <View style={styles.onboardingHudWrapper} pointerEvents="box-none">
              <View style={styles.hudContainer}>
                <View style={styles.onboardingProgressSection}>
                  <Text style={styles.hudLabel}>
                    {t.platformer.onboarding_segment
                      .replace("{current}", String(gameState.onboarding.segmentIndex + 1))
                      .replace("{total}", String(gameState.onboarding.totalSegments))}
                  </Text>
                  <Text style={styles.hudValue}>{gameState.onboarding.mechanicLabel}</Text>
                  <View style={styles.onboardingProgressTrack}>
                    <View
                      style={[
                        styles.onboardingProgressFill,
                        {
                          width: `${Math.round(
                            ((gameState.onboarding.segmentIndex + gameState.onboarding.progress) /
                              Math.max(1, gameState.onboarding.totalSegments)) *
                              100
                          )}%`
                        }
                      ]}
                    />
                  </View>
                </View>

                {gameState.onboarding.skipAllowed ? (
                  confirmingSkip ? (
                    <View style={styles.skipConfirmBox}>
                      <Text style={styles.skipConfirmText}>{t.platformer.skip_confirm_prompt}</Text>
                      <View style={styles.skipConfirmActions}>
                        <TouchableOpacity
                          style={styles.skipConfirmBtn}
                          onPress={() => {
                            hapticSelection();
                            setConfirmingSkip(false);
                            skipOnboarding();
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={t.platformer.skip_confirm_yes_label}
                        >
                          <Text style={styles.skipConfirmBtnText}>{t.platformer.skip_confirm_yes}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.skipCancelBtn}
                          onPress={() => {
                            hapticSelection();
                            setConfirmingSkip(false);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={t.platformer.skip_confirm_no_label}
                        >
                          <Text style={styles.skipCancelBtnText}>{t.platformer.skip_confirm_no}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.skipButton}
                      onPress={() => {
                        hapticSelection();
                        setConfirmingSkip(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t.platformer.skip_tutorial_label}
                    >
                      <Text style={styles.skipButtonText}>{t.platformer.skip_tutorial}</Text>
                    </TouchableOpacity>
                  )
                ) : null}
              </View>

              {gameState.onboarding.activeHint ? (
                <View style={styles.hintBanner} pointerEvents="none">
                  <Text style={styles.hintBadge}>{gameState.onboarding.activeHint.type.toUpperCase()}</Text>
                  <Text style={styles.hintText}>
                    {isTouchDevice
                      ? gameState.onboarding.activeHint.touchText
                      : gameState.onboarding.activeHint.keyboardText}
                  </Text>
                </View>
              ) : null}

              <View style={styles.controlsReminder} pointerEvents="none">
                <Text style={styles.controlsReminderText}>
                  {gameState.onboarding.allowedInputs
                    .map((inputKey) => {
                      if (inputKey === "moveLeft") return isTouchDevice ? "◀ Mover" : "←/A Mover";
                      if (inputKey === "moveRight") return isTouchDevice ? "▶" : "→/D";
                      if (inputKey === "jump") return isTouchDevice ? "JUMP Saltar" : "Espacio/W Saltar";
                      if (inputKey === "dash") return isTouchDevice ? "DASH Impulso" : "Shift/K Dash";
                      return inputKey;
                    })
                    .join("  |  ")}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.hudContainer}>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>NIVEL</Text>
                <Text style={styles.hudValue}>{`${gameState.level}/${gameState.totalLevels}`}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer?.score || "PUNTAJE"}</Text>
                <Text style={styles.hudValue}>{gameState.score}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer?.lives || "VIDAS"}</Text>
                <Text style={styles.hudValue}>{"❤️ ".repeat(Math.max(0, gameState.lives))}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer?.attempts || "INTENTOS"}</Text>
                <Text style={styles.hudValue}>{gameState.attempts}</Text>
              </View>
            </View>
          )
        }
        canvasSlot={
          <CanvasRenderer
            world={game.getWorld()}
            gameLoop={game.getGameLoop()}
            onInitialize={(renderer) => game.initializeRenderer(renderer)}
          />
        }
        controlsSlot={
          isTouchDevice ? (
            <TouchDragZone
              touchState={touchStateRef.current ?? undefined}
              target="paddle"
              activeOffsetX={[-10, 10]}
              failOffsetY={[-10, 10]}
              style={styles.touchControlsContainer}
            >
              <View style={styles.actions} pointerEvents="box-none">
                <TouchActionButton
                  label="DASH"
                  buttonName="dash"
                  touchState={touchStateRef.current ?? undefined}
                  size={65}
                  color="rgba(30, 41, 59, 0.7)"
                  borderColor={colors.gold}
                  pressedColor="rgba(30, 41, 59, 0.9)"
                  pressedBorderColor={colors.white}
                  haptic="medium"
                  onPressIn={() => handleTouchDash()}
                  onPressOut={() => {}}
                  accessibilityLabel={"Dash"}
                  accessibilityHint={"Performs a rapid forward dash"}
                  style={{ marginHorizontal: spacing.sm }}
                />
                <TouchActionButton
                  label="SLIDE"
                  buttonName="slide"
                  touchState={touchStateRef.current ?? undefined}
                  size={55}
                  color="rgba(30, 41, 59, 0.7)"
                  borderColor={colors.gold}
                  pressedColor="rgba(30, 41, 59, 0.9)"
                  pressedBorderColor={colors.white}
                  haptic="light"
                  onPressIn={() => handleTouchSlide(true)}
                  onPressOut={() => handleTouchSlide(false)}
                  accessibilityLabel="Slide"
                  accessibilityHint="Deslizarse bajo obstáculos bajos"
                  style={{ marginHorizontal: spacing.sm }}
                />
                <TouchActionButton
                  label="JUMP"
                  buttonName="jump"
                  touchState={touchStateRef.current ?? undefined}
                  size={75}
                  color="rgba(30, 41, 59, 0.7)"
                  borderColor={colors.cyan}
                  pressedColor="rgba(30, 41, 59, 0.9)"
                  pressedBorderColor={colors.white}
                  haptic="medium"
                  onPressIn={() => handleTouchJump(true)}
                  onPressOut={() => handleTouchJump(false)}
                  accessibilityLabel={t?.accessibility?.jump_button_label || "Jump"}
                  accessibilityHint={t?.accessibility?.jump_button_hint || "Jumps"}
                  style={{ marginHorizontal: spacing.sm }}
                />
              </View>
            </TouchDragZone>
          ) : null
        }
        debugSlot={<DebugOverlay game={game} />}
        overlaySlot={
          gameState.isGameOver ? (
            <View style={styles.gameOverOverlay}>
              <Text style={styles.gameOverTitle}>
                {gameState.isVictory
                  ? (gameState.totalLevels > 1
                      ? "¡CAMPAÑA COMPLETADA!"
                      : (t.platformer?.level_completed || "¡NIVEL COMPLETADO!"))
                  : (t.common?.game_over || "GAME OVER")}
              </Text>
              <Text style={styles.hudValue}>{t.platformer?.final_score || "Puntaje final"}: {gameState.score}</Text>

              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => {
                  hapticSelection();
                  restartWithSeed();
                }}
                accessibilityRole="button"
                accessibilityLabel={t.common?.retry || "Reintentar"}
                accessibilityHint="Reinicia la partida actual"
              >
                <Text style={styles.menuButtonText}>{t.common?.retry || "REINTENTAR"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => {
                  hapticSelection();
                  router.replace("/");
                }}
                accessibilityRole="button"
                accessibilityLabel={t.common.menu}
                accessibilityHint="Regresa al menú principal"
              >
                <Text style={styles.menuButtonText}>{t.common.menu}</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />
    </SafeAreaProvider>
  );
}

export default function PlatformerScreen() {
  return (
    <GameErrorBoundary gameId="platformer">
      <PlatformerContent />
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  levelSetSelector: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.md,
    marginVertical: spacing.lg,
  },
  levelSetButton: {
    minWidth: 130,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 8,
    backgroundColor: "rgba(10, 10, 20, 0.65)",
    alignItems: "center",
  },
  levelSetButtonActive: {
    borderColor: colors.cyan,
    backgroundColor: "rgba(34, 211, 238, 0.12)",
  },
  levelSetButtonText: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  levelSetDescription: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: spacing.xs,
  },
  loadingText: {
    color: colors.white,
    marginTop: spacing.xl,
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
  },
  hudContainer: {
    position: "absolute",
    top: 60,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(10, 10, 20, 0.75)",
    padding: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderDark,
    zIndex: 10,
  },
  hudItem: {
    alignItems: "center",
  },
  hudLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.game,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  hudValue: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 4),
  },
  touchControlsContainer: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 180,
    zIndex: 15,
  },
  leftZone: {
    width: 140,
    height: 140,
  },
  actions: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(10, 10, 20, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
    padding: spacing.xxxl,
  },
  gameOverTitle: {
    fontSize: typography.sizes.title,
    fontWeight: typography.weights.bold,
    color: colors.cyan,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 15),
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  menuButton: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: colors.cyan,
    paddingHorizontal: spacing.xxxl,
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: spacing.xxxxl,
    userSelect: "none",
    ...effects.cyanGlow,
  },
  menuButtonText: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    userSelect: "none",
  },
  onboardingHudWrapper: {
    ...StyleSheet.absoluteFill,
    zIndex: 12,
  },
  onboardingProgressSection: {
    flex: 1,
    marginRight: spacing.md,
  },
  onboardingProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.borderDark,
    marginTop: spacing.xs,
    overflow: "hidden",
  },
  onboardingProgressFill: {
    height: "100%",
    backgroundColor: colors.green,
    borderRadius: 3,
  },
  skipButton: {
    alignSelf: "center",
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  skipButtonText: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  skipConfirmBox: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  skipConfirmText: {
    color: colors.white,
    fontSize: 10,
    fontFamily: typography.game,
    marginBottom: spacing.xs,
  },
  skipConfirmActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  skipConfirmBtn: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  skipConfirmBtnText: {
    color: colors.danger,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  skipCancelBtn: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  skipCancelBtnText: {
    color: colors.textMuted,
    fontFamily: typography.game,
    fontSize: 10,
  },
  hintBanner: {
    position: "absolute",
    top: 132,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.cyan,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  hintBadge: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  hintText: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
  },
  controlsReminder: {
    position: "absolute",
    bottom: 20,
    left: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  controlsReminderText: {
    color: colors.textMuted,
    fontFamily: typography.game,
    fontSize: 11,
  }
});
