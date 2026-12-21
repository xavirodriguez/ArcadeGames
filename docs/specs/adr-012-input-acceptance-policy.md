# ADR-012 — Authoritative input acceptance policy (window + per-tick dedup)

**Date:** 2026-12-21
**Status:** Accepted (MP-02, multiplayer infrastructure roadmap)

## Context

Audit MP-A01 (MP-01, verified at `4ee5c09`) found that `BaseRoom.handleInputMessage()`
wrote frames into the per-client `InputRingBuffer` **before** running the per-client
tick deduplication check. `InputRingBuffer.set()` overwrites unconditionally and
`get()` validates tick identity, so a duplicate frame with the same tick and
different content silently replaced the already-accepted frame before the watermark
check rejected it. The in-code comment claiming duplicates were "naturally rejected"
was factually wrong.

Root cause: the PR6 work unit ("Network Validator & Buffer Integration",
`Implementación de PR3–PR.md:235-293`) was implemented partially. The ring buffer
replaced the linear array, but the specified deduplication check
`buffer.get(tick) !== undefined` (line 268) was never added, and the approved policy
"Out-of-order dentro de la ventana aceptado" (line 261) was contradicted by a strict
`clientTickHistory` watermark that rejected valid reordered frames and carried its own
defects (no `cleanupClient` cleanup, a 120-session bound that evicted old watermarks,
no `onDispose` cleanup).

## Decision

1. **Two independent validations gate every frame, both before any buffer write:**
   - **Authoritative tick window** (room policy): reject `tick <= serverTick`
     (stale/processed) and `tick - serverTick > maxInputTickLead` (beyond the
     buffering window; currently 120). The window is owned by `BaseRoom`, not by
     `InputValidator`, because it depends on the room's authoritative clock.
   - **Per-(session, tick) dedup:** reject when the client's ring buffer already
     holds a frame for that tick (`buffer.get(tick) !== undefined`). The client
     buffer is the single source of truth for accepted ticks.
2. **Out-of-order frames within the window are accepted** (PR6 policy). Each frame
   is applied exclusively at its target tick by `collectInputsForTick`; accepting
   reordered frames never applies them early.
3. **Duplicates never overwrite** the stored frame. A rejected frame does not
   modify any buffer, watermark, or simulation state.
4. **The per-session watermark (`clientTickHistory`) is removed.** It duplicated
   information already held by the ring buffers and introduced the lifecycle
   defects listed above.
5. **`InputRingBuffer.set()` is unchanged.** Duplication policy belongs to the
   room; the shared primitive keeps its store-by-tick contract (no session or
   gameplay rules inside `packages/network`).
6. **`InputValidator.validateFrameSemantics()`** is the new content-only entry
   point (axes bounds, allowed actions, `MAX_INPUT_ACTIONS`; no tick rules) for
   callers that enforce their own tick policy. `validateFrame()` keeps its
   signature and behavior and delegates to it. Instance-scoped per ADR-006.
7. **Action filtering (drop unknown actions) stays as the pinned runtime
   behavior** until MP-05 formalizes the filter-vs-reject contract.

## Consequences

- Positive: MP-02 invariants hold — rejected frames never mutate state; an
  accepted tick cannot be overwritten; inputs apply only at their target tick.
  Removes three latent session-metadata leaks in one change. Restores the
  originally approved PR6 semantics.
- Negative: rooms that relied on strict per-client tick ordering (none found in
  repo) would observe reordered acceptance. The global `inputBuffer` (write-only,
  no consumers) is removed; no external consumer exists (`BaseRoom` is not
  exported outside `server/`).
- Performance: one extra `get()` per frame; the watermark map write/read and its
  bounding loop are removed.

## Alternatives Considered

- **Strict per-client watermark (validate before write, then write):** rejected —
  valid reordered frames would be discarded; the watermark state needed lifecycle
  management that the ring buffers already provide; two of its defects were found
  during the MP-01 audit.
- **Dedup inside `InputRingBuffer.set()`:** rejected — injects session/policy rules
  into a shared primitive used by client-side prediction and rollback code
  (`packages/network`), violating package boundaries.
- **Keep `validateFrame()` as the only semantic entry point:** rejected — its tick
  rules (`tick <= lastProcessedTick`, `maxTickDelta` default 10) contradict the
  room window policy, which is exactly why PR6 line 250 banned its direct use.

## Acceptance Criteria

- Duplicate frames (same tick, different content) never overwrite the stored
  frame; real-simulation regression proves it (`AsteroidsRoom.test.ts` tests A,
  A2, G — red before the fix, green after).
- Out-of-order frames within the window are accepted and applied at their target
  tick (test B). Stale frames are discarded (test C). Lead boundary +120/+121
  enforced (test D). Per-session isolation (test E). Unknown-action drop policy
  pinned (test F).
- `validateFrame()` behavior is unchanged (existing `InputValidator.test.ts`
  cases pass unmodified); `validateFrameSemantics()` covered by new core tests.
- `pnpm run check:agent-guardrails`, `pnpm run check:ratchet`, and the affected
  Jest suites pass.