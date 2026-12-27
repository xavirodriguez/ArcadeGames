# ST-027: God-file split plan for Flappy screen + FlappyBirdGame (TD-002-SPIKE)

> **Epic:** EP-001 (Core ECS & Determinism) — Flappy Bird debt (TD-002 spike)
> **Status:** BACKLOG (Nice-to-have; gated on ST-018 passing)
> **Type:** spike (Config/Data)
> **Priority:** P3
> **Estimate:** 1 day
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-002-SPIKE` (`docs/tech-debt-register.md` TD-002 — L, backlog after TD-010) |
| **Gate** | ST-018 (TD-010-slice) must be done first |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-002-SPIKE |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- `TD-002`: god files/functions — `src/games/flappybird/rendering/FlappyBirdCanvasVisuals.ts` (911 lines), `src/games/flappybird/rendering/FlappyBirdSkiaVisuals.ts` (881), `src/games/flappybird/FlappyBirdGame.ts` (678), `src/app/flappybird/index.tsx` (637, `FlappyBirdScreen` ~354 lines mixing boot, theme, daily, multiplayer, keyboard/touch, mutators, sub-components and styles).
- No split plan exists yet; the register prefers the TD-010 test safety net first.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | Plan doc exists (recommended: `docs/specs/td-002-god-file-split-plan.md`) mapping the seams of `FlappyBirdGame.ts`, `src/app/flappybird/index.tsx` and both visuals god files: responsibilities extracted, target files, public surface kept stable | Doc + evidence in `production/qa/evidence/ST-027/` |
| AC-02 | Split is ordered into **incremental, behavior-preserving steps** with per-step estimate; each step names the regression tests that protect it (existing Flappy suites + ST-018 harness where relevant) and the risk/rollback | Doc |
| AC-03 | The plan identifies hooks/dependencies between `FlappyBirdScreen` and `FlappyBirdGame` that must not be broken (session hook contract, theme resolution via `resolveFlappyTheme`, multiplayer wiring, restart path) and flags any already-known debt overlap (TD-005, TD-010) without expanding scope | Doc |
| AC-04 | The first split story is written up ready for `/story-readiness` (draft story or step spec), scoped to one seam, ≤ 3 dev-days | Doc section / draft file |
| AC-05 | **No production code changed** (`git diff --stat` on `src/` and `packages/` empty) | Diff stat |

## Technical Specification

1. For each god file, list responsibilities and lines; mark pure moves vs logic changes (prefer pure moves; any logic change becomes its own step with tests).
2. Define target module boundaries following repo conventions (hooks / rendering / systems / screen subcomponents) and the project's interface rule (expose clear interfaces, no concrete-class coupling).
3. Sequence steps to keep diffs reviewable (e.g. screen: extract style/subcomponent/module splits; Game: split registration, state accessors, network adapters), each independently shippable.
4. Record which existing tests cover each step and where gaps require a test to be added first.

## Edge Cases

- `src/app/flappybird/index.tsx` is an Expo Router route file — splitting must keep the route export intact and avoid changing deep links/identifiers (see naming contract).
- Do not fold TD-003 (Canvas/Skia dedup) into the plan beyond noting the shared files; coordinate with ST-026 output if available.
- Keep RN/Skia code out of `@arcadekernel/core`-only layers (boundary linters).

## Test Evidence Path

`production/qa/evidence/ST-027/` (spike doc link/copy, file-size/function-length inventory, diff stat showing no prod change).

## Definition of Done

- [ ] AC-01…AC-05 verified
- [ ] First split story ready for `/story-readiness` (no `/dev-story` yet)
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- Depends on ST-018 being complete.
- No production refactor in this story.
