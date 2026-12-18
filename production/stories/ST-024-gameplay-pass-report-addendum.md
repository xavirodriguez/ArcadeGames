# ST-024: Addendum to Flappy Bird gameplay-pass report (TD-011)

> **Epic:** EP-001 (Core ECS & Determinism) — Flappy Bird debt (TD-011)
> **Status:** READY_FOR_DEV (created 2026-12-18)
> **Type:** documentation (Config/Data)
> **Priority:** P3
> **Estimate:** 0.5 day
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-011` (`docs/tech-debt-register.md`) |
| **Target doc** | `docs/agents/flappy-gameplay-pass-report.md` |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-011 |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

`docs/agents/flappy-gameplay-pass-report.md` (section *Validation status*) still states no Jest, typecheck, guardrail, documentation check or local baseline was ever executed, and that no checkout was available. That is superseded: the Flappy suite and CI runs have been green since (see `docs/tech-debt-register.md` *Resolved items* 2026-12-16 and CI run history). The report's **manual ramp/balance feel assessment** remains genuinely open.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | A dated addendum section is appended to `docs/agents/flappy-gameplay-pass-report.md` (original text preserved) recording current validation status: Flappy Jest suite result (actual count at execution time), `pnpm run check:agent-guardrails`, `pnpm run ci` status, and CI/E2E run reference | Diff in `production/qa/evidence/ST-024/` |
| AC-02 | The addendum explicitly separates automated evidence from the still-open manual assessment (ramp feel, dynamic obstacle fairness, announcement timing/legibility on device) and does **not** claim manual validation | Same diff |
| AC-03 | Every claim in the addendum is backed by a command output or CI run link recorded in the evidence folder | Evidence file |
| AC-04 | `pnpm run docs:check` passes | Command output |
| AC-05 | No runtime/production code changes | `git diff --stat` |

## Technical Specification

1. Run the Flappy suite (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`) and `pnpm run docs:check` at the time of writing; capture outputs.
2. Append a `## Validation status addendum (YYYY-MM-DD)` section: what was run, commit hash, pass counts, links to CI run / evidence files, and the explicitly unverified manual items.
3. Update the TD-011 register row (mark resolved here or move to *Resolved items* after the addendum lands).

## Edge Cases

- If any check is red at writing time, record the failure honestly instead of smoothing it into a pass.
- Keep the addendum concise; link evidence instead of pasting large logs.

## Test Evidence Path

`production/qa/evidence/ST-024/` (commands output, doc diff, `docs:check` output).

## Definition of Done

- [ ] AC-01…AC-05 verified; evidence recorded
- [ ] TD-011 updated/resolved in register with commit reference
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- No code fixes; no manual playtest performed here (that is SO-001/ST-022 territory).
- Depends on: none.
