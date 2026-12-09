# Asset Specs — System: Vertical Shmup

> **Source**: `design/gdds/GDD-VERTICAL_SHMUP.md`, `design/gdds/GDD-VERTICAL_SHMUP-v1.1-CHANGES.md`, `src/games/vertical-shmup/`
> **Art Bible**: `design/art/art-bible.md` (APPROVED v1.0.0)
> **Generated**: 2026-12-08
> **Status**: 8 assets specced (`ASSET-026`..`ASSET-033`) / 8 Needed
> **Mode**: Solo (derived from GDD v1.0 + v1.1 slice scope & `SHMUP_SUMI_E_THEME`)

---

## ASSET-026 — Player Fighter Ships & Options Sheet

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 128×96 px atlas (32×32 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-player-ships.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px cell — Art Bible §8 Tier 1 (`GDD-VERTICAL_SHMUP.md` §6.1) |

**Visual Description:**
Three vertical-scrolling player fighters (`Type-A` primary slice craft + `Type-B` / `Type-C` unlockables) plus orbiting Option drones, drawn in crisp `#151515` ink outlines with `#4DA3FF` spirit-blue fuselage wings and `#9CD0FF` core canopy. Includes bank-left, center, bank-right, and thruster flicker frames (4 frames per row) so the 2 px central hitbox remains unmistakably readable.

**Art Bible Anchors:**
- §3 Shape Language: Sharp forward delta silhouette readable against dense bullet curtains
- §2 Color System: `player.silhouette` (`#151515`), `player.projectile` (`#4DA3FF`), `player.projectileGlow` (`#9CD0FF`)
- §8 Tier 1: 32×32 px centered anchor `{0.5, 0.5}`

**Generation Prompt:**
```text
[style: top-down arcade shmup pixel art with sumi-e ink outline, 32x32 cells]
subject: sleek vertical shooter fighter aircraft (delta wing, twin thruster, orbiting option pod), crisp black ink outline (#151515), spirit-blue armor (#4DA3FF), pale blue cockpit core (#9CD0FF), banking frames, transparent background
negative: no photorealism, no 3D render, no cluttered greebles, no soft blur
```

**Status:** Needed

---

## ASSET-027 — Common Enemy Wave Ships Sheet

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 128×192 px atlas (32×32 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-enemies-common.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px cell — `GDD-VERTICAL_SHMUP.md` §6.1 |

**Visual Description:**
Six distinct enemy wave craft (`Drone`, `Interceptor`, `Turret`, `Carrier` power-dropper, `Diver`, `Shielded Escort`) with 2–4 animation frames each: downward-pointing threat silhouettes in `#151515` ink with `#B3261E` crimson wings and `#E3A92F` gold trim on `Carrier` units so players recognize power-drop targets instantly.

**Art Bible Anchors:**
- §3 Shape Language: Inverted angular/claw shapes contrasting against upward-pointing player fighter
- §2 Color System: `threat.body` (`#B3261E`), `reward.primary` (`#E3A92F`) for Carriers

**Generation Prompt:**
```text
[style: top-down bullet-hell pixel art with sumi-e ink outline, 32x32 cells]
subject: six downward-facing enemy drones, interceptors, gun turrets, and gold-trimmed power carriers, black ink outlines (#151515), crimson hulls (#B3261E), gold carrier markings (#E3A92F)
negative: no photorealism, no player blue tones, no blurry edges
```

**Status:** Needed

---

## ASSET-028 — Mid-Bosses Sprite Sheet

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 512×256 px atlas (128×128 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-midbosses.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 128×128 px cell — Art Bible §8 Tier 3 (`GDD-VERTICAL_SHMUP.md` §6.1) |

**Visual Description:**
Two heavy mid-boss gunships (4 frames × 2 rows at `128×128` px): twin-rotor aerial fortress and armored sky-catamaran with exposed `#FF3B30` emitter cores, `#B3261E` armor plating, and `#151515` ink paneling.

**Art Bible Anchors:**
- §8 Tier 3: Mid-boss `128×128` frame budget
- §2 Color System: `threat.body` (`#B3261E`), `threat.glow` (`#FF3B30`) core weak points

**Generation Prompt:**
```text
[style: top-down arcade shmup pixel art, sumi-e ink style, 128x128 cells]
subject: heavy armored aerial mid-boss gunship with twin wing cannons and exposed glowing red reactor core (#FF3B30), ink linework (#151515), crimson armor (#B3261E)
negative: no photorealism, no 3D render, no gradients
```

**Status:** Needed

---

## ASSET-029 — Stage Boss: Cloud Serpent Sheet

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 1024×512 px atlas (256×256 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-boss-cloud-serpent.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 256×256 px cell — Art Bible §8 Tier 4 (`GDD-VERTICAL_SHMUP.md` §3.4.1) |

**Visual Description:**
Stage 1 Boss **Cloud Serpent** (`GDD-VERTICAL_SHMUP.md` §3.4.1 & v1.1 slice): sinuous armored dragon-serpent construct with articulated head/wing fins, sumi-e ink scales (`#151515`), slate-blue cloud crests (`#8FA3B3`), crimson mouth/core (`#B3261E` / `#FF3B30`), and 8-frame idle/wind-attack/phase-break cycle.

**Art Bible Anchors:**
- §8 Tier 4: Max `256×256` px frame size, `<= 2048×2048` atlas
- §2 Color System: `text.primary` (`#151515`), `landscape.mountain` (`#8FA3B3`), `threat.body` (`#B3261E`), `threat.glow` (`#FF3B30`)

**Generation Prompt:**
```text
[style: top-down sumi-e arcade boss pixel art, 256x256 cells]
subject: mechanical-mythic Cloud Serpent sky boss, horned dragon head and wide wing-fins, black ink scales (#151515), slate-blue cloud trim (#8FA3B3), glowing crimson mouth core (#FF3B30)
negative: no photorealism, no 3D render, no soft airbrush
```

**Status:** Needed

---

## ASSET-030 — Bullet, Pickup & Graze Ring Atlas

| Field | Value |
|---|---|
| Category | Sprite / 2D Art |
| Dimensions | 256×128 px atlas (32×32 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-bullets-pickups.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 32×32 px cell — `GDD-VERTICAL_SHMUP.md` §4.2 / §6.1 |

**Visual Description:**
High-contrast bullet-hell projectile and pickup atlas designed for instant readability over paper/sky layers:
- Player shots & focused needles (`#4DA3FF` rim, `#FFFFFF` inner core)
- Enemy orbs, needles, aimed darts, laser heads, and spiral rice bullets (`#FF3B30` / `#B3261E` rim, bright `#FFFFFF` center)
- `P` small (`16×16` in `32×32` cell) and `P` large (`#E3A92F` gold / `#D7473F` seal) pickups + graze ring pulse frames.

**Art Bible Anchors:**
- §3 Shape Language: High-contrast white core + saturated semantic rim (`player.projectile` vs `threat.glow`)
- §7 Accessibility: Shape-distinct enemy bullet silhouettes (orb vs needle vs diamond)

**Generation Prompt:**
```text
[style: bullet-hell pixel art projectile atlas, 32x32 grid]
subject: crisp glowing arcade bullets with pure white cores: spirit-blue player needles (#4DA3FF), crimson-red enemy orbs/darts/rings (#FF3B30), gold power-up badges (#E3A92F), transparent background
negative: no blurry glow halos, no low-contrast pastels, no photorealism
```

**Status:** Needed

---

## ASSET-031 — Explosion & Bomb Flash VFX

| Field | Value |
|---|---|
| Category | VFX / Particles |
| Dimensions | 256×128 px atlas (64×64 px cells, anchor `{x: 0.5, y: 0.5}`) |
| Format | .aseprite |
| Naming | `vertical-shmup-vfx-explosions.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 64×64 px frame — Art Bible §6.1 / §6.2 |

**Visual Description:**
Enemy burst (4 frames) and player bomb wave / bullet-cancel flash (4 frames): sumi-e ink splatter rings expanding outward with `#E3A92F` / `#4DA3FF` energy edges that dissolve cleanly without obscuring incoming projectiles for more than a few frames.

**Art Bible Anchors:**
- §6.1 / §6.2 VFX: Crisp spawn → expand → dissolve within 64×64 cells
- §2 Color System: `player.trail` (`#4DA3FF`), `reward.primary` (`#E3A92F`), `text.primary` (`#151515`)

**Generation Prompt:**
```text
[style: sumi-e arcade VFX pixel art, 64x64 cells]
subject: expanding ink-brush explosion puff and spirit-blue circular bomb shockwave (#4DA3FF, #E3A92F, #151515), crisp pixel frames, transparent background
negative: no screen-filling opaque smoke, no photorealism
```

**Status:** Needed

---

## ASSET-032 — Stage 1 Sky & Cloud Parallax Layers

| Field | Value |
|---|---|
| Category | Environment |
| Dimensions | 512×256 px atlas (two 256×256 px vertically tileable layers) |
| Format | .aseprite |
| Naming | `vertical-shmup-bg-stage1-parallax.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 256×256 px tileable — Art Bible §4.2 / §8 |

**Visual Description:**
Two seamlessly vertically tileable parallax layers for Stage 1: distant Shan Shui mountain ridges in muted slate-blue (`#8FA3B3` on `#E7DFCB` paper / `#C9D1D2` mist) and drifting cloud banks (`#F1EBDD` / `#C9D1D2`) kept low-contrast so bright enemy bullets remain 100% legible at 512+ bullets on screen.

**Art Bible Anchors:**
- §2 Color System: `surface.paper`, `landscape.mist`, `landscape.mountain` (80–85% muted canvas budget)
- §4.2 Environment: Vertical seamless tiling, low contrast

**Generation Prompt:**
```text
[style: top-down shan shui sumi-e ink wash pixel art, 256x256 seamless tiles]
subject: distant misty mountain peaks (#8FA3B3) and soft drifting cloud banks (#C9D1D2) over aged washi paper (#E7DFCB), vertically tileable background for vertical shmup
negative: no bright red, no bright blue, no high contrast outlines, no text
```

**Status:** Needed

---

## ASSET-033 — Vertical Shmup HUD & Rank Atlas

| Field | Value |
|---|---|
| Category | UI |
| Dimensions | 256×128 px atlas |
| Format | .aseprite |
| Naming | `vertical-shmup-ui-hud.aseprite` |
| Polycount | N/A (2D) |
| Texture Res | 256×128 px atlas — `GDD-VERTICAL_SHMUP.md` §5.1 |

**Visual Description:**
HUD icon and gauge atlas: mini life ship icon (`Type-A`), bomb talisman icon, power pips (levels 1–4 in `#E3A92F` / `#4DA3FF`), boss HP scroll bar frame (`#B9A272` + `#B3261E` fill), and focus/graze badge frames. All score numerals and labels remain code-rendered.

**Art Bible Anchors:**
- §4.3 UI & Typography: Ornamental scroll bar (`ui.frame`), semantic life/bomb/power icons, no baked numerals
- §7 Accessibility: Distinct icon silhouettes per indicator

**Generation Prompt:**
```text
[style: sumi-e arcade HUD pixel art atlas, 256x128]
subject: mini player ship life icon, bomb talisman seal (#D7473F), gold power gauge pips (#E3A92F), ornate scroll boss health bar frame (#B9A272), no text or numbers
negative: no baked numerals, no blurry gradients, no photorealism
```

**Status:** Needed

---

## Summary

| ID | Name | Category | Dimensions | Status |
|---|---|---|---|---|
| ASSET-026 | Player Fighter Ships & Options Sheet | Sprite | 128×96 (32×32) | Needed |
| ASSET-027 | Common Enemy Wave Ships Sheet | Sprite | 128×192 (32×32) | Needed |
| ASSET-028 | Mid-Bosses Sprite Sheet | Sprite | 512×256 (128×128) | Needed |
| ASSET-029 | Stage Boss: Cloud Serpent Sheet | Sprite | 1024×512 (256×256) | Needed |
| ASSET-030 | Bullet, Pickup & Graze Ring Atlas | Sprite | 256×128 (32×32) | Needed |
| ASSET-031 | Explosion & Bomb Flash VFX | VFX | 256×128 (64×64) | Needed |
| ASSET-032 | Stage 1 Sky & Cloud Parallax Layers | Environment | 512×256 (256×256) | Needed |
| ASSET-033 | Vertical Shmup HUD & Rank Atlas | UI | 256×128 | Needed |

**Total: 8 assets** (5 sprites, 1 VFX sheet, 1 environment parallax sheet, 1 UI atlas).
