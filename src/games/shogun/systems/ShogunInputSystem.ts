import { System, World } from "@arcadekernel/core";
import { readUnifiedInputSnapshot } from "../../shared/input/readUnifiedInput";
import type { ShogunComponentRegistry, ShogunEventRegistry } from "../types/ShogunTypes";

/**
 * Reads keyboard/gamepad (`InputSystem`), deterministic `CompactInputFrame` (`CurrentInputFrame`),
 * and mobile `TouchInputState`, writing normalized per-tick controls to `ShogunState`.
 */
export class ShogunInputSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    _deltaTime: number
  ): void {
    const state = world.getSingleton("ShogunState");
    if (!state || state.isGameOver) return;

    const { isActionHeld, frameAxes, touchState } = readUnifiedInputSnapshot(world);

    let throttle = isActionHeld("accelerate");
    let brake = isActionHeld("brake");
    const left = isActionHeld("left");
    const right = isActionHeld("right");
    const boostHeld = isActionHeld("boost");
    let steerAxis = 0;

    if (frameAxes) {
      const rawSteer = frameAxes["steer"] ?? frameAxes["moveX"] ?? 0;
      if (rawSteer !== 0) {
        const clamped = Math.max(-1, Math.min(1, rawSteer));
        steerAxis = Math.abs(clamped) < 0.05 ? 0 : clamped;
      }
      const rawThrottle = frameAxes["throttle"] ?? 0;
      if (rawThrottle > 0.1) {
        throttle = true;
        brake = false;
      } else if (rawThrottle < -0.1) {
        brake = true;
        throttle = false;
      }
    }

    if (touchState) {
      if (Math.abs(touchState.moveX) > 0.05 && steerAxis === 0) {
        steerAxis = Math.max(-1, Math.min(1, touchState.moveX));
      }
      if (touchState.moveY < -0.2) throttle = true;
      if (touchState.moveY > 0.2) brake = true;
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
