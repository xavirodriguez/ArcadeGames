import { useEffect, useRef, useCallback } from "react";
import { Platform } from "react-native";
import type { OutrunGame } from "@/games/outrun/OutrunGame";

import {
  hapticImpactLight,
  hapticImpactMedium,
  hapticImpactHeavy,
  hapticDamage,
} from "@/utils/haptics";

/**
 * OutRun-specific haptic feedback hook.
 * 
 * Handles tactile feedback for:
 * - Steering: light impact on direction quadrant change
 * - Acceleration (GAS): medium impact on press
 * - Braking (BRAKE): heavy impact on press
 * - Off-road: continuous light vibration while |playerX| > 1 (throttled)
 * - Collision: heavy impact on outrun:collision event
 * - Checkpoint: success notification on outrun:checkpoint event
 * 
 * Respects accessibility: prefers-reduced-motion disables all haptics
 * Throttles continuous haptics to max 10Hz (100ms interval)
 * 
 * @param game - The game instance (for EventBus subscription)
 * @param isReady - Whether the game is ready
 * @param isPaused - Whether the game is paused
 */
export function useOutrunHaptics(
  game: OutrunGame | null,
  isReady: boolean,
  isPaused: boolean
): void {
  const gameRef = useRef(game);
  const isReadyRef = useRef(isReady);
  const isPausedRef = useRef(isPaused);
  const mountedRef = useRef(true);
  
  // Throttling refs
  const lastSteerHapticRef = useRef<{ time: number; direction: "left" | "right" | null }>({
    time: 0,
    direction: null,
  });
  const offRoadHapticRef = useRef<number>(0);
  const collisionHapticRef = useRef<number>(0);
  const checkpointHapticRef = useRef<number>(0);

  // Keep refs current
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    isReadyRef.current = isReady;
  }, [isReady]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Check if haptics should be disabled (accessibility)
  const shouldHapticsBeEnabled = useCallback((): boolean => {
    if (Platform.OS !== "web") return true;
    if (typeof window === "undefined") return true;
    // Check prefers-reduced-motion; if matchMedia throws, keep haptics enabled as a feature-detect fallback.
    try {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mediaQuery.matches) return false;
    } catch (error) {
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.warn("[useOutrunHaptics] matchMedia check failed; defaulting haptics enabled", error);
      }
    }
    // Check navigator.vibrate support
    if (typeof navigator === "undefined" || !navigator.vibrate) return false;
    return true;
  }, []);

  // Throttled haptic trigger
  const triggerHaptic = useCallback((
    hapticFn: () => void,
    ref: { current: number },
    minIntervalMs: number
  ) => {
    if (!shouldHapticsBeEnabled()) return;
    const now = Date.now();
    if (now - ref.current >= minIntervalMs) {
      ref.current = now;
      hapticFn();
    }
  }, [shouldHapticsBeEnabled]);

  // Steering haptic: light impact on quadrant change
  const triggerSteerHaptic = useCallback((direction: "left" | "right") => {
    if (!shouldHapticsBeEnabled()) return;
    const now = Date.now();
    const { time, direction: lastDir } = lastSteerHapticRef.current;
    
    // Only trigger if direction changed or enough time passed (100ms)
    if (direction !== lastDir || now - time >= 100) {
      lastSteerHapticRef.current = { time: now, direction };
      hapticImpactLight();
    }
  }, [shouldHapticsBeEnabled]);

  // Acceleration haptic: medium impact
  const triggerAccelHaptic = useCallback(() => {
    triggerHaptic(hapticImpactMedium, { current: 0 }, 200); // Max 5Hz
  }, [shouldHapticsBeEnabled, triggerHaptic]);

  // Brake haptic: heavy impact
  const triggerBrakeHaptic = useCallback(() => {
    triggerHaptic(hapticImpactHeavy, { current: 0 }, 200); // Max 5Hz
  }, [shouldHapticsBeEnabled, triggerHaptic]);

  // Off-road haptic: continuous light vibration (throttled to 10Hz)
  const triggerOffRoadHaptic = useCallback(() => {
    triggerHaptic(hapticImpactLight, offRoadHapticRef, 100); // Max 10Hz
  }, [shouldHapticsBeEnabled, triggerHaptic]);

  // Collision haptic: heavy impact (throttled to prevent spam)
  const triggerCollisionHaptic = useCallback(() => {
    triggerHaptic(hapticDamage, collisionHapticRef, 500); // Max 2Hz
  }, [shouldHapticsBeEnabled, triggerHaptic]);

  // Checkpoint haptic: success notification
  const triggerCheckpointHaptic = useCallback(() => {
    triggerHaptic(hapticImpactHeavy, checkpointHapticRef, 1000); // Max 1Hz
  }, [shouldHapticsBeEnabled, triggerHaptic]);

  // Subscribe to game events
  useEffect(() => {
    if (!gameRef.current || !isReadyRef.current) return;

    const eventBus = gameRef.current.getWorld().getEventBus();
    if (!eventBus) return;

    const unsubscribeCollision = eventBus.on("outrun:collision", () => {
      if (mountedRef.current && isReadyRef.current && !isPausedRef.current) {
        triggerCollisionHaptic();
      }
    });

    const unsubscribeCheckpoint = eventBus.on("outrun:checkpoint", () => {
      if (mountedRef.current && isReadyRef.current && !isPausedRef.current) {
        triggerCheckpointHaptic();
      }
    });

    return () => {
      unsubscribeCollision?.();
      unsubscribeCheckpoint?.();
    };
  }, [triggerCollisionHaptic, triggerCheckpointHaptic]);

  // Monitor RaceState for off-road detection and steering direction changes
  useEffect(() => {
    return setupOutrunHapticsPolling({
      getWorld: () => gameRef.current?.getWorld() ?? null,
      isMounted: () => mountedRef.current,
      isReady: () => isReadyRef.current,
      isPaused: () => isPausedRef.current,
      shouldHapticsBeEnabled,
      onOffRoad: triggerOffRoadHaptic,
      onSteerDirection: triggerSteerHaptic,
    });
  }, [triggerOffRoadHaptic, triggerSteerHaptic, shouldHapticsBeEnabled]);
}

export interface OutrunHapticsPollingWorld {
  getSingleton: (type: "RaceState") => { playerX: number; speed: number } | undefined;
}

export interface OutrunHapticsPollingDeps {
  /** Resolves the game's *current* world. Called on every tick (ST-012). */
  getWorld: () => OutrunHapticsPollingWorld | null;
  isMounted: () => boolean;
  isReady: () => boolean;
  isPaused: () => boolean;
  shouldHapticsBeEnabled: () => boolean;
  onOffRoad: () => void;
  onSteerDirection: (direction: "left" | "right") => void;
}

/**
 * ST-012: polls `RaceState` every 100ms (10Hz) for off-road detection and
 * steering direction changes. The world is resolved through `getWorld()` on
 * every tick — capturing it once at setup would keep reading the torn-down
 * world after `BaseGame.restart()` swaps the instance. Returns the cleanup.
 */
export function setupOutrunHapticsPolling(deps: OutrunHapticsPollingDeps): () => void {
  let lastPlayerX = 0;
  let lastSteerDirection: "left" | "right" | null = null;

  const interval = setInterval(() => {
    if (!deps.isMounted() || !deps.isReady() || deps.isPaused()) return;
    if (!deps.shouldHapticsBeEnabled()) return;

    const world = deps.getWorld();
    if (!world) return;

    const raceState = world.getSingleton("RaceState");
    if (!raceState) return;

    // Off-road detection: |playerX| > 1 means on verge/grass
    const isOffRoad = Math.abs(raceState.playerX) > 1.0;
    if (isOffRoad && raceState.speed > 2000) {
      deps.onOffRoad();
    }

    // Steering direction change detection
    // We need to track the actual steer input - approximate from playerX change
    const steerDelta = raceState.playerX - lastPlayerX;
    const currentSteerDirection = steerDelta > 0.001 ? "right" : steerDelta < -0.001 ? "left" : null;

    if (currentSteerDirection && currentSteerDirection !== lastSteerDirection) {
      deps.onSteerDirection(currentSteerDirection);
      lastSteerDirection = currentSteerDirection;
    }

    lastPlayerX = raceState.playerX;
  }, 100); // Check every 100ms (10Hz)

  return () => {
    clearInterval(interval);
  };
}