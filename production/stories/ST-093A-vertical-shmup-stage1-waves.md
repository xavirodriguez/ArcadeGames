# ST-093A: Stage 1 Waves + Mid-Boss + Authored Carriers

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** IN_PROGRESS (implemented 2026-12-13; pending `/code-review` per DoD. ⚠️ Stage-duration mismatch flagged for designer: bundled budgets A180t/B240t/C180t ≈ 3–4 s/section vs slice doc 60–90 s — waves sized to current budgets, retune is a designer decision)
> **Type:** Logic (Config/Data for the wave table)
> **Estimate:** 3 days
> **Assignee:** level-designer
> **Reviewer:** game-designer
> **Sprint:** sprint-007-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.2` (Enemy & Wave System; §3.2.2 Wave Structure, §3.2.4 Spawn Determinism) |
| **ADR Refs** | ADR-001 (Determinism) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.2; slice structure `design/vertical-slice-v1.md` §2 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Stage 1 wave table: 3 sections (A/B/C), 12–16 formations, authored as validated JSON | Schema tests (invalid JSON / out-of-range sums fail) |
| AC-02 | Authored power carriers sum to 36–40 units; no random 15% drops | Validation test + spawn-log assertion |
| AC-03 | 1 mid-boss at end of section B: 2 patterns, ~300–400 HP, 20–30 s; completable in automated harness | `VerticalShmupWaves.test.ts` (new) + boss-phase tests green |
| AC-04 | Spawn determinism: `(stageSeed, spawnId, purpose)` derivation; kill-order-independent streams | Two-enemy interleaving test (roadmap M1-03) |

---

## Technical Specification

### Existing code to reuse
- `ShmupSpawnSystem`, `ShmupWaveAnnouncementSystem`, `EnemyArchetypes.ts`, `EntityFactory.createEnemy`, `ShmupBossPhaseSystem` (mid-boss reuses the boss-phase machinery with a mid-boss config), `VerticalShmupBossWaves.test.ts`.

### New work
- Wave/formation JSON schema + loader with fail-fast validation (types, counts, carrier sum ∈ [36,40]).
- Formation definitions (12–16): drones, interceptors, turrets, spinners, kamikaze, carriers — per `design/vertical-slice-v1.md` §2 didactic roles.
- Mid-boss entity + 2-pattern config; section-B gate: stage does not advance to C until mid-boss resolved (destroyed; timeout behavior per level-designer — default: destroyed required).
- Per-enemy pattern state in components; no shared RNG draws on fire (roadmap M1-03).

### Determinism Requirements (ADR-001)
- `spawnId` serialized in game state; sub-seeds derived per spawn. Same seed + inputs ⇒ identical waves regardless of kill order.

---

## QA Test Cases

- **AC-01** Given malformed wave JSON, When loaded, Then validation fails with a field-level error.
- **AC-02** Given a table summing to 35 or 41 carriers, When validated, Then load fails; 36–40 passes.
- **AC-04** Given two seeds, When enemies are killed in different orders, Then subsequent spawn streams/hashes are identical.

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupWaves.test.ts` (new); schema fixtures alongside.

---

## Definition of Done

- [ ] Wave table authored, validated, deterministic across 10 seeds (staged)
- [ ] Mid-boss completable start-to-clear in harness
- [ ] Shmup suite + `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Boss (Cloud Serpent) → ST-095A. Stage runtime → ST-091A. Carrier→power consumption → ST-092A.
- Depends on: ST-091A. Unlocks: ST-103A (balance evidence).

## Notes

> Mid-boss is the designated first cut if M3 slips (`design/vertical-slice-v1.md` §2). If cut, ST-091A's section-B gate must degrade gracefully — keep the config flag.
