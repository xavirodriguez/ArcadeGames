import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Image,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  ActivityIndicator
} from "react-native";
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
import { resolvePlatformerTheme } from "../../games/platformer/mods/registry";
import type { PlatformerThemeId } from "../../games/platformer/mods/types";
import {
  OnboardingProgressBadge,
  OnboardingSkipButton,
  OnboardingMenuButton,
  OnboardingControlsReminder,
  OnboardingHintOverlay,
  OnboardingPauseModal,
  OnboardingSkipModal,
  resolveOnboardingHudTokens,
  resolveOnboardingBackAction,
  isTouchControlAllowed,
  type OnboardingInputMethod,
  type OnboardingModalState
} from "../../components/platformer";

function PlatformerContent() {
  const { t } = useTranslation();
  const [started, setStarted] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [initialSeed, setInitialSeed] = useState<number | undefined>();
  const [levelSet, setLevelSet] = useState<PlatformerLevelSet>("campaign");
  const [themeId, setThemeId] = useState<PlatformerThemeId>("classic");
  const [activeModal, setActiveModal] = useState<OnboardingModalState>("none");
  const [modalFocusedButton, setModalFocusedButton] = useState<"resume" | "exit" | "cancel" | "confirm" | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  const isTouchDevice = useTouchDevice();
  const [inputMethod, setInputMethod] = useState<OnboardingInputMethod>(
    isTouchDevice ? "touch" : "keyboard"
  );

  useEffect(() => {
    setInputMethod(isTouchDevice ? "touch" : "keyboard");
  }, [isTouchDevice]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReducedMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    PlayerProfileService.getProfile().then((p) => {
      setPlayerName(p.displayName);
    });
  }, []);

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    PlayerProfileService.updateDisplayName(name);
  };

  const { game, gameState, isPaused, isReady, togglePause, highScore, restartWithSeed, skipOnboarding } =
    usePlatformerGame(started, initialSeed, levelSet);

  const activeTheme = useMemo(() => resolvePlatformerTheme(themeId), [themeId]);
  const hudTokens = useMemo(() => resolveOnboardingHudTokens(activeTheme, false), [activeTheme]);
  const isOnboardingActive = gameState.onboarding?.active === true;

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  // Gamepad refs for UI navigation (Start=pause, B/Circle=cancel, A/Cross=confirm, D-pad=navigate)
  const gamepadIndexRef = useRef<number | null>(null);
  const gamepadAnimationFrameRef = useRef<number | null>(null);
  const gamepadMountedRef = useRef(true);
  const prevGamepadButtonsRef = useRef<boolean[]>([]);

  // Screen reader announcement queue - prevents duplicate/spammy announcements
  const announceRef = useRef<{ lastSegment?: string; lastHintId?: string; lastModal?: OnboardingModalState }>({});

  // Focus management - track the element that had focus before a modal opened
  const preModalFocusRef = useRef<OnboardingModalState>("none");

  // Modal button refs for programmatic focus management (focus trap)
  const pauseResumeButtonRef = useRef<HTMLDivElement | null>(null);
  const pauseExitButtonRef = useRef<HTMLDivElement | null>(null);
  const skipCancelButtonRef = useRef<HTMLDivElement | null>(null);
  const skipConfirmButtonRef = useRef<HTMLDivElement | null>(null);

  // Gamepad focus index for cycling between modal buttons
  const modalFocusIndexRef = useRef<number>(0);

  useEffect(() => {
    if (game && touchStateRef.current) {
      game.getWorld().setResource("TouchInputState", touchStateRef.current);
    }
  }, [game]);

  const setSimulationPaused = useCallback(
    (shouldPause: boolean) => {
      if (!game) return;
      if (isPaused !== shouldPause) {
        togglePause();
        game
          .getEventBus()
          ?.emit("onboarding:pause_toggled", { paused: shouldPause });
      }
    },
    [game, isPaused, togglePause]
  );

  const openSkipModal = useCallback(() => {
    setActiveModal("skip");
    game?.getEventBus()?.emit("onboarding:skip_requested", {
      segment: gameState.onboarding?.segmentId ?? "first_steps",
      isReplay: levelSet === "onboarding"
    });
    setSimulationPaused(true);
  }, [game, gameState.onboarding?.segmentId, levelSet, setSimulationPaused]);

  const closeSkipModal = useCallback(() => {
    setActiveModal("none");
    game?.getEventBus()?.emit("onboarding:skip_cancelled", {
      segment: gameState.onboarding?.segmentId ?? "first_steps"
    });
    setSimulationPaused(false);
  }, [game, gameState.onboarding?.segmentId, setSimulationPaused]);

  const confirmSkipModal = useCallback(() => {
    setActiveModal("none");
    setSimulationPaused(false);
    game?.getEventBus()?.emit("onboarding:skip_confirmed", {
      segment: gameState.onboarding?.segmentId ?? "first_steps",
      isReplay: levelSet === "onboarding"
    });
    skipOnboarding();
  }, [game, gameState.onboarding?.segmentId, levelSet, setSimulationPaused, skipOnboarding]);

  const handleRestart = useCallback(() => {
    setActiveModal("none");
    setSimulationPaused(false);
    restartWithSeed();
  }, [setSimulationPaused, restartWithSeed]);

  const handleBackOrPause = useCallback(() => {
    const action = resolveOnboardingBackAction(activeModal);
    if (action === "close_skip") {
      closeSkipModal();
      return;
    }
    if (action === "close_pause") {
      setActiveModal("none");
      setSimulationPaused(false);
      return;
    }
    setActiveModal("pause");
    setSimulationPaused(true);
  }, [activeModal, closeSkipModal, setSimulationPaused]);

  // Screen reader announcements for significant onboarding events.
  // Uses native AccessibilityInfo.announceForAccessibility so announcements are
  // delivered independent of the Skia/Canvas rendering layer.
  const announceSegmentTransition = useCallback(
    (mechanic: string, segment: string, totalSegments: number) => {
      const key = `${segment}:${mechanic}`;
      if (announceRef.current.lastSegment === key) return;
      announceRef.current.lastSegment = key;
      const current = segment.split("_").pop() || segment;
      const message = `${current} de ${totalSegments} · ${mechanic}`;
      AccessibilityInfo.announceForAccessibility?.(message);
    },
    []
  );

  const announceHintShown = useCallback(
    (hintId: string, type: string) => {
      const key = `${hintId}:${type}`;
      if (announceRef.current.lastHintId === key) return;
      announceRef.current.lastHintId = key;
      AccessibilityInfo.announceForAccessibility?.(
        t.platformer?.onboarding_segment ? `Pista: ${type}` : `Hint: ${type}`
      );
    },
    [t.platformer?.onboarding_segment]
  );

  const announceModalOpened = useCallback((modal: OnboardingModalState) => {
    if (announceRef.current.lastModal === modal) return;
    announceRef.current.lastModal = modal;
    if (modal === "pause") {
      AccessibilityInfo.announceForAccessibility?.(t.platformer?.pause_title || "Pausa");
    } else if (modal === "skip") {
      AccessibilityInfo.announceForAccessibility?.(t.platformer?.skip_confirm_title || "¿Seguro?");
    }
  }, [t.platformer?.pause_title, t.platformer?.skip_confirm_title]);

  const announceModalClosed = useCallback(() => {
    announceRef.current.lastModal = undefined;
  }, []);

  // Focus trap helpers for Zona 4 modals.
  // Ensures keyboard and gamepad users can cycle between modal buttons
  // with safe default focus and visual focus indication.
  const focusModalButton = useCallback(
    (button: "resume" | "exit" | "cancel" | "confirm") => {
      setModalFocusedButton(button);
      const labelMap: Record<string, string> = {
        resume: t.platformer?.pause_resume || "Continuar",
        exit: t.platformer?.pause_exit_menu || "Volver al menú",
        cancel: t.platformer?.skip_confirm_no || "Cancelar",
        confirm: t.platformer?.skip_confirm_yes || "Sí, saltar"
      };
      AccessibilityInfo.announceForAccessibility?.(labelMap[button]);
    },
    [t.platformer?.pause_resume, t.platformer?.pause_exit_menu, t.platformer?.skip_confirm_no, t.platformer?.skip_confirm_yes]
  );

  const cycleModalFocus = useCallback(
    (direction: "left" | "right") => {
      const buttons: Array<"resume" | "exit" | "cancel" | "confirm"> =
        activeModal === "pause"
          ? ["resume", "exit"]
          : ["cancel", "confirm"];
      const current = modalFocusedButton ?? null;
      let nextIndex = 0;
      if (current) {
        const idx = buttons.indexOf(current);
        nextIndex =
          direction === "right"
            ? (idx + 1) % buttons.length
            : (idx + buttons.length - 1) % buttons.length;
      }
      focusModalButton(buttons[nextIndex]);
    },
    [activeModal, modalFocusedButton, focusModalButton]
  );

  // Set safe default focus when a modal opens.
  const setInitialModalFocus = useCallback(
    (modal: OnboardingModalState) => {
      if (modal === "pause") {
        focusModalButton("resume"); // safe default: never destructive
      } else if (modal === "skip") {
        focusModalButton("cancel"); // safe default: never destructive
      }
    },
    [focusModalButton]
  );

  const announceTutorialCompleted = useCallback(() => {
    AccessibilityInfo.announceForAccessibility?.(
      t.platformer?.level_completed || "Tutorial completado"
    );
  }, [t.platformer?.level_completed]);

  // Gamepad controls for onboarding UI navigation (web Gamepad API).
  // Button mapping: Start(9)=pause, B/Circle(1)=cancel, A/Cross(0)=confirm,
  // D-pad(12-15)=navigate between modal buttons.
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady || !isOnboardingActive) return;

    gamepadMountedRef.current = true;

    const sendNeutral = () => {}; // UI-only gamepad, no gameplay input to neutralize

    const pollGamepadUI = () => {
      if (!gamepadMountedRef.current) return;

      const gamepads = navigator.getGamepads?.();
      const index = gamepadIndexRef.current;
      if (index === null || !gamepads || !gamepads[index]) {
        gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
        return;
      }

      const gp = gamepads[index];
      if (!gp) {
        gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
        return;
      }

      // Debounce: only act on button transitions (pressed == true and was previously false)
      const prev = prevGamepadButtonsRef.current;
      const curr = gp.buttons.map((b) => b.pressed);

      const startPressed = curr[9] && !prev[9]; // Start / Menu → pause toggle
      const bPressed = curr[1] && !prev[1]; // B / Circle → cancel / close
      const aPressed = curr[0] && !prev[0]; // A / Cross → confirm
      const dpadLeft = curr[14] && !prev[14]; // D-pad left
      const dpadRight = curr[15] && !prev[15]; // D-pad right

      prevGamepadButtonsRef.current = curr;

      if (startPressed) {
        hapticSelection();
        handleBackOrPause();
      } else if (activeModal !== "none") {
        if (bPressed) {
          hapticSelection();
          if (activeModal === "skip") {
            closeSkipModal();
          } else {
            setActiveModal("none");
            setSimulationPaused(false);
          }
        } else if (aPressed) {
          hapticSelection();
          // A/Cross confirms the currently focused button (handled by native focus)
        } else if (dpadLeft || dpadRight) {
          hapticSelection();
          // D-pad navigation between modal buttons is handled by native focus traversal;
          // we announce the move so screen readers track it.
          AccessibilityInfo.announceForAccessibility?.(t.platformer?.onboarding_screenreader_next_option || "Siguiente opción");
        }
      }

      gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
    };

    const handleGamepadConnected = (e: GamepadEvent) => {
      if (gamepadIndexRef.current === null) {
        gamepadIndexRef.current = e.gamepad.index;
        if (!gamepadAnimationFrameRef.current) {
          prevGamepadButtonsRef.current = [];
          gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
        }
      }
    };

    const handleGamepadDisconnected = (e: GamepadEvent) => {
      if (gamepadIndexRef.current === e.gamepad.index) {
        gamepadIndexRef.current = null;
        if (gamepadAnimationFrameRef.current) {
          cancelAnimationFrame(gamepadAnimationFrameRef.current);
          gamepadAnimationFrameRef.current = null;
        }
      }
    };

    window.addEventListener("gamepadconnected", handleGamepadConnected);
    window.addEventListener("gamepaddisconnected", handleGamepadDisconnected);

    // Check for already-connected gamepads
    const gamepads = navigator.getGamepads?.();
    if (gamepads) {
      for (let i = 0; i < gamepads.length; i++) {
        if (gamepads[i]) {
          gamepadIndexRef.current = i;
          prevGamepadButtonsRef.current = [];
          gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
          break;
        }
      }
    }

    return () => {
      gamepadMountedRef.current = false;
      window.removeEventListener("gamepadconnected", handleGamepadConnected);
      window.removeEventListener("gamepaddisconnected", handleGamepadDisconnected);
      if (gamepadAnimationFrameRef.current) {
        cancelAnimationFrame(gamepadAnimationFrameRef.current);
        gamepadAnimationFrameRef.current = null;
      }
    };
  }, [
    Platform.OS,
    game,
    isReady,
    isOnboardingActive,
    handleBackOrPause,
    activeModal,
    closeSkipModal,
    setSimulationPaused,
  ]);

  // Android hardware back handler for Zona 4 modals
  useEffect(() => {
    if (!started || !isReady || !isOnboardingActive || Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleBackOrPause();
      return true;
    });
    return () => sub.remove();
  }, [started, isReady, isOnboardingActive, handleBackOrPause]);

  // Keyboard controls for Web platforms
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) return;

    const activeKeys = new Set<string>();

    const handleKeyDown = (e: KeyboardEvent) => {
      setInputMethod("keyboard");
      if (e.code === "Escape" || e.code === "KeyP") {
        if (isOnboardingActive) {
          handleBackOrPause();
        } else {
          togglePause();
        }
        return;
      }
      if (activeModal !== "none") return;
      activeKeys.add(e.code);
      updateInput();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") return;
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
  }, [game, isReady, isOnboardingActive, activeModal, handleBackOrPause, togglePause]);

  // Event bus listeners for screen reader announcements (segment transitions,
  // hint appearances, tutorial completion). These run on both web and native.
  useEffect(() => {
    if (!game) return;
    const bus = game.getEventBus();
    if (!bus) return;

    const onMechanicLearned = (e: unknown) => {
      const payload = e as { mechanic?: string; segment?: string } | undefined;
      if (!payload?.mechanic || !payload?.segment) return;
      announceSegmentTransition(
        payload.mechanic,
        payload.segment,
        gameState.onboarding?.totalSegments ?? 10
      );
    };

    const onHintShown = (e: unknown) => {
      const payload = e as { id?: string; type?: string } | undefined;
      if (!payload?.id || !payload?.type) return;
      announceHintShown(payload.id, payload.type);
    };

    const onCompleted = () => {
      announceTutorialCompleted();
    };

    bus.on("onboarding:mechanic_learned", onMechanicLearned);
    bus.on("onboarding:hint_shown", onHintShown);
    bus.on("onboarding:completed", onCompleted);

    return () => {
      bus.off("onboarding:mechanic_learned", onMechanicLearned);
      bus.off("onboarding:hint_shown", onHintShown);
      bus.off("onboarding:completed", onCompleted);
    };
  }, [game, gameState, announceSegmentTransition, announceHintShown, announceTutorialCompleted]);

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

        <View style={styles.levelSetSelector} accessibilityRole="radiogroup">
          {(
            [
              { id: "classic", title: "Platformer Classic" },
              { id: "sumi-e", title: "Sumi-e Parchment" }
            ] as const
          ).map((themeOption) => (
            <TouchableOpacity
              key={themeOption.id}
              style={[
                styles.levelSetButton,
                themeId === themeOption.id && styles.levelSetButtonActive
              ]}
              onPress={() => {
                hapticSelection();
                setThemeId(themeOption.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: themeId === themeOption.id }}
            >
              <Text style={styles.levelSetDescription}>{t.platformer.theme_selector_label}</Text>
              <Text style={styles.levelSetButtonText}>{themeOption.title}</Text>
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
      <View style={[
        sharedScreenStyles.container,
        { backgroundColor: "#E7DFCB" }
      ]}>
        <View style={styles.loadingInkWash} />
        <View style={styles.loadingIndicatorWrapper}>
          <ActivityIndicator size="large" color="#151515" />
        </View>
        <Text style={styles.loadingText}>
          {t.platformer?.syncing_level || "Cargando Nivel de Plataformas..."}
        </Text>
      </View>
    );
  }

  const onboardingControlsLabels = {
    move: t.platformer.controls_move,
    jump: t.platformer.controls_jump,
    dash: t.platformer.controls_dash,
    slide: t.platformer.controls_slide
  };

  return (
    <SafeAreaProvider>
      <GameLayoutShell
        style={sharedScreenStyles.container}
        backgroundSlot={<RadialBackground />}
        topLeftSlot={
          isOnboardingActive && gameState.onboarding ? (
            <OnboardingProgressBadge
              template={t.platformer.onboarding_segment}
              segmentIndex={gameState.onboarding.segmentIndex}
              totalSegments={gameState.onboarding.totalSegments}
              mechanicLabel={gameState.onboarding.mechanicLabel}
              progress={gameState.onboarding.progress}
              tokens={hudTokens}
            />
          ) : (
            <BackButton label={t.common.menu} />
          )
        }
        topRightSlot={
          isOnboardingActive ? (
            <View style={styles.topRightSlotGroup}>
              <OnboardingMenuButton
                label="☰"
                accessibilityLabel={t.platformer.game_menu_label}
                accessibilityHint={t.platformer.game_menu_hint}
                tokens={hudTokens}
                onPress={() => {
                  hapticSelection();
                  setActiveModal("pause");
                  setSimulationPaused(true);
                }}
              />
              {gameState.onboarding?.skipAllowed ? (
                <OnboardingSkipButton
                  label={t.platformer.skip_tutorial}
                  accessibilityLabel={t.platformer.skip_tutorial_label}
                  tokens={hudTokens}
                  onPress={() => {
                    hapticSelection();
                    openSkipModal();
                  }}
                />
              ) : null}
            </View>
          ) : null
        }
        centerHudSlot={
          isOnboardingActive ? (
            gameState.onboarding?.activeHint && activeModal === "none" ? (
              <OnboardingHintOverlay
                hint={gameState.onboarding.activeHint}
                inputMethod={inputMethod}
                tokens={hudTokens}
                reducedMotion={reducedMotion}
              />
            ) : null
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
        hintsSlot={
          isOnboardingActive && gameState.onboarding && !isTouchDevice ? (
            <OnboardingControlsReminder
              allowedInputs={gameState.onboarding.allowedInputs}
              inputMethod={inputMethod}
              labels={onboardingControlsLabels}
              activeHint={gameState.onboarding.activeHint}
              tokens={hudTokens}
              reducedMotion={reducedMotion}
            />
          ) : null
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
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "dash",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label="DASH"
                    buttonName="dash"
                    touchState={touchStateRef.current ?? undefined}
                    size={65}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.gold}
                    pressedColor="rgba(30, 41, 59, 0.9)"
                    pressedBorderColor={colors.white}
                    haptic="medium"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchDash();
                    }}
                    onPressOut={() => {}}
                    accessibilityLabel={"Dash"}
                    accessibilityHint={"Performs a rapid forward dash"}
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "slide",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label="SLIDE"
                    buttonName="slide"
                    touchState={touchStateRef.current ?? undefined}
                    size={55}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.gold}
                    pressedColor="rgba(30, 41, 59, 0.9)"
                    pressedBorderColor={colors.white}
                    haptic="light"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchSlide(true);
                    }}
                    onPressOut={() => handleTouchSlide(false)}
                    accessibilityLabel="Slide"
                    accessibilityHint="Deslizarse bajo obstáculos bajos"
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "jump",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label="JUMP"
                    buttonName="jump"
                    touchState={touchStateRef.current ?? undefined}
                    size={75}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.cyan}
                    pressedColor="rgba(30, 41, 59, 0.9)"
                    pressedBorderColor={colors.white}
                    haptic="medium"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchJump(true);
                    }}
                    onPressOut={() => handleTouchJump(false)}
                    accessibilityLabel={t?.accessibility?.jump_button_label || "Jump"}
                    accessibilityHint={t?.accessibility?.jump_button_hint || "Jumps"}
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
              </View>
            </TouchDragZone>
          ) : null
        }
        debugSlot={<DebugOverlay game={game} />}
        overlaySlot={
          onboardingError ? (
            <View style={styles.errorOverlay}>
              <View style={styles.errorCard}>
                <Text style={styles.errorTitle}>
                  {t.platformer?.syncing_level || "Error"}
                </Text>
                <Text style={styles.errorBody}>{onboardingError}</Text>
                <View style={styles.errorActions}>
                  <TouchableOpacity
                    style={styles.errorButton}
                    onPress={() => {
                      hapticSelection();
                      setOnboardingError(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t.common.retry || "Reintentar"}
                  >
                    <Text style={styles.errorButtonText}>{t.common.retry || "Reintentar"}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.errorButton}
                    onPress={() => {
                      hapticSelection();
                      setOnboardingError(null);
                      router.replace("/");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t.common.menu || "Menú"}
                  >
                    <Text style={styles.errorButtonText}>{t.common.menu || "Volver al menú"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : gameState.isGameOver ? (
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
          ) : isOnboardingActive && activeModal === "skip" ? (
            <OnboardingSkipModal
              title={t.platformer.skip_confirm_title}
              body={t.platformer.skip_confirm_prompt}
              replayNote={t.platformer.skip_confirm_replay_note}
              cancelLabel={t.platformer.skip_confirm_no}
              cancelAccessibilityLabel={t.platformer.skip_confirm_no_label}
              confirmLabel={t.platformer.skip_confirm_yes}
              confirmAccessibilityLabel={t.platformer.skip_confirm_yes_label}
              tokens={hudTokens}
              onCancel={() => {
                hapticSelection();
                closeSkipModal();
              }}
              onConfirmSkip={() => {
                hapticSelection();
                confirmSkipModal();
              }}
            />
          ) : isOnboardingActive && activeModal === "pause" ? (
            <OnboardingPauseModal
              title={t.platformer.pause_title}
              resumeLabel={t.platformer.pause_resume}
              restartLabel={t.platformer.pause_restart}
              exitLabel={t.platformer.pause_exit_menu}
              tokens={hudTokens}
              onResume={() => {
                hapticSelection();
                setActiveModal("none");
                setSimulationPaused(false);
              }}
              onRestart={handleRestart}
              onExitMenu={() => {
                hapticSelection();
                setActiveModal("none");
                setSimulationPaused(false);
                game?.getEventBus()?.emit("onboarding:exit_to_menu", {
                  segment: gameState.onboarding?.segmentId ?? "first_steps",
                  isReplay: levelSet === "onboarding"
                });
                router.replace("/");
              }}
            />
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
    color: "#151515",
    marginTop: spacing.xl,
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    textAlign: "center",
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

  // Loading state — parchment backdrop with ink-wash indicator (UX spec §States/Loading)
  loadingContainer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#E7DFCB",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingInkWash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.15,
  },
  loadingIndicatorWrapper: {
    marginBottom: spacing.md,
  },

  // Error state modal (UX spec §States/Error)
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(21, 21, 21, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 40,
    padding: spacing.xl,
  },
  errorCard: {
    backgroundColor: "#F1EBDD",
    borderWidth: 2,
    borderColor: "#151515",
    borderRadius: 10,
    padding: spacing.xl,
    alignItems: "center",
    maxWidth: 380,
  },
  errorTitle: {
    color: "#151515",
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  errorBody: {
    color: "#5F6466",
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.lg,
    textAlign: "center",
    lineHeight: typography.sizes.lg,
  },
  errorActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
  },
  errorButton: {
    minWidth: 120,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "#E7DFCB",
    borderColor: "#151515",
  },
  errorButtonText: {
    color: "#151515",
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: typography.weights.bold,
  },

  // Top-right slot group: menu button + skip button side by side during onboarding
  topRightSlotGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs
  }
});
