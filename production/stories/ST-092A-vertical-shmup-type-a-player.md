# ST-092A: Type-A Player — Power L1–L4, Options, Focus, Hitbox

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** IN_PROGRESS (implemented 2026-12-13; pending `/code-review` per DoD. AC-05 partial by design: no respawn path exists in code — respawn i-frames belong to ST-097A)
> **Type:** Logic
> **Estimate:** 4 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-006-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.1` (Player Ship System; §3.1.2 Power, §3.1.3 Options, §3.1.4 Hitbox & Graze) |
| **ADR Refs** | ADR-001 (Determinism) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.1; slice spec `design/vertical-slice-v1.md` §3 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Power levels L1–L4 at thresholds 8/24/38; shot density per level | `VerticalShmupPower.test.ts` (new) |
| AC-02 | Power loss on miss: −1 level (floor L2; recovery rules in ST-097A) — level transition tested here | `VerticalShmupPower.test.ts` |
| AC-03 | 2 options orbit the player and fire with level-scaled density | `VerticalShmupPower.test.ts` (position/damage assertions) |
| AC-04 | Focus: speed 300→100 px/s, hitbox rendered (2 px visual), collision radius 2.5 px | Unit test + `VerticalShmupSimulationContracts.test.ts` still green |
| AC-05 | Lives: start 3, max 5, respawn 2 s i-frames (respawn flow w/ ST-097A) | Unit test |

---

## Technical Specification

### Existing code to reuse
- `EntityFactory.createPlayer`, `PlayerBulletPool` (`EntityPool.ts`), `ShmupInputSystem`, `MovementSystem` (core).
- Graze hitbox constants in graze system (`ShmupGrazeSystem`) — reuse the 18 px graze ring; hitbox is separate (focus).

### New work
- Power component/state on player: current P count, level derived from thresholds (8/24/38). Carriers authored (36–40 total per stage) are data — see ST-093A; this story consumes pickups.
- Shot-density table L1–L4 (streams/options fire rates) as typed config; deterministic, tick-based cooldowns (no accumulated `dt`).
- Options: 2 entities parented/orbiting via components (no system instance state); they inherit graze/score immunity like the player.
- Focus input flag from `ShmupInputSystem` (ST-099A owns arbitration); speed multiplier + hitbox visibility in both renderers (Canvas/Skia parity, ADR-002).

### Determinism Requirements (ADR-001)
- All tuning in serializable config/components; sub-seed derivation for any patterned randomness; no `Math.random()`.

---

## QA Test Cases

- **AC-01** Given P=7/8/24/38, When thresholds crossed, Then level = L1/L2/L3/L4 and shot count matches the table.
- **AC-03** Given L4, When options fire for 120 ticks, Then option bullet count = expected table value; options never take damage.
- **AC-04** Given focus on/off, When player moves 60 ticks, Then distance ratio ≈ 100/300; graze ring visible only in focus.

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupPower.test.ts` (new).

---

## Definition of Done

- [ ] All ACs verified with tests; shmup suite green
- [ ] `pnpm run test:ci` + guardrails green
- [ ] Overflow L4→score rule tested (P beyond max converts to score)

---

## Out of Scope / Dependencies

- Carrier placement/validation → ST-093A. Miss economy details → ST-097A. Input arbitration → ST-099A.
- Depends on: ST-091A. Unlocks: ST-097A.

## Notes

> Numbers are locked by the M0 decisions (2026-12-04): thresholds 8/24/38, L4=38. Do not retune here — balance changes go through ST-103A with the economy sheet.
