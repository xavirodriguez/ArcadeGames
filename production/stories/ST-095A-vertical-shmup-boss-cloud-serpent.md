# ST-095A: Cloud Serpent Boss — 3 Phases, 45 s/Phase, Capture/Timeout

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13; Cloud Serpent 3-phase boss implemented; AC-01/02/03/04 pass; boss events wired for ST-096A scoring + ST-097A bomb seam; rollback-safe via snapshot-registered ShmupBossResult)
> **Type:** Logic
> **Estimate:** 3 days
> **Assignee:** ai-programmer
> **Reviewer:** game-designer
> **Sprint:** sprint-007-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.4` (Boss System; §3.4.2 Phase Design, §3.4.3 Boss Scoring) |
| **ADR Refs** | ADR-001 (Determinism) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.4; slice boss spec `design/vertical-slice-v1.md` §2 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Cloud Serpent: 3 phases (wind+rings → spiral/focus-graze → lightning/beam telegraph), 900–1,200 HP total | `VerticalShmupBossPhase.test.ts` (extend) + `VerticalShmupBoss.test.ts` |
| AC-02 | Phase timeout 45 s; global cap = phases × 45 s (Stage 1 = 135 s); timeout → `TIMEOUT`, no capture bonus | Timeout unit tests |
| AC-03 | `CAPTURED` pays 250k and +1 bomb (bomb economy in ST-097A); stage clear result reported to ST-091A runtime | Scoring hook test (feeds ST-096A) |
| AC-04 | Boss completable no-miss by designer (SLICE-02 / AC-04) | Playtest evidence in ST-103A (`PT-vshmup-boss.md`) |

---

## Technical Specification

### Existing code to reuse
- `boss/bossPatterns.ts`, `boss/bossPhase.ts`, `boss/bossWaves.ts`, `boss/bossMath.ts`, `systems/ShmupBossPhaseSystem.ts`; tests `VerticalShmupBoss.test.ts`, `VerticalShmupBossPhase.test.ts`, `VerticalShmupBossWaves.test.ts`, `VerticalShmupSpiralPattern.test.ts`.

### New work
- Phase machine driven by HP thresholds + tick timers (45 s/phase = 2,700 ticks; global 135 s = 8,100 ticks); phase transitions clear/re-seed patterns deterministically.
- Phase 3 lightning: telegraph (fixed angle/position at lock) → active → fade; collision capsule at 70% hitbox (roadmap M5-01/02 geometry tests). Beam graze is **out of v1.0** unless boss needs it (F6b deferred).
- Timeout resolution: `TIMEOUT` result, capture bonus suppressed, stage still completes (no soft-lock).

### Determinism Requirements (ADR-001)
- Pattern state per boss entity; no shared RNG across phases; timers in ticks.

---

## QA Test Cases

- **AC-02** Given a boss at 1 HP stalled, When tick 8,100 elapses, Then result = `TIMEOUT`, capture bonus = 0, no further spawns.
- **AC-03** Given boss destroyed at tick < cap, When cleared, Then score += 250k exactly once.
- **AC-01** Given phase boundaries, When HP crosses thresholds, Then patterns switch at the exact tick, identically across seeds 1..10.

---

## Test Evidence Path
Extended `src/games/vertical-shmup/__tests__/VerticalShmupBossPhase.test.ts`; AC-04 evidence via ST-103A.

---

## Definition of Done

- [ ] 3 phases + timeout/capture rules tested; existing boss suites green
- [ ] `test:ci` + guardrails green
- [ ] No-miss clear demonstrated (designer run recorded in ST-103A)

---

## Out of Scope / Dependencies

- Scoring v2 accounting → ST-096A. Bomb +1 on capture → ST-097A. Beam **graze** → 1.x (EP-009B).
- Depends on: ST-091A (stage runtime consumes result). Unlocks: ST-103A AC-04 evidence.

## Notes

> Beam-in-phase-3 decision recorded at M0 (F6a). If playtests show the beam reads unfair, the cut lever is telegraph duration — not removing the phase.
