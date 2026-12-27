import { useEffect, useRef, useCallback } from "react";
import { Platform, AppState, AppStateStatus } from "react-native";
import { IGame } from "@arcadekernel/core";

/**
 * OutRun-specific unified touch controls lifecycle hook.
 * 
 * Handles lifecycle events to prevent stuck input:
 * - App background/inactive → sends neutral state
 * - Web document hidden → sends neutral state
 * - Game pause → sends neutral state
 * - Component unmount → sends neutral state
 * 
 * Does NOT manage input producers (VirtualJoystick, buttons) — those are in the UI component.
 * This hook only ensures cleanup on lifecycle transitions.
 * 
 * @param game - The game instance (for accessing input system if needed)
 * @param handleInput - Callback to send input patches (from useOutrunGame)
 * @param isReady - Whether the game is ready to receive input
 * @param isPaused - Whether the game is currently paused
 */
export function useOutrunTouchControls(
  game: IGame<any, any> | null,
  handleInput: (patch: Partial<{ accelerate: boolean; brake: boolean; left: boolean; right: boolean; steer?: number }>) => void,
  isReady: boolean,
  isPaused: boolean
): void {
  const handleInputRef = useRef(handleInput);
  const isReadyRef = useRef(isReady);
  const isPausedRef = useRef(isPaused);
  const mountedRef = useRef(true);
  const lastInputRef = useRef<{ accelerate: boolean; brake: boolean; left: boolean; right: boolean; steer?: number }>({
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

  // Send neutral state (all false, steer: 0)
  const sendNeutral = useCallback(() => {
    if (!mountedRef.current || !isReadyRef.current) return;
    const neutral = { accelerate: false, brake: false, left: false, right: false, steer: 0 };
    handleInputRef.current(neutral);
    lastInputRef.current = neutral;
  }, []);

  // App state change handler (background/foreground)
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === "background" || nextState === "inactive") {
        sendNeutral();
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);
    return () => {
      subscription?.remove?.();
    };
  }, [sendNeutral]);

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
      sendNeutral();
    };
  }, [sendNeutral]);
}