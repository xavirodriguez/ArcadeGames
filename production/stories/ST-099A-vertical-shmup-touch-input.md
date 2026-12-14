# ST-099A: Touch Input — Drag/Focus/Bomb Arbitration (Mobile-First)

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13). Pure arbitration module input/arbitration.ts (bomb > focus > drag, dead zone 10 px, ResolvedInputFrame for ST-098A), ShmupInputSystem consumes resolved frame, zero setState, haptics behind ShmupHapticsEnabled toggle. Verified: 24 suites / 195 tests green, typecheck exit 0.
> Deviation: auto-fire default-on only while touch source active; unconditional auto-fire deferred to ST-102A settings.
> **Type:** Integration
> **Estimate:** 2 days
> **Assignee:** ui-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-05.3` (Input) |
| **ADR Refs** | ADR-010 (Unified Input Contract — Accepted) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §5.3; slice controls `design/vertical-slice-v1.md` §6 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Mobile: drag anywhere = move; second finger or focus button = focus; dedicated bomb button (bottom-right); pause top-right | Contract tests + device check (ST-103A) |
| AC-02 | Arbitration: bomb button has priority over drag; dead zone prevents systematic accidental bombs | Arbitration tests (scripted gesture streams) |
| AC-03 | Desktop: WASD/stick move, Shift/LB focus, Space/RB bomb, Esc/Start pause; auto-fire configurable | `VerticalShmupInput` contract tests |
| AC-04 | Zero `setState` re-renders: gestures write `TouchInputState` directly; world resource `"TouchInputState"` polled by input system (repo pattern) | Code review/lint (AGENTS.md §6) |

---

## Technical Specification

### Existing code to reuse
- `systems/ShmupInputSystem.ts` (exists), `packages/core/src/input/TouchInputState.ts`, touch components in `src/components/controls/` (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`), `VerticalShmupGame.setInputState`.

### New work
- Formalize gesture arbitration (bomb > focus > drag priority, dead zone px) as pure functions over `TouchInputState` — testable without the RN runtime.
- Focus as sustained second-touch/button → focus flag consumed by ST-092A.
- Haptics mapping (light graze / medium hit / heavy bomb / extend success) behind settings toggle — wiring only; feel tuning in ST-103A.

### Determinism Requirements (ADR-001/010)
- Resolved input frames are the only thing systems see; touch sampling quantizes to ticks (feeds ADR-012 recording when ST-098A unblocks).

---

## QA Test Cases

- **AC-02** Given simultaneous drag + bomb-button press streams, When arbitrated, Then exactly one bomb fires and movement resumes from the drag anchor.
- **AC-03** Given keyboard+touch+gamepad active simultaneously, When polled, Then last-write-wins per field with no conflicts (repo coexistence rule).
- **AC-04** Given a 120 Hz gesture stream, When mounted, Then zero React re-renders (render counter assertion in test harness).

---

## Test Evidence Path
New `src/games/vertical-shmup/__tests__/VerticalShmupInput.test.ts` + existing touch-component suites (`pnpm run test:ci`).

---

## Definition of Done

- [ ] Arbitration + dead-zone tests green; no `setState` on the gesture path
- [ ] Shmup suite + `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Focus mechanics → ST-092A. Gesture feel tuning → ST-103A playtests.
- Depends on: ST-091A. Unlocks: ST-103A touch evidence (SLICE-09).

## Notes

> SLICE-09 ("one-hand playable, no systematic accidental bombs") is proven in ST-103A playtests; this story makes it *testable* via scripted gesture streams first.
