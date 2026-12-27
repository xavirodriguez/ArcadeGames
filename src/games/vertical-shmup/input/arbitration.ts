/**
 * ST-099A — vertical-shmup touch input arbitration (ADR-010 Unified Input Contract).
 *
 * Pure, deterministic functions over `TouchInputState`. No React Native, no
 * world access, no clocks (`Math.random`/`Date.now`/`performance.now` are
 * forbidden here): the same touch state + previous resolved frame always
 * produce the same resolved frame, so resolved frames are sampled once per
 * simulation tick and are safe to record (feeds ADR-012 / ST-098A).
 *
 * Gesture priority (design/vertical-slice-v1.md §6): **bomb > focus > drag**.
 * - drag anywhere = move (normalized axes in [-1, 1])
 * - second finger / focus button = sustained focus
 * - dedicated bomb button bottom-right: while held, movement is locked to the
 *   drag anchor (axes zeroed) until release
 * - pause button top-right
 *
 * Dead zone (DEAD_ZONE_PX) prevents systematic accidental bombs (SLICE-09):
 * a press landing in the slop ring *around* the bomb button (outside the core
 * hit rect but within DEAD_ZONE_PX of it — the button's hitSlop region) never
 * detonates, and a press on the button that turns into a drag (> DEAD_ZONE_PX
 * of movement) is reclassified as movement, not a bomb.
 */
import { TouchInputState } from "@arcadekernel/core";

/**
 * Resolved per-tick touch state consumed by `ShmupInputSystem`.
 *
 * STABLE SHAPE: ST-098A (ADR-012 recording) snapshots this verbatim — extend
 * only with an explicit story reference.
 */
export interface ResolvedTouch {
  /** Normalized move axis x in [-1, 1]; 0 while movement is locked by a bomb. */
  moveX: number;
  /** Normalized move axis y in [-1, 1]; 0 while movement is locked by a bomb. */
  moveY: number;
  /** Sustained focus (second finger / focus button). */
  focus: boolean;
  /** Bomb button held (priority over drag; locks movement). */
  bomb: boolean;
  /** Pause button (top-right). */
  pause: boolean;
}

/**
 * Per-tick resolved input frame — the only touch shape systems see
 * (ADR-010 layer 2/3 seam). `bombPressed` is the rising edge of `bomb`
 * (true exactly on the tick the bomb goes down) so one-shot consumers
 * (ShmupBombSystem, ST-098A recording) never double-fire.
 */
export interface ResolvedInputFrame extends ResolvedTouch {
  /** Simulation tick this frame was resolved at (tick-quantized sampling). */
  tick: number;
  /** Rising edge of `bomb` within this frame. */
  bombPressed: boolean;
}

/** World resource key holding the latest resolved input frame. */
export const RESOLVED_INPUT_FRAME_RESOURCE = "ShmupResolvedInputFrame";
/** World resource key enabling/disabling shmup haptics (settings toggle, ST-103A). Default true. */
export const SHMUP_HAPTICS_ENABLED_RESOURCE = "ShmupHapticsEnabled";
/** World resource key for auto-fire (ST-102A settings). Default true (slice §6: "Disparar: Auto"). */
export const SHMUP_AUTO_FIRE_RESOURCE = "ShmupAutoFire";

/** Dead zone in px around/over the bomb button (accidental-bomb guard). */
export const DEAD_ZONE_PX = 10;
/** Bomb button hit-rect size in px (matches TouchActionButton default size 56). */
export const BOMB_BUTTON_SIZE_PX = 56;
/** Bomb button inset from the bottom-right screen corner in px (matches screen padding 24). */
export const BOMB_BUTTON_INSET_PX = 24;
/** Pause button hit-rect size in px. */
export const PAUSE_BUTTON_SIZE_PX = 40;
/** Pause button inset from the top-right screen corner in px. */
export const PAUSE_BUTTON_INSET_PX = 16;
/**
 * Drag-anywhere scale: this many px of drag displacement map to a full
 * (magnitude 1) move axis. Used to measure drag distance in px for the dead
 * zone from the normalized axes the drag zone writes.
 */
export const DRAG_FULL_SCALE_PX = 60;
/** Axis quantization grid; keeps resolved frames bit-stable across ticks. */
export const AXIS_QUANTUM = 1 / 1024;

/** Touch button names that make the touch source "active" for coexistence. */
export const TOUCH_SOURCE_BUTTONS: readonly string[] = ["shoot", "fire", "focus", "bomb", "pause"];

/** Reference geometry (screen px) for button hit rects. */
export interface ArbitrationScreen {
  width: number;
  height: number;
}

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Bottom-right bomb button hit rect. */
export function bombButtonRect(screen: ArbitrationScreen): Rect {
  return {
    minX: screen.width - BOMB_BUTTON_INSET_PX - BOMB_BUTTON_SIZE_PX,
    minY: screen.height - BOMB_BUTTON_INSET_PX - BOMB_BUTTON_SIZE_PX,
    maxX: screen.width - BOMB_BUTTON_INSET_PX,
    maxY: screen.height - BOMB_BUTTON_INSET_PX,
  };
}

/** Top-right pause button hit rect. */
export function pauseButtonRect(screen: ArbitrationScreen): Rect {
  return {
    minX: screen.width - PAUSE_BUTTON_INSET_PX - PAUSE_BUTTON_SIZE_PX,
    minY: PAUSE_BUTTON_INSET_PX,
    maxX: screen.width - PAUSE_BUTTON_INSET_PX,
    maxY: PAUSE_BUTTON_INSET_PX + PAUSE_BUTTON_SIZE_PX,
  };
}

export function expandRect(rect: Rect, px: number): Rect {
  return {
    minX: rect.minX - px,
    minY: rect.minY - px,
    maxX: rect.maxX + px,
    maxY: rect.maxY + px,
  };
}

export function isInsideRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.minX && x <= rect.maxX && y >= rect.minY && y <= rect.maxY;
}

/** Clamps to [-1, 1] and snaps to the AXIS_QUANTUM grid (normalized -0 → 0). */
export function quantizeAxis(value: number): number {
  const clamped = Math.max(-1, Math.min(1, value));
  const quantized = Math.round(clamped / AXIS_QUANTUM) * AXIS_QUANTUM;
  return quantized === 0 ? 0 : quantized;
}

/**
 * Quantizes a raw 2D axis pair to the stable grid, clamps to [-1, 1] and
 * normalizes the magnitude to at most 1 (diagonals stay on the unit circle).
 */
export function quantizeAxes(x: number, y: number): { x: number; y: number } {
  let qx = quantizeAxis(x);
  let qy = quantizeAxis(y);
  const magnitude = Math.sqrt(qx * qx + qy * qy);
  if (magnitude > 1) {
    // Normalize without requantizing so a full diagonal stays at magnitude
    // exactly 1 (speed contracts assert hypot(vx, vy) === PLAYER_SPEED).
    qx /= magnitude;
    qy /= magnitude;
  }
  return { x: qx, y: qy };
}

/** Fresh zeroed resolved touch frame (never shared/mutated). */
export function createInitialResolvedTouch(): ResolvedTouch {
  return { moveX: 0, moveY: 0, focus: false, bomb: false, pause: false };
}

/**
 * True while the touch source currently contributes input (a finger is down or
 * any touch button is held). Used for ADR-010 coexistence: while touch is
 * active it wins per field over keyboard/gamepad.
 */
export function touchSourceActive(touch: TouchInputState): boolean {
  if (touch.pointer.active || touch.paddle.active) return true;
  if (touch.moveX !== 0 || touch.moveY !== 0 || touch.aimX !== 0 || touch.aimY !== 0) return true;
  return TOUCH_SOURCE_BUTTONS.some((name) => touch.getButton(name));
}

/**
 * Core arbitration step: resolves one tick of touch state into a
 * {@link ResolvedTouch}. Pure — never mutates `touch` or `prev`, always
 * returns a fresh object.
 *
 * @param touch  live mutable touch state (written directly by the gesture
 *               components — zero `setState`, AGENTS.md §6)
 * @param prev   previous tick's resolved frame (sticky bomb lock, edges)
 * @param screen reference geometry for button hit rects; when omitted, hit
 *               rect checks are skipped and button flags are honored as-is
 */
export function arbitrateTouch(
  touch: TouchInputState,
  prev: ResolvedTouch,
  screen?: ArbitrationScreen
): ResolvedTouch {
  const axes = quantizeAxes(touch.moveX, touch.moveY);
  const rawBomb = touch.getButton("bomb");

  const pointerOnBomb =
    screen !== undefined &&
    touch.pointer.active &&
    isInsideRect(touch.pointer.x, touch.pointer.y, bombButtonRect(screen));
  const pointerNearBomb =
    screen !== undefined &&
    touch.pointer.active &&
    isInsideRect(touch.pointer.x, touch.pointer.y, expandRect(bombButtonRect(screen), DEAD_ZONE_PX));

  // Drag distance in px, derived from the normalized drag axes.
  const dragPx = Math.sqrt(axes.x * axes.x + axes.y * axes.y) * DRAG_FULL_SCALE_PX;

  // Dead zone: a press that travels > DEAD_ZONE_PX across the bomb button is a
  // movement drag, not a bomb; a press in the slop ring around the button
  // (near, but outside the core hit rect) is a hitSlop graze, not a bomb.
  const dragThroughBomb = pointerNearBomb && dragPx > DEAD_ZONE_PX;
  const slopGraze = rawBomb && pointerNearBomb && !pointerOnBomb;

  // Sticky lock: once a bomb is held, keep it held while the finger is still
  // down on the button, even if the gesture handler drops the flag for a tick
  // (Tap/Pan arbitration race). `prev` makes the lock explicit.
  const bombHeld = rawBomb || (prev.bomb && pointerOnBomb);
  const bomb = bombHeld && !dragThroughBomb && !slopGraze;

  // Priority bomb > focus > drag: while the bomb is held, movement is locked
  // to the drag anchor (axes zeroed) until release; on release the live drag
  // axes resume (the lock only ever zeroed the output, never the source).
  return {
    moveX: bomb ? 0 : axes.x,
    moveY: bomb ? 0 : axes.y,
    focus: touch.getButton("focus"),
    bomb,
    pause: touch.getButton("pause"),
  };
}

/**
 * Produces the per-tick resolved input frame consumed by `ShmupInputSystem`
 * (and later recorded per tick by ST-098A / ADR-012). Shape is stable — see
 * {@link ResolvedInputFrame}.
 */
export function resolveInputFrame(
  touch: TouchInputState,
  prev: ResolvedTouch,
  tick: number,
  screen?: ArbitrationScreen
): ResolvedInputFrame {
  const resolved = arbitrateTouch(touch, prev, screen);
  return {
    tick,
    moveX: resolved.moveX,
    moveY: resolved.moveY,
    focus: resolved.focus,
    bomb: resolved.bomb,
    bombPressed: resolved.bomb && !prev.bomb,
    pause: resolved.pause,
  };
}

/**
 * ADR-010 coexistence merge, low → high priority: while a higher-priority
 * source is active it wins the move field; button fields use explicit
 * `undefined` = "not provided" so an inactive source never overrides.
 *
 * Pure selection — no requantization here: the touch frame is already
 * quantized by {@link arbitrateTouch}, and the keyboard/gamepad path must
 * stay bit-exact (re-feeding a stored normalized diagonal through the
 * quantizer would drift it off the unit circle).
 */
export function mergeAxes(
  primary: { moveX: number; moveY: number; active: boolean },
  fallback: { moveX: number; moveY: number; active: boolean }
): { moveX: number; moveY: number } {
  const source = primary.active ? primary : fallback;
  return { moveX: source.moveX, moveY: source.moveY };
}

/** Last-write-wins per button field: `primary` wins unless it is `undefined`. */
export function mergeButton(primary: boolean | undefined, fallback: boolean): boolean {
  return primary !== undefined ? primary : fallback;
}
