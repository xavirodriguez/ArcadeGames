# ST-018: Composed renderer+drawer tests for Flappy Bird (both backends × both themes)

> **Epic:** EP-002 (Dual Renderer) — Flappy Bird debt slice (TD-010-slice)
> **Status:** READY_FOR_DEV (created 2026-12-18, Sprint 002 rebaseline)
> **Type:** test-debt (Integration)
> **Priority:** P1
> **Estimate:** 3 days
> **Assignee:** qa-tester + gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-16 · **Rebaselined:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-010-slice` (`docs/tech-debt-register.md`) — scoped slice, not full TD-010 |
| **Contract refs** | `docs/agents/OPERATING_CONTRACT.md` §7 (drawer draw-space / double-translation guards); `docs/architecture/control-manifest.md` |
| **Architecture refs** | Dual renderer (Canvas2D `@tiny-aster/renderer-canvas` / Skia `@tiny-aster/renderer-skia`); real drawers resolved by `resolveFlappyTheme(packId)` (`src/games/flappybird/mods/registry.ts`) |
| **Precedent** | `src/games/hitandrun/rendering/__tests__/HitRunRenderComposition.test.ts` (renderer+real drawer composition + matrix tracker mock) |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-010-slice |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- The test file named in the original QA plan (`src/games/flappybird/__tests__/FlappyRenderComposition.test.ts`) **does not exist**. Existing Flappy tests are architecture/import checks, input/lifecycle tests and unit tests of helpers — no composed renderer+drawer test.
- Production registration to exercise: `FlappyBirdGame.initializeRenderer(renderer)` (`src/games/flappybird/FlappyBirdGame.ts:557-598`) registers `bird`, `pipe`, `ground` shapes, `screenBackground`/`viewportBackground` effects and the `mission_hud` effect from `resolveFlappyTheme(packId)` for `renderer.type === "canvas"` and `"skia"`. Themes: `neon` and `office-paper` (`src/games/flappybird/mods/types.ts`, `mods/registry.ts`).
- Entities are drawn by `buildRenderPlan(world)` + `renderer.render(world, ctx)`; camera is a `Camera2D` entity; screen shake is a `VisualOffset`.
- `FlappyBirdCanvasVisuals.ts` (911 lines) / `FlappyBirdSkiaVisuals.ts` (881 lines) + OfficePaper drawers are the drawers under test.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | New `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` composes the **real** `CanvasRenderer` and the **real** `SkiaRenderer` with the **real** Flappy drawers from `resolveFlappyTheme` for both themes (`neon`, `office-paper`). No mock-only renderer and no `as any` introduced | Test file + run output in `production/qa/evidence/ST-018/` |
| AC-02 | For each backend × theme, bird, pipe and ground entities drawn via `buildRenderPlan` + `renderer.render` land at the expected local draw-space origin (`world − camera`, tolerance ≤ 1px). The same assertions fail if a drawer re-translates by absolute snapshot coordinates (double-translation) or draws outside the viewport (guarded with a deliberately wrong stub drawer / recorded doubled origin) | Test output; failure-mode assertions visible in test |
| AC-03 | Camera scroll and `VisualOffset` (screen shake) move actors and world-anchored geometry together: relative placement between bird, pipe and ground is preserved within tolerance during a shake offset | Test output |
| AC-04 | Drawer contract violations fail loudly: a bare-function drawer (missing `.draw`) is rejected by the renderer registration/validation path, and drawing without an initialized presentation session does not silently no-op | Test output |
| AC-05 | Suite runs in the Flappy Jest project (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`); `pnpm run check:agent-guardrails` passes | Command output recorded |
| AC-06 | No production code change unless the test exposes a real rendering defect; any defect gets a separate commit + register note and a dedicated regression assertion | `git diff --stat` summary in evidence |

## Technical Specification

1. Model the harness on `HitRunRenderComposition.test.ts`: matrix-tracking canvas/skia mocks that record effective `translate`/`transform` origins and `fillRect` origins, `jest.mock("@shopify/react-native-skia", ...)` as there, and a `World<FlappyBirdComponentRegistry>` with `GameConfig`/`ScreenConfig`, `Camera2D` and minimal Bird/Pipe/Ground entities.
2. Register drawers through `FlappyBirdGame.initializeRenderer(renderer)` if a headless game instance can be constructed in Jest; otherwise register from `resolveFlappyTheme(packId)` and add an assertion that the registered binding table matches the theme module (so test drift cannot hide a registration bug).
3. Assert per-cell expected draw-space origin with a tolerance, plus a "doubled origin" negative assertion helper (mirror HitRun's `hasOriginNear`/`DOUBLED_ORIGIN`).
4. Cover both backends × both themes in a parameterized matrix (4 cells; placement + shake offsets).
5. Explicitly **out of scope**: full TD-010 (screen↔server wiring test, isolated system tests), TD-010 spike slices, production visual changes, new snapshots.

## Edge Cases

- Drawer registered as bare function (must fail `typeof drawer?.draw === "function"`-style validation, per CONTEXT/QA plan).
- Missing/disposed presentation session at draw time.
- Viewport letterboxing (non-1:1 scale) — at least one assertion with a letterboxed viewport to prove the transform chain is not accidentally unit-scaled.
- `VisualOffset` zero vs active on the same frame.

## Test Evidence Path

`production/qa/evidence/ST-018/` (Jest output for the new file, matrix summary, guardrail result, diff stat).

## Definition of Done

- [ ] AC-01…AC-06 verified and recorded in `production/qa/evidence/ST-018/`
- [ ] Flappy Jest project green; agent guardrails green
- [ ] `TD-010` register row updated to note the slice landed; full-TD-010 remainder unchanged
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- Depends on: none (prerequisite for ST-026 and ST-027 spikes).
- Does not close TD-010 (full item) — only the composed-render slice.

## Notes

> The 2026-12-18 rebaseline confirmed the QA plan's "extend existing `FlappyRenderComposition.test.ts`" wording was incorrect: the file must be **created**. Keep the scope locked to composed drawer placement tests; the enabler value is the safety net before TD-003 / TD-002 refactors.
