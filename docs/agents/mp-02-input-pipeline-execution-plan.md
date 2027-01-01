# MP-02 — Input pipeline consistency: execution plan

**Status:** Approved (policy confirmed 2026-12-21) — implementing via TDD
**Phase:** MP-02 of the multiplayer infrastructure roadmap (MP-01 audit closed)
**Branch:** `fix/mp-02-input-pipeline-consistency` (base: `master` @ `4ee5c09`)
**Design source:** MP-02 technical design (reordering policy per PR6 spec, consolidated in [ADR-012](../specs/adr-012-input-acceptance-policy.md)).

## 1. Problem (MP-A01, verified at `4ee5c09`)

`BaseRoom.handleInputMessage()` wrote frames into the per-client `InputRingBuffer`
**before** running the per-client tick deduplication check. `InputRingBuffer.set()`
overwrites unconditionally and `get()` validates tick identity, so a duplicate frame
with the **same tick and different content** silently replaced the already-accepted
frame. The in-code comment ("Duplicates are naturally rejected") was factually wrong.

Root cause: PR6 ("Network Validator & Buffer Integration", now governed by [ADR-012](../specs/adr-012-input-acceptance-policy.md)) was implemented partially — the ring buffer
replaced the linear array, but the specified deduplication check
`buffer.get(tick) !== undefined` was never added to `handleInputMessage`.

## 2. Approved policy (decision recorded in ADR-012)

Two independent validations gate every frame, both **before** any buffer write:

| Validation | Question | Reference |
| --- | --- | --- |
| Authoritative tick window | Is the tick strictly ahead of `serverTick` and within the lead window? | `serverTick < tick <= serverTick + maxInputTickLead` (120) |
| Per-(session, tick) dedup | Does this session already have a frame stored for this tick? | `inputBuffers.get(sessionId)?.get(tick) !== undefined` |

- **Out-of-order frames within the window are accepted** (PR6 line 261). Each frame is
  applied exclusively at its target tick by `collectInputsForTick`.
- **Duplicates never overwrite** the stored frame (PR6 lines 260, 268, 271).
- **Stale frames (`tick <= serverTick`) are never stored.** Frames beyond the lead
  window are rejected.
- The per-session watermark (`clientTickHistory`) is **removed**: the client ring
  buffer is the single source of truth for accepted ticks. This also eliminates three
  latent lifecycle bugs (no `cleanupClient` cleanup, a 120-session bound that evicted
  old watermarks, and no `onDispose` cleanup).
- Action filtering (drop unknown actions) stays as the pinned runtime behavior; the
  formal filter-vs-reject contract is deferred to MP-05.
- `InputRingBuffer.set()` is unchanged: duplication policy belongs to the room, not
  to the shared primitive.

### Invariants (from the MP-01 contract, all must hold)

1. A rejected frame does not modify any buffer or simulation state.
2. An accepted tick cannot be overwritten by another frame for the same tick.
3. Inputs are applied only at their target tick; future inputs are never applied early.

## 3. Design corrections applied (review findings)

- **C1:** The frame's `protocolVersion` passthrough (positive finite client value,
  else `1`) is preserved; the design pseudocode hardcoded `protocolVersion: 1`.
- **C2:** Logging policy: keep the existing `console.warn` for malformed and
  semantically invalid frames; duplicate/stale/lead rejections stay silent (expected
  high-frequency in real networks; per AGENTS.md, logs must be rate-limited).
- **C3:** `validateFrame()` keeps its signature and behavior; rules 3-4 (axes bounds,
  allowed actions) move into the new `validateFrameSemantics()`. Action-length check
  moves before the action loop (behaviorally equivalent for all inputs).

## 4. Test placement (deviation from the design's file table, technical constraint)

The design proposed extending `server/src/__tests__/BaseRoomInputValidator.test.ts`
with pipeline unit tests. That file has **zero** typecast budget in
`scripts/typecast-baseline.json` (files absent from the baseline must contain none;
`check:ratchet` fails on any new `as any`/`as unknown`/`as never`). A mock Colyseus
`Client` requires such a cast. Therefore **all server-side tests live in
`server/src/__tests__/AsteroidsRoom.test.ts`**, which already owns the sanctioned
harness (real room, real ECS bootstrap, mocked Colyseus transport, 4 baseline casts,
no additions). This also satisfies the MP-01 DoD: "regresión integrada sobre la sala
real/harness que usa los métodos protegidos sin sustituir el bootstrap ECS".

Validator temporal/semantic separation is covered in
`packages/core/tests/InputValidator.test.ts` (no casts required).

## 5. Tasks

### T1 — Core: `InputValidator.validateFrameSemantics()`

- File: `packages/core/src/network/InputValidator.ts`
- New instance method (ADR-006 compliant: instance-scoped, no statics):
  axes bounds/finiteness + allowed actions + `MAX_INPUT_ACTIONS`. No tick rules.
- `validateFrame()` delegates to it after its two tick rules; behavior unchanged.
- Tests: extend `packages/core/tests/InputValidator.test.ts`.

### T2 — Server: `BaseRoom.handleInputMessage()` reorder

- File: `server/src/BaseRoom.ts`
- Order: structural schema → window (inline, room policy) → dedup (buffer lookup) →
  sanitize → action filter → protocolVersion passthrough → build frame →
  `validateFrameSemantics` → commit (lazy-create buffer, `set()`).
- Remove: `clientTickHistory` (declaration, read, write, bound), global `inputBuffer`
  (declaration, write, `onDispose` clear), the incorrect comment.
- Untouched: `InputRingBuffer`, `collectInputsForTick`, `cleanupProcessedInputs`,
  `handleSyncTickMessage`, `onJoin`/`onLeave`, `clientAcks` (MP-03/MP-04 scope).

### T3 — Tests (TDD: red before T2)

`server/src/__tests__/AsteroidsRoom.test.ts` (new describe "MP-02 input pipeline"):

| Test | Scenario | Expected pre-fix | Expected post-fix |
| --- | --- | --- | --- |
| A | Duplicate tick 1 (`thrust` then `shoot`) + real simulation | **FAIL** (bullet, no thrust) | PASS (thrust, no bullet) |
| A2 | Duplicate leaves stored buffer content untouched | **FAIL** | PASS |
| B | Out-of-order tick 2 then tick 1, applied at target ticks | PASS (pins PR6 policy) | PASS |
| C | Frame for already-processed tick discarded | PASS (pins window) | PASS |
| D | Lead boundary: `serverTick+120` stored, `+121` rejected | PASS (pins window) | PASS |
| E | Two clients, same tick, independent buffers | PASS | PASS |
| F | Unknown actions filtered (drop policy pinned until MP-05) | PASS | PASS |
| G | Rejected frames leave buffer state untouched | **FAIL** (duplicate mutates) | PASS |

### T4 — Documentation

- ADR-012 (`docs/specs/adr-012-input-acceptance-policy.md`): acceptance policy decision.
- `docs/agents/types-ledger.md`: rows for `validateFrameSemantics` (new public core
  API) and `clientTickHistory` removal.

## 6. Verification

```bash
# Red evidence (before T2): A and A2/G fail
pnpm --filter asteroides-server exec jest --runInBand src/__tests__/AsteroidsRoom.test.ts
# Green evidence (after T2)
pnpm --filter asteroides-server exec jest --runInBand src/__tests__/BaseRoomInputValidator.test.ts src/__tests__/AsteroidsRoom.test.ts
pnpm exec jest --runInBand --config packages/core/jest.config.cjs tests/InputValidator.test.ts
pnpm --filter asteroides-server exec tsc --noEmit
pnpm run check:agent-guardrails
pnpm run check:ratchet
pnpm run ci
```

Results must distinguish new failures, pre-existing failures, and commands that could
not run (OPERATING_CONTRACT §5).

## 7. Out of scope

MP-03 (ACK/replication sequences), MP-04 (identity/reconnection policy — watermark
removal resolves two session-metadata leaks as a side effect, without adding any
reconnection policy), MP-05 (protocol schemas, formal action policy), transport
changes, rollback.