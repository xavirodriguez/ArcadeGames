import { World, System, CoreComponentRegistry, TouchInputState } from "@arcadekernel/core";

/**
 * System that maps game actions to platformer horizontal movement,
 * and samples jump button edges. Jump decisions are handled by PlatformerJumpSystem.
 * @public
 */
export class PlatformerInputSystem extends System<CoreComponentRegistry> {
  public update(world: World<CoreComponentRegistry>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const inputType = "PlatformerInput";
    const entities = world.query(inputType);
    const len = entities.length;
    const touchState = world.getResource<TouchInputState>("TouchInputState");
    // Consume discrete touch taps once per frame, not once per player entity.
    const hasTouchTap = len > 0 && touchState ? touchState.consumeTaps().length > 0 : false;
    const isOnboardingMode = world.getResource("OnboardingMode") === true;
    const allowedInputs = isOnboardingMode
      ? world.getResource<readonly string[]>("OnboardingAllowedInputs")
      : undefined;

    const allowLeft = !allowedInputs || allowedInputs.includes("moveLeft");
    const allowRight = !allowedInputs || allowedInputs.includes("moveRight");
    const allowJump = !allowedInputs || allowedInputs.includes("jump");
    const allowDash = !allowedInputs || allowedInputs.includes("dash");
    const allowSlide = !allowedInputs || allowedInputs.includes("slide");
    const allowBrake = !allowedInputs || allowedInputs.includes("brake");

    for (let i = 0; i < len; i++) {
      const entity = entities[i];
      const input = world.getMutableComponent(entity, inputType) as {
        moveDir?: number;
        jumpHeld?: boolean;
        jumpPressed?: boolean;
        jumpReleased?: boolean;
        previousJumpHeld?: boolean;
        dash?: boolean;
        slideHeld?: boolean;
        slideActionHeld?: boolean;
        slideTouchHeld?: boolean;
        brake?: boolean;
        brakeActionHeld?: boolean;
        brakeTouchHeld?: boolean;
      } | undefined;
      if (!input) continue;
      if (touchState) {
        input.slideTouchHeld = touchState.getButton("slide");
        input.slideHeld = input.slideActionHeld === true || input.slideTouchHeld;
        input.brakeTouchHeld = touchState.getButton("brake");
        input.brake = input.brakeActionHeld === true || input.brakeTouchHeld;
        if (touchState.moveX < -0.2 || touchState.getButton("moveLeft")) {
          input.moveDir = -1;
        } else if (touchState.moveX > 0.2 || touchState.getButton("moveRight")) {
          input.moveDir = 1;
        } else if (touchState.paddle.active) {
          const transform = world.getComponent(entity, "Transform") as { x: number } | undefined;
          if (transform) {
            if (touchState.paddle.x < transform.x - 5) input.moveDir = -1;
            else if (touchState.paddle.x > transform.x + 5) input.moveDir = 1;
          }
        }
      }

      if (allowedInputs) {
        if (!allowLeft && (input.moveDir ?? 0) < 0) {
          input.moveDir = 0;
        }
        if (!allowRight && (input.moveDir ?? 0) > 0) {
          input.moveDir = 0;
        }
        if (!allowDash) {
          input.dash = false;
        }
        if (!allowSlide) {
          input.slideHeld = false;
          input.slideActionHeld = false;
          input.slideTouchHeld = false;
        }
        if (!allowBrake) {
          input.brake = false;
          input.brakeActionHeld = false;
          input.brakeTouchHeld = false;
        }
      }

      if (!allowJump) {
        input.jumpHeld = false;
        input.jumpPressed = false;
        input.jumpReleased = false;
        input.previousJumpHeld = false;
        continue;
      }

      const previousJumpHeld = input.previousJumpHeld ?? false;
      const isTouchJumpHeld = touchState?.getButton("jump") ?? false;
      const isJumpHeldNow = (input.jumpHeld ?? false) || isTouchJumpHeld;
      const jumpPressed = (isJumpHeldNow && !previousJumpHeld) || hasTouchTap;
      const jumpReleased = (!isJumpHeldNow && previousJumpHeld) || (hasTouchTap && !isTouchJumpHeld);
      input.previousJumpHeld = isJumpHeldNow;

      input.jumpPressed = jumpPressed;
      input.jumpReleased = jumpReleased;
    }
  }
}
