# Asset Specs — System: ArcadeKernel Branding

> **Source**: Manual visual-needs description (no `design/gdd/arcadekernel-branding.md` exists; Option A approved 2026-12-12). Manifest contexts: Asteroids, Platformer, Racing in `design/assets/asset-manifest.md`.
> **Art Bible**: `design/art/art-bible.md` (APPROVED v1.0.0)
> **Technical Preferences**: `docs/framework/technical-preferences.md`
> **Generated**: 2026-12-12
> **Status**: 36 assets specced (art direction + technical constraints approved 2026-12-12) / 0 in production / 0 done — every asset remains **Needed** until its sprite is delivered and validated.

## Shared Technical Standard (all 36 assets)

- **Dimensions**: 32×32 px for every asset. Art Bible §8 *Small / Projectile / Icon* tier (16×16–32×32); no size exceptions. Drawn content occupies ≥80% of the cell on its longest axis (ASSET-057 is a ~20×6 capsule centred in the 32×32 cell with transparent padding); critical strokes ≥2 px, solid areas ≥4 px.
- **Anchor**: Center `{0.5, 0.5}`.
- **Format**: Source `.aseprite` (LibreSprite 1.3) + exported PNG RGBA8888, sRGB, no palette quantisation. Single static frame (`sourceMode: "full-image"` pipeline source: `assets/sprites/sources/ui/<runtime_id>/` containing `config.json` + `image.png`). Export flags: `rotated: false`, `trimmed: false` (required by `SpritePipeline.ts`).
- **Pipeline**: `pnpm run sprites:export` → `pnpm run sprites:build` → `pnpm run sprites:validate` → `pnpm run sprites:ci`. Generated binding: `src/games/shared/sprites/generated/<runtime_id>.generated.ts`; all 36 icons batch into the single `ui` atlas (≤2048×2048, one texture bind).
- **Rendering constraints**: flat opaque fills, hard edges, no blend modes other than normal source-over, no blur/glow/drop-shadow, no soft gradients (Canvas2D/Skia rasterisation parity). Any rotation (heading, speedometer needle, seal tilt) is a runtime node transform, never a baked rotated frame. UI draws snapped to integer pixels.
- **LOD**: Not applicable — 32 px icons have a single LOD; renderer scaling only.
- **Polycount**: N/A (2D). **Texture Res**: 32 px (§8 Icon tier).

### Shared generation-prompt suffixes

- **[P]** (Asteroids / Platformer): `crisp pixel-art game icon, single subject centered, transparent background with generous clear padding, solid ink outline #151515 2px, flat graphic lighting, 2-3 value steps only, opaque hard edges, no text, no numbers, no photorealism, no 3D render, no soft airbrush, no blur, no watermark`
- **[R]** (Racing): [P] plus `presented on dark ink #151515, synthwave accent only as hard flat stepped bands cyan #4DA3FF to red #FF3B30 to gold #E3A92F, no soft gradient, no glow, no bloom`

## Approved conflict resolutions (2026-12-12)

1. **Racing synthwave gradients** — permitted by the Outrun override (§2.2) but confined to ONE accent element per sprite, rendered as hard flat stepped bands (cyan `#4DA3FF` → red `#FF3B30` → gold `#E3A92F`). No soft gradients, glow or bloom (Canvas2D/Skia parity).
2. **Hanko-seal rotation** — no baked rotation (`rotated: false` pipeline rule). Seal/badge sprites are axis-aligned; an optional −2°/−3° tilt is a runtime UI transform.
3. **ASSET-057 bullet colour** — semantic player-projectile blue (`#4DA3FF` rim / `#9CD0FF` core, §2) is kept despite the Asteroids monochrome+vermillion override, for gameplay readability (a vermillion shot would confuse thrust/threat).
4. **Backgrounds are not baked** — exported sprites have transparent padding with no trim; the paper `#E7DFCB` (or dark ink for Racing) comes from the HUD panel underneath.
5. **ASSET-060 Life (Asteroids)** — specced as a heart with a small ship-nose notch, distinct from the plain plump heart ASSET-070 (Platformer). Revisit only if the Asteroids HUD uses mini-ship life icons.
6. **No baked numerals** — score, combo, speed, rank and lap icons are abstract glyphs (061, 066, 081, 083, 090); values are rendered as live Canvas/Skia text beside the icon (§7).

---

## System: Asteroids — monochrome ink + vermillion thrust

### ASSET-055 — Asteroids Player Ship

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_player_ship` · Source `assets/source/asteroids/ASSET-055-asteroids-ui-player-ship.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Top-down symmetrical arrow ship, pointed nose up, wide swept rear wings, notched tail. Body solid ink `#151515` with one paperLight `#F1EBDD` cockpit diamond and one mid-grey `#5F6466` wing step. Short vermillion `#D7473F` brush-flame thrust triangle at tail centre with a dry-brush edge. Must read as a single black triangle at 32 px.

**Art Bible Anchors:**
- §2 Asteroids override: monochrome ink + vermillion thrust
- §3 Shape Language: distinct high-contrast player silhouette readable at 50% scale
- §3.2 Lighting: flat 2–3 value steps, crisp 1–2 px ink outline

**Generation Prompt:**
`top-down pixel-art spaceship arrow silhouette, pointed nose, wide swept rear wings, notched tail, ink-black body, pale cockpit diamond, small vermillion thrust flame at rear` + [P]

**Status:** Needed

### ASSET-056 — Asteroids Asteroid

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_asteroid` · Source `assets/source/asteroids/ASSET-056-asteroids-ui-asteroid.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Irregular jagged polygon rock, wider than tall, 5–6 facets. Base mountain wash `#8FA3B3`, shadow facet secondary `#5F6466`, one paperLight highlight facet top-left, 2–3 small ink crater dots. Heavy static silhouette contrasting the ship's sharp arrow.

**Art Bible Anchors:**
- §2 Color System: muted landscape wash proportion (80–85% quiet frame)
- §3 Shape Language: angular, heavy hazard silhouette vs. clean player shape

**Generation Prompt:**
`jagged faceted asteroid rock, irregular polygon wider than tall, muted blue-grey facets, pale highlight facet, small crater dots` + [P]

**Status:** Needed

### ASSET-057 — Asteroids Shot / Bullet

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px (capsule ~20×6 centred, transparent padding, no trim) |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_shot` · Source `assets/source/asteroids/ASSET-057-asteroids-ui-shot.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Small horizontal elongated diamond/teardrop, pointed at both ends, longer than wide. Bright core `#9CD0FF`, rim player blue `#4DA3FF`, ink outline thinned to 1–2 px so the glow reads at 32 px. No trail baked in. Blue semantic colour kept per approved resolution #3.

**Art Bible Anchors:**
- §2 Semantic tokens: `player.projectile` / `player.projectileGlow`
- §3 Shape Language: simple geometric projectile core with bright inner core and saturated rim

**Generation Prompt:**
`small horizontal pixel-art energy bullet, elongated diamond, bright pale-blue core, saturated blue rim, thin ink outline` + [P]

**Status:** Needed

### ASSET-058 — Asteroids UFO / Enemy

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_ufo` · Source `assets/source/asteroids/ASSET-058-asteroids-ui-ufo.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Classic flattened saucer in side view: low wide disc body, shallow dome on top centre, short antenna nub. Body threat shadow `#A8281F` with threat body `#B3261E` top step, row of 3 threat-glow `#FF3B30` dots along the rim. Angular underside notch distinguishes it from the rounded player ship. Dome/antenna features oversized (≥2 px) to survive 32 px.

**Art Bible Anchors:**
- §2 Semantic tokens: `threat.body` / `threat.shadow` / `threat.glow`
- §3 Shape Language: hostile silhouette contrasting the player shape

**Generation Prompt:**
`side-view pixel-art flying saucer, flattened disc body in dark red, small dome top, short antenna, three glowing red rim dots` + [P]

**Status:** Needed

### ASSET-059 — Asteroids Shield / Power-up

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_shield` · Source `assets/source/asteroids/ASSET-059-asteroids-ui-shield.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Hexagonal badge, pointed bottom, flat top. Outer ink brush-stroke border, field in player/shield blue `#4DA3FF`, inner paperLight chevron pointing up. Axis-aligned in the sprite (approved resolution #2); any hanko tilt is a runtime transform.

**Art Bible Anchors:**
- §2 Semantic tokens: `player.shield`
- §4.3 UI: ink brush-stroke borders, hanko-style badge treatment

**Generation Prompt:**
`hexagonal pixel-art shield badge icon, blue field, pale inner chevron, bold ink brush border, axis-aligned` + [P]

**Status:** Needed

### ASSET-060 — Asteroids Life / Heart

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_life` · Source `assets/source/asteroids/ASSET-060-asteroids-ui-life.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Heart formed by two ink brush arcs, vermillion seal `#D7473F` fill, small paperLight diagonal highlight top-left, tiny ship-nose notch cut at top centre tying it to Asteroids. No cross, no medical detail. Distinct from ASSET-070 by the notch (approved resolution #5).

**Art Bible Anchors:**
- §2 Semantic tokens: `ui.seal` vermillion for life/lives signals
- §3 Shape Language: simple iconic silhouette
- §7 Accessibility: shape-coded, not medical-red cross cliché

**Generation Prompt:**
`pixel-art heart icon made of brush strokes, vermillion fill, pale highlight stroke, small notch at top centre, heavy ink outline` + [P]

**Status:** Needed

### ASSET-061 — Asteroids Score / Points

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_score` · Source `assets/source/asteroids/ASSET-061-asteroids-ui-score.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Abstract four-point starburst/spark, elongated vertical points, short horizontal points. Reward gold `#E3A92F` fill, paperLight centre diamond, ink outline. Pure glyph — no digits (score numbers are code-rendered); no coin rim, to distinguish it from the Platformer coin (069).

**Art Bible Anchors:**
- §2 Semantic tokens: `reward.primary` reserved for score/pickup signals
- §7 Prohibitions: no dynamic text baked into sprites

**Generation Prompt:**
`four-point starburst spark icon, gold fill, pale centre diamond, bold ink outline, abstract points glyph, no numbers` + [P]

**Status:** Needed

### ASSET-062 — Asteroids Pause

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_pause` · Source `assets/source/asteroids/ASSET-062-asteroids-ui-pause.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Two vertical rounded brush bars of equal height, ink `#151515` fill, thin vermillion `#D7473F` stroke along the outer right edges. Standard glyph geometry identical across games; only the accent stroke is reskinned per game (064/074 family — pause 062/074/087).

**Art Bible Anchors:**
- §4.3 UI: explicit functional states, ink brush-stroke treatment
- §2 Per-game accent reskin over shared glyph family

**Generation Prompt:**
`pause icon, two vertical ink brush bars, thin vermillion edge stroke` + [P]

**Status:** Needed

### ASSET-063 — Asteroids Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_sound` · Source `assets/source/asteroids/ASSET-063-asteroids-ui-sound.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Side-view speaker: small ink trapezoid cone pointing right, rectangular base left. Two concentric sound arcs to the right in vermillion `#D7473F`, outer arc shorter with a broken brush tip. Same geometry as 075/088; accent reskinned per game.

**Art Bible Anchors:**
- §4.3 UI: shared functional glyph family
- §2 Per-game accent: vermillion (Asteroids)

**Generation Prompt:**
`speaker icon side view, ink cone, two vermillion sound arcs, bold brush strokes` + [P]

**Status:** Needed

### ASSET-064 — Asteroids Restart

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_restart` · Source `assets/source/asteroids/ASSET-064-asteroids-ui-restart.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Near-complete circular brush ring, gap at top-right, arrowhead triangle at the gap pointing clockwise. Ring ink `#151515`, arrowhead vermillion `#D7473F`, dry-brush tail thinning at bottom-left (suggested by ≥2 px solid notches, no alpha wash). Same geometry as 076/089.

**Art Bible Anchors:**
- §1 Style Pillars: 墨 Sumi dry-brush edges
- §4.3 UI: shared functional glyph family

**Generation Prompt:**
`circular restart arrow icon, clockwise brush ring in ink, vermillion arrowhead, dry-brush tapered tail` + [P]

**Status:** Needed

### ASSET-065 — Asteroids Hyperspace / Warp

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_hyperspace` · Source `assets/source/asteroids/ASSET-065-asteroids-ui-hyperspace.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Spiral vortex of 3 concentric broken brush arcs: ink outer arc, player blue `#4DA3FF` middle arc, paperLight negative centre with one `#9CD0FF` dot. Two short horizontal speed streaks exiting left. Motion implied by arc gaps, never blur. Abstract action glyph (static icon; any spin animation is a runtime transform).

**Art Bible Anchors:**
- §1 Style Pillars: 動 Motion as Ink
- §2 Semantic tokens: `player.trail` blue warp signal

**Generation Prompt:**
`spiral vortex icon, broken concentric brush arcs in ink and blue, pale empty centre with bright dot, two speed streaks` + [P]

**Status:** Needed

### ASSET-066 — Asteroids Combo Multiplier

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `asteroids_combo_multiplier` · Source `assets/source/asteroids/ASSET-066-asteroids-ui-combo-multiplier.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Stacked double chevron pointing up inside a rough ink square badge: lower chevron ink, upper chevron reward gold `#E3A92F`, small paperLight star dot top-right. Axis-aligned (resolution #2). Abstract only — the ×N value is code-rendered beside it.

**Art Bible Anchors:**
- §2 Semantic tokens: `reward.primary` for multiplier/combo cues
- §4.3 UI: hanko badge treatment
- §7 Prohibitions: no baked numbers

**Generation Prompt:**
`double upward chevron badge icon, lower chevron ink, upper chevron gold, rough ink square border, small star dot, no numbers` + [P]

**Status:** Needed

---

## System: Platformer — base semantic palette, safeGround accent `#7FA38A`

### ASSET-067 — Platformer Player / Hero

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_player` · Source `assets/source/platformer/ASSET-067-platformer-ui-player.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Side-profile chunky runner, large round head, short determined legs mid-stride, trailing scarf. Body ink `#151515`, face paperLight cutout with a single ink dot eye, scarf and shoes player blue `#4DA3FF`. Big head / small body reads at 32 px; content ≥26 px on the long axis so the hero token stays recognisable.

**Art Bible Anchors:**
- §3 Shape Language: hero silhouette readable at 50% scale
- §2 Semantic tokens: `player.silhouette` + `player.projectile` blue signal

**Generation Prompt:**
`side-profile pixel-art hero runner, large round head, ink-black body, pale face cutout with single dot eye, blue scarf and shoes, mid-stride legs` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-067-platformer-ui-player.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_player/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_player.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_player.generated.ts`

### ASSET-068 — Platformer Enemy

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_enemy` · Source `assets/source/platformer/ASSET-068-platformer-ui-enemy.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Low wide spiky blob, 5 triangular spikes on the top contour, stubby feet. Body threat `#B3261E` with underside shadow `#A8281F`, single angled paperLight slit eye with ink brow slash. Heavier and wider than the hero; spikes never point down.

**Art Bible Anchors:**
- §2 Semantic tokens: `threat.body` / `threat.shadow`
- §3 Shape Language: angular/spiky enemy silhouette vs. round hero

**Generation Prompt:**
`spiky pixel-art enemy blob side view, wide low body, threat red body with darker underside, angled pale slit eye, stubby feet` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-068-platformer-ui-enemy.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_enemy/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_enemy.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_enemy.generated.ts`

### ASSET-069 — Platformer Coin / Reward

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_coin` · Source `assets/source/platformer/ASSET-069-platformer-ui-coin.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Perfect circle coin, reward gold `#E3A92F` field, inner ink ring, central ink-outlined diamond cutout (transparent centre), one paperLight highlight segment top-left on the rim. 2 px ink rim. Circular collectible, distinct from the Asteroids starburst (061).

**Art Bible Anchors:**
- §2 Semantic tokens: `reward.primary`
- §3 Shape Language: simple geometric collectible core

**Generation Prompt:**
`round gold coin icon front view, gold field, inner ink ring, central diamond cutout, pale highlight segment on rim` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-069-platformer-ui-coin.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_coin/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_coin.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_coin.generated.ts`

### ASSET-070 — Platformer Heart / Life

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_heart` · Source `assets/source/platformer/ASSET-070-platformer-ui-heart.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Symmetrical health heart with two rounded upper lobes and a pointed lower tip. Vermillion seal `#D7473F` fill, ink outline `#151515`, lower shadow `#A8281F`, and small `paperLight` highlight `#F1EBDD` on the upper-left lobe.

**Art Bible Anchors:**
- §2 Semantic tokens: `ui.seal` for lives
- §7 Accessibility: shape-paired life signal, family-consistent with 060

**Generation Prompt:**
`plump pixel-art heart icon, vermillion fill, pale highlight blob top-left, short ink crease at bottom point, symmetrical` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-070-platformer-ui-heart.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_heart/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_heart.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_heart.generated.ts`

### ASSET-071 — Platformer Checkpoint

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_checkpoint` · Source `assets/source/platformer/ASSET-071-platformer-ui-checkpoint.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Vertical ink flagpole on a small mountain-grey `#8FA3B3` stone base, triangular waving flag in safeGround `#7FA38A` with one paperLight star cutout at flag centre, flag tip pointing right. Pole taller than flag for 32 px legibility.

**Art Bible Anchors:**
- §2 Semantic tokens: `landscape.safeGround` = safe/progress; `landscape.mountain` base
- §3 Shape Language: tall vertical progress silhouette

**Generation Prompt:**
`checkpoint flag icon, tall ink pole, grey stone base, triangular green flag with pale star cutout, tip pointing right` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-071-platformer-ui-checkpoint.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_checkpoint/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_checkpoint.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_checkpoint.generated.ts`

### ASSET-072 — Platformer Key / Door

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_key_door` · Source `assets/source/platformer/ASSET-072-platformer-ui-key-door.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Single oversized ornate key placed diagonally (bow top-left, bit bottom-right): bow is a thick gold ring `#E3A92F` with a dark centre hole (≥4 px), shaft ink-outlined gold, bit with two square teeth (≥2 px). No door leaf — the key alone reads at 32 px; square teeth oversized to survive the pixel floor.

**Art Bible Anchors:**
- §2 Semantic tokens: `reward.primary` gold lock/key signal
- §3 Shape Language: oversized simplified silhouette for small sizes

**Generation Prompt:**
`large ornate pixel-art key diagonal, thick gold ring bow with dark centre hole, shaft with two square teeth, heavy ink outline` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-072-platformer-ui-key-door.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_key_door/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_key_door.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_key_door.generated.ts`

### ASSET-073 — Platformer Spike / Hazard

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_spike` · Source `assets/source/platformer/ASSET-073-platformer-ui-spike.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Cluster of 3 overlapping upward triangles, centre tallest. Fill secondary grey `#5F6466`, paperLight highlight facet on the left face of each spike, thin threat-red `#B3261E` band along the shared base line. Ink outlines separate the overlapping spikes.

**Art Bible Anchors:**
- §2 Semantic tokens: `threat.body` banding; `text.secondary` spike fill
- §7 Accessibility: hazard carried by spiky shape + colour, never hue alone

**Generation Prompt:**
`three overlapping triangular spikes pixel-art, grey fill, pale left facets, thin red band along base, heavy ink outlines` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-073-platformer-ui-spike.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_spike/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_spike.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_spike.generated.ts`

### ASSET-074 — Platformer Pause

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_pause` · Source `assets/source/platformer/ASSET-074-platformer-ui-pause.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 062 (two equal ink brush bars). Accent edge stroke in safeGround `#7FA38A` instead of vermillion, so the glyph is learned once across games and only the accent reskins.

**Art Bible Anchors:**
- §4.3 UI: cross-game functional glyph consistency
- §2 Per-game accent: safeGround (Platformer)

**Generation Prompt:**
`pause icon, two vertical ink brush bars, thin safe-green edge stroke` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-074-platformer-ui-pause.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_pause/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_pause.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_pause.generated.ts`

### ASSET-075 — Platformer Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_sound` · Source `assets/source/platformer/ASSET-075-platformer-ui-sound.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 063 (ink speaker cone, two sound arcs). Arcs in safeGround `#7FA38A`.

**Art Bible Anchors:**
- §4.3 UI: shared functional glyph family
- §2 Per-game accent: safeGround (Platformer)

**Generation Prompt:**
`speaker icon side view, ink cone, two safe-green sound arcs, bold brush strokes` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-075-platformer-ui-sound.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_sound/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_sound.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_sound.generated.ts`

### ASSET-076 — Platformer Restart

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_restart` · Source `assets/source/platformer/ASSET-076-platformer-ui-restart.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 064 (ink circular brush ring, clockwise arrowhead). Arrowhead in safeGround `#7FA38A`, dry-brush tail thinning suggested by solid notches.

**Art Bible Anchors:**
- §1 Style Pillars: 墨 Sumi dry-brush edges
- §4.3 UI: shared functional glyph family

**Generation Prompt:**
`circular clockwise restart arrow icon, ink brush ring, safe-green arrowhead, dry-brush tapered tail` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-076-platformer-ui-restart.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_restart/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_restart.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_restart.generated.ts`

### ASSET-077 — Platformer Level Complete

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_level_complete` · Source `assets/source/platformer/ASSET-077-platformer-ui-level-complete.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Open laurel wreath (two curved leaf branches, gap at top) in foliage `#4A5A52` with ink outline, centred upward reward-gold `#E3A92F` four-point star, two small gold dots at branch tips. Axis-aligned in the sprite; seal tilt is a runtime transform (resolution #2).

**Art Bible Anchors:**
- §2 Semantic tokens: `landscape.foliage` + `reward.primary` completion signal
- §4.3 UI: hanko seal badge treatment

**Generation Prompt:**
`open laurel wreath seal icon, dark green foliage leaves, central gold four-point star, gold dots at branch tips, axis-aligned, no text` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-077-platformer-ui-level-complete.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_level_complete/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_level_complete.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_level_complete.generated.ts`

### ASSET-078 — Platformer Wall Jump

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `platformer_wall_jump` · Source `assets/source/platformer/ASSET-078-platformer-ui-wall-jump.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Action glyph, not a character: vertical wall strip at left (3 stacked ink bricks with paper mortar gaps), a boot pressed against the wall mid-height, blue `#4DA3FF` leg stub above the boot, one curved safeGround `#7FA38A` motion arrow arcing up-right away from the wall. Static icon; any animation is a runtime transform.

**Art Bible Anchors:**
- §1 Style Pillars: 動 Motion as Ink
- §2 Semantic tokens: `landscape.safeGround` ability signal + `player.projectile` blue
- §3 Shape Language: abstract action glyph legible at 32 px

**Generation Prompt:**
`wall-jump action icon, vertical brick wall strip left, boot pressed to wall, blue leg stub, curved green motion arrow arcing up-right` + [P]

**Status:** Done


Source: `assets/source/platformer/ASSET-078-platformer-ui-wall-jump.aseprite`
Source UI: `assets/sprites/sources/ui/platformer_wall_jump/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/platformer_wall_jump.atlas.png`
Manifest: `src/games/shared/sprites/generated/platformer_wall_jump.generated.ts`

---

## System: Racing (Micro Racers) — Outrun synthwave over dark ink base

### ASSET-079 — Racing Player Car

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_player_car` · Source `assets/source/racing/ASSET-079-racing-ui-player-car.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Side-profile low sleek sports car, long nose right, cabin hump centre. Body ink `#151515` with ONE synthwave stripe of hard stepped bands (cyan `#4DA3FF` → red `#FF3B30` → gold `#E3A92F`) sweeping nose-to-tail along the flank — the sole gradient element, never body shading. Windshield flat player blue, two ink wheels with paperLight hub dots. Content ≥26 px on the long axis.

**Art Bible Anchors:**
- §2.2 Per-game override: Outrun synthwave gradient overlays over dark ink base
- §3 Shape Language: hero vehicle silhouette readable at 50% scale
- Approved resolution #1: stepped bands, no soft gradient/glow

**Generation Prompt:**
`side-profile pixel-art sports car, dark ink body, single hard-stepped synthwave stripe cyan red gold along flank, flat blue windshield, pale wheel hubs` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-079-racing-ui-player-car.aseprite`
Source UI: `assets/sprites/sources/ui/racing_player_car/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_player_car.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_player_car.generated.ts`

### ASSET-080 — Racing Checkpoint / Lap

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_checkpoint` · Source `assets/source/racing/ASSET-080-racing-ui-checkpoint.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Waving rectangular flag on an ink pole flying right: field simplified to 4 large paperLight/ink squares (checker suggestion at ≥8 px cells), stepped synthwave trim along the top edge only. Distinct from ASSET-084 (pole + flag vs. ground band) — do not merge in generation batches.

**Art Bible Anchors:**
- §2.2 Racing synthwave accent, confined to trim
- §3 Shape Language: flag = checkpoint family (cf. 071, different palette)

**Generation Prompt:**
`waving checkered flag on ink pole, four large pale and dark squares, hard-stepped synthwave top trim` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-080-racing-ui-checkpoint.aseprite`
Source UI: `assets/sprites/sources/ui/racing_checkpoint/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_checkpoint.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_checkpoint.generated.ts`

### ASSET-081 — Racing Speed / Speedometer

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_speedometer` · Source `assets/source/racing/ASSET-081-racing-ui-speedometer.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Semicircular gauge: ink arc housing, paperLight dial face, 5 short tick marks (no numbers) along the arc, small ink hub dot. The needle is NOT baked as rotated frames — it is drawn as a runtime Canvas/Skia path rotated over the dial (static icon ships dial + ticks + hub; suggested needle angle upper-right in player blue `#4DA3FF` is a runtime overlay). Outer arc rim carries the stepped synthwave segment in the top-right quadrant only.

**Art Bible Anchors:**
- §7 Prohibitions: no baked numerals; values are code-rendered
- §2 Semantic tokens: player blue needle signal
- Technical constraint: rotation is a runtime path transform, never a baked rotated atlas frame

**Generation Prompt:**
`semicircular speedometer gauge icon, pale dial face, ink tick marks no numbers, ink hub dot, hard-stepped synthwave arc segment top-right` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-081-racing-ui-speedometer.aseprite`
Source UI: `assets/sprites/sources/ui/racing_speedometer/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_speedometer.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_speedometer.generated.ts`

### ASSET-082 — Racing Nitro / Boost

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_nitro` · Source `assets/source/racing/ASSET-082-racing-ui-nitro.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Horizontal flame teardrop pointing right with ink outline. Body is the sole stepped-gradient element: hard bands gold `#E3A92F` → red `#FF3B30` → cyan `#4DA3FF` tail-to-tip, inner paperLight core streak. Three short horizontal speed lines trailing left in ink/paperLight.

**Art Bible Anchors:**
- §1 Style Pillars: 動 Motion as Ink
- §2.2 Racing override, gradient confined to the flame body as stepped bands (resolution #1)

**Generation Prompt:**
`horizontal flame teardrop icon pointing right, hard-stepped gold red cyan bands, pale inner core streak, ink outline, three trailing speed lines` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-082-racing-ui-nitro.aseprite`
Source UI: `assets/sprites/sources/ui/racing_nitro/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_nitro.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_nitro.generated.ts`

### ASSET-083 — Racing Position / Rank

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_position` · Source `assets/source/racing/ASSET-083-racing-ui-position.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Three podium blocks ascending left-to-right (small / medium / tall), ink bodies with paperLight top faces, tallest block topped by a reward-gold `#E3A92F` star (abstract rank marker — no numerals). Thin stepped-synthwave line along the front top edges only. Axis-aligned.

**Art Bible Anchors:**
- §7 Prohibitions: no baked rank digits (code-rendered beside icon)
- §2 Semantic tokens: `reward.primary` = 1st-place signal
- §3 Shape Language: stepped ascending silhouette

**Generation Prompt:**
`three ascending podium blocks icon, ink bodies pale tops, gold star on tallest block, stepped synthwave front edge line, axis-aligned, no numbers` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-083-racing-ui-position.aseprite`
Source UI: `assets/sprites/sources/ui/racing_position/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_position.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_position.generated.ts`

### ASSET-084 — Racing Finish Line

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_finish_line` · Source `assets/source/racing/ASSET-084-racing-ui-finish-line.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Diagonal perspective band, 2 rows × 4 columns of large alternating ink/paperLight checks, band skewed rising left-to-right, stepped synthwave brush stroke along the top long edge only. No flag, no text. Distinct from ASSET-080 (ground band vs. pole flag).

**Art Bible Anchors:**
- §3 Shape Language: checkered pattern = finish universal
- §2.2 Racing accent confined to the top edge stroke (resolution #1)

**Generation Prompt:**
`diagonal checkered finish band, large alternating dark and pale squares in perspective, hard-stepped synthwave stroke along top edge` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-084-racing-ui-finish-line.aseprite`
Source UI: `assets/sprites/sources/ui/racing_finish_line/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_finish_line.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_finish_line.generated.ts`

### ASSET-085 — Racing Oil Slick / Hazard

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_oil_slick` · Source `assets/source/racing/ASSET-085-racing-ui-oil-slick.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Irregular flat puddle blob wider than tall, ink base fill, stepped cyan→red sheen patch centre-left as the only gradient element, one paperLight diagonal highlight slash on the right side, broken ink outline (2 gaps) reading as liquid. Danger is carried by shape + sheen + broken contour, not hue alone. No rainbow gradient, no specular blur.

**Art Bible Anchors:**
- §7 Accessibility: never rely on hue alone — pair with shape/contour
- §3.2 Lighting: flat ink base, hard stepped highlight facets

**Generation Prompt:**
`irregular oil puddle blob icon wider than tall, black fill, hard-stepped cyan-red sheen patch, pale diagonal highlight slash, broken ink outline` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-085-racing-ui-oil-slick.aseprite`
Source UI: `assets/sprites/sources/ui/racing_oil_slick/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_oil_slick.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_oil_slick.generated.ts`

### ASSET-086 — Racing Power-up / Item

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_powerup` · Source `assets/source/racing/ASSET-086-racing-ui-powerup.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Hexagonal badge (family of ASSET-059 but vehicular): ink field, centred lightning bolt in flat reward gold `#E3A92F`, stepped synthwave rim stroke on the outer hexagon edge only. Axis-aligned in the sprite (resolution #2).

**Art Bible Anchors:**
- §4.3 UI: hanko badge treatment
- §2 Semantic tokens: `reward.primary` item signal
- §3 Shape Language: hexagon family consistency with 059

**Generation Prompt:**
`hexagonal badge icon with centred gold lightning bolt, ink field, hard-stepped synthwave rim stroke, axis-aligned` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-086-racing-ui-powerup.aseprite`
Source UI: `assets/sprites/sources/ui/racing_powerup/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_powerup.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_powerup.generated.ts`

### ASSET-087 — Racing Pause

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_pause` · Source `assets/source/racing/ASSET-087-racing-ui-pause.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 062/074, value-inverted for the dark Racing base: bars in paperLight `#F1EBDD` with a thin cyan `#4DA3FF` edge stroke. Ink-on-ink would fail the 4.5:1 contrast floor (§3.2); the inverted variant ships instead — never the ink version on dark panels.

**Art Bible Anchors:**
- §4.3 UI: cross-game glyph family with per-theme value inversion
- §3.2 Accessibility: ≥4.5:1 text/UI contrast (≥7:1 high-contrast mode)

**Generation Prompt:**
`pause icon, two vertical pale brush bars, thin cyan edge stroke, dark presentation` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-087-racing-ui-pause.aseprite`
Source UI: `assets/sprites/sources/ui/racing_pause/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_pause.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_pause.generated.ts`

### ASSET-088 — Racing Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_sound` · Source `assets/source/racing/ASSET-088-racing-ui-sound.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 063/075, value-inverted: speaker cone in paperLight, two sound arcs in hard stepped bands red `#FF3B30` → cyan `#4DA3FF` (the arcs are the sole gradient element).

**Art Bible Anchors:**
- §4.3 UI: shared glyph family, dark-theme inversion
- §2.2 Racing accent confined to the arcs (resolution #1)

**Generation Prompt:**
`speaker icon side view, pale cone, two sound arcs in hard-stepped red to cyan bands` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-088-racing-ui-sound.aseprite`
Source UI: `assets/sprites/sources/ui/racing_sound/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_sound.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_sound.generated.ts`

### ASSET-089 — Racing Restart

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_restart` · Source `assets/source/racing/ASSET-089-racing-ui-restart.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Identical geometry to 064/076, value-inverted: brush ring in paperLight, arrowhead in flat cyan `#4DA3FF` (kept flat for legibility; no gradient on this glyph).

**Art Bible Anchors:**
- §4.3 UI: shared functional glyph family, dark-theme inversion
- §3.2 Lighting: flat values, hard edges

**Generation Prompt:**
`circular clockwise restart arrow icon, pale brush ring, flat cyan arrowhead` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-089-racing-ui-restart.aseprite`
Source UI: `assets/sprites/sources/ui/racing_restart/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_restart.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_restart.generated.ts`

### ASSET-090 — Racing Lap Counter / Timer

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 32×32 px |
| Format | `.aseprite` + PNG RGBA8888 |
| Naming | Runtime `racing_lap_counter` · Source `assets/source/racing/ASSET-090-racing-ui-lap-counter.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32 px — Art Bible §8 Icon tier |

**Visual Description:**
Top-down oval racetrack ring: dark track band, paperLight centre infield, tiny 2-check start/finish segment at the bottom (oversized ≥4 px cells), three cyan chevrons on the upper straight indicating travel direction, stepped synthwave arc segment on the top-right curve only. Timer/lap values are code-rendered beside the icon — never baked (§7).

**Art Bible Anchors:**
- §7 Prohibitions: no baked numerals/timer digits
- §3 Shape Language: closed loop silhouette = lap
- §2.2 Racing accent confined to one arc segment (resolution #1)

**Generation Prompt:**
`top-down oval racetrack ring icon, dark track band, pale infield, tiny checkered start segment, three cyan direction chevrons, hard-stepped synthwave arc segment top-right, no numbers` + [R]

**Status:** Done


Source: `assets/source/racing/ASSET-090-racing-ui-lap-counter.aseprite`
Source UI: `assets/sprites/sources/ui/racing_lap_counter/image.png` (full-image, 32×32)
Generated: `assets/sprites/generated/ui/racing_lap_counter.atlas.png`
Manifest: `src/games/shared/sprites/generated/racing_lap_counter.generated.ts`


### Art refresh — 2026-12-14 (ASSET-067–070)

ASSET-067–070 have been redrawn as crisp 32×32 RGBA pixel sprites. Runtime IDs, full-image configs, centered anchors, and generated import paths remain unchanged. Palette roles follow the ArcadeKernel Art Bible: player blue for the hero, threat red for the enemy, reward gold for the coin, and hanko vermillion for the life heart. Each source Aseprite file contains one editable RGBA layer and one compressed cel; runtime image.png and generated atlas files are byte-identical copies of the source PNG.

Art refresh — 2026-12-15 (ASSET-071–078, ASSET-079–090): redrawn as programmatic 32×32 pixel maps (pixel grids following the Visual Descriptions above; Racing bands hard-stepped cyan→red→gold, pause/sound/restart value-inverted for the dark base), converted to editable `.aseprite` sources via the LibreSprite bridge. Runtime IDs, full-image configs, centered anchors, and generated import paths are unchanged.
