# ST-102A: HUD, Title, Practice, Ranking, Pause Screens

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13). HUD (sim-state read-only), title/mode-select/results/ranking/pause/settings screens, ranking top-10 per ship with CONTINUE flag + Practice exclusion, en/es externalized strings, pause preserves replay state. Verified: 26 suites / 215 tests green, guardrails exit 0, typecheck exit 0. Evidence: production/qa/evidence/ST-102A/.
> **Type:** UI
> **Estimate:** 2 days
> **Assignee:** ui-programmer
> **Reviewer:** ux-designer
> **Sprint:** sprint-008-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-05.1` (HUD), `GDD-VSHMUP-05.2` (Menus) |
| **ADR Refs** | ADR-002 (Dual Renderer), ADR-010 (Input Contract) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §5.1/5.2; HUD spec `design/vertical-slice-v1.md` §5; `design/ux/hud.md` |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | HUD: score (comma format), hi-score, lives (≤5 icons), bombs (≤3), power pips (L1–L4), graze multiplier ring, boss HP bar; mobile safe areas; hitbox never covered | Screenshots both backends (evidence dir) |
| AC-02 | Title, Practice select (Arcade rules / Training), pause (resume/restart/quit), settings (auto-fire, haptics, reduced motion) | Manual pass; pause must not corrupt replay state |
| AC-03 | Local ranking top 10 per ship (Type-A v1.0): name entry, `CONTINUE` flag, persistence across restart; Practice scores excluded | Persistence round-trip test |
| AC-04 | en/es UI strings externalized (no hardcoded player-facing text) | String-table audit |

---

## Technical Specification

### Existing code to reuse
- HUD data model contract (roadmap M2-13: score/hi-score/lives/bombs/power/mult/bossHP produced by sim, rendered presentation-side), `presentation/` drawers, shared HUD components, localization tables (`supportedLocales: en/es` pattern from other games).

### New work
- Screen flow wiring: title → mode select → stage/product → results (CAPTURED/TIMEOUT, score, extends) → ranking entry.
- Ranking store (local persistence, versioned schema; corrupt data resets safely, never crashes).
- Ranking eligibility flags consumed from run state (continue flag from ST-096A, practice isolation from ST-098A).

### Determinism Requirements (ADR-001/002)
- HUD reads sim state only; both renderers show identical values/positions (parity evidence in ST-103A AC-08).

---

## QA Test Cases

- **AC-03** Given a finished run with a continue, When persisted and app restarted, Then the entry shows score + `CONTINUE` mark in correct rank order.
- **AC-01** Given boss at 50% HP, When HUD bar reads, Then width = 50% (±1 px) on Canvas and Skia.
- **AC-02** Given pause during boss phase 3, When resumed, Then tick/hash continuity holds (no sim jump).

---

## Test Evidence Path
`production/qa/evidence/ST-102A/` — screen screenshots (Canvas + Skia) + ranking persistence test output.

---

## Definition of Done

- [ ] All screens shipped en/es; ranking persistence tested
- [ ] `pnpm run ci` green; UX review verdict recorded

---

## Out of Scope / Dependencies

- Online rankings → EP-009B. Ghost playback UI → ST-098A (this story renders its screens once unblocked).
- Depends on: ST-091A, ST-096A. Unlocks: ST-103A (SLICE-08 evidence).

## Notes

> HUD model exists on paper (M2-13 contract) — implement against it; do not invent a second data path from components.
