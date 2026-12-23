import { System, World, type TouchInputState } from "@tiny-aster/core";
import type { ShogunComponentRegistry, ShogunEventRegistry } from "../types/ShogunTypes";

/**
 * Reads keyboard/gamepad (InputSystem), deterministic CompactInputFrame (CurrentInputFrame),
 * and mobile TouchInputState, writing normalized per-tick controls to ShogunState.
 */
export class ShogunInputSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    _deltaTime: number
  ): void {
    const state = world.getSingleton("ShogunState");
    if (!state || state.isGameOver) return;

    let throttle = false;
    let brake = false;
    let steerAxis = 0;
    let left = false;
    let right = false;
    let boostHeld = false;

    const inputSys = world.getResource<{
      getAction?: (a: string) => boolean;
      isActionActive?: (a: string) => boolean;
    }>("InputSystem");

    const readAction = (name: string): boolean => {
      if (!inputSys) return false;
      if (typeof inputSys.getAction === "function") return !!inputSys.getAction(name);
      if (typeof inputSys.isActionActive === "function") return !!inputSys.isActionActive(name);
      return false;
    };

    throttle = readAction("accelerate");
    brake = readAction("brake");
    left = readAction("left");
    right = readAction("right");
    boostHeld = readAction("boost");

    const frame = world.getResource<{
      actions?: Record<string, boolean>;
      axes?: Record<string, number>;
    }>("CurrentInputFrame");

    if (frame?.actions) {
      throttle = throttle || !!frame.actions["accelerate"];
      brake = brake || !!frame.actions["brake"];
      left = left || !!frame.actions["left"];
      right = right || !!frame.actions["right"];
      boostHeld = boostHeld || !!frame.actions["boost"];
    }

    if (frame?.axes) {
      const rawSteer = frame.axes["steer"] ?? frame.axes["moveX"] ?? 0;
      if (rawSteer !== 0) {
        const clamped = Math.max(-1, Math.min(1, rawSteer));
        steerAxis = Math.abs(clamped) < 0.05 ? 0 : clamped;
      }
      const rawThrottle = frame.axes["throttle"] ?? 0;
      if (rawThrottle > 0.1) {
        throttle = true;
        brake = false;
      } else if (rawThrottle < -0.1) {
        brake = true;
        throttle = false;
      }
    }

    const touchState = world.getResource<TouchInputState>("TouchInputState");
    if (touchState) {
      if (Math.abs(touchState.moveX) > 0.05 && steerAxis === 0) {
        steerAxis = Math.max(-1, Math.min(1, touchState.moveX));
      }
      if (touchState.moveY < -0.2 || touchState.buttons["accelerate"]) {
        throttle = true;
      }
      if (touchState.moveY > 0.2 || touchState.buttons["brake"]) {
        brake = true;
      }
      if (touchState.buttons["boost"]) {
        boostHeld = true;
      }
    }

    if (steerAxis === 0) {
      if (left && !right) steerAxis = -1;
      else if (right && !left) steerAxis = 1;
    }

    world.mutateSingleton("ShogunState", (s) => {
      s.inputThrottle = throttle;
      s.inputBrake = brake;
      s.inputSteer = steerAxis;
      s.inputBoost = boostHeld && !s.prevBoostHeld;
      s.prevBoostHeld = boostHeld;
    });
  }
}
