# Technical-debt ratchets and reduction targets

This document defines the baseline semantics, no-regression rules and measurable reduction targets for the three debt ratchets included in `pnpm run check:agent-guardrails`.

## Current enforced baseline snapshot (2026-12-18)

These values are calculated from the committed baseline JSON files on `master`; they describe the current ratchet inputs, not the historical starting point for the 90-day reduction programme.

> **Re-sync 2026-12-16:** duplication baseline moved 1,366→1,379 lines (180→181 clones) after
> the sound-pack helper extraction (-45 lines) landed alongside the intentional 14-line
> JuiceSystem↔ScreenShakeSystem mirror introduced by `runsWhileFrozen` on ScreenShakeSystem
> (commit 4c8ac47d4). Color-literal baseline moved 460→463 for the three intentional
> sprite-load-failure debug markers (magenta fill + white border) added by the TD-009
> regression guard (commit a39dd5d4b); error-state markers must stay theme-independent, so
> tokenizing them would be a UX regression.
>
> **Re-sync 2026-12-20:** duplication baseline moved 1,379→1,364 lines (0.93%→0.91%) after
> extracting the shared sprite placement (`SpriteDrawer`), the pooled bullet render
> (`BulletPool`) and segment stroking (`RacingCanvasVisuals`). Color-literal baseline moved
> 463→462 by replacing the Skia sprite placeholder literal with `colors.magenta`.
>
> **Re-sync 2027-01-01:** color-literal baseline moved 419→383 (358→327 unique keys)
> after removing dead root scaffolding (`components/GameUI.tsx`).

| Metric | Current baseline | Source |
| --- | ---: | --- |
| Current `as any` type assertions | 427 | `scripts/typecast-baseline.json` |
| Current `as unknown` type assertions | 109 | `scripts/typecast-baseline.json` |
| Current `as never` type assertions | 249 | `scripts/typecast-baseline.json` |
| Current `as any` / `as unknown` assertions | 536 | `scripts/typecast-baseline.json` |
| Current `as any` / `as unknown` / `as never` total | 785 | Sum of the three per-file counters in `scripts/typecast-baseline.json` |
| Files with current `as any` / `as unknown` assertions | 122 | `scripts/typecast-baseline.json` |
| Files with current `as never` assertions | 82 | `scripts/typecast-baseline.json` |
| Duplicated lines | 1,499 | `scripts/duplication-baseline.json` |
| Duplicate clones | 199 | `scripts/duplication-baseline.json` |
| Duplication ratio | 0.92% | `scripts/duplication-baseline.json` |
| Lines scanned by jscpd | 162,225 | `scripts/duplication-baseline.json` |
| Color-literal occurrences | 383 | `scripts/color-literals-baseline.json`, re-synced 2027-01-01 |
| Unique file-color keys | 327 | `scripts/color-literals-baseline.json` |

The typecast ratchet's per-file `total` is the sum of `anyCount`, `unknownCount` and `neverCount`. The two-category value (536) is reported separately so it is not confused with the full three-category total (785). The color baseline's `count` is the number of scanner hits; `keys` is a set of normalized `file:value` keys (without line numbers), so the counts differ when a file repeats the same literal.

### Historical reduction baseline

The 90-day reduction programme retains its original 2026-11-04 starting point. That historical cohort predates this current snapshot and intentionally does not get recomputed when the ratchet baseline changes. The `as never` category is enforced by the current ratchet but was not part of that historical two-category target.

| Historical metric | Starting value |
| --- | ---: |
| `as any` assertions | 637 |
| `as unknown` assertions | 195 |
| Combined `as any` / `as unknown` assertions | 832 |

## What each ratchet actually checks

### Type assertions

Command: `pnpm run check:ratchet`

- Scans TypeScript files under `packages/`, `src/`, `server/` and `scripts/`, including tests.
- Counts only type assertion expressions whose target is `any`, `unknown` or `never` (for example, `value as any`, `value as unknown` and `value as never`). It does not count every type annotation such as `const value: any`.
- Compares the three categories independently per file. A reduction in one category cannot mask an increase in another.
- A file’s `total` field is the sum of all three categories; it must not be used as the two-category `as any` / `as unknown` total.
- Reductions are reported; update the baseline only after reviewing the exact diff and confirming the assertions were removed rather than moved.

### Code duplication

Command: `pnpm run check:duplication`

- Runs jscpd using `.jscpd.json`: `packages/core/src`, `packages/arcade-sound-kit/src` and `src/games/`; tests and generated/build outputs are excluded by the configuration.
- Fails if duplicated lines increase, if the percentage exceeds the baseline by more than 0.05 percentage points, or if the absolute percentage exceeds 1.60%.
- Clone count and total lines are reported for context; they are not independent failure conditions in the current ratchet.

### Color literals

Command: `pnpm run check:color-literals`

- Scans TypeScript/JavaScript source under `src/`, root `components/` and each package's `src/`; tests, comments and generated folders are excluded.
- Allows literals under `src/theme/`, package theme directories and the explicitly listed `COLOR_LITERAL_ALLOWLIST`.
- Fails when a scanned `file:value` key does not exist in the committed baseline (line-independent, so shifting lines above an existing literal does not produce false positives).
- Also enforces a per-file occurrence ceiling using `byFile`. This catches adding duplicate occurrences of an already-baselined literal in a file.
- The check blocks new `file:value` keys and per-file occurrence increases; it does not independently require the baseline count to decrease.

## No-regression policy

1. Do not increase any debt metric above the behavior enforced by its existing ratchet. Type assertions are guarded independently by category; color literals are guarded by `file:value` key and per-file occurrence count.
2. Do not update a baseline merely to make a failing check pass. The pull request must include the remediation, before/after counts, the exact affected scope and an explanation for any approved exception.
3. Review baseline JSON diffs as code. A baseline increase requires explicit justification and must not be used to hide newly introduced debt.
4. Keep tests in the type-assertion scan. Do not remove test files from the scan to improve the metric.
5. For color exceptions, prefer moving a genuine palette/token into the theme system. Any new exception must have a specific path and reason; do not broaden the allowed directory prefixes.
6. Report both the absolute count and ratio for duplication, because a changing source denominator can make percentages alone misleading.

## Historical 90-day reduction target

Target date: **2027-02-02** (90 days after the baseline review on 2026-11-04). The starting values in this table are historical and do not have to match the current enforced baseline above. The duplication-ratio starting point was 1.57% at that review; the current committed baseline is 0.91%.

| Metric | Historical starting baseline | Target by 2027-02-02 | Minimum reduction |
| --- | ---: | ---: | ---: |
| Total `as any` / `as unknown` assertions | 832 | **748 or fewer** | At least 84 (10.1%) |
| Duplicated lines | 1,545 | **1,390 or fewer** | At least 155 (10.0%) |
| Duplication ratio | 1.57% | **1.50% or lower** | 0.07 percentage points |
| Color-literal occurrences | 461 | **414 or fewer** | At least 47 (10.2%) |

These are project reduction targets, not new CI failure thresholds. Existing ratchets continue to prevent regressions immediately; target attainment is reviewed by rerunning the three scanners and recording the measured values. Do not change the baseline just to match the target.

## Baseline maintenance workflow

For a cleanup pull request:

1. Run `pnpm run check:ratchet`, `pnpm run check:duplication` and `pnpm run check:color-literals` before editing.
2. Record the observed values and identify the largest concrete debt clusters.
3. Remove or consolidate the debt at its owning abstraction and run the same commands again.
4. Update only the baselines whose measured debt decreased or whose scope changed intentionally. Use `pnpm run ratchet:update`, `pnpm run duplication:update-baseline` or `pnpm run colors:update-baseline` respectively.
5. Include before/after results and the reason for any baseline change in the pull request.

A baseline update is a measurement checkpoint, not a substitute for fixing the code.
