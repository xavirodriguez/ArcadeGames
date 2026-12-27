import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  ActivityIndicator
} from "react-native";
import { TouchDragZone, TouchActionButton } from "@/components/controls";
import {
  TouchInputState,
  computeViewportFit,
  extractCameraState,
  projectWorldToViewport,
  resolveViewportDimensions
} from "@arcadekernel/core";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router } from "expo-router";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { useTranslation } from "@/hooks/useTranslation";
import { usePlatformerGame, PlatformerLevelSet } from "@/hooks/usePlatformerGame";
import { useTouchDevice } from "@/hooks/useTouchDevice";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { useGameTheme } from "@/context/GameThemeContext";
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
  GameLayoutShell
} from "../../components/ui";
import { neonTextGlow } from "../../theme/effects";
import { resolvePlatformerTheme } from "../../games/platformer/mods/registry";
import type { PlatformerThemeId } from "../../games/platformer/mods/types";
import { OnboardingProgressBadge,
  OnboardingSkipButton,
  OnboardingMenuButton,
  OnboardingControlsReminder,
  OnboardingHintOverlay,
  OnboardingPauseModal,
  OnboardingSkipModal,
  OnboardingCelebration,
  OnboardingSegmentTransition,
  resolveOnboardingHudTokens,
  resolveOnboardingBackAction,
  isTouchControlAllowed,
  cycleOnboardingModalFocusIndex,
  formatOnboardingHintAnnouncement,
  formatOnboardingProgressLabel,
  type OnboardingInputMethod,
  type OnboardingModalState
} from "../../components/platformer";
import { useFieldRect } from "../../components/ui/GameLayoutShell";
import type { OnboardingHintKind } from "../../games/platformer/systems/OnboardingSegmentSystem";

const MODAL_BUTTON_COUNT = 2;
const GAMEPAD_STICK_DEADZONE = 0.5;
const GAMEPAD_ACTIVATE_DEADZONE = 0.35;

function PlatformerContent() {
  const { t } = useTranslation();
  const { highContrast, reduceMotion: themeReduceMotion } = useGameTheme();
  const [started, setStarted] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [initialSeed] = useState<number | undefined>();
  const [levelSet, setLevelSet] = useState<PlatformerLevelSet>("campaign");
  const [themeId, setThemeId] = useState<PlatformerThemeId>("classic");
  const [activeModal, setActiveModal] = useState<OnboardingModalState>("none");
  const [modalFocusIndex, setModalFocusIndex] = useState(0);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [transitionActive, setTransitionActive] = useState(false);
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const reducedMotion = themeReduceMotion || systemReduceMotion;

  const isTouchDevice = useTouchDevice();
  const [inputMethod, setInputMethod] = useState<OnboardingInputMethod>(
    isTouchDevice ? "touch" : "keyboard"
  );

  const onSegmentEntered = useCallback((e: unknown) => {
    setTransitionActive(true);
    setTimeout(() => setTransitionActive(false), 300);
  }, [setTransitionActive]);

  useEffect(() => {
    setInputMethod(isTouchDevice ? "touch" : "keyboard");
  }, [isTouchDevice]);

  useEffect(() => {
    let mounted = true;
    if (
      Platform.OS === "web" &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      const media = window.matchMedia("(prefers-reduced-motion: reduce)");
      setSystemReduceMotion(media.matches);
      const onChange = (event: MediaQueryListEvent) => {
        if (mounted) setSystemReduceMotion(event.matches);
      };
      media.addEventListener?.("change", onChange);
      return () => {
        mounted = false;
        media.removeEventListener?.("change", onChange);
      };
    }

    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setSystemReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (enabled) => {
      if (mounted) setSystemReduceMotion(Boolean(enabled));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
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

  const {
    game,
    gameState,
    isPaused,
    isReady,
    togglePause,
    highScore,
    restartWithSeed,
    skipOnboarding
  } = usePlatformerGame(started, initialSeed, levelSet);

  const activeTheme = useMemo(() => resolvePlatformerTheme(themeId), [themeId]);
  const hudTokens = useMemo(
    () => resolveOnboardingHudTokens(activeTheme, highContrast),
    [activeTheme, highContrast]
  );
  const isOnboardingActive = gameState.onboarding?.active === true;

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  // Keep latest HUD/input state in refs so event-bus & gamepad listeners stay stable
  const onboardingStateRef = useRef(gameState.onboarding);
  onboardingStateRef.current = gameState.onboarding;
  const inputMethodRef = useRef(inputMethod);
  inputMethodRef.current = inputMethod;
  const modalFocusIndexRef = useRef(modalFocusIndex);
  modalFocusIndexRef.current = modalFocusIndex;

  // Resolve the hint through the same viewport-fit and camera transform used
  // by Canvas and Skia, including the main camera's VisualOffset.
  const fieldRect = useFieldRect();
  const world = game?.getWorld();
  const activeHintResource = world?.getResource<{
    worldX: number;
    worldY: number;
    type: string;
    segmentId: string;
    keyboardText: string;
    touchText: string;
  } | null>("OnboardingActiveHint");
  const gameConfig = world?.getResource<{
    worldWidth?: number;
    worldHeight?: number;
    viewportWidth?: number;
    viewportHeight?: number;
  }>("GameConfig");
  const { viewportWidth, viewportHeight } = resolveViewportDimensions(gameConfig, fieldRect);
  const viewportFit = computeViewportFit(fieldRect, viewportWidth, viewportHeight);

  let mainCamera: {
    x: number;
    y: number;
    zoom: number;
    visualOffsetX: number;
    visualOffsetY: number;
  } | null = null;
  if (world) {
    const cameras = world.query("Camera2D");
    for (let i = 0; i < cameras.length; i++) {
      const cameraEntity = cameras[i];
      const cam = world.getComponent(cameraEntity, "Camera2D");
      if (cam?.isMain) {
        const visualOffset = world.getComponent(cameraEntity, "VisualOffset");
        mainCamera = {
          x: cam.x,
          y: cam.y,
          zoom: cam.zoom,
          visualOffsetX: visualOffset?.offsetX ?? 0,
          visualOffsetY: visualOffset?.offsetY ?? 0
        };
        break;
      }
    }
  }
  const cameraState = extractCameraState(mainCamera);
  const hintScreenPosition = activeHintResource
    ? projectWorldToViewport(
        activeHintResource.worldX,
        activeHintResource.worldY,
        viewportFit,
        cameraState
      )
    : null;

  // Gamepad refs for UI navigation (Start=pause, Select=skip, B=cancel, A=confirm, D-pad/Stick=navigate)
  const gamepadIndexRef = useRef<number | null>(null);
  const gamepadAnimationFrameRef = useRef<number | null>(null);
  const gamepadMountedRef = useRef(true);
  const prevGamepadButtonsRef = useRef<boolean[]>([]);
  const prevStickDirRef = useRef<-1 | 0 | 1>(0);

  // Screen reader announcement dedupe state
  const announceRef = useRef<{
    lastSegment?: string;
    lastHintId?: string;
    lastModal?: OnboardingModalState;
  }>({});

  // ARIA live region state for web screen readers (NVDA, JAWS, VoiceOver macOS Safari)
  const [ariaLiveMessage, setAriaLiveMessage] = useState("");
  const [ariaLiveKey, setAriaLiveKey] = useState(0);

  // Web screen reader announcements via ARIA live region.
  // Mirrors AccessibilityInfo.announceForAccessibility calls for DOM-based screen readers.
  // The key increments on each announcement to force re-mount and re-announcement.
  const announceWeb = useCallback(
    (message: string, priority: "polite" | "assertive" = "polite") => {
      if (Platform.OS !== "web") return;
      setAriaLiveMessage(message);
      setAriaLiveKey((k) => k + 1);
      // Clear after a short delay so screen reader can re-announce the same message if needed
      setTimeout(() => {
        setAriaLiveMessage("");
      }, 1000);
    },
    []
  );

  // Focus management - restore focus to invoking element on modal close (Web)
  const preModalFocusRef = useRef<{ focus?: () => void } | null>(null);

  const capturePreModalFocus = useCallback(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      preModalFocusRef.current = document.activeElement as { focus?: () => void } | null;
    }
  }, []);

  const restorePreModalFocus = useCallback(() => {
    if (Platform.OS === "web" && preModalFocusRef.current?.focus) {
      const target = preModalFocusRef.current;
      preModalFocusRef.current = null;
      requestAnimationFrame(() => target.focus?.());
    }
  }, []);

  const getActiveWorld = useActiveWorldGetter(game, "[PlatformerScreen]");

  useTouchInputStateResource(game, touchStateRef);

  const setSimulationPaused = useCallback(
    (shouldPause: boolean) => {
      if (!game) return;
      if (isPaused !== shouldPause) {
        togglePause();
      }
    },
    [game, isPaused, togglePause]
  );

  const openPauseModal = useCallback(() => {
    capturePreModalFocus();
    setModalFocusIndex(0);
    setActiveModal("pause");
    game?.getEventBus()?.emit("onboarding:pause_toggled", { paused: true });
    setSimulationPaused(true);
  }, [capturePreModalFocus, game, setSimulationPaused]);

  const closePauseModal = useCallback(() => {
    setActiveModal("none");
    game?.getEventBus()?.emit("onboarding:pause_toggled", { paused: false });
    setSimulationPaused(false);
    restorePreModalFocus();
  }, [game, restorePreModalFocus, setSimulationPaused]);

  const openSkipModal = useCallback(() => {
    capturePreModalFocus();
    setModalFocusIndex(0);
    setActiveModal("skip");
    game?.getEventBus()?.emit("onboarding:skip_requested", {
      segment: onboardingStateRef.current?.segmentId ?? "first_steps",
      isReplay: levelSet === "onboarding"
    });
    setSimulationPaused(true);
  }, [capturePreModalFocus, game, levelSet, setSimulationPaused]);

  const closeSkipModal = useCallback(() => {
    setActiveModal("none");
    game?.getEventBus()?.emit("onboarding:skip_cancelled", {
      segment: onboardingStateRef.current?.segmentId ?? "first_steps"
    });
    setSimulationPaused(false);
    restorePreModalFocus();
  }, [game, restorePreModalFocus, setSimulationPaused]);

  const confirmSkipModal = useCallback(() => {
    const isReplay = levelSet === "onboarding";
    setActiveModal("none");
    setSimulationPaused(false);
    game?.getEventBus()?.emit("onboarding:skip_confirmed", {
      segment: onboardingStateRef.current?.segmentId ?? "first_steps",
      isReplay
    });
    if (isReplay) {
      router.replace("/");
      return;
    }
    skipOnboarding();
  }, [game, levelSet, setSimulationPaused, skipOnboarding]);

  const exitOnboardingToMenu = useCallback(() => {
    setActiveModal("none");
    setSimulationPaused(false);
    game?.getEventBus()?.emit("onboarding:pause_toggled", { paused: false });
    game?.getEventBus()?.emit("onboarding:exit_to_menu", {
      segment: onboardingStateRef.current?.segmentId ?? "first_steps",
      isReplay: levelSet === "onboarding"
    });
    router.replace("/");
  }, [game, levelSet, setSimulationPaused]);

  const handleBackOrPause = useCallback(() => {
    const action = resolveOnboardingBackAction(activeModal);
    if (action === "close_skip") {
      closeSkipModal();
      return;
    }
    if (action === "close_pause") {
      closePauseModal();
      return;
    }
    openPauseModal();
  }, [activeModal, closeSkipModal, closePauseModal, openPauseModal]);

  const getModalOptionLabel = useCallback(
    (modal: OnboardingModalState, index: number): string => {
      if (modal === "pause") {
        return index === 0 ? t.platformer.pause_resume : t.platformer.pause_exit_menu;
      }
      return index === 0 ? t.platformer.skip_confirm_no : t.platformer.skip_confirm_yes;
    },
    [
      t.platformer.pause_resume,
      t.platformer.pause_exit_menu,
      t.platformer.skip_confirm_no,
      t.platformer.skip_confirm_yes
    ]
  );

  const moveModalFocus = useCallback(
    (delta: -1 | 1) => {
      const next = cycleOnboardingModalFocusIndex(
        modalFocusIndexRef.current,
        delta,
        MODAL_BUTTON_COUNT
      );
      setModalFocusIndex(next);
      AccessibilityInfo.announceForAccessibility?.(getModalOptionLabel(activeModal, next));
    },
    [activeModal, getModalOptionLabel]
  );

  const activateFocusedModalOption = useCallback(
    (modal: OnboardingModalState, index: number) => {
      if (modal === "pause") {
        if (index === 0) {
          closePauseModal();
        } else {
          exitOnboardingToMenu();
        }
      } else if (modal === "skip") {
        if (index === 0) {
          closeSkipModal();
        } else {
          confirmSkipModal();
        }
      }
    },
    [closePauseModal, exitOnboardingToMenu, closeSkipModal, confirmSkipModal]
  );

  // Screen reader announcements delivered independent of Skia/Canvas rendering.
  const announceSegmentTransition = useCallback(
    (segmentKey: string, segmentIndex: number, totalSegments: number, mechanicLabel?: string) => {
      if (announceRef.current.lastSegment === segmentKey) return;
      announceRef.current.lastSegment = segmentKey;
      const message = formatOnboardingProgressLabel(
        t.platformer.onboarding_segment,
        segmentIndex,
        totalSegments,
        mechanicLabel
      );
      AccessibilityInfo.announceForAccessibility?.(message);
      announceWeb(message, "polite");
    },
    [t.platformer.onboarding_segment, announceWeb]
  );

  const announceHintShown = useCallback(
    (hintId: string, hintText: string) => {
      if (announceRef.current.lastHintId === hintId) return;
      announceRef.current.lastHintId = hintId;
      const message = formatOnboardingHintAnnouncement(
        t.platformer.onboarding_hint_prefix,
        hintText
      );
      if (message) {
        AccessibilityInfo.announceForAccessibility?.(message);
        announceWeb(message, "polite");
      }
    },
    [t.platformer.onboarding_hint_prefix, announceWeb]
  );

  const announceModalOpened = useCallback(
    (modal: OnboardingModalState) => {
      if (announceRef.current.lastModal === modal) return;
      announceRef.current.lastModal = modal;
      if (modal === "pause") {
        AccessibilityInfo.announceForAccessibility?.(t.platformer.pause_title);
        announceWeb(t.platformer.pause_title, "assertive");
      } else if (modal === "skip") {
        AccessibilityInfo.announceForAccessibility?.(t.platformer.skip_confirm_title);
        announceWeb(t.platformer.skip_confirm_title, "assertive");
      }
    },
    [t.platformer.pause_title, t.platformer.skip_confirm_title, announceWeb]
  );

  const announceModalClosed = useCallback(() => {
    announceRef.current.lastModal = undefined;
  }, []);

  useEffect(() => {
    if (activeModal === "none") {
      announceModalClosed();
    } else {
      announceModalOpened(activeModal);
    }
  }, [activeModal, announceModalOpened, announceModalClosed]);

  const announceTutorialCompleted = useCallback(() => {
    AccessibilityInfo.announceForAccessibility?.(t.platformer.onboarding_completed);
    announceWeb(t.platformer.onboarding_completed, "assertive");
  }, [t.platformer.onboarding_completed, announceWeb]);

  // Gamepad controls for onboarding UI navigation (Web Gamepad API).
  // Start(9)=pause, Select(8)=skip during gameplay, B/Circle(1)=cancel,
  // A/Cross(0)=confirm focused option, D-pad(14/15) & Left Stick X=navigate.
  useEffect(() => {
    if (!game || !isReady || !isOnboardingActive) return;

    gamepadMountedRef.current = true;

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

      const prev = prevGamepadButtonsRef.current;
      const curr = gp.buttons.map((b) => b.pressed);
      const anyNewPress = curr.some((pressed, idx) => pressed && !prev[idx]);
      const axisX = gp.axes[0] ?? 0;
      const stickDir: -1 | 0 | 1 =
        axisX < -GAMEPAD_STICK_DEADZONE ? -1 : axisX > GAMEPAD_STICK_DEADZONE ? 1 : 0;
      const stickEdge = stickDir !== 0 && stickDir !== prevStickDirRef.current;

      if (anyNewPress || Math.abs(axisX) > GAMEPAD_ACTIVATE_DEADZONE) {
        setInputMethod("gamepad");
      }

      const startPressed = Boolean(curr[9] && !prev[9]);
      const selectPressed = Boolean(curr[8] && !prev[8]);
      const bPressed = Boolean(curr[1] && !prev[1]);
      const aPressed = Boolean(curr[0] && !prev[0]);
      const dpadLeft = Boolean(curr[14] && !prev[14]);
      const dpadRight = Boolean(curr[15] && !prev[15]);

      prevGamepadButtonsRef.current = curr;
      prevStickDirRef.current = stickDir;

      if (startPressed) {
        hapticSelection();
        handleBackOrPause();
      } else if (activeModal === "none" && selectPressed && onboardingStateRef.current?.skipAllowed) {
        hapticSelection();
        openSkipModal();
      } else if (activeModal !== "none") {
        if (bPressed) {
          hapticSelection();
          if (activeModal === "skip") {
            closeSkipModal();
          } else {
            closePauseModal();
          }
        } else if (aPressed) {
          hapticSelection();
          activateFocusedModalOption(activeModal, modalFocusIndexRef.current);
        } else if (dpadLeft || (stickEdge && stickDir === -1)) {
          hapticSelection();
          moveModalFocus(-1);
        } else if (dpadRight || (stickEdge && stickDir === 1)) {
          hapticSelection();
          moveModalFocus(1);
        }
      }

      gamepadAnimationFrameRef.current = requestAnimationFrame(pollGamepadUI);
    };

    const handleGamepadConnected = (e: GamepadEvent) => {
      if (gamepadIndexRef.current === null) {
        gamepadIndexRef.current = e.gamepad.index;
        if (!gamepadAnimationFrameRef.current) {
          prevGamepadButtonsRef.current = [];
          prevStickDirRef.current = 0;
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

    const gamepads = navigator.getGamepads?.();
    if (gamepads) {
      for (let i = 0; i < gamepads.length; i++) {
        if (gamepads[i]) {
          gamepadIndexRef.current = i;
          prevGamepadButtonsRef.current = [];
          prevStickDirRef.current = 0;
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
    game,
    isReady,
    isOnboardingActive,
    handleBackOrPause,
    openSkipModal,
    activeModal,
    closeSkipModal,
    closePauseModal,
    activateFocusedModalOption,
    moveModalFocus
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

  // Keyboard controls & Zona 4 focus trap for Web platforms
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) return;

    const activeKeys = new Set<string>();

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

    const handleKeyDown = (e: KeyboardEvent) => {
      setInputMethod("keyboard");

      if (isOnboardingActive && activeModal !== "none") {
        if (e.code === "Escape") {
          e.preventDefault();
          handleBackOrPause();
          return;
        }
        if (e.code === "KeyP" && activeModal === "pause") {
          e.preventDefault();
          closePauseModal();
          return;
        }
        if (e.code === "Tab") {
          e.preventDefault();
          moveModalFocus(e.shiftKey ? -1 : 1);
          return;
        }
        if (e.code === "ArrowLeft") {
          e.preventDefault();
          moveModalFocus(-1);
          return;
        }
        if (e.code === "ArrowRight") {
          e.preventDefault();
          moveModalFocus(1);
          return;
        }
        if (e.code === "Enter" || e.code === "Space") {
          e.preventDefault();
          hapticSelection();
          activateFocusedModalOption(activeModal, modalFocusIndexRef.current);
          return;
        }
        return;
      }

      if (e.code === "Escape" || e.code === "KeyP") {
        if (isOnboardingActive) {
          handleBackOrPause();
        } else {
          togglePause();
        }
        return;
      }

      // Do not leak Space/Enter into gameplay jump when a HUD button (e.g., Skip) is focused
      if (
        (e.code === "Space" || e.code === "Enter") &&
        typeof document !== "undefined" &&
        document.activeElement instanceof HTMLElement &&
        (document.activeElement.tagName === "BUTTON" ||
          document.activeElement.getAttribute("role") === "button")
      ) {
        return;
      }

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

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [
    game,
    isReady,
    isOnboardingActive,
    activeModal,
    handleBackOrPause,
    closePauseModal,
    moveModalFocus,
    activateFocusedModalOption,
    togglePause
  ]);

  // Stable event bus listeners for screen reader announcements & Replay completion exit.
  useEffect(() => {
    if (!game) return;
    const bus = game.getEventBus();
    if (!bus) return;

    const onMechanicLearned = (e: unknown) => {
      const payload = e as { mechanic?: string; segment?: string } | undefined;
      const currentState = onboardingStateRef.current;
      const segmentKey = `${payload?.segment ?? currentState?.segmentId ?? "segment"}:${
        currentState?.segmentIndex ?? 0
      }`;
      announceSegmentTransition(
        segmentKey,
        currentState?.segmentIndex ?? 0,
        currentState?.totalSegments ?? 10,
        currentState?.mechanicLabel ?? payload?.mechanic
      );
      setCelebrationActive(true);
      setTimeout(() => setCelebrationActive(false), 800);
    };

    const onHintShown = (e: unknown) => {
      const payload = e as { id?: string; type?: string } | undefined;
      const activeHint = onboardingStateRef.current?.activeHint;
      const hintText = activeHint
        ? inputMethodRef.current === "touch"
          ? activeHint.touchText
          : activeHint.keyboardText
        : "";
      const hintId = payload?.id ?? `${onboardingStateRef.current?.segmentId ?? ""}:${hintText}`;
      if (!hintText) return;
      announceHintShown(hintId, hintText);
    };

    const onCompleted = () => {
      announceTutorialCompleted();
      if (levelSet === "onboarding") {
        router.replace("/");
      }
    };

    bus.on("onboarding:mechanic_learned", onMechanicLearned);
    bus.on("onboarding:hint_shown", onHintShown);
    bus.on("onboarding:completed", onCompleted);
    bus.on("onboarding:segment_entered", onSegmentEntered);

    return () => {
      bus.off("onboarding:mechanic_learned", onMechanicLearned);
      bus.off("onboarding:hint_shown", onHintShown);
      bus.off("onboarding:completed", onCompleted);
      bus.off("onboarding:segment_entered", onSegmentEntered);
    };
  }, [
    game,
    levelSet,
    announceSegmentTransition,
    announceHintShown,
    announceTutorialCompleted,
    onSegmentEntered
  ]);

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

        <GameTitle glowColor={colors.cyan}>{t.menu.platformer}</GameTitle>

        <PlayerNameInput
          label={t.accessibility.player_name_label}
          value={playerName}
          onChangeText={handlePlayerNameChange}
          placeholder={t.common.your_name}
        />

        <GameInstructions>
          {Platform.OS === "web" ? t.platformer.instructions : t.common.touch_controls}
        </GameInstructions>

        <View style={styles.levelSetSelector} accessibilityRole="radiogroup">
          {(
            [
              {
                id: "campaign",
                title: t.platformer.level_sets.campaign_title,
                desc: t.platformer.level_sets.campaign_desc
              },
              {
                id: "onboarding",
                title: t.platformer.level_sets.onboarding_title,
                desc: t.platformer.level_sets.onboarding_desc
              },
              {
                id: "classic",
                title: t.platformer.level_sets.classic_title,
                desc: t.platformer.level_sets.classic_desc
              },
              {
                id: "level-02",
                title: t.platformer.level_sets.level_02_title,
                desc: t.platformer.level_sets.level_02_desc
              },
              {
                id: "level-03",
                title: t.platformer.level_sets.level_03_title,
                desc: t.platformer.level_sets.level_03_desc
              },
              {
                id: "level-04",
                title: t.platformer.level_sets.level_04_title,
                desc: t.platformer.level_sets.level_04_desc
              },
              {
                id: "locomotion",
                title: t.platformer.level_sets.locomotion_title,
                desc: t.platformer.level_sets.locomotion_desc
              }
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
              { id: "classic", title: t.platformer.theme_classic },
              { id: "sumi-e", title: t.platformer.theme_sumi_e }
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
      <View
        style={[
          sharedScreenStyles.container,
          styles.loadingBackdrop,
          { backgroundColor: hudTokens.panelBackground }
        ]}
      >
        <View style={styles.loadingIndicatorWrapper}>
          {reducedMotion ? (
            <View
              style={[
                styles.staticLoadingDot,
                {
                  borderColor: hudTokens.panelBorder,
                  backgroundColor: hudTokens.modalSurface
                }
              ]}
            />
          ) : (
            <ActivityIndicator size="large" color={hudTokens.panelText} />
          )}
        </View>
        <Text style={[styles.loadingText, { color: hudTokens.panelText }]}>
          {t.platformer.syncing_level}
        </Text>
      </View>
    );
  }

  const onboardingControlsLabels = {
    move: t.platformer.controls_move,
    jump: t.platformer.controls_jump,
    dash: t.platformer.controls_dash,
    slide: t.platformer.controls_slide,
    spaceKey: t.platformer.controls_keyboard_space
  };

  return (
    <SafeAreaProvider>
      <GameLayoutShell
        style={sharedScreenStyles.container}
        backgroundSlot={<RadialBackground />}
        topLeftSlot={
          isOnboardingActive && gameState.onboarding ? (
            <View style={styles.topLeftSlotGroup}>
              <OnboardingMenuButton
                label={t.platformer.game_menu_label_short}
                accessibilityLabel={t.platformer.game_menu_label}
                accessibilityHint={t.platformer.game_menu_hint}
                tokens={hudTokens}
                onPress={() => {
                  hapticSelection();
                  openPauseModal();
                }}
              />
              <OnboardingProgressBadge
                template={t.platformer.onboarding_segment}
                segmentIndex={gameState.onboarding.segmentIndex}
                totalSegments={gameState.onboarding.totalSegments}
                mechanicLabel={gameState.onboarding.mechanicLabel}
                progress={gameState.onboarding.progress}
                tokens={hudTokens}
              />
            </View>
          ) : (
            <BackButton label={t.common.menu} />
          )
        }
        topRightSlot={
          isOnboardingActive && gameState.onboarding?.skipAllowed ? (
            <OnboardingSkipButton
              label={t.platformer.skip_tutorial}
              accessibilityLabel={t.platformer.skip_tutorial_label}
              tokens={hudTokens}
              isDesktop={!isTouchDevice}
              onPress={() => {
                hapticSelection();
                openSkipModal();
              }}
            />
          ) : null
        }
        centerHudSlot={
          isOnboardingActive ? null : (
            <View style={styles.hudContainer}>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer.level}</Text>
                <Text style={styles.hudValue}>{`${gameState.level}/${gameState.totalLevels}`}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer.score}</Text>
                <Text style={styles.hudValue}>{gameState.score}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer.lives}</Text>
                <Text style={styles.hudValue}>{"❤️ ".repeat(Math.max(0, gameState.lives))}</Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={styles.hudLabel}>{t.platformer.attempts}</Text>
                <Text style={styles.hudValue}>{gameState.attempts}</Text>
              </View>
            </View>
          )
        }
        missionSlot={null}
        hintsSlot={
          isOnboardingActive && gameState.onboarding && inputMethod !== "touch" ? (
            <OnboardingControlsReminder
              allowedInputs={gameState.onboarding.allowedInputs}
              inputMethod={inputMethod}
              labels={onboardingControlsLabels}
              summaryPrefix={t.platformer.controls_summary_prefix}
              activeHint={gameState.onboarding.activeHint}
              tokens={hudTokens}
              reducedMotion={reducedMotion}
            />
          ) : null
        }
        canvasSlot={
          <CanvasRenderer
            world={getActiveWorld}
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
              onDrag={(_x, _y, active) => {
                if (active) setInputMethod("touch");
              }}
              style={styles.touchControlsContainer}
            >
              <View style={styles.leftZone} pointerEvents="none" />
              <View style={styles.actions} pointerEvents="box-none">
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "dash",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label={t.platformer.controls_dash.toUpperCase()}
                    buttonName="dash"
                    touchState={touchStateRef.current ?? undefined}
                    size={62}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.gold}
                    textColor={isOnboardingActive ? hudTokens.touchText : colors.white}
                    pressedColor={
                      isOnboardingActive ? hudTokens.accentPrimary : "rgba(30, 41, 59, 0.9)"
                    }
                    pressedBorderColor={isOnboardingActive ? hudTokens.panelBorder : colors.white}
                    haptic="medium"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchDash();
                    }}
                    onPressOut={() => {}}
                    accessibilityLabel={t.platformer.controls_dash}
                    accessibilityHint={t.platformer.controls_dash_hint}
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "slide",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label={t.platformer.controls_slide.toUpperCase()}
                    buttonName="slide"
                    touchState={touchStateRef.current ?? undefined}
                    size={54}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.gold}
                    textColor={isOnboardingActive ? hudTokens.touchText : colors.white}
                    pressedColor={
                      isOnboardingActive ? hudTokens.accentPrimary : "rgba(30, 41, 59, 0.9)"
                    }
                    pressedBorderColor={isOnboardingActive ? hudTokens.panelBorder : colors.white}
                    haptic="light"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchSlide(true);
                    }}
                    onPressOut={() => handleTouchSlide(false)}
                    accessibilityLabel={t.platformer.controls_slide}
                    accessibilityHint={t.platformer.controls_slide_hint}
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
                {isTouchControlAllowed(
                  gameState.onboarding?.allowedInputs,
                  "jump",
                  isOnboardingActive
                ) ? (
                  <TouchActionButton
                    label={t.platformer.controls_jump.toUpperCase()}
                    buttonName="jump"
                    touchState={touchStateRef.current ?? undefined}
                    size={72}
                    color={isOnboardingActive ? hudTokens.touchSurface : "rgba(30, 41, 59, 0.7)"}
                    borderColor={isOnboardingActive ? hudTokens.touchBorder : colors.cyan}
                    textColor={isOnboardingActive ? hudTokens.touchText : colors.white}
                    pressedColor={
                      isOnboardingActive ? hudTokens.accentPrimary : "rgba(30, 41, 59, 0.9)"
                    }
                    pressedBorderColor={isOnboardingActive ? hudTokens.panelBorder : colors.white}
                    haptic="medium"
                    onPressIn={() => {
                      setInputMethod("touch");
                      handleTouchJump(true);
                    }}
                    onPressOut={() => handleTouchJump(false)}
                    accessibilityLabel={
                      t.accessibility?.jump_button_label || t.platformer.controls_jump
                    }
                    accessibilityHint={t.accessibility?.jump_button_hint || t.platformer.controls_jump}
                    style={{ marginHorizontal: spacing.sm }}
                  />
                ) : null}
              </View>
            </TouchDragZone>
          ) : null
        }
        debugSlot={<DebugOverlay game={game} />}
        overlaySlot={
          isOnboardingActive && activeHintResource && hintScreenPosition && activeModal === "none" ? (
            <OnboardingHintOverlay
              hint={{
                type: activeHintResource.type as OnboardingHintKind,
                keyboardText: activeHintResource.keyboardText,
                touchText: activeHintResource.touchText
              }}
              inputMethod={inputMethod}
              tokens={hudTokens}
              reducedMotion={reducedMotion}
              screenX={hintScreenPosition.x}
              screenY={hintScreenPosition.y}
              fieldOriginX={fieldRect.x}
              fieldOriginY={fieldRect.y}
            />
          ) : onboardingError ? (
            <View
              style={[styles.errorOverlay, { backgroundColor: hudTokens.modalScrim }]}
              accessibilityViewIsModal
              role="dialog"
              aria-modal={true}
              aria-labelledby="onboarding-error-title"
            >
              <View
                style={[
                  styles.errorCard,
                  {
                    backgroundColor: hudTokens.modalSurface,
                    borderColor: hudTokens.modalBorder
                  }
                ]}
              >
                <Text
                  nativeID="onboarding-error-title"
                  accessibilityRole="header"
                  style={[styles.errorTitle, { color: hudTokens.panelText }]}
                >
                  {t.platformer.onboarding_error_title}
                </Text>
                <Text style={[styles.errorBody, { color: hudTokens.panelMutedText }]}>
                  {onboardingError}
                </Text>
                <View style={styles.errorActions}>
                  <TouchableOpacity
                    style={[
                      styles.errorButton,
                      {
                        backgroundColor: hudTokens.panelBackground,
                        borderColor: hudTokens.modalBorder
                      }
                    ]}
                    onPress={() => {
                      hapticSelection();
                      setOnboardingError(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t.common.retry}
                  >
                    <Text style={[styles.errorButtonText, { color: hudTokens.panelText }]}>
                      {t.common.retry}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.errorButton,
                      {
                        backgroundColor: hudTokens.panelBackground,
                        borderColor: hudTokens.accentDanger
                      }
                    ]}
                    onPress={() => {
                      hapticSelection();
                      setOnboardingError(null);
                      router.replace("/");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t.platformer.pause_exit_menu}
                  >
                    <Text style={[styles.errorButtonText, { color: hudTokens.dangerText }]}>
                      {t.platformer.pause_exit_menu}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : gameState.isGameOver ? (
            <View style={styles.gameOverOverlay}>
              <Text style={styles.gameOverTitle}>
                {gameState.isVictory
                  ? gameState.totalLevels > 1
                    ? t.platformer.campaign_completed
                    : t.platformer.level_completed
                  : t.common.game_over}
              </Text>
              <Text style={styles.hudValue}>
                {t.platformer.final_score}: {gameState.score}
              </Text>

              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => {
                  hapticSelection();
                  restartWithSeed();
                }}
                accessibilityRole="button"
                accessibilityLabel={t.common.retry}
                accessibilityHint={t.platformer.retry_hint}
              >
                <Text style={styles.menuButtonText}>{t.common.retry}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => {
                  hapticSelection();
                  router.replace("/");
                }}
                accessibilityRole="button"
                accessibilityLabel={t.common.menu}
                accessibilityHint={t.platformer.return_menu_hint}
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
              focusedIndex={modalFocusIndex}
              onFocusedIndexChange={setModalFocusIndex}
              reducedMotion={reducedMotion}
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
              exitLabel={t.platformer.pause_exit_menu}
              tokens={hudTokens}
              focusedIndex={modalFocusIndex}
              onFocusedIndexChange={setModalFocusIndex}
              reducedMotion={reducedMotion}
              onResume={() => {
                hapticSelection();
                closePauseModal();
              }}
              onExitMenu={() => {
                hapticSelection();
                exitOnboardingToMenu();
              }}
            />
          ) : null
        }
      />
      {/* ARIA live region for web screen readers — announces segment transitions, hints, modals, completion */}
      {isOnboardingActive && Platform.OS === "web" && (
        <View
          key={ariaLiveKey}
          accessible={false}
          style={{
            position: "absolute",
            left: -10000,
            width: 1,
            height: 1,
            overflow: "hidden"
          }}
          aria-live="polite"
          aria-atomic="true"
          aria-relevant="additions text"
        >
          {ariaLiveMessage}
        </View>
      )}
      {isOnboardingActive && celebrationActive && (
        <OnboardingCelebration
          active={celebrationActive}
          mechanicLabel={onboardingStateRef.current?.mechanicLabel}
          segmentLabel={onboardingStateRef.current?.segmentId}
          tokens={hudTokens}
          onAnimationEnd={() => setCelebrationActive(false)}
          reducedMotion={reducedMotion}
        />
      )}
      {isOnboardingActive && transitionActive && (
        <OnboardingSegmentTransition
          active={transitionActive}
          onAnimationEnd={() => setTransitionActive(false)}
          tokens={hudTokens}
          reducedMotion={reducedMotion}
        />
      )}
    </SafeAreaProvider>
  );
}

export default function PlatformerScreen() {
  return (
    <GameErrorBoundary gameId="platformer">
      <GameLayoutShell style={sharedScreenStyles.container}>
        <PlatformerContent />
      </GameLayoutShell>
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  levelSetSelector: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.md,
    marginVertical: spacing.lg
  },
  levelSetButton: {
    minWidth: 130,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 8,
    backgroundColor: "rgba(10, 10, 20, 0.65)",
    alignItems: "center"
  },
  levelSetButtonActive: {
    borderColor: colors.cyan,
    backgroundColor: "rgba(34, 211, 238, 0.12)"
  },
  levelSetButtonText: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold
  },
  levelSetDescription: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: spacing.xs
  },
  loadingBackdrop: {
    justifyContent: "center",
    alignItems: "center"
  },
  loadingIndicatorWrapper: {
    marginBottom: spacing.md
  },
  staticLoadingDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2
  },
  loadingText: {
    marginTop: spacing.md,
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    textAlign: "center"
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
    borderColor: colors.borderDark
  },
  hudItem: {
    alignItems: "center"
  },
  hudLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.game,
    letterSpacing: 1,
    marginBottom: spacing.xs
  },
  hudValue: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 4)
  },
  touchControlsContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs
  },
  leftZone: {
    flex: 1
  },
  actions: {
    flexDirection: "row",
    alignItems: "flex-end"
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(10, 10, 20, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xxxl
  },
  gameOverTitle: {
    fontSize: typography.sizes.title,
    fontWeight: typography.weights.bold,
    color: colors.cyan,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 15),
    marginBottom: spacing.sm,
    textAlign: "center"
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
    ...effects.cyanGlow
  },
  menuButtonText: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    userSelect: "none"
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl
  },
  errorCard: {
    borderWidth: 2,
    borderRadius: 8,
    padding: spacing.xl,
    alignItems: "center",
    maxWidth: 460,
    width: "100%"
  },
  errorTitle: {
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.sm,
    textAlign: "center"
  },
  errorBody: {
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.lg,
    textAlign: "center",
    lineHeight: typography.sizes.lg
  },
  errorActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.md
  },
  errorButton: {
    minWidth: 120,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  errorButtonText: {
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: typography.weights.bold
  },

  // Top-left slot group: menu button + progress badge side by side during onboarding
  topLeftSlotGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs
  }
});
