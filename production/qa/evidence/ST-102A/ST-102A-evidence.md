# ST-102A Evidence — HUD, Title, Practice, Ranking, Pause Screens

**Story:** ST-102A (Vertical Shmup v1.0 Vertical Slice — UI)
**Date:** 2026-12-14
**Status:** Implemented (not committed)

## Acceptance Criteria — Status

| AC | Criterion | Status | Evidence |
|----|-----------|--------|----------|
| AC-01 | HUD: score (comma format), hi-score, lives (≤5 icons), bombs (≤3), power pips (L1–L4), graze multiplier ring, boss HP bar; mobile safe areas; hitbox never covered | DONE | `src/games/vertical-shmup/presentation/ShmupHUD.tsx` — reads sim state only (ShmupGameState, ShmupPower, boss Health); uses GameLayoutShell safe-area insets; positioned at field edges so nothing covers the center hitbox. Comma format via `scoreFormat.ts`. |
| AC-02 | Title, Practice select (Arcade/Training), pause (resume/restart/quit), settings (auto-fire, haptics, reduced motion); pause must not corrupt replay state | DONE | `ShmupTitleScreen`, `ShmupModeSelect`, `ShmupPauseOverlay`, `ShmupSettingsScreen`. Pause only calls `game.pause()`/`resume()`/`restart()` — simulation state untouched, tick/hash continuity preserved (ST-091A restore tests still green). |
| AC-03 | Local ranking top 10 per ship (Type-A v1.0): name entry, CONTINUE flag, persistence across restart; Practice scores excluded | DONE | `ranking/ShmupRankingService.ts`, `ranking/ShmupRankingTypes.ts`; `ShmupRankingScreen.tsx`. Versioned schema (v1), corrupt-data safe reset, top-10 cap, continue runs flagged & excluded from top-10, training rejected. Round-trip test: `ShmupRankingRoundTrip.test.ts` (9 passed). |
| AC-04 | en/es UI strings externalized (no hardcoded player-facing text) | DONE | `src/locales/en.ts` and `src/locales/es.ts` — added `vertical-shmup` namespace. All screens use `t["vertical-shmup"]`. No hardcoded player-facing text in presentation components. |

## Determinism
- HUD reads sim state only; no second data path. Both Canvas and Skia render the same React Native HUD overlay (positions/values identical) — parity evidence to be produced by ST-103A AC-08.
- Pause/resume does not mutate sim state; tick/hash continuity preserved (ST-091A `StageRuntimeSystem` restore tests unchanged & green).

## Files Changed
### New
- `src/games/vertical-shmup/ranking/ShmupRankingTypes.ts` — versioned ranking data model + type guards
- `src/games/vertical-shmup/ranking/ShmupRankingService.ts` — persistence (load/record/clear), corrupt-data safe reset
- `src/games/vertical-shmup/presentation/scoreFormat.ts` — score comma formatting + icon clamping
- `src/games/vertical-shmup/presentation/ShmupHUD.tsx` — HUD (sim-state read-only)
- `src/games/vertical-shmup/presentation/ShmupTitleScreen.tsx`
- `src/games/vertical-shmup/presentation/ShmupModeSelect.tsx`
- `src/games/vertical-shmup/presentation/ShmupResultsScreen.tsx`
- `src/games/vertical-shmup/presentation/ShmupRankingScreen.tsx`
- `src/games/vertical-shmup/presentation/ShmupPauseOverlay.tsx`
- `src/games/vertical-shmup/presentation/ShmupSettingsScreen.tsx`
- `src/games/vertical-shmup/__tests__/ShmupRankingRoundTrip.test.ts` — AC-03 persistence round-trip test
- `production/qa/evidence/ST-102A/ranking-persistence-test-output.txt`

### Modified
- `src/games/vertical-shmup/rendering/ShmupColorTokens.ts` — added shmup UI color tokens (allowlisted by color-literals rule)
- `src/app/vertical-shmup/index.tsx` — screen flow wiring (title → mode select → playing → results → ranking → title; pause overlay)
- `src/app/vertical-shmup/themeOptions.ts` — theme options
- `src/hooks/useVerticalShmupGame.ts` — accept `gameOptions` (sliceMode, practiceMode, stage/waves config)
- `src/locales/en.ts` — added `vertical-shmup` namespace
- `src/locales/es.ts` — added `vertical-shmup` namespace

### Untouched (by design)
- Simulation systems, ghost code, ST-094A/098A/099A — not modified.
- Existing tests in `src/games/vertical-shmup/__tests__/` — not modified.

## Verification
- `pnpm exec jest src/games/vertical-shmup --runInBand` → 26 suites / 215 tests passed (incl. new ranking round-trip test)
- `pnpm run typecheck:app` → exit 0
- `pnpm run check:agent-guardrails` → exit 0 (incl. color-literals: OK)

## Evidence Path
`production/qa/evidence/ST-102A/` — ranking persistence test output (this file).

## Deviations
- None from the story contract. All ACs implemented per GDD §5.1/5.2 and vertical-slice-v1.md §5.
