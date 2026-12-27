# ADR-013 — Replication sequences and ACK contract (delta delivery loop)

**Date:** 2026-12-22
**Status:** Accepted (MP-03, multiplayer infrastructure roadmap)

## Context

Audit MP-A02/MP-A03 (verified at `3b28bcbc`) found the delta replication delivery
loop broken end to end:

- `sendDeltaState()` computed `sequence = ackTracker.nextSequence(sessionId)` but the
  `world_delta` wire message carried only `{protocolVersion, tick, delta}` — the
  client could never learn which sequence an update occupied.
- The client hook (`useMultiplayer`) acknowledged `lastAckedVersion`, derived from
  the world `stateVersion` inside the delta payload — a content version, not a
  transport sequence. The server's `handleSyncTickMessage` forwarded `data.sequence`
  to `recordAck()` with no runtime validation, and routed `lastAckedVersion` into
  the consumer-less `clientAcks` map.
- Result: in delta mode the replication ACK never advanced, `baselineAck` stayed 0,
  `forceFull` fired every tick, and `ReplicationStateTracker` history grew without
  bound. The existing delta test masked the gap by calling `recordAck()` manually —
  the exact anti-pattern MP-03's DoD forbids.

## Decision

1. **Shared wire types in `@arcadekernel/core` (`NetTypes.ts`):**
   - `WorldDeltaMessage { protocolVersion?, tick, sequence, delta }` — `sequence`
     is required: the monotonic per-session replication sequence of the update.
   - `SyncTickRequest { protocolVersion?, timestamp?, sequence? }` — client→server;
     `sequence` replaces the removed `lastAckedVersion` alias.
   - `SyncTickResponse { protocolVersion?, serverTick?, timestamp? }` — unchanged shape.
2. **ACK semantics:**
   - **Ack-on-apply:** the client acknowledges the exact `sequence` of each
     `world_delta` it applies. Stale-tick messages are not acked: only applied
     state is confirmed (invariant: a delta is built only from a baseline the
     client confirmed).
   - **Piggyback:** initial and periodic `sync_tick` messages carry the last
     applied sequence (`buildSyncTickRequest`), recovering from lost delta acks.
   - The acked sequence ref is monotonic client-side; out-of-order deliveries may
     send lower sequences, which the server ignores as regressive.
3. **Server validation (`BaseRoom.handleSyncTickMessage`):**
   - Runtime zod boundary (`SyncTickDataSchema`): `sequence` nonnegative integer,
     `timestamp` finite positive, `protocolVersion` positive integer — all optional
     (absent `sequence` = clock-sync-only).
   - Invalid messages never update ack state or activity; the clock-sync reply is
     always sent (clock sync is independent of ack validity).
   - Range validation via `ClientAckTracker.tryRecordAck`: rejects
     `invalid` (shape), `out-of-range` (above the last emitted sequence), and
     `regressive` (below the last acked) acks; only valid acks update `lastAck`,
     activity, and prune `ReplicationStateTracker` history.
4. **Ownership and bounds:**
   - `BaseRoom` owns `replicationStateTracker` (null-safe for non-delta rooms);
     `AsteroidsRoom` wires `deltaSystem` to it in `setupSimulation`.
   - `ReplicationStateTracker` bounds per-session history (`maxSessionHistory`,
     default 256, evict-oldest). An evicted baseline forces a full resync — the
     intended recovery for clients that stop acking.
   - `cleanupClient` drops both tracker sessions on final leave; reconnection
     within the grace period preserves them (session identity survives).
   - The `clientAcks` map is removed (write-only, consumer-less).
5. **Binary mode (`world_delta_bin`) has no delivery-confirmation contract:** it
   stays a filtered full-snapshot delivery (decision D1). The binary hook handler
   no longer acks; `stateVersion` in unpacked packets is metadata, not ack
   material. A binary-mode delta/ACK contract, if ever needed, is a separate
   phase and must not be mixed into this one.

## Consequences

- Positive: delta mode closes the loop — full → real sequence ACK → small delta —
  proven by an integration test that drives the ack through the real message
  handler (no manual `recordAck`). Malformed/forged acks cannot corrupt tracker
  state or baseline selection. Per-session metadata is bounded and cleaned.
- Negative: wire contract change — old clients acking `lastAckedVersion` are
  ignored (no such shipped client exists; multiplayer was unreleased at the time
  of this decision). `world_delta` payloads grow by one integer field.
- Performance: one `sync_tick` per applied delta in delta mode (opt-in; the
  default binary mode is unaffected). ACK-equal-to-last refreshes activity,
  keeping piggybacked clients from looking idle.

## Alternatives Considered

- **Ack `stateVersion` (status quo):** rejected — a world content version is not a
  transport sequence; the server's baseline table is keyed by sequence, so the ack
  could never resolve a baseline.
- **Server-inferred acks (no client sequence field):** rejected — the server cannot
  know which update the client applied; delivery without confirmation cannot
  distinguish "client has it" from "client dropped it".
- **Ack highest-received instead of applied:** rejected — a stale-tick skip means
  the client did not apply that state; confirming it could let the server build a
  delta on a baseline the client never materialized.
- **Binary mode gets the same ACK contract:** deferred — binary delivery is
  full-snapshot-only; adding sequence/ACK there is a separate design (D1).

## Acceptance Criteria

- `world_delta` carries `sequence`; the client acks exactly that sequence via
  `sync_tick {sequence}`; the server records it only when in emitted range.
- Malformed (string/NaN/negative/decimal), future (> last emitted), and regressive
  acks never mutate ack state or activity; clock-sync replies are unaffected.
- Valid ACK prunes replication history; history is bounded per session; final
  leave removes tracker sessions.
- Integration test proves full → real ACK → delta without manual `recordAck`.
- `pnpm run check:agent-guardrails`, `pnpm run check:ratchet`, and the affected
  Jest suites pass.