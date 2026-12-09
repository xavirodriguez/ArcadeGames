# Asset Specs — System: Stomp

> **Source**: `design/gdd/stomp-system.md` (Designed — revision 2), §9 Visual/Audio Requirements, §10 UI Requirements
> **Art Bible**: `design/art/art-bible.md` (APPROVED v1.0.0)
> **Generated**: 2026-12-09
> **Status**: 6 assets specced (`ASSET-034`..`ASSET-039`) / 6 Needed
> **Mode**: Lean — art direction only; technical constraints derived from Art Bible §8 and `docs/framework/technical-preferences.md` (not validated by `technical-artist`)

---

## Shared Rules — All Assets in This Batch

| Constraint | Source | Applied as |
|---|---|---|
| Flat graphic lighting, 2–3 value steps + 1–2 px ink outline `#151515` | §3.2 | Every sprite states base / shadow / highlight + outline |
| Never rely on hue alone | §7.1 | Shape / outline / icon carries meaning in addition to color |
| 60 FPS fixed timestep, uniform positive `frameDuration` per clip | §5.1 | Every clip uses one duration value, tick-aligned (33 ms ≈ 2 ticks, 50 ms ≈ 3 ticks, 83 ms ≈ 5 ticks) |
| Gameplay VFX events use zero-based playback indices | §5.1 | Event overlay references frame 0; the hit event fires on frame 0 |
| Visual-only randomness uses `world.renderRandom` | §5.1 | Frame-to-frame ink speckle variation is render-side only |
| Ink brush VFX = 6–16 frames, ink-to-fade alpha falloff | §6 | Clip lengths given below |
| Pixel VFX = 16×16 → 64×64 | §6 | All VFX sheets stay in range |
| No rotated/trimmed frames in exported JSON (`rotated:false`, `trimmed:false`) | §7.2 | Hanko rotation is a runtime transform, never baked |
| No dynamic text baked into sprite sheets | §7.2, §4.3 | ASSET-038 ships a frame only |
| Prohibitions (photorealism, 3D pre-renders, airbrush gradients, lens flares, watermarks) | §7.2 | Reproduced in every negative prompt below |
| Source path `assets/source/<game>/ASSET-NNN-<game>-<category>-<name>.aseprite` | §8.2 | Given per asset |
| Pipeline dir `assets/sprites/sources/<category>/<snake_case_id>/` with `config.json` + (`sheet.png` + `sheet.json`) | §8.2 | Given per asset; `id` must equal directory name, lowercase snake_case |
| Generated outputs committed alongside | §8.2 | `assets/sprites/generated/platformer/<id>.atlas.png` + `src/games/shared/sprites/generated/<id>.generated.ts` |

**Shared staging rule:** ASSET-034/035/036 spawn as transient world entities at the contact point, **not attached to the enemy's `Render`** — the GDD hides defeated enemies immediately (GDD §3.4 sets `Render.visible = false`), so the defeat read must be carried by an independent effect. All three are presentation-only and must be suppressed during rollback resimulation.

**Shared silhouette rule:** ASSET-034 and ASSET-035 must be distinguishable **by silhouette alone** at 50% scale, before color is applied (side-contact damage vs. successful stomp must never be confused). ASSET-034 is a radially symmetric, vertically squashed impact starburst; ASSET-035 is an asymmetric, outward-thrown angular shard spray with no central core.

**Palette note:** the stomp impact tint is **decided as `player.trail` #4DA3FF** (player-driven action). No green appears in this batch.

---

## ASSET-034 — Stomp Ink Splash VFX

| Field | Value |
|---|---|
| Category | VFX (ink brush) |
| Sheet id / category dir | `platformer_vfx_stomp_ink_splash` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-034-platformer-vfx-stomp-ink-splash.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_stomp_ink_splash/` (`config.json`, `sheet.png`, `sheet.json`) |
| Dimensions | 48×48 px per frame |
| Sheet | 8 frames horizontally → 384×48 px |
| Clip tag | `hit`, `loop:false` |
| Frame duration | 33 ms (uniform), total 264 ms |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 48×48 px — Art Bible §8 Tier 2 (Standard Actor / Prop band 32–64 px) |
| Fallback (reduced motion) | Frame 0 held for 200 ms, no scale or shake |

**Visual Description:**
A radial ink-splash burst that reads as **the player's foot meeting a surface**: a vertically flattened eight-point starburst of brush strokes expanding from the exact contact point, with two shorter upward "kicks" that anticipate the bounce. The strokes are saturated `player.trail` **#4DA3FF** as the base, with `player.projectileGlow` **#9CD0FF** as a narrow highlight along the upper edge of each stroke (light from above), a `text.primary` **#151515** 1 px dry-brush contour and a few **#151515** ink speckles between strokes; the frame keeps at least 55% transparency so the burst floats on paper negative space rather than covering the scene. Animation: frame 0 is a tight 18 px core with two short upward kicks (readable on the first rendered frame), frames 1–3 expand to 40 px with the upward kicks stretching to 26 px, frames 4–5 peak at 46 px with dry-brush edges breaking up, and frames 6–7 fade to 25% alpha while shrinking 4 px and dropping the highlight step — ink-to-fade falloff per §6, no rotation of the whole frame, no trimmed frames.

**Art Bible Anchors:**
- §1.2 pillar **動 Motion as Ink** (afterimages, ink trails, brush-stroke particles) and **素 Raw Pixel Precision** (deterministic animation)
- §2.1 semantic tokens `player.trail` #4DA3FF, `player.projectileGlow` #9CD0FF, `text.primary` #151515; proportion rule — the saturated blue is permitted because it is player-driven and occupies a small area
- §3.1 shape language (player-action read); §3.2 flat lighting, 2–3 value steps, 1–2 px ink outline
- §4.1 anchor rules (aerial/VFX → center anchor)
- §5.1 fixed timestep + uniform frame duration + zero-based event indices; §5.2 clip tag `hit`
- §6 Ink Brush VFX (6–16 frames, ink-to-fade alpha falloff) and Pixel VFX (16×16–64×64)
- §7.1 accessibility (never hue alone) and reduced-motion fallback; §7.2 prohibitions, no rotated/trimmed frames
- §8.1 tier/anchor table; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 48x48 sprite sheet, 8 frames horizontally, transparent background.
Subject: a single radial ink-splash impact burst — vertically flattened eight-point starburst
of dry-brush strokes expanding from the exact center, plus two short upward brush kicks at the top
suggesting a bounce launch. No character, no enemy, no ground, no debris.
Ink-stroke character: variable-pressure brush strokes, ragged dry-brush edges, 3-5 detached ink
speckles between strokes, visible bristle gaps, no airbrush softness.
Palette (exact): base strokes player.trail #4DA3FF; upper-edge highlight player.projectileGlow
#9CD0FF (one narrow pixel band, top edge only); dry-brush contour and speckles text.primary
#151515 (1px, broken, not a closed vector outline). Paper #E7DFCB may appear only as the
transparent cut-out interior — do not paint a background.
Composition: burst centered in each 48x48 cell, occupied diameter growing 18px -> 46px across
frames 1-8, upward kicks stretching to 26px in frames 4-5, then shrinking and fading to 25% alpha
in frames 7-8. At least 55% of each frame stays transparent.
Lighting direction: flat graphic lighting, no gradients; single implied light source from above
highlight only.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no motion blur, no background scene, no green, no red,
no yellow, no character, no debris field, no rotated or tilted frames, no drop shadow, no soft bloom.
```

**Status:** Needed

---

## ASSET-035 — Enemy Defeat Ink Splatter VFX

| Field | Value |
|---|---|
| Category | VFX (ink brush) |
| Sheet id / category dir | `platformer_vfx_enemy_defeat_ink_splatter` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-035-platformer-vfx-enemy-defeat-ink-splatter.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_enemy_defeat_ink_splatter/` |
| Dimensions | 48×48 px per frame |
| Sheet | 10 frames horizontally → 480×48 px |
| Clip tag | `death`, `loop:false` |
| Frame duration | 33 ms (uniform), total 330 ms |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 48×48 px — Art Bible §8 Tier 2 |
| Fallback (reduced motion) | Frame 0 held 250 ms |

**Visual Description:**
The enemy's **pigment dispersing**: an asymmetric spray of 6–9 hard, angular ink shards thrown outward from an empty center, with **no central core and no round silhouette** — the absence of a core is what tells the player the enemy is gone rather than merely hit. Shards use `threat.body` **#B3261E** as base, `threat.shadow` **#A8281F** as the lower value step on the downward-facing facets, a 1–2 px `threat.glow` **#FF3B30** edge glint on the upper-right facets of the two largest shards only, and a crisp **#151515** 1 px ink contour; dry-brush frays trail two or three shards. Animation: frame 0 shows a tight 14 px cluster of shards still overlapping (so the first frame already reads as "something broke"), frames 1–4 throw the shards outward to 40 px with rotation-by-redistribution (no frame is rotated in the export), frames 5–7 the shards separate and lose their glow step, and frames 8–9 fade to 20% alpha while shrinking 3 px — ink-to-fade falloff per §6. Because the enemy body disappears the instant it is defeated, this effect is the **entire death read** and must occupy the enemy's silhouette volume in frames 0–2.

**Art Bible Anchors:**
- §1.2 pillars **墨 Sumi** (splatter accents) and **動 Motion as Ink**
- §2.1 tokens `threat.body` #B3261E, `threat.shadow` #A8281F, `threat.glow` #FF3B30, `text.primary` #151515; proportion rule (saturated red reserved for threats — this is a threat pigment dispersing)
- §3.1 shape language (threat read, hard edges against the player's soft read); §3.2 flat lighting, 2–3 value steps, 1 px ink outline
- §5.1 uniform duration, zero-based events; §5.2 clip tag `death`
- §6 Ink Brush VFX (6–16 frames, ink-to-fade alpha falloff)
- §7.1 never hue alone (shard silhouette + empty center carry the read, so color is not load-bearing); §7.2 prohibitions and export flags
- §8.1 tier/anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 48x48 sprite sheet, 10 frames horizontally, transparent background.
Subject: an enemy defeat ink splatter — 6 to 9 hard angular ink shards thrown outward from an
EMPTY center (no central core, no round mass, no character body), each shard a sharp triangular
splinter with ragged dry-brush frays trailing 2 of them.
Ink-stroke character: fractured brush strokes, torn edges, bristle streaks, hard pixel steps,
ink-to-fade alpha falloff; deliberately asymmetric so it cannot be mistaken for a radial impact.
Palette (exact): shard base threat.body #B3261E; lower-facet shadow threat.shadow #A8281F;
upper-right edge glint threat.glow #FF3B30 on the two largest shards only (sparse, functional);
crisp 1px contour text.primary #151515. No green, no blue, no yellow, no paper background.
Composition: shard cluster 14px wide in frame 1, expanding outward to 40px by frame 5, then
separating, losing the #FF3B30 glint at frame 6, fading to 20% alpha by frame 10; the vacated
center stays empty transparent in every frame; at least 50% of each frame stays transparent.
Lighting direction: flat graphic lighting, no gradients; implied light from upper right.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no motion blur, no smoke, no fire, no round explosion blob, no
central ring, no character, no eyes, no ground plane, no rotated or tilted frames, no soft bloom.
```

**Status:** Needed

---

## ASSET-036 — Bounce Ink Puff VFX

| Field | Value |
|---|---|
| Category | VFX (ink brush) |
| Sheet id / category dir | `platformer_vfx_bounce_ink_puff` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-036-platformer-vfx-bounce-ink-puff.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_bounce_ink_puff/` |
| Dimensions | 32×32 px per frame |
| Sheet | 6 frames horizontally → 192×32 px |
| Clip tag | `spawn` (the puff is born at the feet), `loop:false` |
| Frame duration | 33 ms (uniform), total 198 ms |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 (Small / Projectile / Icon band) |
| Fallback (reduced motion) | Frame 0 held 150 ms |

**Visual Description:**
A small, low, **flattened dust ring** at the player's feet that says "launch" rather than "hit": a squashed elliptical brush ring, wider than it is tall, with two short upward ink wisps where the feet pushed off. It is deliberately **low-contrast and desaturated** so it never competes with ASSET-034: the strokes are `text.secondary` **#5F6466** with a `text.primary` **#151515** dry-brush underside and only two small **#4DA3FF** (`player.trail`) accent ticks at the base of the upward wisps, tying it to the player's motion color without turning it into a second impact flash. The ellipse opens from a 12 px wide closed smudge to a 28 px wide, 9 px tall open ring, then thins and fades to 30% alpha while drifting 2 px downward; the two upward wisps extend to 8 px in frames 2–4. The frame keeps over 70% transparency and the shape must remain readable at 50% scale.

**Art Bible Anchors:**
- §1.2 **墨 Sumi**, **余白 Ma** (breathable negative space), **素 Raw Pixel Precision**
- §2.1 tokens `text.secondary` #5F6466, `text.primary` #151515, `player.trail` #4DA3FF; proportion rule (intentionally low-saturation so the frame stays mostly paper/ink)
- §3.1 shape language (soft/light read for a launch cue, contrasted against the hard threat shards of ASSET-035); §3.2 flat lighting, 1 px ink contour
- §4.1 center anchor (non-grounded VFX entity)
- §5.1 uniform duration; §5.2 clip tag `spawn`
- §6 Ink Brush VFX (6–16 frames, ink-to-fade alpha falloff); §6 Pixel VFX 16×16–64×64
- §7.1 reduced-motion fallback; §7.2 prohibitions, export flags
- §8.1 tier/anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 sprite sheet, 6 frames horizontally, transparent background.
Subject: a small flattened dust puff ring at ground level — a squashed horizontal elliptical
brush ring, three times wider than tall, with two short upward ink wisps rising from its top
edge where feet pushed off. No character, no feet, no enemy, no ground tile.
Ink-stroke character: dry-brush ring with ragged bristle gaps and broken lower edge, 2 detached
speckles, low visual weight, quiet and understated next to a bright impact burst.
Palette (exact): ring strokes text.secondary #5F6466; dry-brush underside text.primary #151515
(broken, 1px, not a closed outline); two small accent ticks at the base of the upward wisps in
player.trail #4DA3FF (2-3px each, sparse, functional). No green, no red, no yellow, no background.
Composition: ellipse opens from a 12px wide closed smudge to a 28px wide by 9px tall open ring
across frames 1-6, upward wisps reaching 8px in frames 3-5, ring thinning and fading to 30%
alpha by frame 6 while drifting 2px down; over 70% of each frame stays transparent.
Lighting direction: flat graphic lighting, no gradients; implied light from above.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no motion blur, no smoke cloud, no fire, no star shape, no
radial spikes, no character, no ground line, no rotated or tilted frames, no soft bloom.
```

**Status:** Needed

---

## ASSET-037 — Charger Stun Marker

| Field | Value |
|---|---|
| Category | UI (world-space status icon) |
| Sheet id / category dir | `platformer_ui_charger_stun_marker` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-037-platformer-ui-charger-stun-marker.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_charger_stun_marker/` |
| Dimensions | 32×32 px per frame (glyph occupies a 24×24 px area, centered) |
| Sheet | 4 frames horizontally → 128×32 px |
| Clip tag | `idle`, `loop:true` |
| Frame duration | 83 ms (uniform), 332 ms per cycle |
| Anchor | Center `{0.5, 0.5}` (floats above the charger, offset ≈ 1.5 enemy heights) |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Lifetime | Exactly the 1.0 s `CHARGER_STUN_DURATION` window (GDD §3.1, §7); full opacity for the first 850 ms, then code-faded to 0 over the final 150 ms |
| Fallback (reduced motion) | Frame 0 held for the full 1.0 s, no loop (the fade still applies) |

**Visual Description:**
A compact, **perfectly monochrome "dizzy" glyph** — the classic orbiting-stars-and-swirl — floated above the stunned charger so that "stunned, not defeated" is unmistakable at a glance and independently of the enemy's own silhouette. The glyph is drawn entirely in `text.secondary` **#5F6466** with a crisp `text.primary` **#151515** 1 px contour and a `surface.paperLight` **#F1EBDD** 1 px inner halo so it stays legible over any background wash; three small four-point stars circle a short S-curve swirl, and the whole glyph is **circular** — deliberately unlike the square hanko of ASSET-038, so the two UI reads can never be confused. Because the glyph carries no hue, the marker satisfies §7.1 by shape alone, and the charger's own frozen pose plus the absence of contact damage completes the state read. Animation: the three stars step around the swirl over the 4 frames (one star per frame, no frame rotation in the export) and the swirl's stroke length pulses by 1 px; the glyph never scales, never bounces, and never flashes.

**Accessibility:** the state is communicated by **shape and motion, not hue** — a monochrome circular stars-and-swirl glyph, deliberately different in silhouette from the square hanko badge, shown only while the charger is frozen and unable to deal contact damage. In high-contrast mode the glyph renders with a `#0D0D0D` contour and a solid `surface.paperLight` halo against `paper-900`; in reduced-motion mode it holds frame 0 for the full 1.0 s instead of cycling. The charger's own `Stunned` pose (no movement, no attack telegraph) must remain visible underneath, so the marker reinforces a state the player can also read from the enemy itself.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision** (icon), **余白 Ma**
- §2.1 tokens `text.secondary` #5F6466, `text.primary` #151515, `surface.paperLight` #F1EBDD; proportion rule (a UI icon stays muted)
- §3.1 shape language (circular icon vs. the charger's angular, heavy-armored silhouette); §3.2 flat lighting, 1 px ink outline; contrast floor ≈5.0:1 on paperLight, ≈4.5:1 on paper, with the #151515 contour raising effective edge contrast
- §4.1 center anchor for a floating entity; §4.3 UI typography (no baked text); Hanko rule applies to ASSET-038 — this asset must **not** be a seal
- §5.1 uniform duration + zero-based events; §5.2 clip tag `idle`; §6 ink-to-fade handled at the code layer
- §7.1 never hue alone, high-contrast mode, reduced-motion fallback; §7.2 prohibitions and export flags
- §8.1 tier/anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 sprite sheet, 4 frames horizontally, transparent background.
Subject: a small monochrome "dizzy" status glyph — three small four-point stars orbiting a short
S-curve swirl, contained in a circular arrangement 24x24px inside the 32x32 cell. No character,
no enemy, no face, no stars background, no text, no letters.
Ink-stroke character: single-weight dry-brush strokes with slightly ragged ends, 1px broken
contour, tiny bristle gaps, calm and legible, drawn as a clean icon rather than a painting.
Palette (exact): all strokes text.secondary #5F6466; crisp 1px contour text.primary #151515;
1px inner halo surface.paperLight #F1EBDD so the glyph survives over any background wash.
Absolutely no green, no red, no blue, no yellow tint; no background fill.
Composition: circular glyph centered in each cell with 4px transparent margin on all sides;
the three stars step one position around the swirl per frame (frame 1, 2, 3, 4) and the swirl
stroke length pulses by 1px; no scaling, no bouncing, no flashing; at least 60% of each frame
stays transparent.
Lighting direction: flat graphic lighting, no gradients, no cast shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no letters, no emoji, no motion blur, no glow, no bloom,
no color tint, no character, no enemy sprite, no rotated or tilted frames.
```

**Status:** Needed

---

## ASSET-038 — Combo Hanko Badge

| Field | Value |
|---|---|
| Category | UI (HUD) |
| Sheet id / category dir | `platformer_ui_combo_hanko_badge` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-038-platformer-ui-combo-hanko-badge.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_combo_hanko_badge/` |
| Dimensions | 32×32 px per frame |
| Sheet | 4 frames horizontally → 128×32 px |
| Clip tag | `spawn` (pop-in, non-looping) + `idle` (static hold, single frame) |
| Frame duration | 50 ms (uniform) for `spawn`, 4 frames = 200 ms; `idle` is a static hold |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Visibility rule | Shown only while `StompState.combo >= 2` (GDD §10); the count value is **code-rendered** on top of the badge, never baked |
| Fallback (reduced motion) | `idle` frame only, no pop animation |

**Visual Description:**
A compact **vermillion hanko seal used as a badge frame only** — a square stamp with rough, uneven stamp edges (missing ink patches and a broken outer border), a `ui.seal` **#D7473F** field, a thin `text.primary` **#151515** inner keyline, and a `surface.paperLight` **#F1EBDD** inner plate with a 3 px transparent margin around it so a code-rendered count (2–4 glyphs) drops cleanly into the middle with **no baked digits**. Two decorative corner ticks in `ui.frame` **#B9A272** and one small `reward.primary` **#E3A92F** notch at the top edge mark it as a reward badge rather than a damage stamp. The badge is drawn **axis-aligned in the sheet**; the canonical -1° to -8° hanko tilt is applied as a **runtime transform** (recommended -3°), never baked, so the exported frames stay `rotated:false` / `trimmed:false`. Animation: frame 0 is the flat seal at 80% scale with a 2 px downward offset, frame 1 snaps to 108% scale, frame 2 settles at 100% with a 1 px ink-shadow line under the plate, frame 3 is the final held state; the whole pop reads in 200 ms.

**Accessibility:** the badge is a **frame only** — the count is code-rendered in `text.primary` #151515 on the `surface.paperLight` plate (≈15:1, above the 7:1 high-contrast floor), never as vermillion-on-paper glyphs (≈3.6:1, which would fail). The vermillion seal is decorative and must not be the sole carrier of meaning — the badge appears only while `combo >= 2` and is accompanied by an accessible HUD label ("Combo ×2") in screen-reader/high-contrast modes; in high-contrast mode the seal switches to a near-black `ink-900` stamp with the plate held at `paper-900` so the shape reads without color. The badge frame is square and the stun marker is circular, so the two UI states are separable by shape alone.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **墨 Sumi** (brush-stroke UI borders)
- §2.1 tokens `ui.seal` #D7473F, `ui.frame` #B9A272, `reward.primary` #E3A92F, `surface.paperLight` #F1EBDD, `text.primary` #151515; proportion rule (a saturated red seal is permitted as a UI badge, it does not enter the gameplay frame)
- §3.2 flat lighting, 1 px ink keyline, and the **4.5:1 / 7:1** label contrast rule — the count is code-rendered in `text.primary` #151515 on `surface.paperLight` #F1EBDD (≈15:1)
- §4.3 UI: ink brush stroke borders, paper/surface fill, Hanko seals in `ui.seal` with -1° to -8° rotation, code-rendered typography, **never bake dynamic UI numbers into sprite sheets**
- §5.1 uniform duration; §5.2 clip tags `spawn` and `idle`
- §7.1 never hue alone, high-contrast variant, reduced-motion fallback; §7.2 no dynamic text baked, no rotated/trimmed frames
- §8.1 tier/anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 sprite sheet, 4 frames horizontally, transparent background.
Subject: a square vermillion hanko seal badge frame ONLY — a rough stamp square with uneven
missing-ink edges, a broken outer border, a thin inner keyline, and a clean empty paper plate in
the center with a wide clear margin. NO DIGITS, NO NUMBERS, NO LETTERS, NO TEXT of any kind.
Ink-stroke character: stamped-brush texture, ragged ink coverage, small dry patches at the
corners, broken border segments, hand-pressed imperfection, crisp pixel edges.
Palette (exact): seal field and stamp body ui.seal #D7473F; inner keyline text.primary #151515;
inner plate surface.paperLight #F1EBDD (clean, opaque, empty); two small corner ticks ui.frame
#B9A272; one small notch on the top edge reward.primary #E3A92F. Background outside the stamp
stays fully transparent. No green, no blue.
Composition: seal centered in each 32x32 cell with 2px transparent margin; the seal must be
axis-aligned (no tilt in the art itself — rotation is applied at runtime); frame 1 flat seal at
80% scale offset 2px down, frame 2 at 108% scale, frame 3 settled at 100% with a 1px ink shadow
line under the plate, frame 4 final held state; the inner plate must remain visibly empty.
Lighting direction: flat graphic lighting, no gradients, no cast shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no digits, no letters, no symbols, no currency sign, no
motion blur, no glow, no bloom, no tilted or rotated artwork, no trimmed frame, no soft edges.
```

**Status:** Needed

---

## ASSET-039 — Stomp SFX (procedural WAV)

| Field | Value |
|---|---|
| Category | Audio (procedural WAV) |
| Dimensions | 0.20 s total, 16-bit PCM mono |
| Format | `.wav` rendered from an arcade-sound-kit recipe |
| Naming | `public/assets/audio/movement/stomp.wav` — recipe `stomp`, category `movement`, tags `['player','stomp','impact']` |
| Polycount | N/A (audio) |
| Texture Res | N/A |

**Sonic Character:**
- **Duration:** 0.20 s total.
- **Waveform:** Three layers, 16-bit FM + noise palette (square wave, FM coin, white noise).
  1. **Contact body — square wave**, 200 Hz → 330 Hz, exponential pitch contour, 0.09 s, level −12 dB, envelope attack 1 ms / decay 90 ms / sustain 0 / release 20 ms. This is the *heel landing*, not a thud.
  2. **Bounce chime — FM coin voice**, sine carrier 560 Hz → 980 Hz, `fm: { ratio: 2.0, index: 3.0 → 0 via indexEnvelope (attack 1 ms, decay 120 ms) }`, 0.15 s, level −10 dB. The rising FM pitch is the **launch** — it must sweep *upward*, because the player leaves the ground upward.
  3. **Contact scuff — white noise**, bandpass 1400–5200 Hz, 0.035 s decay, level −22 dB (deliberately quiet — the noise is texture, not the event).
- **Optional 4th layer (sub):** sine 95 Hz → 55 Hz, 0.06 s, level −16 dB, for weight without harshness. Do **not** use `subBoom` above −16 dB; the stomp must not read as an explosion.
- **Noise mix:** ~10% of total energy. High-passed noise is kept minimal; a loud noise burst is what makes the two sounds alike, and these must differ.
- **Envelope:** No sustain anywhere; every layer decays out by 0.18 s so the sound leaves the mix quickly under rapid combo chains.
- **Pitch contour summary:** rising overall (200 → 330 Hz body, 560 → 980 Hz FM coin) — the only "downward" element is the tiny 95 → 55 Hz sub in the first 60 ms.
- **Emotional read:** crisp, springy, rewarding — a clean "kiai" landing followed by an elastic upward flick. It should make the player feel *empowered and light*, not punished.
- **Per-combo variation (presentation-only, deterministic):** the `stomp` audio event declares `pitchRange: 0.05`, so the existing randomizer can raise the FM coin by up to +5% per combo step. Keep it derived from the deterministic combo counter (or `renderRandom` for presentation), never from `gameplayRandom`, and never during rollback resimulation.

**Required difference from the existing "player takes damage" hit sound:**
The platformer damage path plays `sfxName: "hit"` (`src/games/platformer/systems/PlatformerDamageSystem.ts`), whose recipe is `click(2600 Hz) + noiseBurst(700–5000 Hz, decay 0.07)` at 0.11 s. That is a harsh, bright, broadband impact: an instantaneous high-frequency click and a loud filtered-noise crack, with **no pitch movement** and no tonal tail.

| Dimension | `hit` (player damage) | `stomp` (ASSET-039) |
|---|---|---|
| Transient | 2600 Hz click, very bright | 200 Hz square body, mid/low; no high click |
| Noise | Loud broadband burst, dominant layer | ~10% energy, 1400–5200 Hz, 35 ms |
| Pitch movement | Flat, no contour | **Rising** (200→330, 560→980) |
| Body/weight | None | Light 95→55 Hz sub at −16 dB |
| Tonal tail | None | FM coin bloom decaying out by 0.18 s |
| Duration | 0.11 s | 0.20 s |
| Emotional read | "you got hurt" | "you won that exchange" |

**Rule:** the stomp must never contain a >2 kHz click and must never present a noise burst as its loudest layer. If a designer cannot tell the two sounds apart from the first 80 ms, the stomp is too bright.

**Pipeline / wiring notes:**
- Target file: `public/assets/audio/movement/stomp.wav`; recipe name `stomp`, category `movement`, tags `['player','stomp','impact']`.
- `packages/core/src/audio/AudioEventMap.ts` currently maps `stomp` → `/assets/audio/movement/bounce.wav`, i.e. **the stomp and the generic bounce share one file** today. Give ASSET-039 its own path and update that mapping, otherwise replacing the WAV would silently change the bounce cue as well.
- Existing call site needs no change: `PlatformerStompSystem` plays `audio.playSFX("stomp")` once per successful stomp tick, and the `stomp` event already declares `volume: 0.85`, `cooldownMs: 40`, `pitchRange: 0.05`.
- `packages/react-native/src/audio/nativeAudioManifest.ts` must gain the new path or the native build will silently fall back to no sound.

**Status:** Needed

---

## Reused Assets — No New Spec Required

| Asset | Source | Usage in Stomp System |
|---|---|---|
| `pixelfx_impact` (procedural) | `src/games/shared/rendering/PixelFxProceduralVFX.ts` | Base impact effect behind the `"enemy:stomp"` juice profile. Retained as fallback; tint must be realigned to `player.trail` #4DA3FF. |
| `floating_text` (procedural) | `src/games/shared/rendering/PixelFxProceduralVFX.ts` | Score popup (+50 / +60 / +75 / +100). Numbers are always code-rendered per Art Bible §4.3. |
| Platformer enemy sprites (`sentinel`, `hopper`, `charger`) | Future "platformer core" asset context | Out of scope for this context. Defeat/stun reads depend on ASSET-035 / ASSET-037 instead. |
| Hit-stop + camera shake | System-level juice profile | No asset. Must be suppressed under `prefers-reduced-motion` per §7.1. |

---

## Blocking Risks for Production

1. **Three different tints are live for one event.** `JuiceOrchestrator` uses `colors.green` (no such token in §2), `SumiEJuice` uses `ink`, and the GDD §9 still says "green tint". With the decision taken (`player.trail` #4DA3FF), all three references must be corrected or ASSET-034 will be visually overridden by a green procedural effect.
2. **ASSET-035 is red and `player:damage` is also red** (`ink_bleed` vermillion). Mitigation is built into the spec — hard angular shards with an empty center versus a soft bleeding bloom — but it must be reviewed at 50% scale. Rounding ASSET-035 into a ring would create a genuine misread at speed.
3. **The platformer has no sprite category yet.** `PlatformerGame` declares `assets: { sprites: [] }` and `assets/sprites/sources/platformer/` does not exist. Each sheet requires source dirs, a `config.json` per sheet, a `sprites:build` run, generated `assets/sprites/generated/platformer/*.atlas.png` + `src/games/shared/sprites/generated/*.generated.ts`, catalog registration in `GameDefinition.assets.sprites`, **and sprite drawers registered in both the Canvas and Skia backends**. A procedural fallback must remain available in both renderers.
4. **Reduced-motion and high-contrast fallbacks are not implemented for any VFX.** The static fallbacks named per asset are cheap to implement and belong in the same VFX spawn path; `prefers-reduced-motion` must also suppress camera shake for `"enemy:stomp"`.
5. **Hanko rotation (§4.3) versus "no rotated frames" (§7.2)** — reconcilable only by exporting axis-aligned and applying the −1°…−8° tilt as a runtime draw transform in both Canvas and Skia.
6. **Audio path collision.** `stomp` and `bounce` currently resolve to the same WAV (`/assets/audio/movement/bounce.wav`).
7. **No `platformer-art-overrides.md` exists.** This batch uses only default canonical tokens, so no override is required — but the platformer should get one before enemy art is produced, otherwise the stomp VFX may not match the future charger sprite.
8. **Multi-frame AI generation is unreliable.** Every prompt is written to be usable, but AI-generated sprite sheets rarely keep 8 or 10 frames pixel-aligned, and the export contract forbids trimmed/rotated frames. Recommended workflow: use the prompts for concept/mood boards only, then produce final frames in Aseprite/LibreSprite and export with `pnpm run sprites:export` (Art Bible §8.3). Treat any AI output as reference, not as a deliverable.
9. **The combo badge is optional in the GDD** (open question #4; MVP default is score popups only). ASSET-038 is the only asset in this batch that can be dropped without breaking a required read.

---

📌 **Next**: run `/art-generate` for the `platformer` category to produce placeholder `.aseprite` files from these specs, then `pnpm run sprites:export` + `pnpm run sprites:build` to wire the atlases into both renderer backends.
