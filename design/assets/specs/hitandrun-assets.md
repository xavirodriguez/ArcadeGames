# Asset Specs — System: Hit & Run

> **Source**: `design/gdds/GDD-HITANDRUN.md`, `docs/hitandrun/sumi-e/ART_DIRECTION_BRIEF.md`, `src/games/hitandrun/`
> **Art Bible**: `design/art/art-bible.md` (APPROVED v1.0.0)
> **Generated**: 2026-12-08
> **Status**: 11 assets specced (`ASSET-015`..`ASSET-025`) / 11 Needed
> **Mode**: Solo (grounded in existing Hit & Run Art Direction Brief & GDD)

---

## ASSET-015 — Player Rōnin Sprite Sheet

| Field | Value |
|---|---|
| Category | Character Sprite |
| Dimensions | 512×320 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite (8-bit indexed / RGBA8888 export) |
| Naming | `hitandrun-player-ronin.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px cell — Art Bible §8 Tier 2 (`ART_DIRECTION_BRIEF.md` §1) |

**Visual Description:**
Fugitive rōnin rendered in broken Sumi-e ink strokes with negative paper gaps: wide conical kasa hat, flowing haori/skirt silhouette, diagonal rifle/katana silhouette separating cleanly from the torso. Primary ink `#151515` silhouette with spirit-blue `#4DA3FF` scarf/blade edge accent. Clips: `idle` (4f), `walk` (8f), `strike` (6f), `dash` (4f), `hurt` (3f), `death` (6f).

**Art Bible Anchors:**
- §3 Shape Language: Organic asymmetric ink silhouette, kasa + weapon line must never merge into torso
- §2 Color System: `player.silhouette` (`#151515`), `player.trail` (`#4DA3FF`), `surface.paperLight` (`#F1EBDD`) negative space
- §5 Animation Standards: 60 FPS uniform clip timing, `anchor: {0.5, 0.94}`

**Generation Prompt:**
```text
[style: traditional sumi-e ink wash + ukiyo-e pixel art, 64x64 cell sprite sheet]
subject: fugitive ronin warrior with conical kasa hat, flowing skirt, diagonal rifle and katana, broken dry-brush black ink outlines (#151515), spirit-blue scarf accent (#4DA3FF), crisp readable silhouette at 64px, transparent background
negative: no photorealism, no 3D render, no neon glow, no mirror symmetry, no gradients
```

**Status:** Needed

---

## ASSET-016 — Ashigaru & Wall Trooper Sprite Sheet

| Field | Value |
|---|---|
| Category | Character Sprite |
| Dimensions | 512×320 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite |
| Naming | `hitandrun-enemy-ashigaru.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px cell — Art Bible §8 Tier 2 |

**Visual Description:**
Foot-soldier enemy wearing a flat jingasa helmet, square bamboo shield, and protruding spear crossing the silhouette outline so the weapon reads immediately at 64 px. Ink `#151515` armor plates with mid-wash `#5F6466` cloth and `#B3261E` red banner/tassel accent. Clips: `idle`, `walk`, `attack`, `hurt`, `death`.

**Art Bible Anchors:**
- §3 Shape Language: Angular jingasa + spear silhouette contrasting against rōnin
- §2 Color System: `threat.body` (`#B3261E`), `text.primary` (`#151515`), `text.secondary` (`#5F6466`)

**Generation Prompt:**
```text
[style: sumi-e ink wash pixel art, 64x64 cell sprite sheet]
subject: feudal ashigaru spearman with jingasa helmet, rectangular shield, long yari spear breaking torso silhouette, black ink strokes (#151515), muted gray wash (#5F6466), vermilion tassel (#B3261E)
negative: no photorealism, no smooth vector, no modern armor, no gradients
```

**Status:** Needed

---

## ASSET-017 — Charger & Elite Oni Enemy Sprite Sheet

| Field | Value |
|---|---|
| Category | Character Sprite |
| Dimensions | 512×320 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite |
| Naming | `hitandrun-enemy-oni-variants.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px cell — Art Bible §8 Tier 2 |

**Visual Description:**
Broad-shouldered oni fighters with prominent horns rising above the shoulder line: forward-leaning charger variant with raised curved katana (`#B3261E` red pigment) and heavy elite variant wielding a spiked kanabo club (`#3E6FAE` indigo armor accent). Clips: `idle`, `walk`, `attack`, `hurt`, `death`.

**Art Bible Anchors:**
- §3 Shape Language: Horns above shoulder line + wide stance for instant threat read
- §2 Color System: `threat.body` (`#B3261E`), `threat.glow` (`#FF3B30`) eye glint

**Generation Prompt:**
```text
[style: sumi-e ukiyo-e pixel art, 64x64 cell sprite sheet]
subject: horned oni warrior with broad shoulders, curved blade or spiked kanabo club, expressive ink brush outlines (#151515), oni red (#B3261E) and indigo (#3E6FAE) flat pigment washes
negative: no photorealism, no anime shading, no blurry edges
```

**Status:** Needed

---

## ASSET-018 — Hopper Tengu & Popcorn Imp Sprite Sheet

| Field | Value |
|---|---|
| Category | Character Sprite |
| Dimensions | 256×128 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite |
| Naming | `hitandrun-enemy-tengu-imp.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px cell — Art Bible §8 Tier 2 |

**Visual Description:**
Two agile enemy archetypes sharing clean ink silhouettes: winged tengu hopper with beak mask, scarf, and open wing negative-space gap; and low-slung mischievous ink imp with oversized horned mask and tiny limbs. Clips: `idle`, `leap`, `hurt`, `death`.

**Art Bible Anchors:**
- §3 Shape Language: Wing negative space (tengu) and exaggerated head-to-body ratio (imp)
- §2 Color System: `text.primary` (`#151515`), `threat.body` (`#B3261E`) mask accents

**Generation Prompt:**
```text
[style: sumi-e ink pixel art, 64x64 cells]
subject: agile winged tengu enemy with beak and flowing scarf, and small big-headed yokai imp, black ink brush strokes (#151515) with small vermilion mask accents (#B3261E)
negative: no photorealism, no generic round blobs, no gradients
```

**Status:** Needed

---

## ASSET-019 — Boss: Great Oni Sprite Sheet

| Field | Value |
|---|---|
| Category | Character Sprite |
| Dimensions | 512×384 px atlas (128×128 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite |
| Naming | `hitandrun-boss-oni.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 128×128 px cell — Art Bible §8 Tier 3 |

**Visual Description:**
Towering multi-phase boss oni filling a 128×128 frame: heavy braided rope belt, twin asymmetric horns, massive iron club, and glowing red eyes (`#FF3B30`) plus hanko-red rage markings (`#B3261E`). Clips: `idle` (4f), `slam` (6f), `charge` (4f), `enrage` (4f), `death` (8f).

**Art Bible Anchors:**
- §8 Asset Standards: Tier 3 Mid-Boss/Boss 128×128 cell
- §2 Color System: `text.primary` (`#151515`), `threat.body` (`#B3261E`), `threat.glow` (`#FF3B30`)

**Generation Prompt:**
```text
[style: sumi-e ink wash boss sprite sheet, 128x128 cells]
subject: giant feudal oni boss with twin horns, braided shimenawa rope belt, massive iron tetsubo club, heavy ink brush silhouettes (#151515), crimson rage markings (#B3261E), glowing red eyes (#FF3B30)
negative: no photorealism, no 3D render, no soft airbrush
```

**Status:** Needed

---

## ASSET-020 — Village NPCs Sprite Set

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 256×128 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.94}`) |
| Format | .aseprite |
| Naming | `hitandrun-npcs-village.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px cell — Art Bible §8 Tier 2 |

**Visual Description:**
Four distinct village NPCs from `GDD-HITANDRUN.md` §3.3 (Merchant with pack, Storyteller with scroll/staff, Blacksmith with hammer/apron, Hermit with bamboo hat). Rendered in calm ink and warm paper/sand tones (`#5F6466`, `#E2D1A5`, `#E3A92F`) so they never read as hostile threats. Clips: `idle`, `talk`.

**Art Bible Anchors:**
- §2 Color System: Neutral washes + `reward.primary` (`#E3A92F`) interaction accent, never `threat.body`
- §4 Visual Direction: Bottom-center anchor matching walkable floor depth

**Generation Prompt:**
```text
[style: sumi-e ink wash pixel art, 64x64 cells]
subject: four peaceful Japanese village NPCs (merchant, storyteller, blacksmith, hermit), soft gray ink washes (#5F6466), warm sand (#E2D1A5) and gold talisman (#E3A92F) accents, black ink outlines (#151515)
negative: no threat red, no weapons raised, no photorealism
```

**Status:** Needed

---

## ASSET-021 — Village Tileset & Props

| Field | Value |
|---|---|
| Category | Environment |
| Dimensions | 256×256 px atlas (16×16 px & 32×32 px modular tiles) |
| Format | .aseprite |
| Naming | `hitandrun-env-village-tileset.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 16×16 / 32×32 tiles — `GDD-HITANDRUN.md` §6.1 |

**Visual Description:**
Modular feudal village tileset compatible with procedural WFC/belt layout: tatami/stone paths, wooden sliding doors (fusuma), tiled eaves, bamboo fences, lanterns, and ink-wash ground cracks. Low-contrast paper/ash palette (`#E7DFCB`, `#D4C8B8`, `#5F6466`, `#7FA38A`) so foreground actors pop cleanly.

**Art Bible Anchors:**
- §2 Color System: 80–85% paper & low-contrast ink washes (`surface.paper`, `landscape.safeGround`, `text.secondary`)
- §4 Environment: Seamless edges, zero baked UI text

**Generation Prompt:**
```text
[style: sumi-e ink wash pixel art tileset, 16x16 modular grid]
subject: feudal Japanese village walkable floor stones, wooden verandas, fusuma screens, bamboo fences, paper lanterns, muted washi paper (#E7DFCB) and gray ink washes (#5F6466)
negative: no high-contrast clutter, no neon, no text, no photorealism
```

**Status:** Needed

---

## ASSET-022 — Shrine Interactive Set

| Field | Value |
|---|---|
| Category | Environment |
| Dimensions | 256×64 px strip (64×64 px frames, anchor `{x: 0.5, y: 1}`) |
| Format | .aseprite |
| Naming | `hitandrun-env-shrine.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px frame — `GDD-HITANDRUN.md` §6.1 |

**Visual Description:**
Stone and timber wayside shrine with vermilion torii crossbar (`#D7473F`), paper shide talismans, and golden lantern glow (`#E3A92F`) indicating safe rest/technique unlock points. 4-frame gentle flame/shide sway animation (`idle`).

**Art Bible Anchors:**
- §2 Color System: `ui.seal` (`#D7473F`), `reward.primary` (`#E3A92F`), `text.secondary` (`#5F6466`)
- §5 Animation: 4-frame forward loop

**Generation Prompt:**
```text
[style: sumi-e ink pixel art, 64x64 4-frame strip]
subject: small Japanese roadside shrine with stone base, wooden torii gate in vermilion (#D7473F), swaying white shide paper streamers, warm gold lantern (#E3A92F)
negative: no photorealism, no glowing neon bloom, no gradients
```

**Status:** Needed

---

## ASSET-023 — Ink Slash & Parry Sparks VFX

| Field | Value |
|---|---|
| Category | VFX / Particles |
| Dimensions | 256×64 px strip (64×64 px frames, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `hitandrun-vfx-slash-parry.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px frame — Art Bible §6.1 |

**Visual Description:**
Two combat brush-stroke VFX clips: sweeping katana ink-arc (`#151515` core with `#4DA3FF` spirit edge, 4 frames) and crisp parry ring burst (`#E3A92F` gold + `#FFFFFF` core spark, 4 frames). Dry-brush tapered ends, high readability over paper backgrounds.

**Art Bible Anchors:**
- §6.1 Ink Brush VFX: Tapered dry-brush arc, spawn → expand → dissolve
- §2 Color System: `player.trail` (`#4DA3FF`) for player slash, `reward.primary` (`#E3A92F`) for parry timing flash

**Generation Prompt:**
```text
[style: sumi-e ink brush VFX pixel art, 64x64 sprite sheet]
subject: sweeping katana ink slash arc with dry-brush splatter in black (#151515) and spirit blue (#4DA3FF), plus golden parry burst spark (#E3A92F), transparent background
negative: no lens flare, no soft gaussian blur, no photorealism
```

**Status:** Needed

---

## ASSET-024 — Sakura Petals & Ember VFX

| Field | Value |
|---|---|
| Category | VFX / Particles |
| Dimensions | 128×32 px strip (32×32 px frames, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `hitandrun-vfx-petals-embers.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px frame — Art Bible §6.2 |

**Visual Description:**
4-frame fluttering sakura petal and warm ember particle sheet (`32×32` cells) used for ambient wind layers, shrine rest, and boss phase transitions. Soft vermilion/paper tints (`#F06050`, `#E7DFCB`, `#FF9800`).

**Art Bible Anchors:**
- §6.2 Pixel VFX: Deterministic 32×32 particle frames
- §2 Color System: `ui.seal` light tint / ember accent

**Generation Prompt:**
```text
[style: sumi-e pixel art particles, 32x32 4-frame strip]
subject: drifting sakura blossom petals and floating embers with subtle ink outlines, transparent background
negative: no photorealism, no smooth gradients
```

**Status:** Needed

---

## ASSET-025 — Hit & Run HUD & Hanko Atlas

| Field | Value |
|---|---|
| Category | UI |
| Dimensions | 256×128 px atlas (modular icons/frames) |
| Format | .aseprite |
| Naming | `hitandrun-ui-hanko-hud.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 256×128 px atlas — `GDD-HITANDRUN.md` §5.1 |

**Visual Description:**
UI atlas containing: inkwell/circle resolve pips (filled `#D7473F` vs empty `#5F6466`), rectangular hanko stamp border (`ui.seal`), scroll-paper panel corners (`surface.paper`, `ui.frame`), and technique cooldown ring frames. Contains zero baked numerals or text strings so localization and counters remain code-rendered.

**Art Bible Anchors:**
- §4.3 UI & Typography: Hanko seals (`ui.seal`), ornamental borders (`ui.frame`), code-rendered typography
- §7.1 Accessibility: Clear filled vs empty shape differentiation

**Generation Prompt:**
```text
[style: sumi-e UI pixel art atlas, 256x128]
subject: Japanese hanko stamp frames (#D7473F), inkwell resolve orb icons (filled/empty), aged scroll border corners (#B9A272), cooldown ring segments, no text or kanji
negative: no baked text, no garbled characters, no neon gradients, no photorealism
```

**Status:** Needed

---

## Summary

| ID | Name | Category | Dimensions | Status |
|---|---|---|---|---|
| ASSET-015 | Player Rōnin Sprite Sheet | Character Sprite | 512×320 (64×64) | Needed |
| ASSET-016 | Ashigaru & Wall Trooper Sprite Sheet | Character Sprite | 512×320 (64×64) | Needed |
| ASSET-017 | Charger & Elite Oni Enemy Sprite Sheet | Character Sprite | 512×320 (64×64) | Needed |
| ASSET-018 | Hopper Tengu & Popcorn Imp Sprite Sheet | Character Sprite | 256×128 (64×64) | Needed |
| ASSET-019 | Boss: Great Oni Sprite Sheet | Character Sprite | 512×384 (128×128) | Needed |
| ASSET-020 | Village NPCs Sprite Set | Sprite / 2D Art | 256×128 (64×64) | Needed |
| ASSET-021 | Village Tileset & Props | Environment | 256×256 (16×16) | Needed |
| ASSET-022 | Shrine Interactive Set | Environment | 256×64 (64×64) | Needed |
| ASSET-023 | Ink Slash & Parry Sparks VFX | VFX / Particles | 256×64 (64×64) | Needed |
| ASSET-024 | Sakura Petals & Ember VFX | VFX / Particles | 128×32 (32×32) | Needed |
| ASSET-025 | Hit & Run HUD & Hanko Atlas | UI | 256×128 | Needed |

**Total: 11 assets** (6 character/NPC sprite sheets, 2 environment sets, 2 VFX strips, 1 UI atlas).
