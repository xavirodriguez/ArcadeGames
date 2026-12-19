import { Platform } from "react-native";
import { useTouchDevice } from "./useTouchDevice";

/**
 * Pure visibility policy for on-screen touch controls (virtual joystick /
 * action buttons), keyed by platform and primary pointer type.
 *
 * - Native (iOS/Android): always visible — touch hardware is the primary input.
 * - Web with a coarse primary pointer (touch screen): visible.
 * - Web with a fine primary pointer (mouse/trackpad): hidden, so the overlay
 *   does not cover the canvas or intercept clicks. Keyboard and gamepad input
 *   systems are untouched and remain fully usable.
 */
export function resolveShowTouchControls(platformOS: string, isTouchDevice: boolean): boolean {
  return platformOS !== "web" || isTouchDevice;
}

/**
 * Whether a game screen should render its on-screen touch controls for the
 * active input surface. Re-evaluates when the coarse-pointer media query
 * changes (e.g. a hybrid touch/mouse web device).
 */
export function useShowTouchControls(): boolean {
  const isTouchDevice = useTouchDevice();
  return resolveShowTouchControls(Platform.OS, isTouchDevice);
}
