# ST-096A: Scoring v2 — Graze, Kills, Extends, Bonuses (Model B)

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13; ScoringSystem v2 Model B implemented; AC-01/02/03 done, AC-04 partial by design — scripted 600-tick bot is roadmap M2-12; seams exposed for ST-097A/ST-103A)
> **Type:** Logic
> **Estimate:** 2 days
> **Assignee:** gameplay-programmer
> **Reviewer:** economy-designer
> **Sprint:** sprint-006-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.5` (Scoring & Graze) |
| **ADR Refs** | ADR-001 (Determinism) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.5; scoring model `design/balance/vertical-shmup/scoring-v2.md` (Model B provisional, M0) |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Graze: 18 px radius, once per bullet, +100, streak/decay in ticks, multiplier per Model B | `VerticalShmupGrazeContract.test.ts` (existing — extend) + `VerticalShmupScoringV2.test.ts` (new) |
| AC-02 | Kill values, boss/stage bonuses (incl. 250k capture from ST-095A) match the Model B sheet exactly | Scoring table tests vs `scoring-v2.md` |
| AC-03 | Extends at 500k / 1.2M / 2.5M (max lives 5); continue resets score and marks run `CONTINUE` (ranking exclusion in ST-102A) | Unit tests |
| AC-04 | Anti-farm: slow-bullet graze suppression, respawn-i-frame graze lockout, per-bullet once-only, multiplier cap enforced | Bot/exploit tests (roadmap M2-12) |

---

## Technical Specification

### Existing code to reuse
- `systems/ShmupGrazeSystem.ts` + `VerticalShmupGrazeContract.test.ts` (graze counting exists).
- Reproducible model scripts: `node design/balance/vertical-shmup/score-model.mjs` — the implementation must match the sheet; re-run after any numeric change (M0 rule).

### New work
- `ScoringSystem` (new, stateless): kill table, graze multiplier with streak decay in ticks, extend thresholds, stage/boss bonuses, continue reset. All state in `ShmupGameState`/components.
- Telemetry events for ST-103A balance checks (first death, max power, captures/timeouts, continues) — local only, no PII.
- Number formatting (comma groups) consistent with HUD (ST-102A).

### Determinism Requirements (ADR-001)
- Integer scoring only; multiplier decay by tick count, never wall-clock. Same input stream ⇒ identical score at full Stage 1 (AC-02 M6).

---

## QA Test Cases

- **AC-01** Given one bullet passing the graze ring twice, When counted, Then graze increments exactly once; multiplier decays after the tick window.
- **AC-03** Given score crossing 500k with 5 lives held, When extend triggers, Then lives stay 5 (no overflow) and the extend is granted once.
- **AC-04** Given a scripted farming bot (slow bullets + respawn cycles), When run 600 ticks, Then score stays within the Model B anti-farm band (no unbounded growth).

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupScoringV2.test.ts` (new) + extended graze contract suite.

---

## Definition of Done

- [ ] Model B sheet values verified by tests; score-model script output matches
- [ ] Shmup suite + `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Bomb economy/deathbomb interaction → ST-097A. Ranking persistence → ST-102A.
- Depends on: ST-091A. Unlocks: ST-103A (score-band evidence).

## Notes

> Model B is **provisional** (M0 decision). If balance playtests force a retune, change `scoring-v2.md` + re-run the model script + update tests in the same commit — never code-only tuning.
