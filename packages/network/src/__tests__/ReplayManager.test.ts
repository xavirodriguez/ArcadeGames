import type { Entity } from "@arcadekernel/core";
import type { InputFrame, ReplayData, ReplayFrame } from "../NetTypes";
import { IReplayableGame, ReplayManager } from "../ReplayManager";

// ---------------------------------------------------------------------------
// Type-level compile assertions (no ts-expect-error). If either conditional
// resolves to `false`, `Expect<false>` fails to compile and the suite errors.
// ---------------------------------------------------------------------------
type Expect<T extends true> = T;
type IsAssignable<Source, Target> = [Source] extends [Target] ? true : false;

const FRAME_DELTA = 1 / 60;

function makeFrame(tick: number, action = "thrust"): InputFrame {
  return {
    tick,
    timestamp: 0,
    actions: [action],
    axes: { moveX: 1 }
  };
}

function makeReplay(frames: ReplayFrame[]): ReplayData {
  return {
    version: 1,
    roomId: "room_replay_test",
    startTick: 0,
    endTick: Math.max(frames.length - 1, 0),
    frames
  };
}

interface ApplyCall {
  entity: Entity;
  inputFrame: InputFrame;
}

interface StepCall {
  deltaTime: number;
  isReconciliation: boolean;
}

/**
 * Mock game implementing the full {@link IReplayableGame} contract with an
 * explicit session → entity registry. Every `applyInputToEntity` and
 * `runSimulationStep` invocation is recorded for assertions.
 */
class MockReplayableGame implements IReplayableGame {
  public readonly sessions: Map<string, Entity>;
  public readonly applyCalls: ApplyCall[] = [];
  public readonly stepCalls: StepCall[] = [];

  constructor(sessions: Map<string, Entity>) {
    this.sessions = sessions;
  }

  public findEntityBySessionId(sessionId: string): Entity | undefined {
    return this.sessions.get(sessionId);
  }

  public applyInputToEntity(entity: Entity, inputFrame: InputFrame): void {
    this.applyCalls.push({ entity, inputFrame });
  }

  public runSimulationStep(deltaTime: number, isReconciliation: boolean): void {
    this.stepCalls.push({ deltaTime, isReconciliation });
  }
}

// The mock must satisfy the complete IReplayableGame contract at compile time.
type _MockSatisfiesContract = Expect<IsAssignable<MockReplayableGame, IReplayableGame>>;

describe("ReplayManager", () => {
  it("applies each session's frames to its own entity", () => {
    const game = new MockReplayableGame(
      new Map<string, Entity>([
        ["p1", 1],
        ["p2", 7]
      ])
    );
    const p1Frame = makeFrame(0, "thrust");
    const p2Frame = makeFrame(0, "shoot");
    const frame: ReplayFrame = {
      tick: 0,
      inputs: { p1: [p1Frame], p2: [p2Frame] },
      events: []
    };

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay([frame]));
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toEqual([
      { entity: 1, inputFrame: p1Frame },
      { entity: 7, inputFrame: p2Frame }
    ]);
  });

  it("skips sessions whose entity no longer exists and still processes the rest", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p2", 7]]));
    const p1Frame = makeFrame(0, "thrust");
    const p2Frame = makeFrame(0, "shoot");
    const frame: ReplayFrame = {
      tick: 0,
      inputs: { p1: [p1Frame], p2: [p2Frame] },
      events: []
    };

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay([frame]));
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toEqual([{ entity: 7, inputFrame: p2Frame }]);
    expect(game.applyCalls.some(call => call.inputFrame === p1Frame)).toBe(false);
    // The simulation step still advances despite the missing session.
    expect(game.stepCalls).toEqual([{ deltaTime: FRAME_DELTA, isReconciliation: false }]);
  });

  it("applies multiple frames per session per tick in recorded order", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 3]]));
    const first = makeFrame(0, "thrust");
    const second = makeFrame(0, "shoot");
    const frame: ReplayFrame = { tick: 0, inputs: { p1: [first, second] }, events: [] };

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay([frame]));
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls.map(call => call.inputFrame)).toEqual([first, second]);
    expect(game.applyCalls.every(call => call.entity === 3)).toBe(true);
  });

  it("stops playback after the last frame is consumed", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 1]]));
    const frame0: ReplayFrame = { tick: 0, inputs: { p1: [makeFrame(0)] }, events: [] };
    const frame1: ReplayFrame = { tick: 1, inputs: { p1: [makeFrame(1)] }, events: [] };

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay([frame0, frame1]));
    manager.update(game, FRAME_DELTA); // consumes frame0
    manager.update(game, FRAME_DELTA); // consumes frame1 (replay now exhausted)

    expect(game.applyCalls).toHaveLength(2);
    expect(game.stepCalls).toHaveLength(2);

    // Next update detects exhaustion: playback stops, nothing is applied.
    manager.update(game, FRAME_DELTA);
    // Subsequent updates are no-ops.
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toHaveLength(2);
    expect(game.stepCalls).toHaveLength(2);
  });

  it("stop() mid-replay halts everything", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 1]]));
    const frames: ReplayFrame[] = [0, 1, 2].map(tick => ({
      tick,
      inputs: { p1: [makeFrame(tick)] },
      events: []
    }));

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay(frames));
    manager.update(game, FRAME_DELTA); // consumes frame0
    manager.stop();
    manager.update(game, FRAME_DELTA);
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toHaveLength(1);
    expect(game.stepCalls).toHaveLength(1);
  });

  it("update() before loadReplay() is a no-op", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 1]]));
    const frame: ReplayFrame = { tick: 0, inputs: { p1: [makeFrame(0)] }, events: [] };

    const manager = new ReplayManager();
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toHaveLength(0);
    expect(game.stepCalls).toHaveLength(0);

    // Loading still works afterwards.
    manager.loadReplay(makeReplay([frame]));
    manager.update(game, FRAME_DELTA);
    expect(game.applyCalls).toHaveLength(1);
  });

  it("loadReplay() resets state so the same data can be replayed twice", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 1]]));
    const frame: ReplayFrame = { tick: 0, inputs: { p1: [makeFrame(0)] }, events: [] };
    const replay = makeReplay([frame]);

    const manager = new ReplayManager();
    manager.loadReplay(replay);
    manager.update(game, FRAME_DELTA); // consumes the only frame
    manager.update(game, FRAME_DELTA); // exhaustion stop

    expect(game.applyCalls).toHaveLength(1);

    // Reloading the same data restarts playback from frame 0.
    manager.loadReplay(replay);
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toHaveLength(2);
    // The exhaustion update between the two replays early-returns without a
    // simulation step, so only the two consuming updates stepped.
    expect(game.stepCalls).toHaveLength(2);
  });

  it("treats entity 0 as a valid entity (regression guard against truthiness bugs)", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 0]]));
    const frame0 = makeFrame(0);
    const frame: ReplayFrame = { tick: 0, inputs: { p1: [frame0] }, events: [] };

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay([frame]));
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toEqual([{ entity: 0, inputFrame: frame0 }]);
    expect(game.stepCalls).toEqual([{ deltaTime: FRAME_DELTA, isReconciliation: false }]);
  });

  it("advances the simulation exactly once per consumed frame with (deltaTime, false)", () => {
    const game = new MockReplayableGame(new Map<string, Entity>([["p1", 2]]));
    const frames: ReplayFrame[] = [0, 1, 2].map(tick => ({
      tick,
      inputs: { p1: [makeFrame(tick, "thrust"), makeFrame(tick, "shoot")] },
      events: []
    }));

    const manager = new ReplayManager();
    manager.loadReplay(makeReplay(frames));
    manager.update(game, FRAME_DELTA);
    manager.update(game, 0.5); // non-standard delta must be forwarded verbatim
    manager.update(game, FRAME_DELTA);

    expect(game.applyCalls).toHaveLength(6); // 3 frames × 2 inputs
    expect(game.stepCalls).toEqual([
      { deltaTime: FRAME_DELTA, isReconciliation: false },
      { deltaTime: 0.5, isReconciliation: false },
      { deltaTime: FRAME_DELTA, isReconciliation: false }
    ]);
  });
});