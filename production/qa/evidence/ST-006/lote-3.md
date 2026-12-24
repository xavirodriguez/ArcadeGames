# ST-006 Lote 3/3 Manual Hardware QA Evidence (`ST-022` / `SO-001`)

> **Status:** `PENDING_PHYSICAL_EXECUTION` — requires physical Android device execution and `qa-lead` iOS platform disposition.

- **Device Model / OS:** `[PENDING]` (1 physical Android phone; no iOS device available)
- **Build / Commit:** `[PENDING]`
- **Tester(s):** `[PENDING]` (5 testers for `TC-ST006-09`)

## Test Case Results

| Test Case | Description | Platform | Result | Notes |
|---|---|---|---|---|
| `TC-ST006-07` | `prefers-reduced-motion` degrades/disables haptics + motion as specified | Android | `[PENDING]` | Check OS reduced-motion + haptics interaction |
| `TC-ST006-08` | Switching between keyboard/gamepad and touch leaves no stuck axes/buttons | Android | `[PENDING]` | Test device switch mid-run while hold button active |
| `TC-ST006-09` | Mobile feel playtest rates ≥ 4/5 across joystick, buttons, drag, tap | Android | `[PENDING]` | Link `production/session-logs/playtest-sprint-002-st006-lote3.md` |

## Defects Filed
- None yet (`production/qa/bugs/`).

## Platform Coverage Disposition (`qa-lead`)
- **Coverage Limit:** Android-only evidence; iOS not verified on physical hardware.
- **Disposition:** `[ ] Accept Android-only evidence for SO-001` / `[ ] Record formal iOS waiver (Owner + Date)`
