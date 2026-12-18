# ST-023: Per-world JuiceOrchestrator rebind (TD-005 narrowed scope)

> **Epic:** EP-001 (Core ECS & Determinism) — Flappy Bird debt (TD-005)
> **Status:** READY_FOR_DEV (created 2026-12-18; scope narrowing **confirmed** 2026-12-18)
> **Type:** tech-debt / architecture (Integration)
> **Priority:** P2
> **Estimate:** 1 day (narrowed from 2 days in the original plan)
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-16 · **Rebaselined:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-005` (`docs/tech-debt-register.md`) — narrowed 2026-12-18 (scope confirmed by user 2026-12-18) |
| **Contract refs** | `docs/architecture/control-manifest.md` §3 (no gameplay state on system instances; no stale world); `packages/core/src/runtime/BaseGame.ts:1018` (world swap on restart) |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-005 (updated 2026-12-18) |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- `isMultiplayer` **already** reads the world resource `FlappyBirdMultiplayerMode` at `src/games/flappybird/systems/FlappyBirdInputSystem.ts:19` — that half of TD-005 landed in `4c8ac47d`. Do not redo it.
- Remaining issue: `private juice?: JuiceOrchestrator<FlappyBirdComponentRegistry>` (`FlappyBirdInputSystem.ts:16`) lazily created with `this.juice ??= new JuiceOrchestrator(world)` (line 96). `BaseGame.restart()` swaps the `World`; the system instance keeps the orchestrator bound to the **first** world — stale-world risk.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | The system holds no orchestrator reference that outlives its world: after a restart/world swap, `bird:flap` triggers juice effects in the **new** world (orchestrator is created/bound per world, e.g. via `WeakMap<World, JuiceOrchestrator>`, a world resource, or per-world accessor) | Diff + test output |
| AC-02 | `src/games/flappybird/__tests__/FlappyRestartWorld.test.ts` exists and passes in the Flappy Jest project; cases: restart swaps world ⇒ `bird:flap` lands in the new world, not the old; restart while a juice effect is active; restart with a pending buffered input (pairs with ST-020); system instance exposes no mutable state surviving restart (aside from world-keyed caches) | Jest output in `production/qa/evidence/ST-023/` |
| AC-03 | Multiplayer mode remains read from the world resource (guard test exists so the already-landed fix cannot regress) | Test case |
| AC-04 | No new `any`/type casts; no mutable gameplay state stored on the system instance; snapshot/rollback behavior unchanged | Typecheck + ratchet result |
| AC-05 | `pnpm run check:agent-guardrails` + Flappy Jest project green | Command output |

## Technical Specification

1. Inspect `JuiceOrchestrator` (`src/games/shared/rendering/JuiceOrchestrator.ts`) to pick the binding mechanism: if it registers world-scoped listeners/state on construction, either (a) key instances by world in a `WeakMap<World, JuiceOrchestrator>`, or (b) store the orchestrator as a world resource (`world.setResource(...)`) so it travels with the world lifecycle. Avoid recreating per flap (allocation churn in hot path).
2. Drive the test through the real `FlappyBirdInputSystem.update(world, dt)` with a flap press + `FlappyState`/`Juice`-listening fixture; simulate the swap the same way `BaseGame.restart()` does (check `BaseGame.ts:1018` for the public test seam) rather than hand-rolling fake world objects.
3. Do not touch the `isMultiplayer` world-resource read beyond asserting it.

## Edge Cases

- Restart while a juice effect is mid-play.
- Restart with a pending buffered flap (`flapBufferRemaining > 0`).
- Two worlds alive simultaneously (e.g., tests) must not share an orchestrator instance state.
- Re-simulation tick: no juice trigger while `world.isReSimulating` (mirror existing guard at line 88).

## Test Evidence Path

`production/qa/evidence/ST-023/` (Jest output, guardrail result, diff stat).

## Definition of Done

- [ ] AC-01…AC-05 verified; evidence recorded
- [ ] TD-005 moved to *Resolved items* with narrowed-scope note + commit/test evidence
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- **Sequenced after ST-020** (same file — avoid merge churn).
- Explicitly not in scope: redoing the multiplayer-flag work; building a restart UI flow; touching `JuiceOrchestrator` contracts unless required for the rebind.

## Notes

> **Scope confirmed 2026-12-18:** narrowed scope accepted for Sprint 002 — only the per-world `JuiceOrchestrator` rebind + restart test. The multiplayer-flag work stays done (already in `4c8ac47d`); do not redo it.
