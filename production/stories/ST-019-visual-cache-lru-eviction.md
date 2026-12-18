# ST-019: LRU eviction for Flappy gradient/shader caches (both backends)

> **Epic:** EP-002 (Dual Renderer) — Flappy Bird debt (TD-008)
> **Status:** READY_FOR_DEV (created 2026-12-18, Sprint 002 rebaseline)
> **Type:** tech-debt / performance (Logic)
> **Priority:** P1
> **Estimate:** 1 day
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-16 · **Rebaselined:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-008` (`docs/tech-debt-register.md`) |
| **Contract refs** | `docs/agents/OPERATING_CONTRACT.md` §2 (no silent fallbacks / bounded resources); `docs/architecture/control-manifest.md` |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-008 |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- Canvas: `getCachedCanvasGradient(ctx, key, factory)` in `src/games/flappybird/rendering/FlappyBirdCanvasVisuals.ts:134-154` — module-level `Map<string, CanvasGradient>`; **clear-all** when `size > 40` (line 144). Context identity change also clears the cache (line 139-142) — that invalidation is **correctness** and must be preserved.
- Skia: `getCachedSkiaShader(key, factory)` in `src/games/flappybird/rendering/FlappyBirdSkiaVisuals.ts:134-150` — module-level `Map<string, SkShader>`; **clear-all** when `size > 40` (line 139).
- Keys embed width/height/pulse/scenario params, so churn legitimately exceeds 40 entries and thrashes the whole cache.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | Both caches evict **least-recently-used** entries on overflow instead of `clear()`-all. Capacity is a named constant (≤ 40, or a configurable cap with default 40); callback signatures `getCachedCanvasGradient` / `getCachedSkiaShader` are unchanged | Code diff + test output in `production/qa/evidence/ST-019/` |
| AC-02 | `get` refreshes recency; inserting beyond cap evicts exactly the LRU entry; cache size never exceeds cap; an evicted key recomputes through `factory` on next request (no stale paint); a hot key survives churn | `FlappyVisualCacheBounds.test.ts` |
| AC-03 | Canvas gradient cache still invalidates on `ctx` identity change (preserved behavior, not capacity-related) | Test case in same file |
| AC-04 | `src/games/flappybird/__tests__/FlappyVisualCacheBounds.test.ts` exists and passes in the Flappy Jest project; covers: > cap distinct keys ⇒ size ≤ cap; LRU order (oldest evicted, hottest survives); repeated identical key does not grow; cap boundary; context-change invalidation; rebuild-after-eviction | Jest output |
| AC-05 | Eviction logic is **shared** between both backends (one small helper, e.g. in `FlappyBirdRenderUtils.ts` or a dedicated module) — no near-duplicate LRU implementations copied into both visual files | Diff + `pnpm run check:duplication` |
| AC-06 | Test isolation helper exposed to reset the module-level caches between tests (`reset*Cache` family); no production behavior change from the helper | Test output |
| AC-07 | `pnpm run check:agent-guardrails` and `pnpm run ci` pass; smoke check shows stable frame time under visual parameter churn | Command output + smoke note in evidence |

## Technical Specification

1. Introduce a small generic bounded LRU map utility (Map insertion-order basis: on `get`, refresh recency by delete+set; on `set` over cap, delete the first/MRU-oldest `keys().next()`). Keep it local to `src/games/flappybird/rendering/` (or `src/games/shared/` only if an existing generic helper already fits — do not create cross-package abstractions).
2. Replace the two `if (size > 40) clear()` blocks with the bounded LRU using the shared helper. Preserve the `lastCanvasCtx !== ctx` full-clear branch in the Canvas gradient cache.
3. Expose `resetFlappyCanvasGradientCache` / `resetFlappySkiaShaderCache` (or one `resetFlappyVisualCaches()`) for deterministic tests; keep the fallback factory semantics identical (`null` Skia shader still not cached).
4. Keep all values non-serialized presentation data (no snapshot/gameplay interaction).

## Edge Cases

- Cap = 1 (alternating keys must keep the latest only).
- Repeated identical key (hit does not grow size; recency updates).
- Zero-size canvas keys / null Skia shader from factory (not inserted, no phantom capacity).
- Context switch mid-churn (Canvas gradient cache empties fully — expected).
- Keys embedding pulse/width floats: churn stays bounded.

## Test Evidence Path

`production/qa/evidence/ST-019/` (Jest output, guardrail/CI result, smoke note).

## Definition of Done

- [ ] AC-01…AC-07 verified and recorded
- [ ] Flappy Jest project + `pnpm run ci` green
- [ ] TD-008 moved to *Resolved items* in `docs/tech-debt-register.md` with commit + test evidence
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- None. TD-012 (OutRun `OutrunCanvasVisuals`/`OutrunSkiaVisuals` unbounded caches) is a **separate pattern** and explicitly **excluded** from Sprint 002 — do not touch OutRun.
- No changes to drawer drawing logic, shader/gradient contents, or visual output.
