import { useEffect, useRef, useCallback } from "react";
import { Platform } from "react-native";
import { IGame } from "@arcadekernel/core";

/**
 * OutRun-specific gamepad adapter.
 * 
 * Handles Web Gamepad API to translate controller input into OutRun actions:
 * - Left stick X → steer axis [-1, 1] (with deadzone + curve)
 * - Right trigger (RT/R2) → throttle positive [0, 1] (accelerate)
 * - Left trigger (LT/L2) → throttle negative [-1, 0] (brake)
 * - D-pad left/right → steer fallback ±1
 * - Button A (Cross) → accelerate
 * - Button B (Circle) → brake
 * - Start/Options → pause (optional)
 * 
 * Lifecycle:
 * - gamepadconnected → start polling, send initial state
 * - gamepaddisconnected → stop polling, send neutral state
 * - window blur / visibilitychange (hidden) → send neutral state
 * - game pause → send neutral state
 * - unmount → cleanup, send neutral state
 * 
 * Polling strategy: Uses requestAnimationFrame to sample gamepad state into a ref.
 * The game loop's Input phase reads from CurrentInputFrame resource (same as touch/keyboard).
 * This decouples sampling rate from simulation rate.
 * 
 * @param game - The game instance (for accessing input system if needed)
 * @param handleInput - Callback to send input patches (from useOutrunGame)
 * @param isReady - Whether the game is ready to receive input
 * @param isPaused - Whether the game is currently paused
 */
export function useOutrunGamepadControls(
  game: IGame<any, any> | null,
  handleInput: (patch: Partial<{ accelerate: boolean; brake: boolean; left: boolean; right: boolean; steer?: number; throttle?: number }>) => void,
  isReady: boolean,
  isPaused: boolean
): void {
  const handleInputRef = useRef(handleInput);
  const isReadyRef = useRef(isReady);
  const isPausedRef = useRef(isPaused);
  const mountedRef = useRef(true);
  const gamepadIndexRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastInputRef = useRef<{ 
    accelerate: boolean; 
    brake: boolean; 
    left: boolean; 
    right: boolean; 
    steer?: number; 
    throttle?: number 
  }>({
    accelerate: false,
    brake: false,
    left: false,
    right: false,
  });

  // Keep refs current
  useEffect(() => {
    handleInputRef.current = handleInput;
  }, [handleInput]);

  useEffect(() => {
    isReadyRef.current = isReady;
  }, [isReady]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // Send neutral state (all false, steer: 0, throttle: 0)
  const sendNeutral = useCallback(() => {
    if (!mountedRef.current || !isReadyRef.current) return;
    const neutral = { 
      accelerate: false, 
      brake: false, 
      left: false, 
      right: false, 
      steer: 0,
      throttle: 0
    };
    handleInputRef.current(neutral);
    lastInputRef.current = neutral;
  }, []);

  // Send input patch, only if changed (deduplication)
  const sendInput = useCallback((
    patch: Partial<{ 
      accelerate: boolean; 
      brake: boolean; 
      left: boolean; 
      right: boolean; 
      steer?: number; 
      throttle?: number 
    }>
  ) => {
    if (!mountedRef.current || !isReadyRef.current || isPausedRef.current) return;
    
    const next = { ...lastInputRef.current, ...patch };
    const changed = 
      next.accelerate !== lastInputRef.current.accelerate ||
      next.brake !== lastInputRef.current.brake ||
      next.left !== lastInputRef.current.left ||
      next.right !== lastInputRef.current.right ||
      (patch.steer !== undefined && next.steer !== lastInputRef.current.steer) ||
      (patch.throttle !== undefined && next.throttle !== lastInputRef.current.throttle);
    
    if (changed) {
      handleInputRef.current(next);
      lastInputRef.current = next;
    }
  }, []);

  // Apply radial deadzone to axis value
  const applyDeadzone = (value: number, deadzone: number): number => {
    const magnitude = Math.abs(value);
    if (magnitude < deadzone) return 0;
    return (magnitude - deadzone) / (1 - deadzone) * Math.sign(value);
  };

  // Apply curve for better feel at low deflection
  const applyCurve = (value: number): number => {
    return value * Math.abs(value);
  };

  // Poll gamepad state and send input
  const pollGamepad = useCallback(() => {
    if (!mountedRef.current) return;

    const gamepads = navigator.getGamepads?.();
    const index = gamepadIndexRef.current;
    if (index === null || !gamepads || !gamepads[index]) {
      // Gamepad disconnected
      animationFrameRef.current = null;
      sendNeutral();
      return;
    }

    const gp = gamepads[index];
    if (!gp) {
      animationFrameRef.current = null;
      sendNeutral();
      return;
    }

    // Left stick X (axis 0) → steer
    const rawSteer = gp.axes[0] ?? 0;
    const deadzoneSteer = 0.15;
    const steerWithDeadzone = applyDeadzone(rawSteer, deadzoneSteer);
    const steer = applyCurve(steerWithDeadzone);

    // Right trigger (axis 5 on standard mapping) → throttle positive (accelerate)
    // Left trigger (axis 4 on standard mapping) → throttle negative (brake)
    // Note: On some browsers, triggers are buttons 6/7 with value 0-1
    // Standard mapping: axis 4 = LT, axis 5 = RT
    const rawThrottle = (gp.axes[5] ?? 0) - (gp.axes[4] ?? 0); // RT - LT = [-1, 1]
    const deadzoneThrottle = 0.05;
    const throttle = applyDeadzone(rawThrottle, deadzoneThrottle);

    // Buttons
    // Button 0 (A/Cross) → accelerate
    // Button 1 (B/Circle) → brake
    // Button 14 (D-pad Left) → left
    // Button 15 (D-pad Right) → right
    // Button 9 (Start/Options) → pause (handled by game)
    const accelerate = (gp.buttons[0]?.pressed ?? false) || throttle > 0.1;
    const brake = (gp.buttons[1]?.pressed ?? false) || throttle < -0.1;
    const left = (gp.buttons[14]?.pressed ?? false) || steer < -0.2;
    const right = (gp.buttons[15]?.pressed ?? false) || steer > 0.2;

    sendInput({ steer, throttle, accelerate, brake, left, right });

    // Continue polling
    animationFrameRef.current = requestAnimationFrame(pollGamepad);
  }, [sendInput, sendNeutral]);

  // Handle gamepad connection
  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handleGamepadConnected = (e: GamepadEvent) => {
      // Only use the first connected gamepad
      if (gamepadIndexRef.current === null) {
        gamepadIndexRef.current = e.gamepad.index;
        // Start polling
        if (!animationFrameRef.current) {
          animationFrameRef.current = requestAnimationFrame(pollGamepad);
        }
        // Send initial state
        sendNeutral();
      }
    };

    const handleGamepadDisconnected = (e: GamepadEvent) => {
      if (gamepadIndexRef.current === e.gamepad.index) {
        gamepadIndexRef.current = null;
        sendNeutral();
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
      }
    };

    window.addEventListener("gamepadconnected", handleGamepadConnected);
    window.addEventListener("gamepaddisconnected", handleGamepadDisconnected);

    // Check for already connected gamepads
    const gamepads = navigator.getGamepads?.();
    if (gamepads) {
      for (let i = 0; i < gamepads.length; i++) {
        if (gamepads[i]) {
          gamepadIndexRef.current = i;
          animationFrameRef.current = requestAnimationFrame(pollGamepad);
          sendNeutral();
          break;
        }
      }
    }

    return () => {
      window.removeEventListener("gamepadconnected", handleGamepadConnected);
      window.removeEventListener("gamepaddisconnected", handleGamepadDisconnected);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [pollGamepad, sendNeutral]);

  // Visibility change handler (web)
  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        sendNeutral();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [sendNeutral]);

  // Window blur handler
  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handleBlur = () => {
      sendNeutral();
    };

    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("blur", handleBlur);
    };
  }, [sendNeutral]);

  // Pause state change handler
  useEffect(() => {
    if (isPaused) {
      sendNeutral();
    }
  }, [isPaused, sendNeutral]);

  // Mount/unmount lifecycle
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      sendNeutral();
    };
  }, [sendNeutral]);
}