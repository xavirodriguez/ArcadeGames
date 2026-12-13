# ST-097A: Bombs, Deathbomb, Miss/Respawn Power Loss

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13; bomb/deathbomb/miss/respawn implemented; AC-01/02/03/04 pass; ADR-001 violation fixed — removed mutable bombHeld from ShmupBombSystem; bombHeld now snapshot-safe ShmupBombInput resource)
> **Type:** Logic
> **Estimate:** 2 days
> **Assignee:** gameplay-programmer
> **Reviewer:** game-designer
> **Sprint:** sprint-006-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.1` (Player; bombs/deathbomb) + `GDD-VSHMUP-03.5` (scoring interplay) |
| **ADR Refs** | ADR-001 (Determinism) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.1; slice rules `design/vertical-slice-v1.md` §3; economy `design/balance/vertical-shmup/economy.md` |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Bomb: clears bullets, 3 s i-frames, consumes 1; stock start/max 3, +1 on boss capture, **no graze reward** | `VerticalShmupBombContract.test.ts` + `VerticalShmupBombRewards.test.ts` (existing — extend) |
| AC-02 | Deathbomb: lethal hit within 12-tick window + bomb input ⇒ death cancelled, bomb consumed, no-miss + multiplier preserved | Window boundary tests (tick 11 saves, tick 13 misses) |
| AC-03 | Miss: life −1, power −1 (floor L2, recovery per ST-092A), bombs → `max(b, 2)`, 2 big-P recovery drops, 2 s respawn i-frames | L2/L3/L4 transition tests |
| AC-04 | No hit-stop on lethal impact; freeze only on bomb activation (ordering vs hit-stop system) | Ordering test (roadmap M2-03) |

---

## Technical Specification

### Existing code to reuse
- `systems/ShmupBombSystem.ts`, `systems/ShmupSingleHitGuardSystem.ts`, `ShmupJuiceHelpers` (freeze authority — see `docs/F0_CONTRACT_CONSOLIDATION_AUDIT.md`: use canonical `requestHitStop`, not the shadowed helper), bomb tests above.

### New work
- Deathbomb state machine in components: lethal-impact timestamp (tick), window check, cancel-death path. Window configurable (12 ticks default) for playtest tuning (ST-103A).
- Miss pipeline: life/power/bomb adjustments, cleanup of enemy bullets in radius, `noMiss`/`noBomb` run flags (ranking/feedback), respawn placement + i-frames.
- Capture hook: consume ST-095A `CAPTURED` result for +1 bomb (cap 3).

### Determinism Requirements (ADR-001)
- Window measured in ticks; no `Date.now()`; re-simulation safe (no closures over stale `world` — roadmap M1-05).

---

## QA Test Cases

- **AC-02** Given lethal hit at tick T and bomb input at T+11, Then player survives with bombs−1 and no-miss intact; at T+13, Then miss applies.
- **AC-03** Given L4 + 0 bombs miss, Then power→L3, bombs→2 after floor rule, recovery drops = 2 big P.
- **AC-01** Given 40 grazes, Then bombs unchanged (graze never grants bombs in v1.0).

---

## Test Evidence Path
Extended `src/games/vertical-shmup/__tests__/VerticalShmupBombContract.test.ts` + `VerticalShmupBombRewards.test.ts`.

---

## Definition of Done

- [ ] Deathbomb window + miss economy tested at boundaries; bomb suites green
- [ ] Freeze authority routed through canonical `requestHitStop`
- [ ] `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Power thresholds → ST-092A. Capture bonus value → ST-095A/ST-096A. Feel tuning → ST-103A playtests.
- Depends on: ST-092A. Unlocks: ST-103A (deathbomb feel evidence).

## Notes

> The "no graze reward" rule is a locked M0 economy decision — graze-farming bombs was the exploit it killed (economy sheet). Any change requires economy re-simulation.
