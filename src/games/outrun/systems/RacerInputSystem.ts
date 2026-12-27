import { System, World } from "@arcadekernel/core";
import type { OutrunComponentRegistry, OutrunEventRegistry } from "../types/OutrunTypes";
import { resolveOutrunSystemContext } from "./OutrunSystemUtils";

/**
 * Reads player input (accelerate / brake / steer) and updates RaceState.
 * Runs in Input phase. Simulation systems consume the resulting speed / playerX.
 * 
 * Input priority (highest first):
 * 1. Analog steer axis (frame.axes.steer or frame.axes.moveX) — continuous [-1, 1]
 * 2. Boolean left/right (frame.actions.left/right or InputSystem) — discrete fallback
 * 3. Analog throttle axis (frame.axes.throttle) — continuous [-1, 1] for accel/brake
 * 4. Boolean accelerate/brake — discrete fallback
 */
export class RacerInputSystem extends System<OutrunComponentRegistry, OutrunEventRegistry> {
  public override update(
    world: World<OutrunComponentRegistry, OutrunEventRegistry>,
    deltaTime: number
  ): void {
    const context = resolveOutrunSystemContext(world);
    if (!context) return;
    const { state, config } = context;
    if (
      state.racePhase === "finished" ||
      (state.racePhase === "countdown" && (state.countdownTime ?? 0) > 0)
    ) return;

    // Input state — will be populated from highest-priority source
    let accelerate = false;
    let brake = false;
    let steerAxis = 0; // Analog steer in [-1, 1]; positive = right

    // 1. InputSystem (keyboard/gamepad via unified input) — boolean actions
    const inputSys =
      world.getResource<{
        getAction?: (a: string) => boolean;
        isActionActive?: (a: string) => boolean;
      }>("InputSystem");

    if (inputSys) {
      if (typeof inputSys.getAction === "function") {
        accelerate = !!inputSys.getAction("accelerate");
        brake = !!inputSys.getAction("brake");
        // Note: left/right from InputSystem are boolean fallback only
        // Analog steer from CurrentInputFrame takes priority
      } else if (typeof inputSys.isActionActive === "function") {
        accelerate = !!inputSys.isActionActive("accelerate");
        brake = !!inputSys.isActionActive("brake");
      }
    }

    // 2. CurrentInputFrame — primary source for analog axes and discrete actions
    const frame = world.getResource<{
      actions?: Record<string, boolean>;
      axes?: Record<string, number>;
    }>("CurrentInputFrame");
    if (frame) {
      // Discrete actions (boolean fallback / keyboard)
      if (frame.actions) {
        accelerate = accelerate || !!frame.actions["accelerate"];
        brake = brake || !!frame.actions["brake"];
        // Boolean left/right only used if no analog steer axis present
      }

      // Analog axes — highest priority for steer/throttle
      if (frame.axes) {
        // Steer: prefer 'steer' axis, fall back to 'moveX' for compatibility
        const rawSteer = frame.axes["steer"] ?? frame.axes["moveX"] ?? 0;
        if (rawSteer !== 0) {
          // Clamp to [-1, 1] and apply deadzone
          const deadzone = 0.05;
          const clamped = Math.max(-1, Math.min(1, rawSteer));
          steerAxis = Math.abs(clamped) < deadzone ? 0 : clamped;
        }

        // Throttle: analog throttle axis (positive = accelerate, negative = brake)
        const rawThrottle = frame.axes["throttle"] ?? 0;
        if (rawThrottle !== 0) {
          const clamped = Math.max(-1, Math.min(1, rawThrottle));
          if (clamped > 0.1) {
            accelerate = true;
            brake = false;
          } else if (clamped < -0.1) {
            brake = true;
            accelerate = false;
          }
        }
      }
    }

    // 3. Boolean left/right fallback (only if no analog steer was provided)
    // Check InputSystem for left/right
    let left = false;
    let right = false;
    if (inputSys) {
      if (typeof inputSys.getAction === "function") {
        left = !!inputSys.getAction("left");
        right = !!inputSys.getAction("right");
      } else if (typeof inputSys.isActionActive === "function") {
        left = !!inputSys.isActionActive("left");
        right = !!inputSys.isActionActive("right");
      }
    }
    // Check CurrentInputFrame actions for left/right
    if (frame?.actions) {
      left = left || !!frame.actions["left"];
      right = right || !!frame.actions["right"];
    }

    world.mutateSingleton("RaceState", (s) => {
      let speed = s.speed;

      // Longitudinal acceleration
      if (accelerate) {
        speed += config.accel * deltaTime;
      } else if (brake) {
        speed -= config.brake * deltaTime;
      } else {
        speed -= config.decel * deltaTime;
      }

      // Off-road drag
      const absX = Math.abs(s.playerX);
      if (absX > 1) {
        if (speed > config.offRoadLimit) {
          speed -= config.offRoadDecel * deltaTime;
        }
      }

      speed = Math.max(0, Math.min(config.maxSpeed, speed));

      // Lateral steering
      const speedRatio = speed / config.maxSpeed;
      const steerAmount = config.steerSpeed * speedRatio * deltaTime;
      let playerX = s.playerX;

      if (steerAxis !== 0) {
        // Analog steering: proportional to axis value
        playerX += steerAxis * steerAmount;
      } else if (left) {
        // Boolean fallback: left
        playerX -= steerAmount;
      } else if (right) {
        // Boolean fallback: right
        playerX += steerAmount;
      }

      playerX = Math.max(-2, Math.min(2, playerX));

      s.speed = speed;
      s.playerX = playerX;
    });
  }
}