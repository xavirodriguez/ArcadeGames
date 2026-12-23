import { System, World, type TouchInputState } from "@tiny-aster/core";
import type { StreetsComponentRegistry, StreetsEventRegistry } from "../types/StreetsTypes";

/**
 * Reads keyboard/gamepad (InputSystem), CompactInputFrame (CurrentInputFrame),
 * and TouchInputState, writing normalized movement and rising-edge attack/jump/special
 * flags to StreetState.
 */
export class StreetsInputSystem extends System<StreetsComponentRegistry, StreetsEventRegistry> {
  public override update(
    world: World<StreetsComponentRegistry, StreetsEventRegistry>,
    _deltaTime: number
  ): void {
    const ss = world.getSingleton("StreetState");
    if (!ss || ss.isGameOver) return;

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

    let left = readAction("left");
    let right = readAction("right");
    let up = readAction("up");
    let down = readAction("down");
    let attackHeld = readAction("attack");
    let jumpHeld = readAction("jump");
    let specialHeld = readAction("special");

    let moveX = 0;
    let moveZ = 0;

    const frame = world.getResource<{
      actions?: Record<string, boolean>;
      axes?: Record<string, number>;
    }>("CurrentInputFrame");

    if (frame?.actions) {
      left = left || !!frame.actions["left"];
      right = right || !!frame.actions["right"];
      up = up || !!frame.actions["up"];
      down = down || !!frame.actions["down"];
      attackHeld = attackHeld || !!frame.actions["attack"];
      jumpHeld = jumpHeld || !!frame.actions["jump"];
      specialHeld = specialHeld || !!frame.actions["special"];
    }

    if (frame?.axes) {
      const ax = frame.axes["moveX"] ?? 0;
      const ay = frame.axes["moveY"] ?? 0;
      if (Math.abs(ax) > 0.1) moveX = Math.max(-1, Math.min(1, ax));
      if (Math.abs(ay) > 0.1) moveZ = Math.max(-1, Math.min(1, ay));
    }

    const touchState = world.getResource<TouchInputState>("TouchInputState");
    if (touchState) {
      if (Math.abs(touchState.moveX) > 0.1 && moveX === 0) {
        moveX = Math.max(-1, Math.min(1, touchState.moveX));
      }
      if (Math.abs(touchState.moveY) > 0.1 && moveZ === 0) {
        moveZ = Math.max(-1, Math.min(1, touchState.moveY));
      }
      attackHeld = attackHeld || !!touchState.buttons["attack"];
      jumpHeld = jumpHeld || !!touchState.buttons["jump"];
      specialHeld = specialHeld || !!touchState.buttons["special"];
    }

    if (moveX === 0) {
      moveX = (right ? 1 : 0) - (left ? 1 : 0);
    }
    if (moveZ === 0) {
      moveZ = (down ? 1 : 0) - (up ? 1 : 0);
    }

    world.mutateSingleton("StreetState", (s) => {
      s.inputMoveX = moveX;
      s.inputMoveZ = moveZ;
      s.inputAttackEdge = attackHeld && !s.prevAttackHeld;
      s.inputJumpEdge = jumpHeld && !s.prevJumpHeld;
      s.inputSpecialEdge = specialHeld && !s.prevSpecialHeld;
      s.prevAttackHeld = attackHeld;
      s.prevJumpHeld = jumpHeld;
      s.prevSpecialHeld = specialHeld;
    });
  }
}
