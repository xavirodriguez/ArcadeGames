import { TouchInputState, hasInputAction } from "@arcadekernel/core";
import { VerticalShmupGame } from "../VerticalShmupGame";
import type { PlayerBulletPool } from "../EntityPool";
import {
  DEAD_ZONE_PX,
  DRAG_FULL_SCALE_PX,
  RESOLVED_INPUT_FRAME_RESOURCE,
  SHMUP_AUTO_FIRE_RESOURCE,
  SHMUP_HAPTICS_ENABLED_RESOURCE,
  arbitrateTouch,
  bombButtonRect,
  createInitialResolvedTouch,
  expandRect,
  isInsideRect,
  mergeAxes,
  mergeButton,
  quantizeAxis,
  quantizeAxes,
  resolveInputFrame,
  touchSourceActive,
  type ArbitrationScreen,
  type ResolvedInputFrame,
  type ResolvedTouch,
} from "../input/arbitration";

/**
 * ST-099A — vertical-shmup touch input arbitration tests.
 *
 * AC-04 note: the gesture path is zero-setState by construction — control
 * components write `TouchInputState` directly and `ShmupInputSystem` polls it
 * as a world resource; arbitration is a pure module with no React import. A
 * React render-counter harness is therefore not feasible in the node test
 * env; instead we assert purity directly (fresh output objects, input state
 * never mutated, deterministic 120 Hz stream, no world involved).
 */

const SCREEN: ArbitrationScreen = { width: 720, height: 1280 };
// bombButtonRect(SCREEN) = { minX: 640, minY: 1200, maxX: 696, maxY: 1256 }
const BOMB_CENTER = { x: 668, y: 1228 };
// inside the DEAD_ZONE_PX-expanded rect but outside the core hit rect (slop ring)
const BOMB_SLOP = { x: 635, y: 1228 };
const DRAG_SPOT = { x: 100, y: 600 };

function step(touch: TouchInputState, prev: ResolvedTouch, tick: number): ResolvedInputFrame {
  return resolveInputFrame(touch, prev, tick, SCREEN);
}

describe("ST-099A arbitration — pure functions over TouchInputState (AC-02)", () => {
  it("bomb button has priority over drag: movement locks while held and resumes from the drag anchor after release, with exactly one bomb edge", () => {
    const touch = new TouchInputState();
    touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
    touch.setMoveAxis(0.6, 0);

    let prev = createInitialResolvedTouch();
    const frames: ResolvedInputFrame[] = [];
    const run = (ticks: number): void => {
      for (let t = 0; t < ticks; t += 1) {
        const frame = step(touch, prev, frames.length);
        frames.push(frame);
        prev = frame;
      }
    };

    run(3); // drag only
    touch.setButton("bomb", true); // second finger presses the bomb button
    run(5); // bomb held
    touch.setButton("bomb", false); // release
    run(2); // drag resumes

    const dragX = quantizeAxis(0.6);
    // drag only: movement flows, no bomb
    for (const f of frames.slice(0, 3)) {
      expect(f.bomb).toBe(false);
      expect(f.bombPressed).toBe(false);
      expect(f.moveX).toBe(dragX);
      expect(f.moveY).toBe(0);
    }
    // bomb held: priority over drag — movement locked to anchor (axes zeroed)
    for (const f of frames.slice(3, 8)) {
      expect(f.bomb).toBe(true);
      expect(f.moveX).toBe(0);
      expect(f.moveY).toBe(0);
    }
    // exactly one rising edge across the whole gesture stream
    expect(frames.filter((f) => f.bombPressed).length).toBe(1);
    expect(frames[3].bombPressed).toBe(true);
    // after release: movement resumes from the drag anchor
    for (const f of frames.slice(8)) {
      expect(f.bomb).toBe(false);
      expect(f.bombPressed).toBe(false);
      expect(f.moveX).toBe(dragX);
    }
  });

  it("dead zone: a genuine tap on the bomb button fires; a sub-dead-zone press in the slop ring around the button does not", () => {
    // genuine tap: pointer inside the core hit rect, no drag displacement
    const tap = new TouchInputState();
    tap.setPointer(BOMB_CENTER.x, BOMB_CENTER.y, true);
    tap.setButton("bomb", true);
    const tapFrame = arbitrateTouch(tap, createInitialResolvedTouch(), SCREEN);
    expect(tapFrame.bomb).toBe(true);
    expect(tapFrame.moveX).toBe(0);

    // slop graze: pointer within DEAD_ZONE_PX of the button but outside the
    // core rect (the button's hitSlop region) — small drag, near the button
    const graze = new TouchInputState();
    graze.setPointer(BOMB_SLOP.x, BOMB_SLOP.y, true);
    graze.setButton("bomb", true);
    graze.setMoveAxis(0.1, 0); // sub-dead-zone drag (0.1 * 60px = 6px < DEAD_ZONE_PX)
    const grazeFrame = arbitrateTouch(graze, createInitialResolvedTouch(), SCREEN);
    expect(grazeFrame.bomb).toBe(false);
    expect(grazeFrame.moveX).toBe(quantizeAxis(0.1)); // movement flows instead
  });

  it("dead zone: a drag that travels beyond DEAD_ZONE_PX across the bomb button is reclassified as movement (no accidental bomb)", () => {
    const rect = bombButtonRect(SCREEN);
    expect(isInsideRect(BOMB_CENTER.x, BOMB_CENTER.y, rect)).toBe(true);
    expect(isInsideRect(BOMB_SLOP.x, BOMB_SLOP.y, rect)).toBe(false);
    expect(isInsideRect(BOMB_SLOP.x, BOMB_SLOP.y, expandRect(rect, DEAD_ZONE_PX))).toBe(true);

    const touch = new TouchInputState();
    touch.setPointer(BOMB_CENTER.x, BOMB_CENTER.y, true);
    touch.setButton("bomb", true);
    // 0.5 axis * DRAG_FULL_SCALE_PX = 30px > DEAD_ZONE_PX → drag through the button
    touch.setMoveAxis(0.5, 0);
    expect(0.5 * DRAG_FULL_SCALE_PX).toBeGreaterThan(DEAD_ZONE_PX);
    const frame = arbitrateTouch(touch, createInitialResolvedTouch(), SCREEN);
    expect(frame.bomb).toBe(false);
    expect(frame.moveX).toBe(quantizeAxis(0.5));

    // sub-dead-zone jitter while pressed on the button stays a bomb (tap)
    const jitter = new TouchInputState();
    jitter.setPointer(BOMB_CENTER.x, BOMB_CENTER.y, true);
    jitter.setButton("bomb", true);
    jitter.setMoveAxis(0.1, 0); // 6px < DEAD_ZONE_PX
    const jitterFrame = arbitrateTouch(jitter, createInitialResolvedTouch(), SCREEN);
    expect(jitterFrame.bomb).toBe(true);
    expect(jitterFrame.moveX).toBe(0); // movement locked while bomb held
  });

  it("focus (second finger) and pause (top-right) pass through the resolved frame", () => {
    const touch = new TouchInputState();
    touch.setButton("focus", true);
    touch.setButton("pause", true);
    const frame = arbitrateTouch(touch, createInitialResolvedTouch(), SCREEN);
    expect(frame.focus).toBe(true);
    expect(frame.pause).toBe(true);
    expect(frame.bomb).toBe(false);
  });

  it("quantizeAxes clamps, normalizes diagonals and snaps to the stable grid", () => {
    expect(quantizeAxes(2, 0)).toEqual({ x: 1, y: 0 });
    expect(quantizeAxes(-3, 0)).toEqual({ x: -1, y: 0 });
    const diag = quantizeAxes(1, 1);
    expect(Math.hypot(diag.x, diag.y)).toBeLessThanOrEqual(1 + 1e-9);
    expect(diag.x).toBeGreaterThan(0.7);
    expect(quantizeAxes(0.0001, 0)).toEqual({ x: 0, y: 0 });
    // deterministic
    expect(quantizeAxes(0.6, -0.2)).toEqual(quantizeAxes(0.6, -0.2));
  });

  it("resolved frame shape is stable for ST-098A recording (tick + bombPressed edge)", () => {
    const touch = new TouchInputState();
    touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
    touch.setMoveAxis(0.6, 0);
    let prev = createInitialResolvedTouch();
    const frames: ResolvedInputFrame[] = [];
    for (let t = 0; t < 2; t += 1) {
      const f = step(touch, prev, t);
      frames.push(f);
      prev = f;
    }
    touch.setButton("bomb", true);
    frames.push(step(touch, prev, 2));
    touch.setButton("bomb", true); // still held
    frames.push(step(touch, frames[2], 3));

    for (const f of frames) {
      expect(Object.keys(f).sort()).toEqual(["bomb", "bombPressed", "focus", "moveX", "moveY", "pause", "tick"]);
    }
    expect(frames.map((f) => [f.tick, f.bomb, f.bombPressed, f.moveX])).toEqual([
      [0, false, false, quantizeAxis(0.6)],
      [1, false, false, quantizeAxis(0.6)],
      [2, true, true, 0],
      [3, true, false, 0],
    ]);
  });
});

describe("ST-099A — AC-04 zero-setState / determinism (pure 120 Hz stream)", () => {
  it("120 Hz gesture stream: deterministic output, fresh frame objects, input state never mutated, no world access", () => {
    const buildStream = (): TouchInputState[] => {
      const samples: TouchInputState[] = [];
      for (let i = 0; i < 240; i += 1) {
        const t = new TouchInputState();
        const phase = i % 4;
        if (phase === 1) {
          t.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
          t.setMoveAxis(0.7, -0.2);
        } else if (phase === 2) {
          t.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
          t.setMoveAxis(-0.4, 0.5);
          t.setButton("focus", true);
        } else if (phase === 3) {
          t.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
          t.setMoveAxis(0, 0);
        }
        samples.push(t);
      }
      return samples;
    };

    const runStream = (samples: TouchInputState[]): ResolvedInputFrame[] => {
      let prev = createInitialResolvedTouch();
      return samples.map((t, i) => {
        const f = resolveInputFrame(t, prev, i, SCREEN);
        prev = f;
        return f;
      });
    };

    const first = runStream(buildStream());
    const second = runStream(buildStream());
    expect(second).toEqual(first); // bit-identical across runs

    // fresh object every call, prev never mutated/reused as output
    const touch = new TouchInputState();
    touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
    touch.setMoveAxis(0.3, 0.3);
    const before = JSON.stringify({ ...touch, buttons: { ...touch.buttons }, pointer: { ...touch.pointer } });
    let prev = createInitialResolvedTouch();
    const out: ResolvedTouch[] = [];
    for (let i = 0; i < 120; i += 1) {
      const f = arbitrateTouch(touch, prev, SCREEN);
      out.push(f);
      expect(f).not.toBe(prev);
      prev = f;
    }
    expect(out.every((f) => f.moveX === out[0].moveX && f.moveY === out[0].moveY)).toBe(true);
    const after = JSON.stringify({ ...touch, buttons: { ...touch.buttons }, pointer: { ...touch.pointer } });
    expect(after).toBe(before); // arbitration never mutates the touch state
  });
});

describe("ST-099A — AC-03 coexistence merge helpers (ADR-010 last-write-wins)", () => {
  it("touch wins the move field while active; keyboard/gamepad fallback otherwise; buttons merge per field", () => {
    const touch = { moveX: 0.8, moveY: 0, active: true };
    const kb = { moveX: -0.5, moveY: 0, active: true };
    expect(mergeAxes(touch, kb)).toEqual({ moveX: 0.8, moveY: 0 });
    expect(mergeAxes({ ...touch, active: false }, kb)).toEqual({ moveX: -0.5, moveY: 0 });
    expect(mergeButton(true, false)).toBe(true);
    expect(mergeButton(false, true)).toBe(false);
    expect(mergeButton(undefined, true)).toBe(true);
    expect(mergeButton(undefined, false)).toBe(false);

    const t = new TouchInputState();
    expect(touchSourceActive(t)).toBe(false);
    t.setMoveAxis(0.1, 0);
    expect(touchSourceActive(t)).toBe(true);
    const t2 = new TouchInputState();
    t2.setPointer(10, 10, true);
    expect(touchSourceActive(t2)).toBe(true);
    const t3 = new TouchInputState();
    t3.setButton("bomb", true);
    expect(touchSourceActive(t3)).toBe(true);
  });
});

describe("ST-099A — integration with headless VerticalShmupGame", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  function requirePlayer(game: VerticalShmupGame): number {
    const player = game.world.query("ShmupPlayer", "Input")[0];
    if (player === undefined) throw new Error("Expected vertical-shmup player");
    return player;
  }

  it("second-touch focus lands in the resolved frame resource and mirrors to ShmupPower on the next tick", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const touch = new TouchInputState();
    world.setResource("TouchInputState", touch);

    touch.setButton("focus", true);
    game.update(1 / 60);

    const frame = world.getResource<ResolvedInputFrame>(RESOLVED_INPUT_FRAME_RESOURCE);
    expect(frame).toBeDefined();
    expect(frame?.focus).toBe(true);
    expect(frame?.tick).toBe(world.tick);
    expect(world.getComponent(player, "ShmupPower")).toMatchObject({ focused: true, hitboxVisible: true });

    touch.setButton("focus", false);
    game.update(1 / 60);
    expect(world.getResource<ResolvedInputFrame>(RESOLVED_INPUT_FRAME_RESOURCE)?.focus).toBe(false);
  });

  it("AC-02: touch bomb reaches Input.actions and detonates exactly once per press; movement locks then resumes", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const touch = new TouchInputState();
    world.setResource("TouchInputState", touch);

    touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
    touch.setMoveAxis(0.5, 0);
    game.update(1 / 60);
    expect(world.getComponent(player, "Input")?.axes.moveX).toBeCloseTo(quantizeAxis(0.5), 6);

    const stockBefore = world.getSingleton("ShmupGameState")?.bombsRemaining ?? 0;
    touch.setButton("bomb", true);
    for (let t = 0; t < 10; t += 1) game.update(1 / 60);

    // exactly one detonation despite the button being held for 10 ticks
    expect(world.getSingleton("ShmupGameState")?.bombsRemaining).toBe(stockBefore - 1);
    // bomb action present while pressed (ShmupBombSystem reads it via hasInputAction)
    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "bomb")).toBe(true);
    // movement locked to the drag anchor while the bomb is held
    expect(world.getComponent(player, "Input")?.axes.moveX).toBe(0);

    touch.setButton("bomb", false);
    for (let t = 0; t < 10; t += 1) game.update(1 / 60);

    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "bomb")).toBe(false);
    // movement resumes from the drag anchor after release
    expect(world.getComponent(player, "Input")?.axes.moveX).toBeCloseTo(quantizeAxis(0.5), 6);
    // still exactly one detonation overall
    expect(world.getSingleton("ShmupGameState")?.bombsRemaining).toBe(stockBefore - 1);
  });

  it("AC-03: keyboard + gamepad(singleton) + touch simultaneously — last-write-wins per field, deterministic across runs", async () => {
    const script = async (): Promise<number[]> => {
      const game = await createGame();
      const world = game.world;
      const player = requirePlayer(game);
      const touch = new TouchInputState();
      world.setResource("TouchInputState", touch);

      // gamepad/keyboard merged singleton source (0.25) + keyboard component path (-0.5)
      const existing = world.getSingleton("InputState");
      if (existing) {
        world.mutateSingleton("InputState", (s) => {
          s.axes = { ...s.axes, moveX: 0.25, moveY: 0 };
        });
      } else {
        const e = world.createEntity();
        world.addComponent(e, { type: "InputState", axes: { moveX: 0.25, moveY: 0 }, buttons: {} });
        world.flush();
      }
      game.setInputState({ moveX: -0.5, moveY: 0 });

      const seen: number[] = [];
      const sample = (): void => {
        seen.push(world.getComponent(player, "Input")?.axes.moveX ?? Number.NaN);
      };

      game.update(1 / 60);
      sample(); // singleton (0.25) wins over keyboard component (-0.5), touch inactive

      touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true);
      touch.setMoveAxis(0.8, 0);
      game.update(1 / 60);
      sample(); // touch wins while active

      touch.setMoveAxis(0, 0);
      touch.setPointer(0, 0, false);
      game.update(1 / 60);
      sample(); // touch released → singleton resumes

      return seen;
    };

    const first = await script();
    const second = await script();
    expect(second).toEqual(first); // deterministic resolved frames
    expect(first[0]).toBeCloseTo(quantizeAxis(0.25), 6);
    expect(first[1]).toBeCloseTo(quantizeAxis(0.8), 6);
    expect(first[2]).toBeCloseTo(quantizeAxis(0.25), 6);
  });

  it("touch pause writes the canonical 'pause' action; setInputState({pause}) keyboard path also works", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const touch = new TouchInputState();
    world.setResource("TouchInputState", touch);

    touch.setButton("pause", true);
    game.update(1 / 60);
    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "pause")).toBe(true);

    touch.setButton("pause", false);
    game.update(1 / 60);
    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "pause")).toBe(false);

    type PauseUpdate = Parameters<VerticalShmupGame["setInputState"]>[0] & { pause?: boolean };
    game.setInputState({ pause: true } as PauseUpdate);
    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "pause")).toBe(true);
    game.setInputState({ pause: false } as PauseUpdate);
    expect(hasInputAction(world.getComponent(player, "Input")?.actions, "pause")).toBe(false);
  });

  it("auto-fire is on by default while touch is active (slice §6 'Disparar: Auto'); ShmupAutoFire resource can disable it", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!pool) throw new Error("Expected PlayerBulletPool");
    const touch = new TouchInputState();
    world.setResource("TouchInputState", touch);
    touch.setPointer(DRAG_SPOT.x, DRAG_SPOT.y, true); // touch source active (mobile play)

    world.mutateComponent(player, "Input", (i) => {
      i.shootCooldownRemaining = 0;
    });
    const spyOn = jest.spyOn(pool, "acquireBullet");
    game.update(1 / 60);
    expect(spyOn).toHaveBeenCalled(); // auto-fire default true while touch active
    spyOn.mockRestore();

    world.setResource(SHMUP_AUTO_FIRE_RESOURCE, false);
    world.mutateComponent(player, "Input", (i) => {
      i.shootCooldownRemaining = 0;
    });
    const spyOff = jest.spyOn(pool, "acquireBullet");
    game.update(1 / 60);
    expect(spyOff).not.toHaveBeenCalled(); // no explicit shoot input → no shots when disabled
    spyOff.mockRestore();

    // without an active touch source and no explicit input, no shots fire
    // (headless cadence/budget contracts stay unchanged)
    world.deleteResource(SHMUP_AUTO_FIRE_RESOURCE);
    touch.setPointer(0, 0, false);
    world.mutateComponent(player, "Input", (i) => {
      i.shootCooldownRemaining = 0;
    });
    const spyIdle = jest.spyOn(pool, "acquireBullet");
    game.update(1 / 60);
    expect(spyIdle).not.toHaveBeenCalled();
    spyIdle.mockRestore();
  });

  it("haptics wiring: graze→light, hit→medium, bomb→heavy, extend→success behind ShmupHapticsEnabled (default true)", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const bus = world.getEventBus();
    if (!bus) throw new Error("Expected event bus");

    const pattern = (): string | undefined => world.getComponent(player, "HapticRequest")?.pattern;

    bus.emit("shmup:graze", { bullet: 1, score: 10 });
    world.flush();
    expect(pattern()).toBe("light");

    bus.emit("combat:hit", { targetEntity: player, amount: 1, remainingHealth: 2 });
    world.flush();
    expect(pattern()).toBe("medium");
    // combat:hit requests a Juice hit-stop that suspends the Input phase for
    // the next tick (see VerticalShmupGameplay.test.ts); clear it so the
    // extend-edge tick below actually runs ShmupInputSystem.
    world.deleteResource("GameplayFreeze");

    bus.emit("shmup:bomb", { bulletsCleared: 0, enemiesHit: 0, bombsRemaining: 2 });
    world.flush();
    expect(pattern()).toBe("heavy");

    // extend success: rising edge of extendsGranted observed on the next tick
    world.mutateSingleton("ShmupGameState", (s) => {
      s.extendsGranted = (s.extendsGranted ?? 0) + 1;
    });
    game.update(1 / 60);
    expect(pattern()).toBe("success");

    // settings toggle off → no further haptic requests
    world.setResource(SHMUP_HAPTICS_ENABLED_RESOURCE, false);
    world.getCommandBuffer().removeComponent(player, "HapticRequest");
    world.flush();
    bus.emit("shmup:graze", { bullet: 2, score: 10 });
    world.flush();
    expect(world.hasComponent(player, "HapticRequest")).toBe(false);
  });
});
