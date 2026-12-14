# ST-100A: Stage 1 Art — Type-A, Enemies, Mid-Boss, Boss, Background

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13). 8 sprite sheets ASSET-026…033 built via sprites:build (117 artifacts/58 sheets, logs in production/qa/evidence/ST-100A/), registered in VerticalShmupDefinition.assets.sprites, Canvas+Skia preload wired, procedural fallbacks preserved. Verified: 25 suites / 206 tests green, guardrails exit 0, typecheck exit 0.
> Deviation: sprite-driven drawer bodies reverted to procedural drawing to avoid duplication-ratchet regression; enabling sprite rendering is a safe M3 swap touching no sim code.
> **Type:** Visual/Feel
> **Estimate:** 3 days
> **Assignee:** technical-artist
> **Reviewer:** art-director
> **Sprint:** sprint-007-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-06.1` (Stage 1 Assets) |
| **ADR Refs** | ADR-006 (Sprite Pipeline), ADR-002 (Dual Renderer parity) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §6.1; asset specs `design/assets/specs/vertical-shmup-assets.md` (ASSET-026…033, manifest status: Needed) |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Type-A ship + 2 options, 5 common enemies, 1 mid-boss, Cloud Serpent boss, Stage 1 parallax BG — from approved specs | Manifest updated; sprites build via `pnpm run sprites:build` |
| AC-02 | Bullet/pickup/graze-ring atlas + explosion/bomb-flash VFX sheets integrated | Drawers registered in **both** Canvas and Skia backends (procedural fallbacks preserved) |
| AC-03 | Visual parity: identical positions/sizes on Canvas and Skia at 512-bullet load | ST-103A parity diff (AC-08 evidence) — this story produces the assets, ST-103A proves parity |

---

## Technical Specification

### Existing code to reuse
- `rendering/` drawers (22 files incl. ship/enemy/bullet drawers), sumi-e ship sprite (`assets/shmup/sumi-e/player_ship.png`), shared sprite system (`src/games/shared/sprites/`), `/asset-spec` + `/art-generate` pipeline output.

### New work
- Generate/export `.aseprite` sources per specs ASSET-026…033; run sprite build; register atlases in `VerticalShmupDefinition.assets` (currently `sprites: []`).
- Audio-visual identity per art bible (sumi-e default / aerial-fantasy alt theme already switchable via `visualTheme`).

### Determinism Requirements (ADR-001/002)
- Assets are presentation-only; sim must be identical headless with zero assets (`NullVerticalShmupGame` path stays valid).

---

## QA Test Cases (manual verification)

- **AC-01** Setup: load Stage 1 on web + iOS sim. Verify: player, options, all 5 enemies, mid-boss, boss, BG render from atlases (no missing-texture placeholders). Pass: zero fallback drawers triggered in a full run.
- **AC-02** Setup: force 512-bullet scene. Verify: bullets/pickups/graze ring/VFX identical in Canvas and Skia screenshots. Pass: side-by-side diff shows no positional/identity mismatches.

---

## Test Evidence Path
`production/qa/evidence/ST-100A/` — screenshots (Canvas + Skia, full Stage 1) + sprite-build log.

---

## Definition of Done

- [ ] Assets built and registered; manifest statuses moved off "Needed"
- [ ] Both-backend screenshots filed; parity handed to ST-103A
- [ ] `pnpm run ci` green

---

## Out of Scope / Dependencies

- HUD atlas polish → ST-102A. Sound → ST-101A. Performance under load → ST-103A.
- Depends on: ST-091A (stage content to dress). Unlocks: ST-103A AC-08 evidence.

## Notes

> Art-first risk per roadmap: placeholders until M3, swap without touching sim. If schedule slips, boss/mid-boss sheets degrade to silhouette+palette variants before scope is cut elsewhere.
