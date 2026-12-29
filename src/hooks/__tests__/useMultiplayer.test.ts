/**
 * Phase 7: multiplayer message/input contracts.
 *
 * This repository has neither `@testing-library/*` nor `react-test-renderer`
 * installed (see `CampaignScreenLifecycle.test.ts` header), so the hook's
 * logic is exercised through the exported pure pieces it composes: the
 * `unknown` boundary guards, the legacy input conversion, and the extracted
 * message-handler factories wired with a fake ack sender. Transport wiring in
 * `useMultiplayer` itself is a thin shell around these.
 */
import { type ServerUpdatePayload } from "@arcadekernel/core";
import { BinaryCompression } from "@arcadekernel/core/multiplayer";
import {
  applyMultiplayerInput,
  buildSyncTickRequest,
  createSyncTickHandler,
  createWorldDeltaBinHandler,
  createWorldDeltaHandler,
  isBinaryWorldDelta,
  isParsedWorldDelta,
  isServerRecordState,
  isServerUpdatePayload,
  isSyncTickMessage,
  isWorldDeltaMessage,
  type DeltaAckSender,
  type MultiplayerInput,
  type MultiplayerServerUpdate,
  type PersistentInputState,
  type SyncTickHandlerRefs,
} from "../useMultiplayer";

// The hook module imports ColyseusTransport at load time; nothing here touches
// the network, so replace it with a no-op class to isolate the unit tests.
jest.mock("@arcadekernel/network-colyseus", () => ({
  ColyseusTransport: class {
    connect = jest.fn();
    disconnect = jest.fn();
    getRoom = jest.fn(() => null);
  },
}));

type Expect<T extends true> = T;
type IsAssignable<Source, Target> = [Source] extends [Target] ? true : false;

// Compile-time contracts relied on by consumers.
type _PartialInputAssignable = Expect<IsAssignable<Partial<MultiplayerInput>, MultiplayerInput>>;
type _PayloadAssignableToUpdate = Expect<IsAssignable<ServerUpdatePayload, MultiplayerServerUpdate>>;
type _DeltaLiteralIsRecord = Expect<
  IsAssignable<{ delta: unknown; tick: number }, MultiplayerServerUpdate>
>;

function freshPersistent(): PersistentInputState {
  return { actions: new Set<string>(), axes: {} };
}

function fakeAckSender(): DeltaAckSender & { send: jest.Mock } {
  return { send: jest.fn() };
}

describe("useMultiplayer boundary guards", () => {
  it("isSyncTickMessage accepts any non-null object and rejects primitives", () => {
    expect(isSyncTickMessage({})).toBe(true);
    expect(isSyncTickMessage({ serverTick: 1 })).toBe(true);
    expect(isSyncTickMessage(null)).toBe(false);
    expect(isSyncTickMessage(undefined)).toBe(false);
    expect(isSyncTickMessage(42)).toBe(false);
    expect(isSyncTickMessage("sync")).toBe(false);
  });

  it("isWorldDeltaMessage requires a finite tick, a string delta, and a nonnegative integer sequence", () => {
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}", sequence: 1 })).toBe(true);
    expect(isWorldDeltaMessage({ tick: Number.NaN, delta: "{}", sequence: 1 })).toBe(false);
    expect(isWorldDeltaMessage({ tick: Number.POSITIVE_INFINITY, delta: "{}", sequence: 1 })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, delta: 123, sequence: 1 })).toBe(false);
    // MP-03: sequence is required — the ack contract has no version fallback.
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}" })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, sequence: 1 })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}", sequence: "1" })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}", sequence: -1 })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}", sequence: 1.5 })).toBe(false);
    expect(isWorldDeltaMessage({ tick: 5, delta: "{}", sequence: Number.NaN })).toBe(false);
    expect(isWorldDeltaMessage(null)).toBe(false);
  });

  it("isBinaryWorldDelta allows absent metadata but rejects non-numeric fields", () => {
    expect(isBinaryWorldDelta({})).toBe(true);
    expect(isBinaryWorldDelta({ tick: 3, stateVersion: 2 })).toBe(true);
    expect(isBinaryWorldDelta({ tick: undefined })).toBe(true);
    expect(isBinaryWorldDelta({ tick: "3" })).toBe(false);
    expect(isBinaryWorldDelta({ stateVersion: "2" })).toBe(false);
    expect(isBinaryWorldDelta(null)).toBe(false);
  });

  it("isParsedWorldDelta requires an object and a numeric stateVersion when present", () => {
    expect(isParsedWorldDelta({})).toBe(true);
    expect(isParsedWorldDelta({ stateVersion: 3, entities: [] })).toBe(true);
    expect(isParsedWorldDelta({ stateVersion: "3" })).toBe(false);
    expect(isParsedWorldDelta(42)).toBe(false);
    expect(isParsedWorldDelta(null)).toBe(false);
  });

  it("isServerUpdatePayload narrows full/delta payloads only", () => {
    expect(isServerUpdatePayload({ kind: "delta", tick: 1, delta: {} })).toBe(true);
    expect(isServerUpdatePayload({ kind: "full", serverTick: 1 })).toBe(true);
    expect(isServerUpdatePayload({ kind: "other" })).toBe(false);
    expect(isServerUpdatePayload({ players: {} })).toBe(false);
    expect(isServerUpdatePayload(null)).toBe(false);
  });

  it("isServerRecordState narrows any non-null object", () => {
    expect(isServerRecordState({ kind: "delta" })).toBe(true);
    expect(isServerRecordState({ delta: {}, tick: 2 })).toBe(true);
    expect(isServerRecordState(null)).toBe(false);
  });
});

describe("applyMultiplayerInput legacy conversion", () => {
  it("maps thrust into both actions and axes", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, { thrust: true });
    expect(persistent.actions.has("thrust")).toBe(true);
    expect(persistent.axes["thrust"]).toBe(1);

    applyMultiplayerInput(persistent, { thrust: false });
    expect(persistent.actions.has("thrust")).toBe(false);
    expect(persistent.axes["thrust"]).toBe(0);
  });

  it("maps rotateLeft/rotateRight into actions and rotate_* axes", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, { rotateLeft: true, rotateRight: false });
    expect(persistent.actions.has("rotateLeft")).toBe(true);
    expect(persistent.axes["rotate_left"]).toBe(1);
    expect(persistent.actions.has("rotateRight")).toBe(false);
    expect(persistent.axes["rotate_right"]).toBe(0);
  });

  it("maps rotationAmount to axes.rotate_x", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, { rotationAmount: -0.5 });
    expect(persistent.axes["rotate_x"]).toBe(-0.5);
  });

  it("toggles shoot and hyperspace actions", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, { shoot: true, hyperspace: true });
    expect(persistent.actions.has("shoot")).toBe(true);
    expect(persistent.actions.has("hyperspace")).toBe(true);

    applyMultiplayerInput(persistent, { shoot: false, hyperspace: false });
    expect(persistent.actions.has("shoot")).toBe(false);
    expect(persistent.actions.has("hyperspace")).toBe(false);
  });

  it("derives moveX from moveLeft/moveRight with persistent fallback", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, { moveLeft: true });
    expect(persistent.axes["moveX"]).toBe(-1);

    // Only moveRight provided: moveLeft falls back to the stored moveX (-1).
    applyMultiplayerInput(persistent, { moveRight: true });
    expect(persistent.axes["moveX"]).toBe(0);

    applyMultiplayerInput(persistent, { moveRight: true });
    expect(persistent.axes["moveX"]).toBe(1);

    // Both flags provided explicitly.
    applyMultiplayerInput(persistent, { moveLeft: false, moveRight: false });
    expect(persistent.axes["moveX"]).toBe(0);
  });

  it("merges generic actions and numeric axes", () => {
    const persistent = freshPersistent();
    applyMultiplayerInput(persistent, {
      actions: ["dash"],
      axes: { moveX: -1, aimY: 0.25 },
    });
    expect(persistent.actions.has("dash")).toBe(true);
    expect(persistent.axes["moveX"]).toBe(-1);
    expect(persistent.axes["aimY"]).toBe(0.25);
  });
});

describe("createSyncTickHandler", () => {
  let nowSpy: jest.SpyInstance<number, []>;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    nowSpy = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    nowSpy.mockRestore();
    logSpy.mockRestore();
  });

  function refs(local = 0, server = 0): SyncTickHandlerRefs {
    return { localTickRef: { current: local }, serverTickRef: { current: server } };
  }

  it("syncs local tick to server tick + lead", () => {
    const r = refs();
    createSyncTickHandler(r)({ serverTick: 100, timestamp: 1_000_000 });
    // rtt = 0 => 100 + ceil(0 / 16.66) + 2
    expect(r.localTickRef.current).toBe(102);
  });

  it("adds half the RTT in frames plus the jitter buffer", () => {
    const r = refs();
    // rtt = 1000ms => ceil(500 / 16.66) = 31
    createSyncTickHandler(r)({ serverTick: 100, timestamp: 999_000 });
    expect(r.localTickRef.current).toBe(100 + 31 + 2);
  });

  it("never decreases the local tick on out-of-order packets", () => {
    const r = refs();
    const handle = createSyncTickHandler(r);
    handle({ serverTick: 200, timestamp: 1_000_000 });
    expect(r.localTickRef.current).toBe(202);
    handle({ serverTick: 100, timestamp: 1_000_000 });
    expect(r.localTickRef.current).toBe(202);
  });

  it("falls back to the stored server tick when serverTick is invalid", () => {
    const r = refs(0, 50);
    createSyncTickHandler(r)({ serverTick: -5, timestamp: 1_000_000 });
    expect(r.localTickRef.current).toBe(50 + 2);
  });

  it("uses the current time when timestamp is missing", () => {
    const r = refs();
    createSyncTickHandler(r)({ serverTick: 100 });
    expect(r.localTickRef.current).toBe(102);
  });

  it("ignores non-object payloads entirely", () => {
    const r = refs();
    const handle = createSyncTickHandler(r);
    handle("garbage");
    handle(null);
    expect(r.localTickRef.current).toBe(0);
  });
});

describe("createWorldDeltaHandler", () => {
  let nowSpy: jest.SpyInstance<number, []>;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    nowSpy = jest.spyOn(Date, "now").mockReturnValue(2_000_000);
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    nowSpy.mockRestore();
    errorSpy.mockRestore();
  });

  function makeDeps() {
    const lastProcessedTickRef = { current: 0 };
    const lastAckedSequenceRef = { current: 0 };
    const setServerState = jest.fn();
    const ackSender = fakeAckSender();
    return {
      lastProcessedTickRef,
      lastAckedSequenceRef,
      setServerState,
      ackSender,
      handle: createWorldDeltaHandler({
        lastProcessedTickRef,
        lastAckedSequenceRef,
        setServerState,
        ackSender,
      }),
    };
  }

  it("forwards the parsed delta and acks the exact replication sequence (MP-03)", () => {
    const deps = makeDeps();
    const payload = { stateVersion: 2, entities: [] };
    deps.handle({ tick: 5, sequence: 7, delta: JSON.stringify(payload) });

    expect(deps.setServerState).toHaveBeenCalledWith({ delta: payload, tick: 5 });
    expect(deps.lastAckedSequenceRef.current).toBe(7);
    // The ack references the replication sequence, never the world state version.
    expect(deps.ackSender.send).toHaveBeenCalledWith("sync_tick", {
      timestamp: 2_000_000,
      sequence: 7,
    });
  });

  it("acks each applied update with its own sequence", () => {
    const deps = makeDeps();
    deps.handle({ tick: 5, sequence: 1, delta: JSON.stringify({ stateVersion: 2 }) });
    deps.handle({ tick: 6, sequence: 2, delta: JSON.stringify({ stateVersion: 2 }) });

    expect(deps.setServerState).toHaveBeenCalledTimes(2);
    expect(deps.ackSender.send).toHaveBeenCalledTimes(2);
    expect(deps.ackSender.send).toHaveBeenNthCalledWith(1, "sync_tick", { timestamp: 2_000_000, sequence: 1 });
    expect(deps.ackSender.send).toHaveBeenNthCalledWith(2, "sync_tick", { timestamp: 2_000_000, sequence: 2 });
    expect(deps.lastAckedSequenceRef.current).toBe(2);
  });

  it("keeps the acked sequence monotonic on out-of-order delivery", () => {
    const deps = makeDeps();
    deps.handle({ tick: 6, sequence: 2, delta: JSON.stringify({ stateVersion: 2 }) });
    deps.handle({ tick: 5, sequence: 1, delta: JSON.stringify({ stateVersion: 2 }) });

    expect(deps.lastAckedSequenceRef.current).toBe(2);
    expect(deps.setServerState).toHaveBeenCalledTimes(2);
  });

  it("skips stale ticks before parsing and does not ack them", () => {
    const deps = makeDeps();
    deps.lastProcessedTickRef.current = 10;
    deps.handle({ tick: 10, sequence: 3, delta: "{invalid" });

    expect(deps.setServerState).not.toHaveBeenCalled();
    expect(deps.ackSender.send).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("logs and drops malformed JSON payloads", () => {
    const deps = makeDeps();
    deps.handle({ tick: 5, sequence: 1, delta: "{not json" });

    expect(errorSpy).toHaveBeenCalledWith(
      "[useMultiplayer] Failed to parse world_delta:",
      expect.any(SyntaxError)
    );
    expect(deps.setServerState).not.toHaveBeenCalled();
  });

  it("drops non-object JSON parses and non-numeric stateVersion", () => {
    const deps = makeDeps();
    deps.handle({ tick: 5, sequence: 1, delta: "42" });
    deps.handle({ tick: 6, sequence: 2, delta: JSON.stringify({ stateVersion: "2" }) });

    expect(deps.setServerState).not.toHaveBeenCalled();
    expect(deps.ackSender.send).not.toHaveBeenCalled();
  });

  it("rejects invalid message shapes", () => {
    const deps = makeDeps();
    deps.handle({ tick: Number.NaN, delta: "{}", sequence: 1 });
    deps.handle({ tick: 5, delta: 99, sequence: 1 });
    deps.handle({ tick: 5, delta: "{}" }); // missing sequence
    deps.handle({ tick: 5, delta: "{}", sequence: -1 });
    deps.handle(null);

    expect(deps.setServerState).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});

describe("buildSyncTickRequest", () => {
  it("carries the last applied replication sequence for piggybacked acks (MP-03)", () => {
    const request = buildSyncTickRequest(7);
    expect(request.protocolVersion).toBe(1);
    expect(typeof request.timestamp).toBe("number");
    expect(request.sequence).toBe(7);
  });

  it("sends sequence 0 before any update is applied", () => {
    expect(buildSyncTickRequest(0).sequence).toBe(0);
  });
});

describe("createWorldDeltaBinHandler", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  function makeDeps() {
    const lastProcessedTickRef = { current: 0 };
    const serverTickRef = { current: 77 };
    const setServerState = jest.fn();
    return {
      lastProcessedTickRef,
      serverTickRef,
      setServerState,
      handle: createWorldDeltaBinHandler({
        lastProcessedTickRef,
        serverTickRef,
        setServerState,
      }),
    };
  }

  it("unpacks a valid packet without acking (binary mode has no delivery-confirmation contract)", () => {
    const deps = makeDeps();
    const packet = BinaryCompression.pack({ tick: 50, stateVersion: 2 });
    deps.handle(packet);

    expect(deps.setServerState).toHaveBeenCalledWith({
      delta: { tick: 50, stateVersion: 2 },
      tick: 50,
    });
  });

  it("falls back to the stored server tick when packet tick is absent", () => {
    const deps = makeDeps();
    deps.handle(BinaryCompression.pack({ stateVersion: 3 }));

    expect(deps.setServerState).toHaveBeenCalledWith({
      delta: { stateVersion: 3 },
      tick: 77,
    });
  });

  it("skips stale binary ticks", () => {
    const deps = makeDeps();
    deps.lastProcessedTickRef.current = 50;
    deps.handle(BinaryCompression.pack({ tick: 50, stateVersion: 9 }));

    expect(deps.setServerState).not.toHaveBeenCalled();
  });

  it("logs and drops incomplete binary packets", () => {
    const deps = makeDeps();
    // 0xd9 is msgpack's str8 marker with no length/payload following it.
    deps.handle(new Uint8Array([0xd9]));

    expect(errorSpy).toHaveBeenCalledWith(
      "[useMultiplayer] Failed to unpack binary delta:",
      expect.anything()
    );
    expect(deps.setServerState).not.toHaveBeenCalled();
  });

  it("skips non-binary payloads without unpacking", () => {
    const deps = makeDeps();
    deps.handle("not-bytes");
    deps.handle({ tick: 1 });

    expect(errorSpy).not.toHaveBeenCalled();
    expect(deps.setServerState).not.toHaveBeenCalled();
  });

  it("rejects unpacked packets with non-numeric metadata", () => {
    const deps = makeDeps();
    deps.handle(BinaryCompression.pack({ tick: "5", stateVersion: 2 }));

    expect(errorSpy).not.toHaveBeenCalled();
    expect(deps.setServerState).not.toHaveBeenCalled();
  });
});
