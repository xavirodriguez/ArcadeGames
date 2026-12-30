import { useState, useCallback, useEffect, useRef } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Platform, AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureDetector, Gesture, Directions } from "react-native-gesture-handler";
import { useSharedValue, runOnJS } from "react-native-reanimated";
import { router } from "expo-router";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { VirtualJoystick } from "@/components/controls/VirtualJoystick";
import { GestureActionButton } from "@/components/controls/GestureActionButton";
import { useOutrunGame } from "@/hooks/useOutrunGame";
import { useOutrunKeyboardControls } from "@/hooks/outrun/useOutrunKeyboardControls";
import { useOutrunTouchControls } from "@/hooks/outrun/useOutrunTouchControls";
import { useOutrunGamepadControls } from "@/hooks/outrun/useOutrunGamepadControls";
import { useOutrunHaptics } from "@/hooks/outrun/useOutrunHaptics";
import {
  GameLayoutShell,
  GameScreen,
  GameTitle,
  GameInstructions,
  BackButton,
  NeonButton
} from "@/components/ui";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { useTranslation } from "@/hooks/useTranslation";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";
import { hapticSelection } from "@/utils/haptics";
import {
  createOutrunE2EDebugApi,
  type OutrunE2EDebugApi
} from "@/games/outrun/debug/OutrunE2EDebug";

declare global {
  interface Window {
    __outrunDebug?: OutrunE2EDebugApi;
  }
}

/**
 * Reads the optional deterministic seed from the URL (`?seed=123`).
 * Only active with the E2E hooks flag so production builds keep a random seed.
 */
function readE2ESeedFromLocation(): number | undefined {
  if (process.env.EXPO_PUBLIC_E2E_HOOKS !== "true") return undefined;
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readE2EAutoPauseFromLocation(): boolean {
  if (process.env.EXPO_PUBLIC_E2E_HOOKS !== "true") return false;
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("e2ePaused") === "1";
}

export default function OutrunScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const [started, setStarted] = useState(false);
  const isE2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";
  const [debugSeed, setDebugSeed] = useState<number | undefined>(readE2ESeedFromLocation);
  const { game, gameState, handleInput, isReady, togglePause, isPaused } =
    useOutrunGame(started || isE2E, debugSeed);

  // OutRun-specific keyboard adapter translates generic keys to OutRun actions
  // (accelerate/brake/left/right) and handles lifecycle (blur, visibilitychange, unmount)
  // with scroll prevention for game keys.
  useOutrunKeyboardControls(game, isReady, handleInput);

  // OutRun-specific unified touch controls:
  // - VirtualJoystick for continuous analog steering (steer axis)
  // - GAS button for accelerate (discrete)
  // - BRAKE button for brake (discrete)
  // - Lifecycle: pause, background, unmount → sends neutral state
  // - No LongPress (eliminates duplicate accelerate producer)
  // - No flings for steer (VirtualJoystick handles continuous input)
  // - No frame-callback decay (moved to tick-fixed system in DRIVING-04)
  useOutrunTouchControls(game, handleInput, isReady, isPaused);

  // OutRun-specific gamepad adapter (web):
  // - Left stick X → steer axis [-1, 1] (deadzone 0.15, curve x*|x|)
  // - RT → throttle positive (accelerate), LT → throttle negative (brake)
  // - D-pad left/right → steer fallback, A/B → accel/brake
  // - Lifecycle: disconnect, blur, visibility, pause, unmount → neutral state
  useOutrunGamepadControls(game, handleInput, isReady, isPaused);

  // OutRun-specific haptic feedback:
  // - Steering: light impact on direction change
  // - GAS: medium impact, BRAKE: heavy impact
  // - Off-road: continuous light vibration
  // - Collision: heavy impact, Checkpoint: success
  // - Respects prefers-reduced-motion, throttled
  useOutrunHaptics(game, isReady, isPaused);

  useEffect(() => {
    if (!isE2E || !game || !isReady) return;
    if (readE2EAutoPauseFromLocation() && !game.isPausedState()) {
      game.pause();
    }
    window.__outrunDebug = createOutrunE2EDebugApi(game, { setSeed: setDebugSeed });
    return () => {
      delete window.__outrunDebug;
    };
  }, [isE2E, game, isReady]);

  if (!started && !isE2E) {
    return (
      <GameScreen>
        <BackButton label={t.common?.menu ?? "Menu"} />
        <GameTitle glowColor="#e63946">OUT RUN</GameTitle>
        <GameInstructions>
          {Platform.OS === "web"
            ? "↑ / W / Space accelerate · ↓ / S brake · ←→ steer"
            : "Joystick to steer · Gas/Brake buttons"}
        </GameInstructions>
        <View style={styles.blurb}>
          <Text style={styles.blurbText}>
            Pseudo-3D highway · curves · hills · traffic · stay on the road
          </Text>
        </View>
        <NeonButton
          variant="cyan"
          onPress={() => {
            hapticSelection();
            setStarted(true);
          }}
        >
          DRIVE
        </NeonButton>
      </GameScreen>
    );
  }

  if (!game || !isReady) return null;

  const speedKmh = Math.round((gameState.speed / 12000) * 280);

  return (
    <GameErrorBoundary gameId="outrun">
      <SafeAreaProvider>
        <GameLayoutShell
          style={sharedScreenStyles.container}
          topLeftSlot={
            <TouchableOpacity
              style={sharedScreenStyles.backButton}
              onPress={() => router.back()}
            >
              <Text style={sharedScreenStyles.backButtonText}>
                ← {t.common?.menu ?? "Menu"}
              </Text>
            </TouchableOpacity>
          }
          centerHudSlot={
            <View style={styles.hud}>
              <Text style={styles.hudText}>{speedKmh} km/h</Text>
              <Text style={styles.subHudText}>
                TIME {(gameState.timeLeft ?? 0).toFixed(1)} · POS {gameState.position}
                {" · "}CP {gameState.checkpointsPassed ?? 0}/{gameState.checkpointsTotal ?? 3}
              </Text>
              {isPaused && <Text style={styles.paused}>PAUSED</Text>}
            </View>
          }
          canvasSlot={
            <CanvasRenderer
              world={game.getWorld()}
              gameLoop={game.getGameLoop()}
              onInitialize={(renderer) => game.initializeRenderer(renderer)}
            />
          }
          controlsSlot={showTouchControls ? (
            <OutrunTouchControls
              game={game}
              handleInput={handleInput}
              isReady={isReady}
              isPaused={isPaused}
            />
          ) : null}
          debugSlot={<DebugOverlay game={game} />}
        />
      </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  blurb: { marginVertical: 12, paddingHorizontal: 24 },
  blurbText: { color: "#94a3b8", textAlign: "center", fontSize: 14 },
  hud: { alignItems: "center" },
  hudText: {
    color: "#f8fafc",
    fontSize: 22,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  },
  subHudText: { color: "#94a3b8", fontSize: 13, marginTop: 2 },
  paused: { color: "#fbbf24", fontWeight: "700", marginTop: 4 },
  controls: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    padding: 16,
    pointerEvents: "box-none"
  },
  leftControlArea: { width: 140, height: 140 },
  rightControlArea: { gap: 10, alignItems: "flex-end" },
  accel: {
    backgroundColor: "#16a34a",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12
  },
  brake: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12
  },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 14 }
});

/**
 * OutRun Touch Controls Component
 * 
 * Unified touch input for OutRun:
 * - VirtualJoystick (left): continuous analog steering → steer axis [-1, 1]
 * - GAS button (right): accelerate
 * - BRAKE button (right): brake
 * 
 * No LongPress, no flings, no frame-callback decay.
 * Lifecycle handled by useOutrunTouchControls hook.
 * 
 * Input routing:
 * - Boolean actions (accelerate, brake, left, right) → handleInput → BaseGame.setInputState → unified input system
 * - Analog axes (steer, throttle) → CurrentInputFrame resource on World (bypasses boolean coercion)
 */
interface OutrunTouchControlsProps {
  game: ReturnType<typeof useOutrunGame>["game"];
  handleInput: ReturnType<typeof useOutrunGame>["handleInput"];
  isReady: boolean;
  isPaused: boolean;
}

function OutrunTouchControls({ game, handleInput, isReady, isPaused }: OutrunTouchControlsProps) {
  // Stable refs for callbacks to avoid re-renders
  const steerInput = useSharedValue(0);
  const lastSentRef = useRef({ 
    steer: 0, 
    left: false, 
    right: false, 
    accelerate: false, 
    brake: false,
    throttle: 0
  });

  // Update CurrentInputFrame resource for analog axes (bypasses boolean coercion in setInputState)
  const updateCurrentInputFrame = useCallback((
    axesPatch: Partial<{ steer: number; throttle: number }>
  ) => {
    if (!game || !isReady || isPaused) return;
    const world = game.getWorld();
    const currentFrame = world.getResource<{ actions?: Record<string, boolean>; axes?: Record<string, number> }>("CurrentInputFrame") ?? { actions: {}, axes: {} };
    const nextAxes = { ...currentFrame.axes, ...axesPatch };
    world.setResource("CurrentInputFrame", { actions: currentFrame.actions, axes: nextAxes });
  }, [game, isReady, isPaused]);

  const sendInput = useCallback((
    patch: Partial<{ accelerate: boolean; brake: boolean; left: boolean; right: boolean; steer?: number; throttle?: number }>
  ) => {
    if (!isReady || isPaused) return;
    const next = { ...lastSentRef.current, ...patch };
    const changed = 
      next.accelerate !== lastSentRef.current.accelerate ||
      next.brake !== lastSentRef.current.brake ||
      next.left !== lastSentRef.current.left ||
      next.right !== lastSentRef.current.right ||
      (patch.steer !== undefined && next.steer !== lastSentRef.current.steer) ||
      (patch.throttle !== undefined && next.throttle !== lastSentRef.current.throttle);
    if (changed) {
      // Boolean actions → handleInput → unified input system
      handleInput({ 
        accelerate: next.accelerate, 
        brake: next.brake, 
        left: next.left, 
        right: next.right 
      });
      // Analog axes → CurrentInputFrame resource (direct, no boolean coercion)
      if (patch.steer !== undefined) {
        updateCurrentInputFrame({ steer: next.steer });
      }
      if (patch.throttle !== undefined) {
        updateCurrentInputFrame({ throttle: next.throttle });
      }
      lastSentRef.current = next;
    }
  }, [handleInput, isReady, isPaused, updateCurrentInputFrame]);

  const onSteerMove = useCallback((x: number) => {
    // VirtualJoystick provides x in [-1, 1] (normalized, deadzone applied internally)
    // Apply curve: x * |x| for better feel at low speeds
    const curvedX = x * Math.abs(x);
    const clamped = Math.max(-1, Math.min(1, curvedX));
    steerInput.value = clamped;
    // Send steer as analog value; also derive left/right for backward compatibility
    const left = clamped < -0.2;
    const right = clamped > 0.2;
    sendInput({ steer: clamped, left, right });
  }, [sendInput]);

  const onSteerRelease = useCallback(() => {
    steerInput.value = 0;
    sendInput({ steer: 0, left: false, right: false });
  }, [sendInput]);

  const onGasPress = useCallback((pressed: boolean) => {
    sendInput({ accelerate: pressed, throttle: pressed ? 1 : 0 });
  }, [sendInput]);

  const onBrakePress = useCallback((pressed: boolean) => {
    sendInput({ brake: pressed, throttle: pressed ? -1 : 0 });
  }, [sendInput]);

  return (
    <View style={styles.controls} pointerEvents="box-none">
      <View style={styles.leftControlArea} pointerEvents="box-none">
        <VirtualJoystick
          joystickId="outrun_steer"
          type="movement"
          floating={false}
          deadZone={0.1}
          onMove={onSteerMove}
          onRelease={onSteerRelease}
        />
      </View>
      <View style={styles.rightControlArea} pointerEvents="box-none">
        <GestureActionButton
          label="GAS"
          accessibilityLabel="Accelerate pedal"
          onPressIn={() => onGasPress(true)}
          onPressOut={() => onGasPress(false)}
          haptic="medium"
          color="rgba(22,163,74,0.3)"
          borderColor="#16a34a"
        />
        <GestureActionButton
          label="BRAKE"
          accessibilityLabel="Brake pedal"
          onPressIn={() => onBrakePress(true)}
          onPressOut={() => onBrakePress(false)}
          haptic="heavy"
          color="rgba(220,38,38,0.3)"
          borderColor="#dc2626"
        />
      </View>
    </View>
  );
}

