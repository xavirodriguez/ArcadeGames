# ST-022: ST-006 Lote 3/3 manual QA on physical hardware (SO-001 carryover)

> **Epic:** EP-001 (Core ECS & Determinism) — Sprint 001 sign-off condition #1
> **Status:** READY_FOR_DEV (created 2026-12-18; hardware confirmed 2026-12-18: **1 Android phone**, no iOS device)
> **Type:** Visual/Feel manual QA
> **Priority:** P1 (release condition)
> **Estimate:** 1 day
> **Assignee:** qa-tester
> **Reviewer:** qa-lead
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt / condition** | SO-001 carryover — `production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md` §3 condition 1 |
| **Related story** | `production/stories/ST-006-touch-input-components.md` (Lote 3/3: TC-ST006-07…09) |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § Manual QA Checklist / Playtest Requirements |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- Sprint 001 sign-off: batches Lote 1/3 and Lote 2/3 (`TC-ST006-01…06`) PASS; **Lote 3/3 skipped by the user** and remains unverified.
- Unverified cases: `TC-ST006-07` (`prefers-reduced-motion`), `TC-ST006-08` (keyboard/gamepad + touch coexistence), `TC-ST006-09` (mobile feel playtest ≥ 4/5).
- Code for the touch components is on master (`src/components/controls/**`); this story is execution + evidence only.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | `TC-ST006-07` executed on the available physical **Android** device: `prefers-reduced-motion` degrades/disables haptics + motion as specified; result PASS/FAIL recorded with device model/OS/build | `production/qa/evidence/ST-006/lote-3.md` |
| AC-02 | `TC-ST006-08` executed: switching between keyboard/gamepad and touch leaves no stuck axes/buttons or fragmented state; result recorded | Same evidence file |
| AC-03 | `TC-ST006-09` executed: players rate touch feel ≥ 4/5 (joystick, buttons, drag, tap) on the Android device (testers may share the single device); scores tabulated with testers count | Same evidence file + playtest notes `production/session-logs/playtest-sprint-002-st006-lote3.md` |
| AC-04 | Any defect found while executing is filed as a bug in `production/qa/bugs/` with repro + severity and linked from the evidence | Bug file + evidence link |
| AC-05 | Dated addendum appended to `production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md`: condition #1 **closed** (with evidence links) or **explicitly waived** with owner + date; `qa-lead` sign-off. The addendum records the platform coverage limit: **Android-only evidence; iOS not verified on device** | Sign-off diff |
| AC-06 | Platform limitation explicitly dispositioned by `qa-lead`: accept Android-only evidence for the touch feel condition, or record a waiver for iOS with owner + date | Sign-off addendum |
| AC-07 | `ST-006` metadata reconciled (status + evidence link) per sign-off condition #2 if this story closes the last open condition | Story diff |

## Technical Specification

1. Run on the available physical hardware — **one Android phone** (confirmed 2026-12-18; no iOS device in the sprint window). Record device model/OS/build commit in the evidence.
2. Step through `TC-ST006-07…09` per the test-case descriptions in the Sprint 001 QA plan (`production/qa/qa-plan-sprint-001-foundation-2026-12-11.md`) and record pass/fail per case with notes.
3. Run the ≥ 4/5 feel session with the planned player mix (min 5 testers per QA plan) on the Android device (testers share the single device) and write structured notes (device, input scenario, rating per control type).
4. Append the dated addendum to the sign-off report; do not rewrite the original 2026-12-11 content.

## Edge Cases

- Reduced motion + haptics already disabled at OS level (note interaction).
- Switching input device mid-run while a hold button is active.
- Portrait/landscape rotation during touch input (if supported by the current app).

## Test Evidence Path

`production/qa/evidence/ST-006/lote-3.md` (+ playtest notes under `production/session-logs/`).

## Definition of Done

- [ ] TC-ST006-07…09 results recorded with device/build metadata
- [ ] Condition closed or waived in the sign-off report with owner + date
- [ ] Any found bug filed and linked
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- Hardware confirmed 2026-12-18: **only one Android phone** is available — no iOS device, no tablet. The `TC-ST006-07…09` checks are executable on it; **iOS touch/motion behavior stays unverified on device**. Whether Android-only evidence is enough to close Sprint 001 condition #1 (or whether iOS needs a formal waiver) is a `qa-lead` disposition recorded in the sign-off addendum (AC-06).
- No implementation changes to touch components unless a bug is found (then a bug file + separate fix).
