# Vertical Slice Scope Decision — Production Gate

> **Status:** DECIDED — producer decision, 2026-12-12
> **Context:** Audit of the Vertical Slice rows in the Pre-Production → Production gate (`production/gate-checks/gate-check-2026-12-11.md`, corrected 2026-12-12).
> **Decides:** which game the gate's "Vertical Slice" rows validate, and what counts as evidence for them.

## Decision

**The gate's Vertical Slice is the Vertical Shmup v1.0 slice** defined in `design/vertical-slice-v1.md` (one complete Stage 1 run: 3 sections + mid-boss + 3-phase Cloud Serpent boss, ~4 min) and planned in `production/epics/EP-009A-game-vertical-shmup-slice.md` (roadmap: `production/roadmaps/vertical-shmup-v1.md`, milestones M0–M6).

## Evidence rules (binding for re-gating)

1. **PT-001 is Asteroids evidence only.** `production/qa/playtests/PT-001-asteroids-first-impression.md` (2026-12-08) tested Asteroids. It does not count toward any Vertical Slice row, and its recorded build identifier (`commit:abc1234`) does not resolve to a commit in this repository.
2. **A qualifying session** is a human playtest on an identifiable slice build (real commit hash), covering a complete start → challenge → resolution run (Stage 1 through boss clear). Automated or bot runs never count as human sessions.
3. **≥3 qualifying sessions are required** for the gate's playtest rows to pass (`.agents/skills/gate-check/SKILL.md:281-283`). This criterion is kept intact. Note: `docs/framework/workflow-catalog.yaml:233` states a conflicting template default ("≥1 before Production; ≥3 before Polish"); for this gate transition the ≥3 rule governs, and the catalog discrepancy is flagged for separate reconciliation — it is not silently changed here.
4. **No row passes without evidence.** A proposal, roadmap, or epic is not a build; unit tests are not playtests.

## Portfolio boundary

This decision does **not** change the release portfolio. `production/release/release-targets.json` remains the release source of truth: **Asteroids, Platformer, Micro Racers**. `vertical-shmup` stays under `prototypePolicy.excludedFromRelease` until a separate, explicit product decision promotes it. Validating the slice for the phase gate ≠ committing a fourth release title.

## Current status (2026-12-12)

- Slice build: **does not exist.** The current `src/games/vertical-shmup/` prototype is wave/endless-based, with no Stage 1 flow, stage clear, Practice, ghost, or ranking. EP-009A stories ST-091A–ST-103A have not been created as files; all EP-009A acceptance criteria are PENDING.
- Qualifying slice playtests: **0 of 3.**
- Gate rows (as corrected): build ❌ MISSING, ×3 playtests ❌ FAIL, playtest report ❌ MISSING, slice COMPLETE ❌ MISSING. Overall gate verdict **CONCERNS** unchanged.

## Next steps to satisfy the gate legitimately

1. Create the EP-009A stories (`/create-stories ep-009a`) and build the slice per the roadmap (M1 determinism/replay → M2 survival/power/scoring → M3 Stage 1 + boss), at an identifiable commit.
2. Verify the slice acceptance criteria (`design/vertical-slice-v1.md` §7 SLICE-01…10; EP-009A AC-01…10) with recorded evidence.
3. Run 3 human playtest sessions on the slice build; file each as `production/qa/playtests/PT-<NNN>-vertical-shmup-<slug>.md` with build commit, tester, date, scenarios, findings, and fun rating.
4. Re-run `/gate-check` only after steps 1–3 are evidenced. Do not relabel other games' playtests as slice evidence.
