import { useEffect } from "react";
import { Platform } from "react-native";
import { IGame } from "@arcadekernel/core";

/**
 * OutRun-specific keyboard adapter.
 *
 * Translates the generic keyboard payload from `useKeyboardControls` (or direct
 * keyboard events) into the actions that `RacerInputSystem` expects:
 * `accelerate`, `brake`, `left`, `right`.
 *
 * This adapter handles:
 * - Action mapping: W/ArrowUp/Space -> accelerate, S/ArrowDown -> brake, A/ArrowLeft -> left, D/ArrowRight -> right
 * - Partial payload preservation (only affected actions are updated)
 * - Lifecycle: blur, visibilitychange, unmount cleanup
 * - Scroll prevention for game keys
 */
export function useOutrunKeyboardControls(
  game: IGame<any, any> | null,
  isReady: boolean,
  onInput?: (input: Partial<{ accelerate: boolean; brake: boolean; left: boolean; right: boolean }>) => void
): void {
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) {
      return;
    }

    // Track active keys for this adapter
    const activeKeys = new Set<string>();

    // Map of key codes to OutRun actions
    const keyToAction: Record<string, keyof OutrunInputActions> = {
      ArrowUp: "accelerate",
      KeyW: "accelerate",
      Space: "accelerate",
      ArrowDown: "brake",
      KeyS: "brake",
      ArrowLeft: "left",
      KeyA: "left",
      ArrowRight: "right",
      KeyD: "right",
    };

    type OutrunInputActions = {
      accelerate: boolean;
      brake: boolean;
      left: boolean;
      right: boolean;
    };

    // Compute current OutRun input state from active keys
    const computeOutrunInput = (): OutrunInputActions => ({
      accelerate: activeKeys.has("ArrowUp") || activeKeys.has("KeyW") || activeKeys.has("Space"),
      brake: activeKeys.has("ArrowDown") || activeKeys.has("KeyS"),
      left: activeKeys.has("ArrowLeft") || activeKeys.has("KeyA"),
      right: activeKeys.has("ArrowRight") || activeKeys.has("KeyD"),
    });

    // Send input to game, either via callback or direct setInputState
    const sendInput = (patch: Partial<OutrunInputActions>) => {
      if (onInput) {
        onInput(patch);
      } else {
        game.setInputState(patch);
      }
    };

    // Handle key change and emit only affected actions
    const handleKeyChange = (evt: KeyboardEvent, isPressed: boolean) => {
      const kCode = evt.code;
      if (isPressed) {
        if (activeKeys.has(kCode)) return; // Ignore auto-repeat
        activeKeys.add(kCode);
      } else {
        if (!activeKeys.has(kCode)) return;
        activeKeys.delete(kCode);
      }

      // Determine which OutRun actions were affected by this key
      const action = keyToAction[kCode];
      if (!action) return; // Key not mapped for OutRun

      // Emit only the affected action to preserve other action states
      const fullState = computeOutrunInput();
      sendInput({ [action]: fullState[action] });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent default browser behavior for game keys
      if (keyToAction[e.code]) {
        e.preventDefault();
      }
      handleKeyChange(e, true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (keyToAction[e.code]) {
        e.preventDefault();
      }
      handleKeyChange(e, false);
    };

    const handleBlur = () => {
      // Clear all keys and send neutral state for all actions
      activeKeys.clear();
      sendInput({ accelerate: false, brake: false, left: false, right: false });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleBlur();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      // Ensure clean state on unmount
      sendInput({ accelerate: false, brake: false, left: false, right: false });
    };
  }, [game, isReady, onInput]);
}

export default useOutrunKeyboardControls;