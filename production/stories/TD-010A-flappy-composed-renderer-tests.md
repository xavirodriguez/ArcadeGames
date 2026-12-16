# TD-010A: Composed renderer+drawer tests for Flappy Bird (both backends × both themes)

> **Epic:** Tech debt (register TD-010 slice; sprint 002)
> **Status:** Ready
> **Type:** Integration
> **Priority:** P2
> **Estimate:** 3 days (slice locked to composed drawer placement tests)
> **Assignee:** engine-programmer
> **Reviewer:** lead-programmer
> **Sprint:** 2 (`production/sprints/sprint-002-flappy-tech-debt.md`)
> **Created:** 2026-12-16
> **Derived from:** `docs/tech-debt-register.md` TD-010 (Test Debt)

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | N/A — tech-debt story; requirement source is the debt register (no GDD covers renderer test seams) |
| **ADR Refs** | ADR-002 (Dual Renderer Architecture); `docs/architecture/control-manifest.md` §7 |
| **GDD Coverage** | None (engineering debt; no gameplay requirement changed) |
| **Epic** | None (register item) |
| **Evidence** | `production/qa/evidence/sprint-002/TD-010A/` (test run output + mutation note) |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Composed tests use the **real** `CanvasRenderer` and `SkiaRenderer` with the **real** theme drawers (bird, pipe, ground) — no `any` mock renderer standing in for the backend | `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` |
| AC-02 | Both backends × both themes are exercised (Canvas×Neon, Skia×Neon, Canvas×OfficePaper, Skia×OfficePaper) | Test matrix in the same file |
| AC-03 | Each drawer draws in **LOCAL** space: asserted origin equals entity world position minus camera, and the double-translated origin (`world + (world − camera)`) is absent | MatrixTracker assertions |
| AC-04 | The harness demonstrably catches the failure mode: a deliberately double-translating drawer produces the doubled origin (negative check) | Dedicated negative-check test case |
| AC-05 | No unrelated Flappy test changes; Flappy Jest project stays green | `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand` |

---

## Technical Specification

### Context

`docs/agents/OPERATING_CONTRACT.md` §7 records the Hit & Run class of bug: shape drawers must draw in LOCAL coordinates because both backends pre-translate to the entity's world position (minus camera) before invoking `draw`. A theme/drawer that translates again by absolute coordinates draws actors off-screen. Flappy's composed Canvas+Skia coverage was previously architecture/import-level only (TD-010), so a local-space regression in a Flappy drawer would not be caught.

### Approach

- Build a real `FlappyBirdGame` world per theme (`officePaperTheme` for OfficePaper; default for Neon), `await game.init()`.
- Add a `Camera2D` entity (Flappy has none) so the camera transform is a controlled variable: `x = CAMERA_X`, `y = 0`, `zoom = 1`.
- Create an entity of each drawable kind (bird spawned at init; `createPipe(...)` for top/bottom pipes; ground spawned at init), and render with the real backend renderer, registering the real theme drawers from `neonThemeModule` / `officePaperThemeModule`.
- Use a matrix-tracking mock surface (Canvas2D and Skia variants) to record the translation component at each draw operation, mirroring `src/games/hitandrun/rendering/__tests__/HitRunRenderComposition.test.ts`.

### Out of Scope

- Isolated tests for pipe-movement/announcement/render/encounter systems (other half of TD-010).
- Screen↔server wiring test and the multiplayer room contract (blocked on TD-001 product decision).
- Visual pixel diffs / screenshot testing.

### Dependencies

- None blocking. Flappy Jest project must be green before the change.
- Optional: `SpriteRegistry.init()` is not required; drawers fall back procedurally when sheets are not loaded.

---

## Test Evidence Path

`production/qa/evidence/sprint-002/TD-010A/report.md` (jest output for the new suite + note on the negative check).

---

## Definition of Done

- [ ] AC-01…AC-05 verified
- [ ] New suite green in the Flappy Jest project
- [ ] No production code changed (test-only slice)
- [ ] Negative check documented
