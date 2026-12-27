import type { ComponentRegistry, EventRegistry, TouchInputState, World } from "@arcadekernel/core";

export interface UnifiedInputSnapshot {
  isActionHeld: (name: string) => boolean;
  frameAxes: Record<string, number> | undefined;
  touchState: TouchInputState | undefined;
}

/**
 * Reads `InputSystem`, `CurrentInputFrame`, and `TouchInputState` from a world
 * without allocating per-action closures across systems.
 */
export function readUnifiedInputSnapshot<
  TComponents extends ComponentRegistry,
  TEvents extends EventRegistry,
>(world: World<TComponents, TEvents>): UnifiedInputSnapshot {
  const inputSys = world.getResource<{
    getAction?: (a: string) => boolean;
    isActionActive?: (a: string) => boolean;
  }>("InputSystem");

  const frame = world.getResource<{
    actions?: Record<string, boolean>;
    axes?: Record<string, number>;
  }>("CurrentInputFrame");

  const touchState = world.getResource<TouchInputState>("TouchInputState");

  const isActionHeld = (name: string): boolean => {
    let held = false;
    if (inputSys) {
      if (typeof inputSys.getAction === "function") held = !!inputSys.getAction(name);
      else if (typeof inputSys.isActionActive === "function") held = !!inputSys.isActionActive(name);
    }
    if (!held && frame?.actions) {
      held = !!frame.actions[name];
    }
    if (!held && touchState?.buttons) {
      held = !!touchState.buttons[name];
    }
    return held;
  };

  return {
    isActionHeld,
    frameAxes: frame?.axes,
    touchState,
  };
}
