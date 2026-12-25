# ST-026: Breakdown spike — split Flappy Canvas/Skia duplication into story-sized slices (TD-003-SPIKE)

> **Epic:** EP-002 (Dual Renderer) — Flappy Bird debt (TD-003 spike)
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
| **Debt ID** | `TD-003-SPIKE` (`docs/tech-debt-register.md` TD-003 — XL, backlog after TD-010) |
| **Gate** | ST-018 (TD-010-slice composed-render safety net) must be done first |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-003-SPIKE |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- `TD-003` is XL (~2,300 duplicated lines across 4 visual files): `src/games/flappybird/rendering/FlappyBirdCanvasVisuals.ts` (911), `src/games/flappybird/rendering/FlappyBirdSkiaVisuals.ts` (881), `src/games/flappybird/mods/officePaper/OfficePaperCanvasVisuals.ts`, `src/games/flappybird/mods/officePaper/OfficePaperSkiaVisuals.ts` (layout/geometry re-implemented per backend).
- The register defers TD-003 until the composed render safety net exists; ST-018 supplies that net.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | Spike doc exists (recommended: `docs/specs/td-003-duplication-breakdown.md`) and enumerates the duplicated draw-logic families (theme × backend) with file/line anchors and measured duplication evidence (`pnpm run check:duplication` hotspot output or jscpd report) | Doc + output in `production/qa/evidence/ST-026/` |
| AC-02 | The work is broken into **story-sized slices, each ≤ 3 dev-days**, with per-slice: files touched, extracted shared contract (backend-neutral layout/geometry), regression test dependency (ST-018 matrix), and dependency order | Doc |
| AC-03 | Each slice is behavior-preserving by construction (no intended visual change; parity asserted via the ST-018 harness) and identifies which existing metrics/ratchet baselines will move | Doc |
| AC-04 | The first slice is written up ready for `/story-readiness` (draft story or slice spec) | Doc section / draft file |
| AC-05 | **No production code changed** (`git diff --stat` on `src/` and `packages/` empty) | Diff stat |

## Technical Specification

1. Inventory the duplication: per theme (neon, office-paper) and per backend (Canvas, Skia), map each drawer/helper pair (bird, pipe, ground, background, HUD) to file/line ranges.
2. Distinguish pure geometry/layout decisions (extract candidates) from backend paint calls (stay in drawers); note where extraction already exists (e.g. shared helpers) and why duplication persists.
3. Propose slice order: lowest-risk, highest-duplication families first; each slice must land independently behind ST-018 tests.
4. Estimate each slice and state the post-slice expected dup-line/ratchet delta qualitatively (exact baseline update happens when the slice lands).

## Edge Cases

- Shared layout extraction must not alter per-theme art direction (neon vs office-paper can differ intentionally).
- Backend-only constraints (Skia shader/paint APIs vs Canvas2D gradient/fill) must remain in backend drawers.
- Do not fold TD-002 (god files) into the same slices unless a slice naturally requires it — note overlaps instead.

## Test Evidence Path

`production/qa/evidence/ST-026/` (spike doc link/copy, jscpd/hotspot output, diff stat showing no prod change).

## Definition of Done

- [x] AC-01…AC-05 verified (`production/qa/evidence/ST-026/evidence.md`, `docs/specs/td-003-duplication-breakdown.md`)
- [x] First slice ready for `/story-readiness` (`production/stories/DRAFT-td-003-slice-1-primitives-and-hud.md`, no `/dev-story` yet)
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- Depends on ST-018 being complete.
- No production refactor, no new tests in this story.
