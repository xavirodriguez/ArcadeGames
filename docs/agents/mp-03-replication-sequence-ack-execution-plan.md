# MP-03 — Replication sequences & ACK contract: execution plan

**Status:** Approved (design confirmed 2026-12-21) — implementing via TDD
**Phase:** MP-03 of the multiplayer infrastructure roadmap (MP-02 closed, merged)
**Branch:** `fix/mp-03-replication-sequence-ack` (base: `master` @ `3b28bcbc`)
**Finding fixed:** MP-A02 (client acks `stateVersion` while the server delta path waits for a `replicationSequence` the wire never carries) + MP-A03 (unvalidated `sync_tick` ACK fields).

## 1. Problem (verified at `3b28bcbc`)

- `sendDeltaState()` computes `sequence = ackTracker.nextSequence(sessionId)` but the
  `world_delta` message carries only `{protocolVersion, tick, delta}` — no sequence.
- The client hook (`useMultiplayer`) acks `lastAckedVersion` derived from
  `parsed.stateVersion`; the server's `handleSyncTickMessage` forwards
  `data.sequence` to `recordAck()` unvalidated, and `lastAckedVersion` lands in the
  consumer-less `clientAcks` map.
- Result: in delta mode the replication ACK never advances, `baselineAck` stays 0,
  `forceFull` fires every tick, and `ReplicationStateTracker` history is never pruned.
  The existing delta test masked this by calling `recordAck()` manually.

## 2. Approved wire contract

Shared types in `packages/core/src/network/NetTypes.ts`:

| Type | Direction | Fields |
| --- | --- | --- |
| `WorldDeltaMessage` | server→client (delta + budget modes) | `protocolVersion?`, `tick`, **`sequence`** (required), `delta` (serialized `ServerUpdatePayload`) |
| `SyncTickRequest` | client→server | `protocolVersion?`, `timestamp?`, **`sequence?`** (replication ack; replaces `lastAckedVersion`) |
| `SyncTickResponse` | server→client | `protocolVersion?`, `serverTick?`, `timestamp?` (unchanged shape) |

`lastAckedVersion` is removed from every surface (hook refs, `SyncTickData`,
`clientAcks` map). The ambiguous alias dies here, per the MP-01 audit.

### ACK semantics

- **Ack-on-apply:** the client acks the exact `sequence` of each `world_delta` it
  applies (after `setServerState`). Stale-tick messages are not acked: only applied
  state is confirmed (invariant 7: a delta is built from a baseline the client confirmed).
- **Piggyback:** initial and periodic `sync_tick` messages carry the last applied
  sequence (recovery path when a delta ack is lost).
- **Binary mode (`world_delta_bin`) has no delivery-confirmation contract:** it stays
  a filtered full-snapshot delivery (decision D1, audit's leaning). The binary hook
  handler stops acking; `stateVersion` in unpacked packets is no longer ack material.

### Server validation policy (`sync_tick`)

- Runtime zod schema `SyncTickDataSchema`: `protocolVersion` positive int, `timestamp`
  finite positive, `sequence` nonnegative int — all optional (absent `sequence` =
  clock-sync-only message).
- Whole-message schema failure or invalid `sequence` shape → **no** ack, **no**
  activity update; the clock-sync response is still sent (clock sync is independent
  of ack validity). Warn logged.
- `sequence > lastEmitted` (`ClientAckTracker.getCurrentSequence`) → ack ignored,
  warn logged (client acking something never sent).
- Regressive `sequence` (< `lastAck`) → ignored silently (`lastAck` only increases;
  expected with piggybacked acks).
- Valid → `recordAck` + `ReplicationStateTracker.prune(sessionId, sequence)`.
- MP-05 will extend schemas/rate-limiting to all messages.

## 3. Tasks

### T1 — Core (TDD)

- `packages/core/src/network/NetTypes.ts`: `WorldDeltaMessage`, `SyncTickRequest`,
  `SyncTickResponse`.
- `packages/core/src/network/MultiplayerSystems.ts`:
  - `ClientAckTracker.getCurrentSequence(sessionId)`, `removeSession(sessionId)`,
    `tryRecordAck(sessionId, sequence, tick)` → `{ok:true}` | `{ok:false, reason:"invalid"|"out-of-range"|"regressive"}`.
    `recordAck` keeps its unvalidated behavior for direct/internal callers.
  - `ReplicationStateTracker`: constructor `maxSessionHistory = 256` bound in
    `recordSent` (evict oldest; an evicted baseline forces full resync — invariant 8);
    `removeSession(sessionId)`.
- Tests: new `packages/core/tests/ReplicationAckContract.test.ts`.

### T2 — Server (TDD)

- `server/src/replication/ReplicationHelpers.ts`: `sendDeltaState` includes
  `sequence` in the `world_delta` payload (`satisfies WorldDeltaMessage`).
- `server/src/BaseRoom.ts`:
  - `SyncTickDataSchema` (zod) + reworked `handleSyncTickMessage(data: unknown)`
    implementing the validation policy above.
  - `BaseRoom` owns `protected replicationStateTracker: ReplicationStateTracker | null`.
  - Remove `clientAcks` (write-only, consumer-less); `cleanupClient` removes both
    tracker sessions.
- `server/src/AsteroidsRoom.ts`: wire `replicationStateTracker` + `deltaSystem` in
  `setupSimulation` (field initializer cannot see the base-class field).
- Tests:
  - `AsteroidsRoom.test.ts` new describe "MP-03 replication ACK": schema validation
    (valid/string/NaN/negative/decimal/future/regressive), no-activity-on-invalid
    (idle-time proof), `cleanupClient` tracker cleanup, and the **DoD integration**:
    delta-mode room → real `replicate()` output → sequence read off the captured wire
    payload → `sync_tick` handler drives the ack → next `replicate()` yields a small
    delta. No manual `recordAck`.
  - `ReplicationStrategies.test.ts`: delta test reads `sequence` from the captured
    payload and acks via `tryRecordAck` (removes the manual `recordAck` anti-pattern).

### T3 — Client hook (TDD)

- `src/hooks/useMultiplayer.ts`:
  - Consume core types; `isWorldDeltaMessage` requires `sequence` (nonnegative int).
  - `createWorldDeltaHandler`: ack-on-apply with the exact sequence;
    `lastAckedVersionRef` → `lastAckedSequenceRef`.
  - `createWorldDeltaBinHandler`: no ack path (deps lose `lastAckedVersionRef`/`ackSender`).
  - `buildSyncTickRequest(lastAckedSequence)` exported helper for initial/periodic
    `sync_tick` (testable piggyback contract).
- Tests: rewrite the two handler describes + guard cases for the new contract.

### T4 — Documentation

- ADR-013 (`docs/specs/adr-013-replication-sequence-and-ack.md`).
- `docs/agents/types-ledger.md`: rows for the new core APIs and wire types.
- Sync `etc/asteroides.api.md` via `pnpm run docs:build`.

## 4. Verification

```bash
pnpm exec jest --runInBand --config packages/core/jest.config.cjs tests/ReplicationAckContract.test.ts tests/InputValidator.test.ts
pnpm --filter asteroides-server test
pnpm exec jest --runInBand src/hooks/__tests__/useMultiplayer.test.ts   # root project
pnpm run typecheck:core && pnpm --filter asteroides-server exec tsc --noEmit && pnpm run typecheck:app
pnpm run check:agent-guardrails && pnpm run check:ratchet
pnpm run ci
```

## 5. Out of scope

`protocolVersion` rejection policy and all-message schemas (MP-05), reconnection
policy (MP-04 — tracker cleanup is wired, reconnection semantics are not), log
rate-limiting (MP-05/07), real-socket E2E (MP-07), binary-mode delta/ACK contract
(future phase, explicitly not mixed here).