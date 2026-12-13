# ST-094A: Bullet Patterns + 512/128 Budget + Spatial Hash

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** ⛔ BLOCKED — ADR-011 is Proposed; run `/architecture-decision` to advance it to Accepted before starting
> **Type:** Logic
> **Estimate:** 4 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-006-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.3` (Bullet System; §3.3.3 Bullet Limits) |
| **ADR Refs** | **ADR-011 (512 enemy + 128 player budget, deterministic rejection) — PROPOSED** |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.3; perf AC-01 (`production/qa/vshmup-v1-acceptance.md`) |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Enemy bullet pool hard-capped at 512, player pool at 128; the 513th spawn follows ADR-011's deterministic policy (reject/priority/replace per the accepted ADR) | `VerticalShmupBulletBudget.test.ts` (new) |
| AC-02 | No allocations in the hot path; prewarm at init; pool reset restores graze/TTL/phase state fully | Reuse test (roadmap M1-07) |
| AC-03 | Spatial hash updated per tick; queries return identical results at 30/60/120 fps render | FPS-invariance test (roadmap M1-11) |
| AC-04 | 10 seeds × 120 s hash-stable with budget enforcement active | Golden hashes in CI |

---

## Technical Specification

### Existing code to reuse
- `EntityPool.ts` (`PlayerBulletPool`, `EnemyBulletPool`, `ParticlePool`), `BulletPatternSystem`, `boss/bossPatterns.ts`, `VerticalShmupParticlePool.test.ts`, `VerticalShmupProjectileTagging.test.ts`.
- Current state (M0 gate, `production/qa/gates/M0.md`): **no active cap exists** — this story adds enforcement once ADR-011 is Accepted.

### New work (after ADR-011 acceptance)
- Enforce caps at spawn call-sites per the ADR policy; overflow behavior deterministic and identical across seeds/renderers.
- 7 bullet types typed config (GDD §3.3.1); pattern emitters read state from components only.
- Spatial hash maintenance in the collision phase; document query cost at 512.

### Determinism Requirements (ADR-001/004/011)
- Rejection order must not depend on Map/Set iteration order or `dt`. Same inputs ⇒ same accepted/rejected set.

---

## QA Test Cases

- **AC-01** Given 512 live enemy bullets, When a 513th spawn is requested, Then the ADR-011 policy outcome occurs and the resulting hash is identical across 2 runs.
- **AC-02** Given a released bullet re-acquired, When re-spawned, Then graze/TTL/phase fields equal fresh-spawn values.
- **AC-03** Given identical input streams, When rendered at 30 vs 120 fps, Then sim hashes per tick match exactly.

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupBulletBudget.test.ts` (new) + golden hashes.

---

## Definition of Done

- [ ] ADR-011 Accepted (prerequisite — unblocks this story)
- [ ] Caps enforced; perf profile feeds ST-103A (AC-01)
- [ ] `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Boss pattern content → ST-095A. Device perf/soak evidence → ST-103A.
- Depends on: ADR-011 acceptance. Unlocks: ST-103A perf evidence.

## Notes

> ⛔ **Blocked on ADR-011.** The technical-director must accept the ADR (policy for bullet 513: rejection vs priority vs replacement) before implementation starts. The ADR already exists at `docs/architecture/ADR-011-shmup-bullet-budget.md`.
