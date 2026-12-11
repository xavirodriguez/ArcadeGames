# Asset Audit Report — 2026-12-11

**Scope:** Blockers B002 (missing icons) and B003 (asset status) for the three release targets
(Asteroids, Platformer, Micro Racers).
**Auditor:** technical-artist (subagent)
**Source of truth:** `design/assets/asset-manifest.md`, `src/manifests/all-manifests.ts`,
`production/release/release-targets.json`, on-disk `assets/` tree.
**Constraint:** Audit and report only. No icon/image files created. No manifest statuses changed
without PO review.

## 1. Executive summary

- Total tracked assets in `design/assets/asset-manifest.md`: **54**
  - **14** `Placeholder Created` (Flappy Bird system, ASSET-001..014)
  - **40** `Needed` (Hit & Run, Vertical Shmup, Stomp, Onboarding)
  - **0** `In Progress`, **0** `Done`, **0** `Approved`
- **No `assets/icons/` directory exists.** Every manifest in `src/manifests/all-manifests.ts`
  references `./assets/icons/<id>.png`, `<id>-adaptive.png`, `<id>-splash.png` (and
  `release-targets.json` additionally references `<id>-favicon.png`). All three release
  targets report `iconsExist: false` (blocker **B002**).
- **None of the three release targets has dedicated entries in `asset-manifest.md`**
  (blocker **B003**). Asteroids and Micro Racers ship with procedural rendering plus a
  single sprite (`assets/ship.png`); Platformer depends on the Stomp (6) and Onboarding
  (15) asset groups, all currently `Needed`.
- **21 assets block Platformer release** (ASSET-034..054). Asteroids and Racing are
  blocked only by icons.

## 2. Asset status by manifest category

| System | IDs | Count | Status | Release relevance |
|--------|-----|-------|--------|-------------------|
| Flappy Bird | ASSET-001..014 | 14 | Placeholder Created | None — `flappybird` is in `excludedFromRelease` |
| Hit & Run | ASSET-015..025 | 11 | Needed | None — `hitandrun` excluded |
| Vertical Shmup | ASSET-026..033 | 8 | Needed | None — `vertical-shmup` excluded |
| Stomp | ASSET-034..039 | 6 | Needed | **Platformer** (stomp VFX/UI/SFX) |
| Onboarding | ASSET-040..054 | 15 | Needed | **Platformer** (onboarding VFX/UI/SFX) |

No asset is currently `Approved` or `Done`. The 14 "Placeholder Created" entries are
Flappy Bird only and do not apply to any release target.

## 3. Per-product audit

### 3.1 Asteroids

| Field | Value |
|-------|-------|
| Release target id | `asteroids` |
| GDD status | APPROVED (v2.0.0) |
| Game assets required | `assets/ship.png` (exists) — single sprite; rest is procedural rendering |
| Manifest entries | None (B003 — `requiredAssets: []`, `status: UNKNOWN`) |
| Blocking assets | Icons only (B002) |
| Risk | Low — one existing sprite, no unapproved art dependencies |

Required icon files (none exist):
- `assets/icons/asteroids.png`
- `assets/icons/asteroids-adaptive.png`
- `assets/icons/asteroids-splash.png`
- `assets/icons/asteroids-favicon.png`

### 3.2 Platformer

| Field | Value |
|-------|-------|
| Release target id | `platformer` |
| GDD status | PENDIENTE (not yet authored) |
| Game assets required | Stomp group (6) + Onboarding group (15) = **21 assets, all `Needed`** |
| Manifest entries | None dedicated (B003 — `requiredAssets: []`, `status: UNKNOWN`) |
| Blocking assets | 21 `Needed` assets (ASSET-034..054) + icons (B002) |
| Risk | **High** — largest asset gap of the three targets; `placeholderAllowed: false` |

Required (all `Needed`, none approved):
- ASSET-034 Stomp Ink Splash VFX
- ASSET-035 Enemy Defeat Ink Splatter VFX
- ASSET-036 Bounce Ink Puff VFX
- ASSET-037 Charger Stun Marker (UI)
- ASSET-038 Combo Hanko Badge (UI)
- ASSET-039 Stomp SFX (audio)
- ASSET-040 Segment Celebration Confetti VFX
- ASSET-041 Hint Appear Ink Pop VFX
- ASSET-042 Ghost Trail Hint VFX
- ASSET-043 Hint Icon — Move (UI)
- ASSET-044 Hint Icon — Jump (UI)
- ASSET-045 Hint Icon — Dash (UI)
- ASSET-046 Hint Icon — Wall Jump (UI)
- ASSET-047 Hint Icon — Stomp (UI)
- ASSET-048 Hint Timing Bar (UI)
- ASSET-049 Onboarding Progress Panel (UI)
- ASSET-050 Controls Reminder Panel (UI)
- ASSET-051 Skip Tutorial Button (UI)
- ASSET-052 Hint Appear Pop SFX (audio)
- ASSET-053 Segment Complete Chime SFX (audio)
- ASSET-054 Onboarding Complete Fanfare SFX (audio)

Required icon files (none exist):
- `assets/icons/platformer.png`
- `assets/icons/platformer-adaptive.png`
- `assets/icons/platformer-splash.png`
- `assets/icons/platformer-favicon.png`

### 3.3 Micro Racers (racing)

| Field | Value |
|-------|-------|
| Release target id | `racing` |
| GDD status | APPROVED (v1.0.0) |
| Game assets required | None — procedural track/cars/HUD rendering; only shared audio |
| Manifest entries | None (B003 — `requiredAssets: []`, `status: UNKNOWN`) |
| Blocking assets | Icons only (B002) |
| Risk | Low — no art dependencies beyond icons |

Required icon files (none exist):
- `assets/icons/racing.png`
- `assets/icons/racing-adaptive.png`
- `assets/icons/racing-splash.png`
- `assets/icons/racing-favicon.png`

## 4. Reusable assets

| Asset | Reuse potential | Notes |
|-------|-----------------|-------|
| `assets/ship.png` | Asteroids only | Single consumer; do not reuse for branding |
| Shared audio manifest (`preloadSharedAudioManifest`) | All three targets | Already wired in Platformer/Racing; Asteroids via `preloadSharedAudioWithTimeout` |
| Stomp group (ASSET-034..039) | Platformer levels only | Internal reuse across stomp/combo flows |
| Onboarding group (ASSET-040..054) | Platformer onboarding segments | Internal reuse across 10 segments |
| Urban background sprites (`assets/sprites/background/urban/*`) | None identified | Not referenced by any release target; candidate for cleanup/descoping |
| Tower sprites (`assets/sprites/towers/*`) | None identified | Not referenced by release targets |
| Enemy sprites (`assets/sprites/enemies/*`) | None identified | Referenced only by excluded Hit & Run / shmup systems |
| Flappy Bird placeholders (ASSET-001..014) | None for release | Excluded product; do not promote to release targets |

No cross-product asset reuse exists among the three release targets; their visual identities are
distinct (space shooter, platformer, top-down racer).

## 5. Icon creation requirements (B002)

Total: **12 icon files** (4 per product × 3 products). None exist today.

| Product | icon | adaptiveIcon | splash | favicon |
|---------|------|--------------|--------|---------|
| asteroids | `assets/icons/asteroids.png` | `assets/icons/asteroids-adaptive.png` | `assets/icons/asteroids-splash.png` | `assets/icons/asteroids-favicon.png` |
| platformer | `assets/icons/platformer.png` | `assets/icons/platformer-adaptive.png` | `assets/icons/platformer-splash.png` | `assets/icons/platformer-favicon.png` |
| racing | `assets/icons/racing.png` | `assets/icons/racing-adaptive.png` | `assets/icons/racing-splash.png` | `assets/icons/racing-favicon.png` |

Recommended approach: design one shared "Tiny Aster" base mark, then per-product glyph
variations (asteroid/ship, platformer character, racing car). Requires PO + art-director
approval before production. Adaptive icons need foreground/background split per Android spec.

## 6. Recommendations

1. **B002 (icons):** Create `assets/icons/` and produce the 12 files above. Until then, no
   release build can be packaged (`iconsExist: false` for all targets). This is the single
   blocker for Asteroids and Racing.
2. **B003 (asset status):** Update `release-targets.json` `assetPolicy`:
   - `asteroids`: `requiredAssets: []`, `status: "N/A (procedural + ship.png)"`.
   - `racing`: `requiredAssets: []`, `status: "N/A (procedural)"`.
   - `platformer`: `requiredAssets: ["ASSET-034".. "ASSET-054"]`, `status: "NEEDED (21)"`.
3. **Platformer descoping:** With 21 `Needed` assets and `placeholderAllowed: false`,
   Platformer cannot release on the current schedule. Options (PO decision required):
   - (a) Author GDD first, then approve a minimal subset (stomp VFX + onboarding hint
     icons + 3 SFX) and defer the rest to a post-launch patch.
   - (b) Temporarily set `placeholderAllowed: true` for v1 with explicit placeholder
     visuals, pending PO sign-off. **Do not declare approved without PO review.**
   - (c) Drop onboarding from v1 (removes 15 assets) and ship a shorter tutorial.
4. **No assets may be marked Approved/Done** by this audit; all 14 "Placeholder Created"
   remain placeholders and all 40 "Needed" remain needed until art-director/PO sign-off.
5. **Cleanup candidate:** Unused urban/tower/enemy sprites are not referenced by release
   targets; verify with grep before deletion (out of scope for this audit).

## 7. Blocker status

| Blocker | Status | Owner action |
|---------|--------|--------------|
| B002 missing icons | OPEN — 12 files absent | Art/PO to commission icons |
| B003 asset status | OPEN — no dedicated entries for 3 targets | Update `release-targets.json` per §6.2 |