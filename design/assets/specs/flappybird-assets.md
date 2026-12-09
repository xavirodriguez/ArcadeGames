# Asset Specs — System: Flappy Bird

> **Source**: `src/games/flappybird/` (codebase analysis)
> **Art Bible**: `design/art/art-bible.md` (global, APPROVED v1.0.0)
> **Per-game Override**: `design/games/flappybird-art-overrides.md`
> **Generated**: 2026-12-07
> **Status**: 14 assets specced / 0 approved / 0 in production / 0 done
> **Mode**: Solo (no art-director or technical-artist consulted — verify against art bible before production)

---

## ASSET-001 — Flappy Bird Sprite

| Field | Value |
|-------|-------|
| Category | Sprite / 2D Art |
| Dimensions | 32×32 px (base frame); render radius 15px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-sprite-bird.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A single rounded bird silhouette — a bright cyan circle with a small dark eye and a short triangular beak pointing right. No limbs, no detail. The shape is a simple circle (~28px diameter centered on 32×32 canvas) with a 2px dark outline. The eye is a 3×3 dark dot positioned upper-right of center. The beak is a small triangle in vermilion or white. The entire identity is carried by color (cyan) and rotation — the sprite never changes shape, only rotates and squashes via juice.

**Art Bible Anchors:**
- §3 Shape Language: "Rounded bird (circle), angular pipes (rectangles)" — bird is the soft/round hero shape
- §4 Color System: Cyan = player/safety; vermilion = accent/beak
- §9.1 Per-Game Overrides: "Bird: circular silhouette, single dominant shape, expressive via rotation and squash/stretch"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: small round bird, cyan body (#00D9FF), single dark eye upper-right,
short vermilion triangular beak, 2px dark outline, centered on 32x32 canvas,
flat shading, no gradients, no limbs
negative: no photorealism, no cel-shading, no anime eyes, no background,
no extra detail, no wings
```

**Status:** Placeholder Created

---

## ASSET-002 — Pipe Sprite (Standard)

| Field | Value |
|-------|-------|
| Category | Sprite / 2D Art |
| Dimensions | 60×256 px (tileable vertically) |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-sprite-pipe-standard.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A vertical metallic pipe column — clean, smooth surface with subtle vertical grooves. Top and bottom pipe segments are the same sprite flipped vertically. The cap (lip) at the open end is 4px wider than the body, creating a classic pipe-lip silhouette. Color is a warm metallic green-brown (from theme enemy token). Surface has faint horizontal banding (2px) suggesting metal joints. No rust, no damage — pristine industrial.

**Art Bible Anchors:**
- §3 Shape Language: "Angular pipes (rectangles)" — pipes are the hard/angular obstacle shape
- §4 Color System: Warm tones = obstacle/enemy; pipes use enemy theme token
- §9.1: "standard: clean metallic surface"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: vertical metal pipe column, 60px wide, green-brown metallic surface,
subtle vertical grooves, 4px wider cap at open end, horizontal joint bands,
clean industrial, centered on 60x256 tileable canvas
negative: no rust, no cracks, no organic texture, no gradient
```

**Status:** Placeholder Created

---

## ASSET-003 — Pipe Sprite (Damaged)

| Field | Value |
|-------|-------|
| Category | Sprite / 2D Art |
| Dimensions | 60×256 px (tileable vertically) |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-sprite-pipe-damaged.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
Same base pipe as Standard but with visible damage: 2-3 cracks running diagonally across the surface, a dent on the left side (2px inward deformation), and small rust spots (3-4, amber/orange, 2-3px each) scattered on the lower half. The cap lip has a chip missing on the right corner. Color shifts slightly darker/warmer than standard.

**Art Bible Anchors:**
- §9.1: "damaged: cracks, dents, rust spots"
- §4 Color System: Amber/orange = warning/heat; rust spots use orange-dark token

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: vertical metal pipe column, 60px wide, green-brown metallic surface,
2-3 diagonal cracks, dent on left side, 3-4 amber rust spots on lower half,
chipped cap lip right corner, darker than pristine
negative: no heavy oxidation, no holes, no organic texture
```

**Status:** Placeholder Created

---

## ASSET-004 — Pipe Sprite (Rusted)

| Field | Value |
|-------|-------|
| Category | Sprite / 2D Art |
| Dimensions | 60×256 px (tileable vertically) |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-sprite-pipe-rusted.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
Heavily oxidized pipe — surface is predominantly rust-orange and dark brown with only 20-30% of original metallic green showing through. Pitted texture (small dark dots, 1-2px) covering most of the surface. The cap lip is corroded and uneven. Vertical grooves are filled with rust. Looks ancient and weathered, as if exposed to solar radiation for decades.

**Art Bible Anchors:**
- §9.1: "rusted: heavy oxidation, pitted surface"
- §4 Color System: Orange-dark/amber = rust; red-hot = deep oxidation

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: vertical metal pipe column, 60px wide, heavily rusted surface,
rust-orange and dark brown dominant, 20-30% metallic green showing through,
pitted texture (small dark dots), corroded uneven cap lip, ancient weathered
negative: no clean metal, no bright colors, no organic growth
```

**Status:** Placeholder Created

---

## ASSET-005 — Ground Sprite

| Field | Value |
|-------|-------|
| Category | Sprite / 2D Art |
| Dimensions | worldWidth×(worldHeight - GROUND_Y) px (default: 800×120) |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-sprite-ground.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A flat horizontal ground band with hazard stripes — alternating dark and light 8px diagonal stripes (45°) running across the full width. The top 4px is a solid darker edge (ground surface). Below the stripes, a solid dark fill to the bottom. The hazard stripes flicker via procedural sin-based animation (not frame-based). Color uses the ground theme token (dark surface). Stripes use a warning-amber tone at 75% opacity with flicker range 0.3-1.0.

**Art Bible Anchors:**
- §9.1: "Ground: Flat horizontal band with hazard stripes (flickering)"
- §4 Color System: Warning amber = hazard; dark surface = ground
- §3 Shape Language: "Flat ground" — horizontal band

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: horizontal ground band, dark surface top edge 4px, diagonal hazard stripes
8px wide at 45 degrees (amber on dark), solid dark fill below, tileable horizontally,
full width canvas
negative: no texture, no grass, no organic elements, no 3D perspective
```

**Status:** Placeholder Created

---

## ASSET-006 — Flap Burst VFX

| Field | Value |
|-------|-------|
| Category | VFX / Particles |
| Dimensions | 32×32 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-vfx-flap-burst.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A small burst of 3 air-gust particles radiating downward from the bird's position. Each particle is a 2-3px cyan dot with a 1px white core. Particles spread in a 20° arc downward (260-280°). 3-4 frames showing particles moving outward and fading. Spawned on flap, 0.8-1.2s lifetime. Colors: cyan `#00F3FF` and white `#FFFFFF`.

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — 8×8 to 32×32, deterministic, frame-perfect"
- §9.1 VFX: "Flap: Squash 1.2×0.8, 50ms; air gust particles (3 count, cyan/white)"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: 3 small air-gust particles, cyan (#00D9FF) with white core,
radiating downward in 20-degree arc, 2-3px dots, 4-frame animation fading out,
on transparent background
negative: no trails, no glow, no large particles, no smoke
```

**Status:** Placeholder Created

---

## ASSET-007 — Glide Trail VFX

| Field | Value |
|-------|-------|
| Category | VFX / Particles |
| Dimensions | 16×16 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-vfx-glide-trail.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A small 1-3px trailing particle in cyan-to-blue gradient. 2-frame animation: frame 1 full opacity, frame 2 fading. Spawns every ~4 frames during glide, left of the bird, moving leftward at 10-35px/s. Colors: cyan `#00F3FF` and light blue `#AADDFF`. Lifetime 0.2-0.45s.

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — deterministic, frame-perfect"
- §9.1 VFX: "Glide trail: 1 particle every ~4 frames, cyan→blue, 0.2-0.45s life"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: small 1-3px trailing particle, cyan to light blue gradient,
2-frame fade animation, on transparent background
negative: no large particles, no trails, no glow
```

**Status:** Placeholder Created

---

## ASSET-008 — Near-Miss Sparks VFX

| Field | Value |
|-------|-------|
| Category | VFX / Particles |
| Dimensions | 32×32 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-vfx-near-miss-sparks.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A burst of 3-12 sparks (count scales with closeness to pipe) radiating from the bird's position. Each spark is a 2-4px cyan or white dot with a short 2-3px trail. 4-6 frames showing particles expanding outward and fading. Intensity (speed, count) scales with geometric closeness (0-1). Colors: cyan `#00D9FF` and white `#FFFFFF`.

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — deterministic, frame-perfect"
- §9.1 VFX: "Near-miss sparks: 3-12 particles (scales with closeness), cyan/white, 0.3-0.6s"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: burst of 3-12 small sparks, cyan (#00D9FF) and white (#FFFFFF),
2-4px dots with short trails, radiating outward, 4-6 frame fade animation,
on transparent background
negative: no large particles, no smoke, no glow
```

**Status:** Placeholder Created

---

## ASSET-009 — Pipe Clearance Sparks VFX

| Field | Value |
|-------|-------|
| Category | VFX / Particles |
| Dimensions | 32×32 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-vfx-pipe-clearance.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
6-9 sparks radiating from the bird's position when a pipe is successfully passed. Each spark is a 2.5-4.5px cyan or white dot with a short trail. 4-6 frames showing particles expanding and fading. Cyan `#00F3FF` (60%) and white `#FFFFFF` (40%). Slightly larger and more numerous than near-miss sparks to celebrate success.

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — deterministic, frame-perfect"
- §9.1: "Pipe clearance: 6-9 sparks, cyan/white, 0.3-0.6s"

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: 6-9 celebration sparks, cyan (#00F3FF) and white (#FFFFFF),
2.5-4.5px dots with trails, radiating outward in full circle, 4-6 frame fade,
on transparent background
negative: no smoke, no glow, no large particles
```

**Status:** Placeholder Created

---

## ASSET-010 — Death VFX

| Field | Value |
|-------|-------|
| Category | VFX / Particles |
| Dimensions | 32×32 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-vfx-death.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A 4-6 frame death animation: frame 1 red flash (danger `#FF315B`) on the bird's position, frames 2-3 dissolve particles (cyan/white) radiating outward, frames 4-6 fading remnants. The bird itself squashes to 0.5× then 0 (handled by juice, not frames). Hit flash for 8 frames (danger red). Screen shake 2px for 100ms.

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — deterministic, frame-perfect"
- §9.1 VFX: "Death: Squash to 0.5× then 0, hit flash 8 frames, shake"
- §4 Color System: Danger red = damage/death

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: death burst, frame 1 red flash (#FF315B), frames 2-3 cyan/white
dissolve particles radiating, frames 4-6 fading remnants, on transparent background
negative: no large explosion, no smoke, no blood, no gore
```

**Status:** Placeholder Created

---

## ASSET-011 — Announcement Floating Text (UI)

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 256×48 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-ui-announcement.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A floating text template for scenario/sector event announcements. The text is rendered dynamically (scenario name, e.g., "ASTEROID BELT", "SOLAR FLARE"). The template defines the text area (256×48) with a semi-transparent dark background bar (bannerBg from scenario palette) and a 1px border. Text color comes from scenario palette (textColor). The announcement appears for 30 ticks (0.5s) with a fade-in/fade-out. In officePaperTheme, wording changes ("ARCHIVE AISLE" instead of "ASTEROID BELT").

**Art Bible Anchors:**
- §7 UI/UX: "Text: Pixel font (gameplay), Brush font (titles)"
- §9.1: "Announcement: Floating text, scenario name, 30-tick fade"
- §4 Color System: Semantic text colors

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: floating text banner template, 256x48, semi-transparent dark background bar,
1px border, centered text area, clean UI chrome
negative: no specific text content, no gradients, no 3D
```

**Status:** Placeholder Created

---

## ASSET-012 — Mission HUD (UI)

| Field | Value |
|-------|-------|
| Category | UI |
| Dimensions | 200×60 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-ui-mission-hud.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A compact mission progress panel showing the active mini-mission name, progress bar (0-100%), and reward preview. Dark semi-transparent background with cyan border. Progress bar fills left-to-right in cyan. Mission name in pixel font (white). Reward icon (score bonus or mutator) in the right corner. Drawn as a background effect (`mission_hud`).

**Art Bible Anchors:**
- §7 UI/UX: "Panel: Subtle ink wash background, ink-300 border"
- §9.1: "Mission HUD: floating mission progress"
- §4 Color System: Cyan = player/progress; dark surface = panel

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: compact mission HUD panel, 200x60, dark semi-transparent background,
cyan border, progress bar filling left-to-right, pixel font text area,
reward icon slot right corner
negative: no 3D, no gradients, no ornate borders
```

**Status:** Placeholder Created

---

## ASSET-013 — Nebula Background Set (Environment)

| Field | Value |
|-------|-------|
| Category | Environment |
| Dimensions | 256×256 px (tileable) |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-bg-nebula-set.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A set of 3 nebula clouds per scenario (4 scenarios = 12 total variants, but can be generated as 4 tileable textures with color swaps). Each nebula is a soft, diffuse cloud of color on transparent background, 150-240px radius, positioned at specific xRatio/yRatio. Colors per scenario: Open Space (violet-dark, slate, purple), Asteroid Belt (orange-dark, surface, amber), Solar Storm (orange-dark, red-hot, orange), Warp Corridor (blue, blue-light, background-dark). Nebulae are rendered as background effects (scrollingSky).

**Art Bible Anchors:**
- §6 VFX Guidelines: "Pixel VFX — deterministic, frame-perfect"
- §9.1: "Background: Deep-space nebulae (3 per scenario)"
- §4 Color System: Scenario palettes from §2.2 of override

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: soft diffuse nebula cloud, 150-240px radius, single dominant color,
semi-transparent, tileable, on transparent background, no stars, no sharp edges
negative: no photorealism, no 3D, no hard edges, no multiple colors per cloud
```

**Status:** Placeholder Created

---

## ASSET-014 — Megastructure Background Set (Environment)

| Field | Value |
|-------|-------|
| Category | Environment |
| Dimensions | 256×128 px |
| Format | .aseprite (8-bit indexed) |
| Naming | `flappybird-bg-megastructure-set.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | N/A (2D sprite) |

**Visual Description:**
A set of 8 megastructure silhouettes (space stations, orbital rings, antenna arrays) that cycle every 1600 ticks. Each is a dark geometric silhouette with a single blinking beacon (sin-based alpha 0.2-0.5). Structures fade in during first 10% of cycle, full opacity 10-50%, fade out 50-60%. Positioned at yRatio 0.35, moving left across screen. Index 0-7 for 8 designs. Color: dark surface with cyan beacon.

**Art Bible Anchors:**
- §9.1: "Background: megastructures (8 variants, cyclic)"
- §3 Shape Language: "Geometric vocabulary" — megastructures are angular/geometric
- §4 Color System: Cyan = beacon/safety; dark surface = structure

**Generation Prompt:**
```
[style: pixel art, 8-bit indexed, neon cosmic arcade]
subject: dark geometric space station silhouette, angular, single blinking
cyan beacon, 256x128, on transparent background, industrial/sci-fi
negative: no organic shapes, no bright surfaces, no multiple beacons
```

**Status:** Placeholder Created

---

## Summary

| ID | Name | Category | Dimensions | Status |
|----|------|----------|------------|--------|
| ASSET-001 | Flappy Bird Sprite | Sprite | 32×32 | Placeholder Created |
| ASSET-002 | Pipe Sprite (Standard) | Sprite | 60×256 | Placeholder Created |
| ASSET-003 | Pipe Sprite (Damaged) | Sprite | 60×256 | Placeholder Created |
| ASSET-004 | Pipe Sprite (Rusted) | Sprite | 60×256 | Placeholder Created |
| ASSET-005 | Ground Sprite | Sprite | 800×120 | Placeholder Created |
| ASSET-006 | Flap Burst VFX | VFX | 32×32 | Placeholder Created |
| ASSET-007 | Glide Trail VFX | VFX | 16×16 | Placeholder Created |
| ASSET-008 | Near-Miss Sparks VFX | VFX | 32×32 | Placeholder Created |
| ASSET-009 | Pipe Clearance Sparks VFX | VFX | 32×32 | Placeholder Created |
| ASSET-010 | Death VFX | VFX | 32×32 | Placeholder Created |
| ASSET-011 | Announcement Floating Text | UI | 256×48 | Placeholder Created |
| ASSET-012 | Mission HUD | UI | 200×60 | Placeholder Created |
| ASSET-013 | Nebula Background Set | Environment | 256×256 | Placeholder Created |
| ASSET-014 | Megastructure Background Set | Environment | 256×128 | Placeholder Created |

**Total: 14 assets** (5 sprites, 5 VFX, 2 UI, 2 environment)
