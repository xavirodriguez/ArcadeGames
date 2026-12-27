# Asset Specs — System: Onboarding

> **Source**: `design/gdd/onboarding-system.md` (Designed), §9 Visual/Audio Requirements, §10 UI Requirements
> **Art Bible**: `design/art/art-bible.md` (APPROVED v1.0.0)
> **Generated**: 2026-12-10
> **Status**: 15 assets specced (`ASSET-040`..`ASSET-054`) / 15 Needed
> **Mode**: Lean — art direction anchored to Art Bible v1.0.0; technical constraints derived from Art Bible §8 and `docs/framework/technical-preferences.md` (not validated by `technical-artist`)

---

## Shared Rules — All Assets in This Batch

| Constraint | Source | Applied as |
|---|---|---|
| Flat graphic lighting, 2–3 value steps + 1–2 px ink outline `#151515` | §3.2 | Every sprite states base / shadow / highlight + ink outline |
| Never rely on hue alone | §7.1 | Shape, directional arrows, tick marks, or icons carry meaning alongside color |
| 60 FPS fixed timestep, uniform positive `frameDuration` per clip | §5.1 | Every animated clip uses one tick-aligned duration value (`50 ms` ≈ 3 ticks, `83 ms` ≈ 5 ticks) |
| Gameplay VFX events use zero-based playback indices | §5.1 | Event triggers reference frame `0` |
| Visual-only randomness uses `world.renderRandom` | §5.1 | Confetti scatter/speckle offsets are render-side only; never consume `world.gameplayRandom` |
| Ink brush VFX = 6–16 frames, ink-to-fade alpha falloff; Pixel VFX = 16×16 → 64×64 | §6 | `ASSET-040` (8 frames) and `ASSET-042` (6 frames) use ink-to-fade/loop; `ASSET-041` (4 frames) is a crisp Pixel/Ink pop VFX |
| No rotated/trimmed frames in exported JSON (`rotated:false`, `trimmed:false`) | §7.2 | `ASSET-051` Hanko button exports axis-aligned; optional −1°..−3° tilt is a runtime draw transform |
| No dynamic text baked into sprite sheets | §7.2, §4.3 | `ASSET-049`, `ASSET-050`, and `ASSET-051` ship empty frames/plates only; all labels and counters are code-rendered |
| Prohibitions (photorealism, 3D pre-renders, airbrush gradients, lens flares, watermarks) | §7.2 | Reproduced in every negative prompt below |
| Source path `assets/source/<game>/ASSET-NNN-<game>-<category>-<name>.aseprite` | §8.2 | Given per asset (`<game>` = `platformer`) |
| Pipeline dir `assets/sprites/sources/<category>/<snake_case_id>/` with `config.json` + (`sheet.png` + `sheet.json` or `image.png`) | §8.2 | Given per asset; `id` equals directory name, lowercase `snake_case` |
| Generated outputs committed alongside | §8.2 | `assets/sprites/generated/platformer/<id>.atlas.png` + `src/games/shared/sprites/generated/<id>.generated.ts` |

**Shared staging & determinism rule:** All world-space onboarding VFX (`ASSET-040`, `ASSET-041`, `ASSET-042`) and world-space hints (`ASSET-043`..`ASSET-048`) are presentation-only and **must be suppressed during rollback resimulation** (`if (world.isReSimulating) return`). At most one contextual hint is active at a time (GDD §8 Performance).

**Shared token resolutions (GDD §9 → Art Bible §2):**
1. **Confetti ("verde/dorado")** → `reward.primary` **#E3A92F** (primary gold) + `landscape.safeGround` **#7FA38A** (secondary muted sage green) + `surface.paperLight` **#F1EBDD** paper flecks + `text.primary` **#151515** ink contour.
2. **Hints ("blanco con outline negro")** → `surface.paperLight` **#F1EBDD** fill + `text.primary` **#151515** 1–2 px ink outline (preserves warm washi paper cohesion and `>= 15:1` edge contrast).
3. **Timing bar ("zona verde")** → `landscape.safeGround` **#7FA38A** paired with crisp `#151515` boundary tick marks and a top diamond notch so timing never relies on hue alone.
4. **Ghost trail ("silueta del jugador" alpha 0.3)** → Generic Sumi-e ink silhouette (`player.silhouette` **#151515** at 0.30 alpha) + `player.trail` **#4DA3FF** directional chevrons, because `PlatformerGame` currently has no player sprite (`assets: { sprites: [] }`). Revisit silhouette once the Platformer player sprite is specced.

**Layout precedent (not reused visually):** `ASSET-011` (Flappy Bird Announcement Floating Text) establishes the code-rendered-text-inside-frame pattern used by `ASSET-049`, `ASSET-050`, and `ASSET-051`, but its neon-cosmic palette is incompatible with Sumi-e and is **not** reused as an asset.

---

## ASSET-040 — Segment Celebration Confetti VFX

| Field | Value |
|---|---|
| Category | VFX (ink brush / paper confetti) |
| Sheet id / category dir | `platformer_vfx_segment_confetti` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-040-platformer-vfx-segment-confetti.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_segment_confetti/` (`config.json`, `sheet.png`, `sheet.json`) |
| Dimensions | 32×32 px per frame |
| Sheet | 8 frames horizontally → 256×32 px |
| Clip tag | `spawn`, `loop:false` |
| Frame duration | 50 ms (uniform), total 400 ms per burst (runtime emitter may stagger 2–3 bursts across `ONBOARDING_CELEBRATION_DURATION` 1.5 s using `world.renderRandom`) |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 (Small / Projectile / Icon band) |
| Fallback (reduced motion) | Frame 2 held statically for 300 ms at 0.85 alpha; no screen flash, no camera shake |

**Visual Description:**
A crisp, celebratory burst of 8–10 folded washi-paper ribbons and brush-flick confetti petals erupting upward in a fan arc when the player completes an onboarding segment. Roughly 60% of the ribbons are `reward.primary` **#E3A92F** (gold talisman strips) and 40% are `landscape.safeGround` **#7FA38A** (muted sage green), accented by 2–3 tiny `surface.paperLight` **#F1EBDD** flecks and crisp 1 px `text.primary` **#151515** broken ink contours so every ribbon reads cleanly against any background wash. Animation: frame 0 is a tight 10 px upward fan near center-bottom, frames 1–3 fountain outward to 28 px wide with distinct diamond and rectangle paper silhouettes (no round explosion blob), frames 4–5 flutter and separate near the top of the cell, and frames 6–7 drift 3 px downward while thinning and fading to 25% alpha (ink-to-fade falloff per §6). At least 60% of each frame remains transparent.

**Art Bible Anchors:**
- §1.2 pillars **動 Motion as Ink** (brush-stroke particles) and **余白 Ma** (breathable negative space)
- §2.1 semantic tokens `reward.primary` #E3A92F, `landscape.safeGround` #7FA38A, `surface.paperLight` #F1EBDD, `text.primary` #151515
- §3.2 flat graphic lighting (2 value steps, no soft gradients), 1 px ink contour
- §5.1 uniform duration (50 ms), zero-based event index, `world.renderRandom` for emitter scatter; §5.2 clip tag `spawn`
- §6 Ink Brush VFX (6–16 frames, ink-to-fade alpha falloff) & Pixel VFX (16×16–64×64)
- §7.1 reduced-motion fallback; §7.2 prohibitions, `rotated:false`, `trimmed:false`
- §8.1 Tier 1 / center anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 sprite sheet, 8 frames horizontally, transparent background.
Subject: a celebratory fan burst of 8 to 10 folded paper confetti ribbons and tiny ink-brush flecks
erupting upward — distinct rectangular strips and small diamond petals, no character, no ground,
no explosion ring, no smoke.
Ink-stroke character: crisp pixel edges with hand-cut paper geometry, 1px broken ink contour,
light airy weight, ink-to-fade alpha falloff in final frames.
Palette (exact): 60% gold ribbons reward.primary #E3A92F; 40% muted sage ribbons landscape.safeGround
#7FA38A; 2-3 tiny highlight flecks surface.paperLight #F1EBDD; crisp 1px broken contour text.primary
#151515. No neon green, no red, no blue, no background fill.
Composition: burst starts as a 10px tight upward fan in frame 1, fountains to 28px wide across
frames 2-4, flutters apart in frames 5-6, drifts 3px down and fades to 25% alpha in frames 7-8;
at least 60% of each 32x32 cell stays transparent.
Lighting direction: flat graphic lighting, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no motion blur, no fire, no smoke, no stars, no glowing bloom,
no rotated or tilted frames, no trimmed frames.
```

**Status:** Needed

---

## ASSET-041 — Hint Appear Ink Pop VFX

| Field | Value |
|---|---|
| Category | VFX (pixel / ink pop) |
| Sheet id / category dir | `platformer_vfx_hint_appear_pop` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-041-platformer-vfx-hint-appear-pop.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_hint_appear_pop/` (`config.json`, `sheet.png`, `sheet.json`) |
| Dimensions | 32×32 px per frame |
| Sheet | 4 frames horizontally → 128×32 px |
| Clip tag | `spawn`, `loop:false` |
| Frame duration | 50 ms (uniform), total 200 ms |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Suppressed; hint icon fades in directly without pop VFX |

**Visual Description:**
A quiet, non-intrusive 4-frame ink-ring pop that announces a contextual hint appearing near the player without looking like a combat hit. An open, four-segment dry-brush ring expands gently around the hint icon's center, accompanied by four tiny cardinal ink droplets. Strokes use `surface.paperLight` **#F1EBDD** inner highlights framed by `text.secondary` **#5F6466** and `text.primary` **#151515** 1 px broken contours, with two minuscule 2 px `player.trail` **#4DA3FF** dots on the upper corners to tie the cue to player agency. Animation: frame 0 is a compact 14 px broken circle, frame 1 expands to 22 px with four 2 px droplets detaching at the diagonals, frame 2 peaks at 28 px with the ring thinning to 1 px, and frame 3 dissolves into 4 faint droplets at 25% alpha. Deliberately 4 frames (Pixel VFX band per §6) so it finishes in 200 ms and never distracts from gameplay.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **余白 Ma**
- §2.1 tokens `surface.paperLight` #F1EBDD, `text.secondary` #5F6466, `text.primary` #151515, `player.trail` #4DA3FF (sparse accent)
- §3.2 flat graphic lighting, 1 px ink outline
- §5.1 uniform duration (50 ms), zero-based event index; §5.2 clip tag `spawn`
- §6 Pixel VFX (16×16–64×64 crisp pixel burst)
- §7.1 reduced-motion fallback; §7.2 prohibitions, `rotated:false`, `trimmed:false`
- §8.1 Tier 1 / center anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 sprite sheet, 4 frames horizontally, transparent background.
Subject: a gentle, non-intrusive UI hint appear pop — an open four-segment dry-brush circular ring
expanding around an empty center with 4 tiny ink droplets detaching at the diagonals. No icon inside,
no character, no sharp combat spikes, no star burst.
Ink-stroke character: light dry-brush arcs with bristle breaks, crisp pixel edges, subtle and calm.
Palette (exact): ring body text.secondary #5F6466; crisp 1px outer contour text.primary #151515;
1px inner rim highlight surface.paperLight #F1EBDD; two tiny 2px accent dots player.trail #4DA3FF.
No red, no green, no yellow, no background fill.
Composition: centered open ring growing 14px -> 22px -> 28px across frames 1-3, dissolving into
4 faint droplets at 25% alpha on frame 4; center stays completely empty and transparent; over 70%
of each frame stays transparent.
Lighting direction: flat graphic lighting, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no motion blur, no explosion, no fire, no combat hit sparks,
no glow, no bloom, no rotated or tilted frames, no trimmed frames.
```

**Status:** Needed

---

## ASSET-042 — Ghost Trail Hint VFX

| Field | Value |
|---|---|
| Category | VFX (world-space trajectory guide) |
| Sheet id / category dir | `platformer_vfx_ghost_trail_hint` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-042-platformer-vfx-ghost-trail-hint.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_vfx_ghost_trail_hint/` (`config.json`, `sheet.png`, `sheet.json`) |
| Dimensions | 32×64 px per frame |
| Sheet | 6 frames horizontally → 192×64 px |
| Clip tag | `idle`, `loop:true` |
| Frame duration | 83 ms (uniform), ~498 ms per cycle |
| Anchor | Bottom-center `{0.5, 1}` (aligns ghost feet with launch ledge / jump trajectory) |
| Polycount | N/A (2D) |
| Texture Res | 32×64 px — Art Bible §8 Tier 2 (Standard Actor / Prop band, chars up to 64×96 px) |
| Fallback (reduced motion) | Frame 0 held statically at 0.30 alpha with static directional chevrons, no loop |

**Visual Description:**
A semitransparent Sumi-e ink afterimage of a **generic agile runner silhouette** (neutral cloaked/scarfed figure — intentionally non-specific until the canonical Platformer player sprite is authored) demonstrating an ideal jump, wall-jump, or stomp arc, paired with two crisp directional chevrons indicating motion direction. The silhouette is painted in `player.silhouette` **#151515** (exported at 100% shape opacity or 30% alpha — recommended: author at 35%–40% translucent ink wash with a broken 1 px `#151515` edge and let the renderer multiply by `0.30` alpha so it never reads as a solid entity), while two compact directional chevrons beside the figure use `player.trail` **#4DA3FF** with a 1 px `player.projectileGlow` **#9CD0FF** leading edge and `#151515` outline. Animation: over 6 frames, the figure shifts through a subtle upward-and-forward arc (crouch → push-off → rise → apex → tuck → fade-reset) while the two directional chevrons ripple along the arc, keeping the read unmistakable at 50% scale.

**Dependency Note:** Once the canonical Platformer player sprite sheet is specced and approved, `ASSET-042` should be revised to match the final player silhouette.

**Art Bible Anchors:**
- §1.2 **動 Motion as Ink** (afterimages, ink trails) and **墨 Sumi**
- §2.1 tokens `player.silhouette` #151515, `player.trail` #4DA3FF, `player.projectileGlow` #9CD0FF
- §3.1 shape language (distinct agile hero silhouette readable at 50% scale); §3.2 flat lighting, 1 px ink contour
- §4.1 bottom-center anchor `{0.5, 1}` for grounded/launch-aligned actor guide
- §5.1 uniform duration (83 ms); §5.2 clip tag `idle`
- §6 Ink Brush VFX (6–16 frames, ink-to-fade alpha falloff)
- §7.1 never hue alone (silhouette pose + chevrons carry trajectory); reduced-motion fallback; §7.2 prohibitions and export flags
- §8.1 Tier 2 / bottom-center anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x64 sprite sheet, 6 frames horizontally, transparent background.
Subject: a ghost trail tutorial hint — a semitransparent ink-wash silhouette of a generic agile
platformer runner mid-jump (minimalist hooded/scarfed figure, no detailed face or armor), paired
with two small directional chevron arrows tracing an upward-forward jump arc beside the figure.
No ground tile, no enemy, no text.
Ink-stroke character: translucent dry-brush ink silhouette with light trailing scarf wisps, crisp
pixel chevron arrows, clean readable pose at 50% scale.
Palette (exact): figure silhouette player.silhouette #151515 rendered as translucent ink wash
(approx 30-35% alpha) with broken 1px #151515 contour; directional chevrons player.trail #4DA3FF
with 1px leading highlight player.projectileGlow #9CD0FF and 1px #151515 outline. No red, no green,
no yellow, no background fill.
Composition: bottom-center aligned in each 32x64 cell; 6-frame seamless jump-arc loop (crouch ->
push-off -> rise -> apex -> tuck -> fade-reset) while the two chevrons step upward along the arc;
over 55% of each cell stays transparent.
Lighting direction: flat graphic lighting, no gradients, no cast shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no detailed face, no weapon, no motion blur, no soft bloom,
no rotated or tilted frames, no trimmed frames.
```

**Status:** Needed

---

## ASSET-043 — Hint Icon — Move

| Field | Value |
|---|---|
| Category | UI (contextual hint icon) |
| Sheet id / category dir | `platformer_ui_hint_icon_move` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-043-platformer-ui-hint-icon-move.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_icon_move/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 32×32 px (static single frame; runtime scale pulse `1.0 → 1.15 → 1.0`, 1.0 s loop per GDD §9) |
| Sheet | 1 frame → 32×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A (static; runtime pulse driven by `world.presentationTick`) |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Static 1.0× scale, no pulse animation |

**Visual Description:**
A crisp, square-rounded washi paper keycap/pill icon containing bold **bidirectional horizontal brush arrows (`↔`)** for the movement hint (`first_steps`). The rounded 26×26 px tile body is filled with `surface.paperLight` **#F1EBDD**, shaded with a 2 px lower-edge bevel in `surface.paper` **#E7DFCB** and `text.secondary` **#5F6466**, and enclosed by a hand-brushed 2 px `text.primary` **#151515** ink outline. Centered inside are two thick, opposing left/right arrowheads connected by a short horizontal stroke in `text.primary` **#151515**, giving `≈15:1` foreground-to-paper contrast so the icon stays instantly legible over any level background without baking keyboard letters (`A`/`D`) into the sprite.

**Accessibility:** `text.primary` `#151515` on `surface.paperLight` `#F1EBDD` yields `≈15:1` contrast (exceeds 7:1 high-contrast floor). Device-agnostic iconography (no baked `A`/`D` text) works identically for keyboard, gamepad, and touch players; high-contrast mode swaps `#151515` → `#0D0D0D` and `#F1EBDD` → `#FFFFFF`.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **墨 Sumi**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `text.secondary` #5F6466
- §3.2 flat graphic lighting, 2–3 value steps, 1–2 px ink outline, `>= 4.5:1` / `>= 7:1` UI contrast
- §4.3 UI brush-stroke border, paper fill, no baked dynamic text
- §7.1 never hue alone, high-contrast & reduced-motion fallback; §7.2 prohibitions
- §8.1 Tier 1 / center anchor; §8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 single static UI icon, transparent background.
Subject: a clean rounded-square washi paper keycap icon displaying bold bidirectional horizontal
arrows (<->) in the center. No letters, no numbers, no keyboard text, no character.
Ink-stroke character: crisp pixel silhouette with subtle hand-brushed 2px ink border and thick
calligraphic arrowheads, instantly readable at 50% scale.
Palette (exact): tile fill surface.paperLight #F1EBDD; 2px bottom inner bevel surface.paper #E7DFCB
and text.secondary #5F6466; outer 2px ink outline and central <-> arrows text.primary #151515.
No red, no green, no blue, no yellow, no background fill outside the 26x26 icon.
Composition: 26x26 rounded-square badge centered inside the 32x32 cell with 3px transparent margin
on all sides; arrows horizontally symmetrical and centered.
Lighting direction: flat graphic lighting from above (clean top highlight, subtle bottom bevel).
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no A/D keys, no glow, no bloom, no drop shadow,
no rotated or tilted artwork.
```

**Status:** Needed

---

## ASSET-044 — Hint Icon — Jump

| Field | Value |
|---|---|
| Category | UI (contextual hint icon) |
| Sheet id / category dir | `platformer_ui_hint_icon_jump` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-044-platformer-ui-hint-icon-jump.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_icon_jump/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 32×32 px (static single frame; runtime scale pulse `1.0 → 1.15 → 1.0`, 1.0 s loop) |
| Sheet | 1 frame → 32×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Static 1.0× scale, no pulse animation |

**Visual Description:**
A matching 26×26 px washi paper keycap badge (`surface.paperLight` **#F1EBDD**, `surface.paper` **#E7DFCB** bottom bevel, 2 px `text.primary` **#151515** brush outline) depicting a bold **upward jump arrow (`↑`)** launching off a short horizontal ground brush bar at the base of the glyph. Two tiny 2 px upward motion ticks in `player.trail` **#4DA3FF** flank the arrow shaft, visually linking jumping to player movement while keeping `text.primary` **#151515** as the high-contrast silhouette carrier.

**Accessibility:** `≈15:1` ink-on-paper contrast for the upward arrow and ground tick; shape alone differentiates Jump (`↑` + ground tick) from Move (`↔`), Dash (`»`), Wall Jump (`|↗`), and Stomp (`↓` + impact).

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **動 Motion as Ink**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `player.trail` #4DA3FF
- §3.2 flat lighting, 2 px ink outline, `>= 7:1` UI contrast; §4.3 paper UI icon, no baked text
- §7.1 never hue alone, reduced-motion fallback; §7.2 prohibitions; §8.1–8.2 Tier 1 & pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 single static UI icon, transparent background.
Subject: a clean rounded-square washi paper keycap icon displaying a bold upward arrow rising off
a short horizontal ground line at its base, representing a jump action. No letters, no SPACE text,
no character.
Ink-stroke character: crisp pixel silhouette, hand-brushed 2px outer border, bold calligraphic
upward arrowhead, readable at 50% scale.
Palette (exact): tile fill surface.paperLight #F1EBDD; 2px bottom bevel surface.paper #E7DFCB;
outer 2px ink outline, upward arrow, and base ground tick text.primary #151515; two tiny 2px
upward motion accent ticks beside the arrow shaft player.trail #4DA3FF. No red, no green, no yellow.
Composition: 26x26 rounded-square badge centered in 32x32 cell with 3px transparent margin; bold
upward arrow centered above a 12px horizontal ground tick.
Lighting direction: flat graphic lighting from above, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no glow, no bloom, no rotated or tilted artwork.
```

**Status:** Needed

---

## ASSET-045 — Hint Icon — Dash

| Field | Value |
|---|---|
| Category | UI (contextual hint icon) |
| Sheet id / category dir | `platformer_ui_hint_icon_dash` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-045-platformer-ui-hint-icon-dash.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_icon_dash/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 32×32 px (static single frame; runtime scale pulse `1.0 → 1.15 → 1.0`, 1.0 s loop) |
| Sheet | 1 frame → 32×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Static 1.0× scale, no pulse animation |

**Visual Description:**
A matching 26×26 px washi paper keycap badge (`surface.paperLight` **#F1EBDD**, `surface.paper` **#E7DFCB** bevel, 2 px `text.primary` **#151515** brush outline) depicting a forward **double-chevron (`»`)** trailed by three short horizontal dry-brush speed lines. The leading chevron is crisp `text.primary` **#151515** while the trailing chevron and speed lines use `player.trail` **#4DA3FF** with a 1 px `#151515` edge, clearly communicating burst horizontal speed without any text.

**Accessibility:** High-contrast `#151515` leading chevron + distinct double-chevron + speed-line silhouette ensures instant recognition even in monochrome or high-contrast mode (`#0D0D0D` on `#FFFFFF`).

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **動 Motion as Ink**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `player.trail` #4DA3FF
- §3.2 flat lighting, 2 px ink outline, `>= 7:1` UI contrast; §4.3 paper UI icon, no baked text
- §7.1 never hue alone, reduced-motion fallback; §7.2 prohibitions; §8.1–8.2 Tier 1 & pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 single static UI icon, transparent background.
Subject: a clean rounded-square washi paper keycap icon displaying a forward double-chevron (>>)
with three short horizontal speed lines trailing to the left, representing a rapid dash. No letters,
no SHIFT text, no character.
Ink-stroke character: crisp pixel edges, 2px hand-brushed outer border, dynamic forward slant on
the chevrons, dry-brush speed streaks.
Palette (exact): tile fill surface.paperLight #F1EBDD; 2px bottom bevel surface.paper #E7DFCB;
outer 2px outline and leading right chevron text.primary #151515; trailing left chevron and 3
short horizontal speed lines player.trail #4DA3FF (with 1px #151515 crisp contour). No red, no green,
no yellow.
Composition: 26x26 rounded-square badge centered in 32x32 cell with 3px transparent margin;
double-chevron and speed lines balanced inside the center 18x16 area.
Lighting direction: flat graphic lighting from above, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no lightning bolt, no glow, no bloom, no rotated artwork.
```

**Status:** Needed

---

## ASSET-046 — Hint Icon — Wall Jump

| Field | Value |
|---|---|
| Category | UI (contextual hint icon) |
| Sheet id / category dir | `platformer_ui_hint_icon_wall_jump` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-046-platformer-ui-hint-icon-wall-jump.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_icon_wall_jump/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 32×32 px (static single frame; runtime scale pulse `1.0 → 1.15 → 1.0`, 1.0 s loop) |
| Sheet | 1 frame → 32×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Static 1.0× scale, no pulse animation |

**Visual Description:**
A matching 26×26 px washi paper keycap badge (`surface.paperLight` **#F1EBDD**, `surface.paper` **#E7DFCB** bevel, 2 px `text.primary` **#151515** brush outline) illustrating a **vertical stone wall bar on the left** (`text.secondary` **#5F6466** fill with `#151515` 1 px outline) and a bold **diagonal kick-off rebound arrow (`↗`)** springing away from the wall toward the upper-right in `text.primary` **#151515**. A tiny 3 px `player.trail` **#4DA3FF** rebound tick marks the exact contact point on the wall, making the wall-kick mechanic readable without words.

**Accessibility:** The vertical wall slab + diagonal rebound arrow silhouette is unique among all five hint icons; ink-on-paper contrast (`≈15:1`) meets high-contrast standards.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **墨 Sumi**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `text.secondary` #5F6466, `player.trail` #4DA3FF
- §3.2 flat lighting, 2 px ink outline, `>= 7:1` UI contrast; §4.3 paper UI icon, no baked text
- §7.1 never hue alone, reduced-motion fallback; §7.2 prohibitions; §8.1–8.2 Tier 1 & pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 single static UI icon, transparent background.
Subject: a clean rounded-square washi paper keycap icon displaying a vertical wall pillar along
the left inner edge and a bold diagonal arrow rebounding up and to the right away from the wall,
representing a wall jump. No letters, no numbers, no character.
Ink-stroke character: crisp pixel edges, 2px hand-brushed outer border, bold calligraphic diagonal
arrow, clean geometric wall slab.
Palette (exact): tile fill surface.paperLight #F1EBDD; 2px bottom bevel surface.paper #E7DFCB;
vertical wall bar text.secondary #5F6466 with 1px #151515 outline; outer 2px ink outline and
diagonal rebound arrow text.primary #151515; tiny 3px kick-off spark tick at wall contact point
player.trail #4DA3FF. No red, no green, no yellow.
Composition: 26x26 rounded-square badge centered in 32x32 cell with 3px transparent margin; 4px-wide
vertical wall bar on the inner left, diagonal arrow launching from wall mid-height toward upper right.
Lighting direction: flat graphic lighting from above, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no character, no glow, no bloom, no rotated badge.
```

**Status:** Needed

---

## ASSET-047 — Hint Icon — Stomp

| Field | Value |
|---|---|
| Category | UI (contextual hint icon) |
| Sheet id / category dir | `platformer_ui_hint_icon_stomp` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-047-platformer-ui-hint-icon-stomp.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_icon_stomp/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 32×32 px (static single frame; runtime scale pulse `1.0 → 1.15 → 1.0`, 1.0 s loop) |
| Sheet | 1 frame → 32×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px — Art Bible §8 Tier 1 |
| Fallback (reduced motion) | Static 1.0× scale, no pulse animation |

**Visual Description:**
A matching 26×26 px washi paper keycap badge (`surface.paperLight` **#F1EBDD**, `surface.paper` **#E7DFCB** bevel, 2 px `text.primary` **#151515** brush outline) depicting a bold **downward arrow (`↓`)** striking a small horizontal impact crescent directly above a tiny, angular enemy chevron at the bottom of the glyph. The downward arrow is `text.primary` **#151515**, the impact crescent uses `player.trail` **#4DA3FF** (consistent with `ASSET-034` Stomp Ink Splash), and the tiny squashed enemy wedge beneath uses `threat.body` **#B3261E** with a `#151515` 1 px outline.

**Accessibility:** The downward arrow + impact crescent + squashed angular target communicates "land on top of enemy" purely by silhouette; `#151515` outlines separate every semantic color cleanly.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **墨 Sumi**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `player.trail` #4DA3FF, `threat.body` #B3261E
- §3.1 shape language (angular enemy target vs. player action cue); §3.2 flat lighting, 2 px ink outline
- §4.3 paper UI icon, no baked text; §7.1 never hue alone, reduced-motion fallback; §7.2 prohibitions; §8.1–8.2

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 32x32 single static UI icon, transparent background.
Subject: a clean rounded-square washi paper keycap icon displaying a bold downward arrow striking
a tiny horizontal impact crescent above a small angular enemy wedge at the bottom, representing a
downward stomp attack. No letters, no numbers, no boot, no character face.
Ink-stroke character: crisp pixel edges, 2px hand-brushed outer border, clean unmistakable silhouette
at 50% scale.
Palette (exact): tile fill surface.paperLight #F1EBDD; 2px bottom bevel surface.paper #E7DFCB;
outer 2px ink outline and downward arrow text.primary #151515; tiny horizontal impact crescent
player.trail #4DA3FF; small angular enemy wedge at the bottom threat.body #B3261E with 1px #151515
contour. No green, no yellow.
Composition: 26x26 rounded-square badge centered in 32x32 cell with 3px transparent margin;
downward arrow occupies upper 60%, impact crescent at 65%, small angular enemy wedge at bottom 25%.
Lighting direction: flat graphic lighting from above, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no shoe, no foot, no glow, no bloom, no rotated badge.
```

**Status:** Needed

---

## ASSET-048 — Hint Timing Bar

| Field | Value |
|---|---|
| Category | UI (world-space timing track) |
| Sheet id / category dir | `platformer_ui_hint_timing_bar` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-048-platformer-ui-hint-timing-bar.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_hint_timing_bar/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 96×16 px (static frame; moving timing cursor needle is code-rendered at runtime so it tracks the exact deterministic coyote/jump window) |
| Sheet | 1 frame → 96×16 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` |
| Polycount | N/A (2D) |
| Texture Res | 96×16 px — Art Bible §8 Tier 3 width band (fits comfortably within 128×128 px budget) |
| Fallback (reduced motion) | Static track with a stationary target marker inside the safe zone (no oscillating needle animation) |

**Visual Description:**
A slim, horizontal Sumi-e brush-framed timing gauge (`96×16 px`) displayed during timing-sensitive segments (`coyote_practice`, `enemies`). The outer track is an elongated paper strip (`surface.paper` **#E7DFCB** end caps and `surface.paperLight` **#F1EBDD** interior) framed by a 2 px ragged dry-brush `text.primary` **#151515** border. Spanning the centered sweet-spot band (approx. 28 px wide, centered at x = 48..76 or centered at 50% depending on coyote cue — authored centered at 36%–64% width) is the **safe timing zone** filled in `landscape.safeGround` **#7FA38A**, flanked by two crisp 2 px vertical `#151515` bracket ticks and crowned by a small 5×4 px `#151515` top diamond notch. **No cursor needle or text is baked into the sprite** — the live needle is drawn by code in `player.trail` `#4DA3FF` / `text.primary` `#151515`.

**Accessibility:** The sweet-spot zone is marked by **both color (`landscape.safeGround` `#7FA38A`) and geometry (vertical `#151515` boundary brackets + top diamond notch)**, satisfying Art Bible §7.1 ("never rely on hue alone"). In high-contrast mode, the safe zone switches to a hatched `#0D0D0D` pattern on `#FFFFFF` paper.

**Art Bible Anchors:**
- §1.2 **素 Raw Pixel Precision**, **墨 Sumi**
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `landscape.safeGround` #7FA38A, `text.primary` #151515
- §3.2 flat lighting, 2 px ink outline; §4.3 brush-stroke UI border, no baked dynamic elements
- §7.1 never hue alone (brackets + top notch), high-contrast & reduced-motion fallback; §7.2 prohibitions
- §8.1–8.2 naming and pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 96x16 single static UI timing bar frame, transparent background.
Subject: a slim horizontal washi-paper timing gauge bar with a marked sweet-spot target zone in
the center — NO moving needle, NO cursor, NO text, NO numbers.
Ink-stroke character: crisp pixel edges, 2px hand-brushed ink border with slight dry-brush ends,
two crisp vertical ink bracket ticks and a small centered diamond notch marking the target zone.
Palette (exact): outer track interior surface.paperLight #F1EBDD; outer left and right fail bands
surface.paper #E7DFCB; centered sweet-spot target zone (middle 28px) landscape.safeGround #7FA38A;
2px outer brush border, vertical target boundary ticks, and top center diamond notch text.primary
#151515. No neon green, no red, no blue, no yellow.
Composition: horizontal bar spanning 92x12px centered inside the 96x16 canvas (2px transparent
margin around edges, notch peeking into top 2px margin); completely symmetrical horizontally.
Lighting direction: flat graphic lighting, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no numbers, no needle, no pointer, no cursor, no glow, no bloom, no tilt.
```

**Status:** Needed

---

## ASSET-049 — Onboarding Progress Panel

| Field | Value |
|---|---|
| Category | UI (HUD scroll frame — frame only) |
| Sheet id / category dir | `platformer_ui_onboarding_progress_panel` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-049-platformer-ui-onboarding-progress-panel.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_onboarding_progress_panel/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 256×24 px (static panel frame only; code renders `"Segmento X de 10"` + mechanic label in `text.primary` `#151515` and dynamic progress bar fill in `reward.primary` `#E3A92F`) |
| Sheet | 1 frame → 256×24 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` (top-center HUD slot) |
| Polycount | N/A (2D) |
| Texture Res | 256×24 px — Art Bible §8 Tier 4 width band (<= 256×256 px standard sprite frame max) |
| Fallback (reduced motion) | Identical static frame; progress fill snaps without animated shimmer |

**Visual Description:**
A crisp, horizontal washi-scroll HUD banner frame (`256×24 px`) anchored at the top of the screen during onboarding, inspired by the frame-plus-code-text layout pattern of `ASSET-011` but authored purely in Sumi-e. The rectangular scroll plate uses `surface.paperLight` **#F1EBDD** as a clean, empty interior canvas for code-rendered typography, framed by an outer 2 px ragged `text.primary` **#151515** brush border, an inner 1 px ornamental scroll keyline in `ui.frame` **#B9A272**, and subtle 4 px rolled scroll-end caps on the left and right edges in `surface.paper` **#E7DFCB** + `ui.frame` **#B9A272**. A recessed 3 px horizontal trough along the bottom inner edge (`surface.paper` `#E7DFCB`) reserves space for the code-rendered segment progress fill. **Zero text, zero numbers, and zero progress fill are baked into the image.**

**Accessibility:** Empty `surface.paperLight` `#F1EBDD` text field guarantees `≈15:1` contrast with code-rendered `text.primary` `#151515` typography (well above both `4.5:1` and `7:1` high-contrast floors). Progress is communicated by both text (`"Segmento X de 10"`) and bar width, never hue alone.

**Art Bible Anchors:**
- §1.2 **余白 Ma** (HUD clarity), **墨 Sumi** (brush-stroke UI frames)
- §2.1 tokens `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `ui.frame` #B9A272, `text.primary` #151515
- §3.2 flat lighting, 1–2 px ink outline, `>= 4.5:1` / `>= 7:1` label contrast
- §4.3 UI panels (ink brush borders, paper fill, **code-rendered typography — never bake dynamic UI numbers/labels**)
- §7.1 high-contrast readiness; §7.2 no dynamic text baked, prohibitions; §8.1–8.2 max 256×256 px frame & pipeline layout

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 256x24 single static UI HUD panel frame, transparent background.
Subject: an empty horizontal washi-paper scroll HUD banner frame ONLY — clean blank paper center
with subtle 4px rolled scroll-end caps on the left and right edges and a slim 3px recessed empty
progress bar trough along the bottom inner edge. COMPLETELY EMPTY INTERIOR — NO TEXT, NO LETTERS,
NO NUMBERS, NO PROGRESS FILL, NO ICONS.
Ink-stroke character: crisp pixel edges, 2px ragged dry-brush outer ink border, delicate 1px
ornamental inner scroll frame line.
Palette (exact): clean empty center surface.paperLight #F1EBDD; scroll-end shading and empty bottom
trough surface.paper #E7DFCB; inner ornamental keyline and end-cap accents ui.frame #B9A272;
outer 2px brush border text.primary #151515. No red, no green, no blue, no neon.
Composition: 252x20px horizontal scroll frame centered inside 256x24 canvas with 2px transparent
margin; completely empty interior ready for code-rendered text.
Lighting direction: flat graphic lighting, no gradients, no cast shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no digits, no progress fill, no icons, no kanji,
no fake calligraphy glyphs, no glow, no bloom, no rotated frame.
```

**Status:** Needed

---

## ASSET-050 — Controls Reminder Panel

| Field | Value |
|---|---|
| Category | UI (HUD frame — frame only) |
| Sheet id / category dir | `platformer_ui_controls_reminder_panel` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-050-platformer-ui-controls-reminder-panel.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_controls_reminder_panel/` (`config.json`, `image.png` — `sourceMode: "full-image"`) |
| Dimensions | 192×32 px (static panel frame only; code renders only the active segment's inputs and adapts labels for keyboard vs. touch per GDD §5 & §10) |
| Sheet | 1 frame → 192×32 px |
| Clip tag | Static (`idle`) |
| Frame duration | N/A |
| Anchor | Center `{0.5, 0.5}` (bottom HUD slot) |
| Polycount | N/A (2D) |
| Texture Res | 192×32 px — Art Bible §8 <= 256×256 px standard sprite frame max |
| Fallback (reduced motion) | Identical static frame |

**Visual Description:**
A compact, understated washi-parchment card frame (`192×32 px`) pinned at the bottom of the onboarding HUD to house the live controls reminder (`"← → Mover | ↑ Saltar"` or touch equivalents). Slightly warmer and quieter than the top progress banner so it stays peripheral: filled with `surface.paper` **#E7DFCB** (with a subtle 1 px inner top sheen in `surface.paperLight` **#F1EBDD**), edged by a 1 px `ui.frame` **#B9A272** corner-bracket ornament and a crisp 1–2 px `text.primary` **#151515** dry-brush outline. Four tiny `ui.frame` `#B9A272` corner L-ticks anchor the rectangle cleanly. **No text, arrows, or keycaps are baked into the sprite.**

**Accessibility:** `text.primary` `#151515` code-rendered labels on `surface.paper` `#E7DFCB` yield `≈13.5:1` contrast (exceeds 7:1 high-contrast floor). Empty frame allows localization (`en`/`es`) and live input-device switching (keyboard/gamepad/touch) without duplicate art.

**Art Bible Anchors:**
- §1.2 **余白 Ma**, **墨 Sumi**
- §2.1 tokens `surface.paper` #E7DFCB, `surface.paperLight` #F1EBDD, `ui.frame` #B9A272, `text.primary` #151515
- §3.2 flat lighting, 1–2 px ink outline, `>= 7:1` contrast; §4.3 brush-stroke UI panel, code-rendered typography
- §7.1 high-contrast readiness; §7.2 no baked text, prohibitions; §8.1–8.2

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 192x32 single static UI HUD panel frame, transparent background.
Subject: a compact, empty rectangular parchment HUD card frame ONLY — warm blank paper interior,
four subtle corner L-bracket ornaments, and a crisp dry-brush ink border. COMPLETELY EMPTY CENTER
— NO TEXT, NO ARROWS, NO KEYCAPS, NO BUTTONS, NO ICONS.
Ink-stroke character: crisp pixel edges, understated 1-2px ragged dry-brush outer border, clean
quiet paper surface that stays peripheral at the bottom of the screen.
Palette (exact): interior fill surface.paper #E7DFCB; 1px top inner edge highlight surface.paperLight
#F1EBDD; four small corner L-bracket accents ui.frame #B9A272; outer 1-2px brush border text.primary
#151515. No red, no green, no blue, no neon.
Composition: 188x28px horizontal card centered in 192x32 canvas with 2px transparent margin;
completely blank interior ready for code-rendered control labels.
Lighting direction: flat graphic lighting, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no arrows, no icons, no kanji, no fake glyphs,
no glow, no bloom, no rotated frame.
```

**Status:** Needed

---

## ASSET-051 — Skip Tutorial Button

| Field | Value |
|---|---|
| Category | UI (Hanko seal button — 4-state frame only) |
| Sheet id / category dir | `platformer_ui_skip_tutorial_button` / `platformer` |
| Source working file | `assets/source/platformer/ASSET-051-platformer-ui-skip-tutorial-button.aseprite` |
| Pipeline dir | `assets/sprites/sources/platformer/platformer_ui_skip_tutorial_button/` (`config.json`, `sheet.png`, `sheet.json`) |
| Dimensions | 96×24 px per state |
| Sheet | 4 states horizontally → 384×24 px (`frame 0: default`, `frame 1: hover`, `frame 2: press`, `frame 3: disabled` per Art Bible §4.3) |
| Clip tag | Named single-frame tags `default`, `hover`, `press`, `disabled` (`loop:false`, uniform `100 ms` placeholder duration) |
| Frame duration | 100 ms (uniform, single-frame state lookup by tag) |
| Anchor | Center `{0.5, 0.5}` (top-right HUD slot; axis-aligned in export, optional −1°..−3° hanko tilt applied as runtime draw transform) |
| Polycount | N/A (2D) |
| Texture Res | 96×24 px per frame — Art Bible §8 <= 256×256 px standard sprite frame max |
| Fallback (reduced motion) | Same 4-state swap with zero bounce/scale tween on press |

**Visual Description:**
An elongated **vermillion Hanko seal button frame** (`96×24 px` per state) designed to hold the code-rendered `"Saltar tutorial"` / `"Skip Tutorial"` label without ever baking text into the sprite. Each state features a rough, hand-stamped rectangular seal border in `ui.seal` **#D7473F** (with authentic dry-stamp ink breaks at the corners), a thin 1 px `text.primary` **#151515** inner keyline, and a clean, opaque `surface.paperLight` **#F1EBDD** inner label plate so code-rendered `text.primary` **#151515** text achieves `≈15:1` contrast (never vermillion-on-paper text). State differentiation across the 4 frames:
- **Frame 0 (`default`):** Standard `ui.seal` `#D7473F` stamped outer rim (3 px thick), clean `surface.paperLight` `#F1EBDD` plate.
- **Frame 1 (`hover`):** Crisp 1 px `reward.primary` `#E3A92F` inner corner highlight ticks + slightly fuller `ui.seal` `#D7473F` ink coverage (still flat lighting, no glow).
- **Frame 2 (`press`):** Stamp shifted 1 px downward inside the 96×24 cell, rim darkened to `threat.shadow` `#A8281F`, inner plate warmed to `surface.paper` `#E7DFCB`.
- **Frame 3 (`disabled`):** Desaturated `text.secondary` `#5F6466` broken stamp border with `surface.paper` `#E7DFCB` inner plate.

**Accessibility:** Code-rendered `text.primary` `#151515` on the `surface.paperLight` `#F1EBDD` inner plate delivers `≈15:1` contrast (far above 7:1 high-contrast floor, avoiding low-contrast `#D7473F` text on paper ≈3.6:1). Button states are differentiated by border thickness, corner ticks, and 1 px vertical press offset — never hue alone. On press, the UI triggers the confirmation dialog (`"¿Seguro? Saltarás el tutorial"`) per GDD §10.

**Art Bible Anchors:**
- §1.2 **墨 Sumi**, **素 Raw Pixel Precision**
- §2.1 tokens `ui.seal` #D7473F, `threat.shadow` #A8281F, `reward.primary` #E3A92F, `surface.paperLight` #F1EBDD, `surface.paper` #E7DFCB, `text.primary` #151515, `text.secondary` #5F6466
- §3.2 flat lighting, `>= 7:1` label contrast
- §4.3 UI buttons (explicit `default`, `hover`, `press`, `disabled` states; Hanko seals in `ui.seal`, subtle −1°..−8° rotation applied at runtime; code-rendered typography)
- §7.1 never hue alone, high-contrast & reduced-motion fallback; §7.2 `rotated:false`, `trimmed:false`, no baked text; §8.1–8.2

**Generation Prompt:**
```text
traditional sumi-e ink wash + crisp arcade pixel art, 96x24 sprite sheet, 4 horizontal frames (384x24 total), transparent background.
Subject: a horizontal rectangular vermillion hanko seal button frame ONLY in 4 UI states
(frame 1 default, frame 2 hover, frame 3 press, frame 4 disabled) — rough hand-stamped outer seal
border enclosing a completely empty clean paper text plate. NO TEXT, NO LETTERS, NO NUMBERS, NO ICONS.
Ink-stroke character: crisp pixel edges, stamped dry-ink texture with tiny missing-ink corner gaps,
axis-aligned (no tilt baked into the art).
Palette (exact): frame 1 default — border ui.seal #D7473F, inner keyline text.primary #151515,
empty inner plate surface.paperLight #F1EBDD; frame 2 hover — fuller ui.seal #D7473F border plus
tiny inner corner ticks reward.primary #E3A92F; frame 3 press — shifted 1px downward, border
threat.shadow #A8281F, plate surface.paper #E7DFCB; frame 4 disabled — border text.secondary #5F6466,
plate surface.paper #E7DFCB. No green, no blue, no background fill outside the seal.
Composition: each 96x24 cell contains one 92x20px axis-aligned stamp frame centered with 2px
transparent margin; inner paper plate remains completely blank across all 4 frames.
Lighting direction: flat graphic lighting, no gradients, no drop shadow.
Negative: no photorealism, no 3D pre-render, no blurry soft airbrush gradients, no lens flare,
no watermark, no text, no letters, no numbers, no kanji, no fake glyphs, no glow, no bloom,
no tilted or rotated artwork, no trimmed frames.
```

**Status:** Needed

---

## ASSET-052 — Hint Appear Pop SFX (procedural WAV)

| Field | Value |
|---|---|
| Category | Audio (procedural WAV) |
| Dimensions | 0.15 s total, 16-bit PCM mono |
| Format | `.wav` rendered from an `@arcadekernel/arcade-sound-kit` recipe |
| Naming | `public/assets/audio/ui/onboarding_hint_pop.wav` — recipe `onboarding_hint_pop`, category `ui`, tags `['onboarding','hint','ui']` |
| Polycount | N/A (audio) |
| Texture Res | N/A |

**Sonic Character:**
- **Duration:** `0.15 s` total.
- **Waveform:** Two gentle tonal layers using `tone` primitives (no harsh square wave, no `click`, no broadband `noiseBurst`):
  1. **Primary soft pop — `tone` (`sine`)**, `480 Hz → 760 Hz` exponential upward bend, `duration: 0.11 s`, `decay: 0.09 s`, `level: -14 dB`. Produces a warm, rounded water-drop / woodblock "bloop" that signals helpfulness rather than urgency.
  2. **Airy overtone — `tone` (`triangle`)**, `960 Hz → 1140 Hz` exponential bend, `duration: 0.07 s`, `decay: 0.06 s`, `level: -22 dB`. Adds subtle clarity on phone speakers without introducing high-frequency harshness.
- **Noise mix:** `0%` (strictly tonal so it never competes with footsteps, wall-slide, or impact cues).
- **Envelope:** Fast-but-soft attack (`5 ms`), clean exponential decay to silence by `0.14 s`, zero sustain.
- **Emotional read:** Curious, calm, helpful — "hey, here's a quick tip", never startling or nagging.

**Required difference from existing placeholder (`menu_select`):**
`OnboardingHintSystem.ts:134` currently plays `menu_select` (`tone({ wave: 'square', startHz: 700, endHz: 950, level: -14, decay: 0.05 })`, `0.09 s`). A `square` wave sounds buzzy and menu-mechanical during active platforming; `onboarding_hint_pop` replaces it with a softer `sine` + `triangle` upward pop at lower fundamental (`480 Hz`) and gentler decay (`0.09 s`).

**Pipeline / wiring notes:**
- Add recipe `onboarding_hint_pop` to `packages/arcade-sound-kit/src/design/pack.ts` (`category: 'ui'`) and generate `public/assets/audio/ui/onboarding_hint_pop.wav`.
- Register `{ id: "onboarding_hint_pop", path: "/assets/audio/ui/onboarding_hint_pop.wav" }` in `packages/core/src/audio/AudioEventMap.ts` (`SHARED_AUDIO_MANIFEST` + `DEFAULT_AUDIO_PRESETS`: `{ cooldownMs: 120, volume: 0.65, pitchRange: 0.03 }`).
- Add static `require()` entry to `packages/react-native/src/audio/nativeAudioManifest.ts`.
- Update `src/games/platformer/systems/OnboardingHintSystem.ts:134–136` from `"menu_select"` → `"onboarding_hint_pop"` (already guarded by `if (isReSimulating) return` at line 90).

**Status:** Needed

---

## ASSET-053 — Segment Complete Chime SFX (procedural WAV)

| Field | Value |
|---|---|
| Category | Audio (procedural WAV) |
| Dimensions | 0.50 s total, 16-bit PCM mono |
| Format | `.wav` rendered from an `@arcadekernel/arcade-sound-kit` recipe |
| Naming | `public/assets/audio/progression/onboarding_segment_complete.wav` — recipe `onboarding_segment_complete`, category `progression`, tags `['onboarding','reward','chime']` |
| Polycount | N/A (audio) |
| Texture Res | N/A |

**Sonic Character:**
- **Duration:** `0.50 s` total.
- **Waveform:** Two layered primitives (`sequence` + `chord`):
  1. **Ascending 3-note triad — `sequence` (`triangle`)**, `level: -10 dB`:
     - Note 1: C5 (`523.25 Hz`), `stepDuration: 0.11 s`, `envelope: { attack: 0.004, decay: 0.09 }`
     - Note 2: E5 (`659.25 Hz`), `stepDuration: 0.11 s`, `envelope: { attack: 0.004, decay: 0.09 }`
     - Note 3: G5 (`783.99 Hz`), `stepDuration: 0.26 s`, `envelope: { attack: 0.004, decay: 0.24 }`
  2. **Warm harmonic shimmer — `chord([523.25, 783.99])`**, `level: -18 dB`, `duration: 0.24 s` supporting the open fifth resonance so the cue feels like a clear "aha!" milestone.
- **Noise mix:** `0%`.
- **Envelope:** Clean melodic articulation with zero click artifacts; decays cleanly to silence by `0.48 s`.
- **Emotional read:** Bright, encouraging, clear competence confirmation ("you learned this mechanic!"), lighter than the final 2.0 s fanfare (`ASSET-054`).

**Required difference from existing placeholder (`combo_up`):**
`OnboardingSegmentSystem.ts:282` currently plays `combo_up` (`0.24 s` quick stacked chords + sine glide). `onboarding_segment_complete` is twice as long (`0.50 s`) with an explicit 3-note ascending melody (`C5 → E5 → G5`) matching GDD §9 ("acorde ascendente, 3 notas"), making segment completion unmistakably distinct from rapid combat combos or coin pickups (`score`, `0.10 s`).

**Pipeline / wiring notes:**
- Add recipe `onboarding_segment_complete` to `packages/arcade-sound-kit/src/design/pack.ts` (`category: 'progression'`) and generate `public/assets/audio/progression/onboarding_segment_complete.wav`.
- Register `{ id: "onboarding_segment_complete", path: "/assets/audio/progression/onboarding_segment_complete.wav" }` in `packages/core/src/audio/AudioEventMap.ts` (`SHARED_AUDIO_MANIFEST` + `DEFAULT_AUDIO_PRESETS`: `{ cooldownMs: 250, volume: 0.85 }`).
- Add static `require()` entry to `packages/react-native/src/audio/nativeAudioManifest.ts`.
- Update `src/games/platformer/systems/OnboardingSegmentSystem.ts:282–284` from `"combo_up"` → `"onboarding_segment_complete"` (already guarded by `if (!isReSimulating)` at line 260).

**Status:** Needed

---

## ASSET-054 — Onboarding Complete Fanfare SFX (procedural WAV)

| Field | Value |
|---|---|
| Category | Audio (procedural WAV) |
| Dimensions | 2.00 s total, 16-bit PCM mono |
| Format | `.wav` rendered from an `@arcadekernel/arcade-sound-kit` recipe |
| Naming | `public/assets/audio/progression/onboarding_complete_fanfare.wav` — recipe `onboarding_complete_fanfare`, category `progression`, tags `['onboarding','reward','fanfare']` |
| Polycount | N/A (audio) |
| Texture Res | N/A |

**Sonic Character:**
- **Duration:** `2.00 s` total (exact match to GDD §9: "Fanfare corta (2s)").
- **Waveform:** Three layered primitives (`sequence` + `chord` + soft `click`):
  1. **Ceremonial 5-note melody — `sequence` (`triangle`)**, `level: -8 dB`:
     - C5 (`523.25 Hz`, `stepDuration: 0.16 s`, `decay: 0.13`)
     - E5 (`659.25 Hz`, `stepDuration: 0.16 s`, `decay: 0.13`)
     - G5 (`783.99 Hz`, `stepDuration: 0.16 s`, `decay: 0.13`)
     - A5 (`880.00 Hz`, `stepDuration: 0.24 s`, `decay: 0.20`)
     - C6 (`1046.50 Hz`, `stepDuration: 1.15 s`, `decay: 1.05`) — sustained triumphant tonic resolution
  2. **Warm tonic harmony bed — `chord([261.63, 329.63, 392.0, 523.25])`**, `level: -13 dB`, `duration: 1.10 s` giving ceremonial fullness without muddy bass.
  3. **Crisp accent glint — `click({ level: -18, frequency: 2600 })`** subtle transient sparkle.
- **Noise mix:** `< 2%` (clean melodic resolution, no explosion/subBoom).
- **Envelope:** Smooth final release tapering cleanly to `−∞` by `1.95 s` so transitioning immediately into Level 1 feels seamless without hard audio cuts.
- **Emotional read:** Proud, conclusive, celebratory — "you mastered the fundamentals; welcome to the real game".

**Required difference from existing placeholder (`achievement_unlock`):**
`PlatformerGame.ts:204` currently plays `achievement_unlock` (`0.48 s` single chord + fast zap). `onboarding_complete_fanfare` provides a true 2.0 s ceremonial arc (`C5 → E5 → G5 → A5 → C6`) that bookends all 10 segments and cleanly outscales `ASSET-053` (`0.50 s` segment chime).

**Pipeline / wiring notes:**
- Add recipe `onboarding_complete_fanfare` to `packages/arcade-sound-kit/src/design/pack.ts` (`category: 'progression'`) and generate `public/assets/audio/progression/onboarding_complete_fanfare.wav`.
- Register `{ id: "onboarding_complete_fanfare", path: "/assets/audio/progression/onboarding_complete_fanfare.wav" }` in `packages/core/src/audio/AudioEventMap.ts` (`SHARED_AUDIO_MANIFEST` + `DEFAULT_AUDIO_PRESETS`: `{ cooldownMs: 1000, volume: 0.9 }`).
- Add static `require()` entry to `packages/react-native/src/audio/nativeAudioManifest.ts`.
- Update `src/games/platformer/PlatformerGame.ts:204` from `"achievement_unlock"` → `"onboarding_complete_fanfare"` (already guarded by `if (!this.world.isReSimulating)` at line 203).

**Status:** Needed

---

## Reused Assets — No New Spec Required

| Asset | Source | Usage in Onboarding System |
|---|---|---|
| `floating_text` (procedural) | `src/games/shared/rendering/PixelFxProceduralVFX.ts` | Segment completion banner `"{label} ✓"` spawned by `OnboardingSegmentSystem.ts:269–276`. Dynamic text is always code-rendered per Art Bible §4.3. |
| `pixelfx_pickup` (procedural) | `src/games/shared/rendering/PixelFxProceduralVFX.ts` | Temporary celebration fallback in `OnboardingSegmentSystem.ts:262–268`. Retained as fallback; tint must be realigned from `colors.green` to `reward.primary` `#E3A92F`. |
| Subtle screen flash (0.1 s) & segment fade (0.2 s) | System-level presentation effect | No sprite asset. Must be suppressed under `prefers-reduced-motion` per Art Bible §7.1. |
| `ASSET-011` (Flappy Bird Announcement Banner) | `design/assets/specs/flappybird-assets.md` | **Layout precedent only** (frame + code-rendered text). Not reused visually due to neon-cosmic vs. Sumi-e incompatibility. |

---

## Blocking Risks for Production

1. **The platformer still has no sprite category.** `PlatformerDefinition.assets.sprites` in `src/games/platformer/PlatformerGame.ts:725` is `[]` and `assets/sprites/sources/platformer/` does not yet exist. Every sheet in this batch (together with Stomp `ASSET-034`..`ASSET-038`) requires source dirs, per-sheet `config.json`, `pnpm run sprites:build`, generated `assets/sprites/generated/platformer/*.atlas.png` + `src/games/shared/sprites/generated/*.generated.ts`, catalog registration, **and sprite drawers registered in both Canvas and Skia backends** (with procedural fallbacks preserved).
2. **Ghost trail (`ASSET-042`) depends on a player sprite that does not exist yet.** Until the Platformer player sprite is specced, `ASSET-042` uses a generic Sumi-e runner silhouette and must be updated once the player character's final silhouette is locked.
3. **Onboarding HUD in `src/app/platformer/index.tsx` currently uses React Native views with neon theme tokens (`colors`), not Sumi-e sprite frames.** Before implementing `ASSET-049`, `ASSET-050`, and `ASSET-051`, run `/ux-design` (already flagged at the end of `design/gdd/onboarding-system.md`) to lock whether the HUD renders these assets via `Image`/nine-slice in React Native or as Canvas/Skia HUD overlays, and ensure parity across portrait/landscape mobile and web.
4. **Placeholder celebration tint in `OnboardingSegmentSystem.ts:266` uses `colors.green` (non-canonical token).** Realign to `reward.primary` `#E3A92F` (alongside the pending `enemy:stomp` tint realignment in `JuiceOrchestrator.ts:121` and `SumiEJuice.ts:312`).
5. **Placeholder audio cues are live across three call sites.** `OnboardingHintSystem.ts:134` (`menu_select`), `OnboardingSegmentSystem.ts:282` (`combo_up`), and `PlatformerGame.ts:204` (`achievement_unlock`) must be rewired once `ASSET-052`..`ASSET-054` are generated and added to `AudioEventMap.ts` and `nativeAudioManifest.ts`.
6. **Reduced-motion and high-contrast fallbacks are not yet wired in the onboarding VFX/hint paths.** `prefers-reduced-motion` must suppress the 0.1 s celebration flash, the `ASSET-041` pop, the 1.0 s hint icon scale pulse, and the `ASSET-042` / `ASSET-048` motion loops.
7. **Hanko rotation (§4.3) versus `rotated:false` export (§7.2)** — `ASSET-051` must export axis-aligned; any −1°..−3° stamp tilt is applied as a runtime transform only.
8. **Multi-frame AI generation reliability.** Treat the prompts for multi-frame sheets (`ASSET-040`, `ASSET-041`, `ASSET-042`, `ASSET-051`) as concept/mood-board references only; author final pixel-aligned frames in Aseprite/LibreSprite and export via `pnpm run sprites:export` (Art Bible §8.3).

---

📌 **Next**: update `design/assets/asset-manifest.md` with `ASSET-040`..`ASSET-054`, run `/ux-design` for the onboarding HUD screens/overlays, and run `/art-generate` for the `platformer` category (`ASSET-034`..`ASSET-051`) alongside `@arcadekernel/arcade-sound-kit` generation for `ASSET-039` and `ASSET-052`..`ASSET-054`.
