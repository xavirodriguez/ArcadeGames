# ST-021: Combat polish resim guards — regression tests & closure (SO-002 carryover)

> **Epic:** EP-001 (Core ECS & Determinism) — Sprint 001 sign-off condition #3
> **Status:** READY_FOR_DEV (created 2026-12-18, Sprint 002 rebaseline — verification-oriented)
> **Type:** tech-debt verification (Integration)
> **Priority:** P1 (release condition)
> **Estimate:** 1 day
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt / condition** | SO-002 carryover — `production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md` §3 condition 3 ("Combat Polish Follow-ups") |
| **Implementation commit** | `4c8ac47d` (2026-12-16) — guards already on master |
| **Contract refs** | `docs/agents/OPERATING_CONTRACT.md` §7 (single registration / double-decay precedent); `docs/specs/adr-002-rollback-safe-gameplay-freeze.md` |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § SO-002 |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

Code landed in `4c8ac47d` (no dedicated regression test exists yet):

- `BaseGame.ts:466-468` — `PlaySFX` event-bus listener returns early while `this.world.isReSimulating` (covers `eventBus.emitDeferred("PlaySFX", ...)` from gameplay systems).
- `packages/core/src/systems/ScreenShakeSystem.ts:26` — `public override runsWhileFrozen = true;` (Schedule keeps Presentation/frozen-running systems alive during `GameplayFreeze`, single decay path).
- `packages/gameplay-kit/src/combat/systems/ContactDamageUtils.ts:140` — audio/`PlaySFX` emission wrapped in `if (!world.isReSimulating)`.

Missing: the `FlappyResimGuards.test.ts` regression suite listed in the QA plan, and the formal closure note on the Sprint 001 sign-off.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | `src/games/flappybird/__tests__/FlappyResimGuards.test.ts` exists and passes in the Flappy Jest project | Jest output in `production/qa/evidence/ST-021/` |
| AC-02 | With `world.isReSimulating === true`, emitting `PlaySFX` (both `emit` and `emitDeferred` drain paths) invokes **zero** audio calls on a fake `IAudioPlayer`; with it `false`, the call goes through | Test case + output |
| AC-03 | `ContactDamageUtils` path during resim: no direct `playSFX` and no `PlaySFX` emission while `isReSimulating` (world with fake audio/resource + EventBus spy) | Test case + output |
| AC-04 | `ScreenShakeSystem.runsWhileFrozen === true`; during an active `GameplayFreeze`, shake offset decays **exactly once per tick** (no double-decay from duplicate registration) and expires after its duration; shake and hit-stop requested on the same frame survive resimulation deterministically | Test case + output |
| AC-05 | Hit-stop requested on a world **without** `HitStopSystem` registered does not leave `GameplayFreeze` stranded: it is either rejected with a diagnostic or never applied — asserted by test | Test case + output (if current behavior strands state, add a minimal root fix in the owning system and note it) |
| AC-06 | Guards live at owning abstractions (not per-callsite wrappers): `BaseGame` listener guard, `ScreenShakeSystem` flag, `ContactDamageUtils` resim guard are each exercised through their real path | Test design + code references in evidence |
| AC-07 | Sprint 001 sign-off condition #3 closed: dated closure addendum appended to `production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md` referencing test evidence and commit | Sign-off diff |
| AC-08 | Guardrails + `pnpm run ci` green; no new `any`/casts | Command output |

## Technical Specification

1. Test stack: use a real `World` with `EventBus` (deferred drain via world update/tick or `eventBus.flushDeferred()` per existing pattern), a fake `IAudioPlayer` implementing the real interface (spy on `playSFX`/`playLoop`, plus whatever methods the interface requires), and `BaseGame`'s PlaySFX listener wiring (`BaseGame.ts:463-470`) exercised via a minimal `BaseGame` test subclass or the same wiring helper.
2. For shake-during-freeze: drive `Schedule`/`World.update` with `GameplayFreeze` active and `ScreenShakeSystem` registered once; assert per-tick decay from `VisualOffset`/shake component state.
3. For resim: set `world.isReSimulating` the same way rollback resimulation does (`packages/core` public/internal API — use the documented test seam; do not write private fields directly).
4. Keep tests deterministic (fixed delta, no timers, seeded `renderRandom` if needed).

## Edge Cases

- Resimulation of a frame that requested screen shake (shake must survive as presentation; no double time decay).
- Shake expired mid-freeze (offset returns to zero once, stays zero).
- Multiple `PlaySFX` events queued in the same frame during resim (all suppressed).
- `AudioPlayer` resource vs `Audio` fallback resource resolution in `ContactDamageUtils` — cover at least the resource-present path.

## Test Evidence Path

`production/qa/evidence/ST-021/` (Jest output, sign-off addendum diff, CI/guardrails result).

## Definition of Done

- [ ] AC-01…AC-08 verified; evidence recorded
- [ ] Sign-off condition #3 closed (or waiver explicitly recorded with owner + date)
- [ ] Sprint status + register/carryover table updated
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- No new gameplay/juice features; no retuning of shake intensity or hit-stop duration.
- No UI/audio design changes.
- Depends on: none. Shares `4c8ac47d` implementation with ST-020/ST-023 context only.
