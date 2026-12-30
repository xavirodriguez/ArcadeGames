import {
  InputEdgeTracker,
  TouchInputState,
  type BaseGame,
} from "@arcadekernel/core";

/**
 * Default key bindings for arcade & belt-scroller web games.
 * @public
 */
export const DEFAULT_WEB_KEY_BINDINGS: Readonly<Record<string, readonly string[]>> = {
  moveLeft: ["ArrowLeft", "KeyA"],
  moveRight: ["ArrowRight", "KeyD"],
  moveUp: ["ArrowUp", "KeyW"],
  moveDown: ["ArrowDown", "KeyS"],
  attack: ["KeyJ", "KeyZ", "Space"],
  heavy: ["KeyK", "KeyX"],
  special: ["KeyL", "KeyC"],
  jump: ["Space", "KeyU"],
  pause: ["Escape", "KeyP"],
};

const DEFAULT_PREVENT_DEFAULT_CODES = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);

/**
 * Snapshot produced each step by {@link WebInputController.step}.
 * @public
 */
export interface WebInputFrameSnapshot<TAction extends string = string> {
  readonly moveX: number;
  readonly moveY: number;
  readonly held: Readonly<Record<string, boolean>>;
  readonly justPressed: Readonly<Record<string, boolean>>;
  readonly justReleased: Readonly<Record<string, boolean>>;
  readonly isBuffered: (action: TAction) => boolean;
}

/**
 * Options configuring {@link WebInputController}.
 * @public
 */
export interface WebInputControllerOptions {
  readonly bindings?: Readonly<Record<string, readonly string[]>>;
  readonly preventDefaultCodes?: readonly string[];
  readonly touchState?: TouchInputState;
  readonly bufferWindowSeconds?: number;
  readonly gamepadDeadzone?: number;
  readonly target?: {
    addEventListener(type: string, listener: (evt: unknown) => void): void;
    removeEventListener(type: string, listener: (evt: unknown) => void): void;
  };
}

/**
 * Unified Web DOM input controller fusing keyboard, gamepad, and {@link TouchInputState}
 * with deterministic edge detection (`held`, `justPressed`, `justReleased`, buffering).
 * @public
 */
export class WebInputController<TAction extends string = string> {
  private readonly bindings: Readonly<Record<string, readonly string[]>>;
  private readonly preventCodes: ReadonlySet<string>;
  private readonly touchState: TouchInputState;
  private readonly edges: InputEdgeTracker<TAction>;
  private readonly deadzone: number;
  private readonly activeKeys = new Set<string>();
  private cleanupListeners: (() => void) | null = null;

  constructor(options: WebInputControllerOptions = {}) {
    this.bindings = options.bindings ?? DEFAULT_WEB_KEY_BINDINGS;
    this.preventCodes = options.preventDefaultCodes
      ? new Set(options.preventDefaultCodes)
      : DEFAULT_PREVENT_DEFAULT_CODES;
    this.touchState = options.touchState ?? new TouchInputState();
    this.edges = new InputEdgeTracker<TAction>(options.bufferWindowSeconds ?? 0.14);
    this.deadzone = options.gamepadDeadzone ?? 0.2;

    if (options.target) {
      this.attach(options.target);
    }
  }

  public getTouchState(): TouchInputState {
    return this.touchState;
  }

  public attach(
    target: WebInputControllerOptions["target"] =
      typeof window !== "undefined" ? (window as unknown as WebInputControllerOptions["target"]) : undefined
  ): () => void {
    this.detach();
    if (!target || typeof target.addEventListener !== "function") {
      return () => {};
    }

    const onKeyDown = (evt: unknown) => {
      const e = evt as { code?: string; preventDefault?: () => void };
      if (!e?.code) return;
      if (this.preventCodes.has(e.code)) {
        e.preventDefault?.();
      }
      this.activeKeys.add(e.code);
    };
    const onKeyUp = (evt: unknown) => {
      const e = evt as { code?: string };
      if (!e?.code) return;
      this.activeKeys.delete(e.code);
    };
    const onBlur = () => {
      this.activeKeys.clear();
    };

    target.addEventListener("keydown", onKeyDown);
    target.addEventListener("keyup", onKeyUp);
    target.addEventListener("blur", onBlur);

    const detach = () => {
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("blur", onBlur);
      if (this.cleanupListeners === detach) {
        this.cleanupListeners = null;
      }
    };
    this.cleanupListeners = detach;
    return detach;
  }

  public detach(): void {
    this.cleanupListeners?.();
    this.cleanupListeners = null;
  }

  public setKeyPressed(code: string, pressed: boolean): void {
    if (pressed) {
      this.activeKeys.add(code);
    } else {
      this.activeKeys.delete(code);
    }
  }

  public step(deltaTime = 1 / 60): WebInputFrameSnapshot<TAction> {
    const heldMap: Record<string, boolean> = {};
    for (const [action, codes] of Object.entries(this.bindings)) {
      let pressed = this.touchState.getButton(action);
      if (!pressed) {
        for (let i = 0; i < codes.length; i++) {
          if (this.activeKeys.has(codes[i])) {
            pressed = true;
            break;
          }
        }
      }
      heldMap[action] = pressed;
    }

    let moveX = (heldMap.moveRight ? 1 : 0) - (heldMap.moveLeft ? 1 : 0);
    let moveY = (heldMap.moveDown ? 1 : 0) - (heldMap.moveUp ? 1 : 0);

    if (Math.abs(this.touchState.moveX) > 0.05) moveX = this.touchState.moveX;
    if (Math.abs(this.touchState.moveY) > 0.05) moveY = this.touchState.moveY;

    // Poll standard Web Gamepad API if available
    if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        const ay = pad.axes[1] ?? 0;
        if (Math.abs(ax) > this.deadzone) moveX = ax;
        if (Math.abs(ay) > this.deadzone) moveY = ay;
        if (pad.buttons[0]?.pressed) heldMap.attack = true;
        if (pad.buttons[1]?.pressed) heldMap.jump = true;
        if (pad.buttons[2]?.pressed) heldMap.heavy = true;
        if (pad.buttons[3]?.pressed) heldMap.special = true;
      }
    }

    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    this.edges.step(heldMap as Partial<Record<TAction, boolean>>, deltaTime);

    const justPressed: Record<string, boolean> = {};
    const justReleased: Record<string, boolean> = {};
    for (const action of Object.keys(heldMap)) {
      justPressed[action] = this.edges.wasJustPressed(action as TAction);
      justReleased[action] = this.edges.wasJustReleased(action as TAction);
    }

    return {
      moveX,
      moveY,
      held: heldMap,
      justPressed,
      justReleased,
      isBuffered: (action: TAction) => this.edges.isBuffered(action),
    };
  }

  public applyToGame<TState, TInput extends object>(
    game: BaseGame<TState, TInput, any, any, any>,
    deltaTime = 1 / 60
  ): WebInputFrameSnapshot<TAction> {
    const snap = this.step(deltaTime);
    game.setInputState(snap.held as Partial<TInput>);
    return snap;
  }

  public dispose(): void {
    this.detach();
    this.activeKeys.clear();
    this.edges.reset();
  }
}
