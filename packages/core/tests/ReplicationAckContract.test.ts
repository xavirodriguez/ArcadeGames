/**
 * MP-03 replication ACK contract (ADR-013).
 *
 * Covers the sequence-emission and ack-validation primitives that close the
 * delta-replication delivery loop: `ClientAckTracker` range-validated acks and
 * `ReplicationStateTracker` bounded per-session history. The wire types are
 * compile-time pinned by the literal declarations below.
 */
import { ClientAckTracker, ReplicationStateTracker } from "../src/network/MultiplayerSystems";
import type { WorldDeltaMessage, SyncTickRequest, SyncTickResponse } from "../src/network/NetTypes";

// Compile-time wire contract: a `WorldDeltaMessage` literal missing `sequence`
// (or with a wrong-typed field) fails this suite at compile time.
const _deltaMessage: WorldDeltaMessage = { protocolVersion: 1, tick: 10, sequence: 3, delta: "{}" };
const _syncRequest: SyncTickRequest = { protocolVersion: 1, timestamp: 123, sequence: 3 };
const _syncRequestClockOnly: SyncTickRequest = { protocolVersion: 1, timestamp: 123 };
const _syncResponse: SyncTickResponse = { protocolVersion: 1, serverTick: 10, timestamp: 123 };

describe("MP-03 replication ACK contract", () => {
  it("keeps the wire literals well-formed at runtime", () => {
    expect(_deltaMessage.sequence).toBe(3);
    expect(_syncRequest.sequence).toBe(3);
    expect(_syncRequestClockOnly.sequence).toBeUndefined();
    expect(_syncResponse.serverTick).toBe(10);
  });

  describe("ClientAckTracker sequence emission and ack validation", () => {
    it("emits strictly increasing sequences per session and exposes the last emitted one", () => {
      const tracker = new ClientAckTracker();
      expect(tracker.getCurrentSequence("s1")).toBe(0);
      expect(tracker.nextSequence("s1")).toBe(1);
      expect(tracker.nextSequence("s1")).toBe(2);
      expect(tracker.nextSequence("s2")).toBe(1);
      expect(tracker.getCurrentSequence("s1")).toBe(2);
      expect(tracker.getCurrentSequence("s2")).toBe(1);
    });

    it("tryRecordAck records a valid in-range ack", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1"); // sequence 1 emitted
      expect(tracker.tryRecordAck("s1", 1, 100)).toEqual({ ok: true });
      expect(tracker.getLastAckedSequence("s1")).toBe(1);
    });

    it("tryRecordAck rejects acks above the last emitted sequence without touching state", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1"); // sequence 1 emitted; entry exists, never active
      expect(tracker.tryRecordAck("s1", 5, 100)).toEqual({ ok: false, reason: "out-of-range" });
      expect(tracker.getLastAckedSequence("s1")).toBe(0);
      // Rejected acks do not update activity.
      expect(tracker.getIdleTime("s1")).toBe(99999999);
    });

    it("tryRecordAck rejects malformed sequences (non-integer, negative, NaN) without touching state", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1");
      expect(tracker.tryRecordAck("s1", 1.5, 100)).toEqual({ ok: false, reason: "invalid" });
      expect(tracker.tryRecordAck("s1", -1, 100)).toEqual({ ok: false, reason: "invalid" });
      expect(tracker.tryRecordAck("s1", Number.NaN, 100)).toEqual({ ok: false, reason: "invalid" });
      expect(tracker.getLastAckedSequence("s1")).toBe(0);
      expect(tracker.getIdleTime("s1")).toBe(99999999);
    });

    it("tryRecordAck ignores regressive acks below the last acked sequence", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1");
      tracker.nextSequence("s1");
      tracker.tryRecordAck("s1", 2, 100);
      expect(tracker.tryRecordAck("s1", 1, 101)).toEqual({ ok: false, reason: "regressive" });
      expect(tracker.getLastAckedSequence("s1")).toBe(2);
    });

    it("treats an ack equal to the last acked sequence as a harmless no-op that refreshes activity", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1");
      tracker.tryRecordAck("s1", 1, 100);
      expect(tracker.tryRecordAck("s1", 1, 101)).toEqual({ ok: true });
      expect(tracker.getLastAckedSequence("s1")).toBe(1);
      expect(tracker.getIdleTime("s1")).toBeLessThan(1000);
    });

    it("accepts sequence 0 (client has applied nothing yet)", () => {
      const tracker = new ClientAckTracker();
      expect(tracker.tryRecordAck("s1", 0, 100)).toEqual({ ok: true });
      expect(tracker.getLastAckedSequence("s1")).toBe(0);
    });

    it("removeSession drops ack state entirely", () => {
      const tracker = new ClientAckTracker();
      tracker.nextSequence("s1");
      tracker.tryRecordAck("s1", 1, 100);
      tracker.removeSession("s1");
      expect(tracker.getCurrentSequence("s1")).toBe(0);
      expect(tracker.getLastAckedSequence("s1")).toBe(0);
      expect(tracker.getIdleTime("s1")).toBe(99999999);
      // A later session reusing the id starts fresh.
      expect(tracker.nextSequence("s1")).toBe(1);
    });

    it("keeps legacy recordAck behavior (monotonic lastAck, activity refresh)", () => {
      const tracker = new ClientAckTracker();
      tracker.recordAck("s1", 3, 1);
      tracker.recordAck("s1", 2, 2); // regressive: ignored
      expect(tracker.getLastAckedSequence("s1")).toBe(3);
      expect(tracker.getIdleTime("s1")).toBeLessThan(1000);
    });
  });

  describe("ReplicationStateTracker bounded history", () => {
    it("records sent versions and resolves baselines (existing behavior)", () => {
      const tracker = new ReplicationStateTracker();
      tracker.recordSent("s1", 1, 10, 1);
      tracker.recordSent("s1", 2, 11, 1);
      expect(tracker.getBaselineVersion("s1", 1)).toEqual({ stateVersion: 10, structureVersion: 1 });
      expect(tracker.getBaselineVersion("s1", 2)).toEqual({ stateVersion: 11, structureVersion: 1 });
      expect(tracker.getBaselineVersion("s1", 0)).toBeUndefined();
      tracker.prune("s1", 2);
      expect(tracker.getBaselineVersion("s1", 1)).toBeUndefined();
      expect(tracker.getBaselineVersion("s1", 2)).toBeDefined();
    });

    it("bounds per-session history: oldest entries are evicted, newest kept", () => {
      const tracker = new ReplicationStateTracker(4);
      for (let seq = 1; seq <= 6; seq++) {
        tracker.recordSent("s1", seq, 100 + seq, 1);
      }
      // Cap 4: sequences 1-2 evicted, 3-6 kept. An evicted baseline forces a
      // full resync — NetworkDeltaSystem treats undefined as mustSendFull.
      expect(tracker.getBaselineVersion("s1", 1)).toBeUndefined();
      expect(tracker.getBaselineVersion("s1", 2)).toBeUndefined();
      expect(tracker.getBaselineVersion("s1", 3)).toEqual({ stateVersion: 103, structureVersion: 1 });
      expect(tracker.getBaselineVersion("s1", 6)).toEqual({ stateVersion: 106, structureVersion: 1 });
    });

    it("default cap is 256 and does not evict early", () => {
      const tracker = new ReplicationStateTracker();
      for (let seq = 1; seq <= 256; seq++) {
        tracker.recordSent("s1", seq, seq, 0);
      }
      expect(tracker.getBaselineVersion("s1", 1)).toBeDefined();
      expect(tracker.getBaselineVersion("s1", 256)).toBeDefined();
    });

    it("removeSession drops history entirely", () => {
      const tracker = new ReplicationStateTracker();
      tracker.recordSent("s1", 1, 10, 1);
      tracker.removeSession("s1");
      expect(tracker.getBaselineVersion("s1", 1)).toBeUndefined();
    });
  });
});