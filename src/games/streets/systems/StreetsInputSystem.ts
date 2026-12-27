import { System, World } from "@arcadekernel/core";
import { readUnifiedInputSnapshot } from "../../shared/input/readUnifiedInput";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";

const INPUT_BUFFER_TICKS = 8;

/**
 * Reads keyboard/gamepad (`InputSystem`), `CompactInputFrame` (`CurrentInputFrame`),
 * and `TouchInputState`, writing normalized movement, rising-edge triggers, and
 * short input buffers (`attackBufferTicks`, `jumpBufferTicks`) to `StreetState`.
 */
export class StreetsInputSystem extends System<StreetsComponentRegistry, StreetsEventRegistry> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    _deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    if (!ss || ss.isGameOver) return;

    const { isActionHeld, frameAxes, touchState } = readUnifiedInputSnapshot(world);

    const left = isActionHeld("left");
    const right = isActionHeld("right");
    const up = isActionHeld("up");
    const down = isActionHeld("down");
    const attackHeld = isActionHeld("attack");
    const jumpHeld = isActionHeld("jump");
    const specialHeld = isActionHeld("special");

    let moveX = 0;
    let moveZ = 0;

    if (frameAxes) {
      const ax = frameAxes["moveX"] ?? 0;
      const ay = frameAxes["moveY"] ?? 0;
      if (Math.abs(ax) > 0.1) moveX = Math.max(-1, Math.min(1, ax));
      if (Math.abs(ay) > 0.1) moveZ = Math.max(-1, Math.min(1, ay));
    }

    if (touchState) {
      if (Math.abs(touchState.moveX) > 0.1 && moveX === 0) {
        moveX = Math.max(-1, Math.min(1, touchState.moveX));
      }
      if (Math.abs(touchState.moveY) > 0.1 && moveZ === 0) {
        moveZ = Math.max(-1, Math.min(1, touchState.moveY));
      }
    }

    if (moveX === 0) {
      moveX = (right ? 1 : 0) - (left ? 1 : 0);
    }
    if (moveZ === 0) {
      moveZ = (down ? 1 : 0) - (up ? 1 : 0);
    }

    world.mutateSingleton("StreetState", (s) => {
      const attackEdge = attackHeld && !s.prevAttackHeld;
      const jumpEdge = jumpHeld && !s.prevJumpHeld;
      s.inputMoveX = moveX;
      s.inputMoveZ = moveZ;
      s.inputAttackEdge = attackEdge;
      s.inputJumpEdge = jumpEdge;
      s.inputSpecialEdge = specialHeld && !s.prevSpecialHeld;
      s.attackBufferTicks = attackEdge
        ? INPUT_BUFFER_TICKS
        : Math.max(0, s.attackBufferTicks - 1);
      s.jumpBufferTicks = jumpEdge
        ? INPUT_BUFFER_TICKS
        : Math.max(0, s.jumpBufferTicks - 1);
      s.prevAttackHeld = attackHeld;
      s.prevJumpHeld = jumpHeld;
      s.prevSpecialHeld = specialHeld;
    });
  }
}
