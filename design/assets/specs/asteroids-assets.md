# Asset Specs — System: Asteroids

> **Source**: design/gdd/asteroids.md (manual description — no GDD exists yet)
> **Art Bible**: design/art/art-bible.md
> **Generated**: 2026-12-11
> **Status**: 12 assets specced / 12 done / 0 approved / 0 in production

Common UI icon tier (Art Bible §8): 16×16–32×32 px, center anchor {0.5, 0.5}, `.aseprite` source → PNG RGBA8888, naming `assets/source/asteroids/ASSET-NNN-asteroids-ui-<name>.aseprite`, pipeline output `assets/sprites/sources/ui/<snake_case_id>/` and `assets/sprites/generated/ui/<id>.atlas.png`.

---

## ASSET-055 — Asteroids Player Ship

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-055-asteroids-ui-player-ship.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de nave arcade de alto contraste, trazo de tinta sumi-e variable presión, relleno player silhouette `#151515`, borde de tinta nítido 1–2 px, fondo papel negativo, legible al 50 % de escala.

**Art Bible Anchors:**
- §3 Shape Language: player/hero silhouette readable at 50 % scale
- §2 Color System: `player.silhouette` `#151515`, `surface.paper` `#E7DFCB`
- §4.3 UI: crisp pixel silhouettes, 4.5:1 contrast minimum

**Generation Prompt:** sumi-e ink wash pixel art icon, arcade spaceship silhouette, high contrast black ink on aged washi paper #E7DFCB, 1-2px crisp ink outline, variable pressure brush stroke, centered composition, flat graphic lighting, no photorealism, no blur, no lens flare --ar 1:1 --no 3d, gradient, soft airbrush, watermark

**Status:** Done

Source: `assets/source/asteroids/ASSET-055-asteroids-ui-player-ship.aseprite`
Generated: `assets/sprites/generated/ui/asset_055_asteroids_ui_player_ship.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_055_asteroids_ui_player_ship.generated.ts`

---

## ASSET-056 — Asteroids Asteroid

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-056-asteroids-ui-asteroid.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de roca espacial irregular, bordes ásperos de tinta seca, relleno landscape mist `#C9D1D2` o secondary `#5F6466`, trazo de tinta sumi-e, centro-anchado, estilo sumi-e/shan shui.

**Art Bible Anchors:**
- §3 Shape Language: enemies/hazards angular or heavy-armored silhouettes
- §2 Color System: `text.secondary` `#5F6466`, `landscape.mist` `#C9D1D2`
- §7 Accessibility: never rely on hue alone — distinct shape and outline

**Generation Prompt:** sumi-e ink pixel art icon, irregular asteroid rock silhouette, dry-brush ink edges, black ink #151515 on parchment paper #E7DFCB, centered, flat lighting, high contrast, no soft gradients, no photorealism --ar 1:1 --no blur, lens flare, watermark, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-056-asteroids-ui-asteroid.aseprite`
Generated: `assets/sprites/generated/ui/asset_56_asteroids_ui_asteroid.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_56_asteroids_ui_asteroid.generated.ts`

---

## ASSET-057 — Asteroids Shot / Bullet

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-057-asteroids-ui-shot-bullet.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Núcleo geométrico pequeño (diamante/orbe) con brillo interno, trazo vermellón threat glow `#FF3B30`, centro-anchado, estilo proyectil de arcade, mínimo detalle.

**Art Bible Anchors:**
- §3 Shape Language: projectiles simple geometric cores with bright inner core
- §2 Color System: `threat.glow` `#FF3B30`, `player.projectileGlow` `#9CD0FF`
- §5.2 Pixel VFX: 16×16 to 64×64 crisp pixel bursts

**Generation Prompt:** sumi-e pixel art icon, small geometric bullet core diamond shape, bright inner glow #9CD0FF, vermillion rim #FF3B30, centered 16x16, flat lighting, crisp pixels, no blur --ar 1:1 --no soft gradient, photorealism, watermark

**Status:** Done

Source: `assets/source/asteroids/ASSET-057-asteroids-ui-shot-bullet.aseprite`
Generated: `assets/sprites/generated/ui/asset_57_asteroids_ui_shot_bullet.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_57_asteroids_ui_shot_bullet.generated.ts`

---

## ASSET-058 — Asteroids UFO / Enemy

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-058-asteroids-ui-ufo-enemy.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta angular de nave enemiga estilo OVNI, contorno tinta `#151515`, amenaza semántica threat body `#B3261E`, relleno papel, centro-anchado, legible a distancia.

**Art Bible Anchors:**
- §3 Shape Language: enemies angular/spiky silhouettes contrasting against player
- §2 Color System: `threat.body` `#B3261E`, `text.primary` `#151515`
- §7 Accessibility: distinct shape for threat recognition

**Generation Prompt:** sumi-e pixel art icon, angular UFO enemy spaceship silhouette, black ink outline #151515, threat vermillion #B3261E accents, parchment paper background #E7DFCB, centered, flat graphic lighting, high contrast --ar 1:1 --no blur, soft gradient, lens flare, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-058-asteroids-ui-ufo-enemy.aseprite`
Generated: `assets/sprites/generated/ui/asset_58_asteroids_ui_ufo_enemy.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_58_asteroids_ui_ufo_enemy.generated.ts`

---

## ASSET-059 — Asteroids Shield / Power-up

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-059-asteroids-ui-shield-powerup.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Disco sellado hanko (ui.seal `#D7473F`), rotación leve -1° a -8°, fondo papel, borde tinta, estilo sello japonés para badge de poder activo.

**Art Bible Anchors:**
- §4.3 UI: Hanko Seals — vermillion stamp containers `ui.seal`, subtle rotation -1° to -8°
- §2 Color System: `ui.seal` `#D7473F`, `surface.paperLight` `#F1EBDD`
- §7.2 Prohibitions: no rotated or trimmed frames in exported JSON

**Generation Prompt:** sumi-e pixel art icon, vermillion hanko stamp seal disc #D7473F, slight rotation -3 degrees, black ink border #151515, parchment paper #F1EBDD background, centered 24x24, flat lighting, crisp edges --ar 1:1 --no blur, soft gradient, watermark

**Status:** Done

Source: `assets/source/asteroids/ASSET-059-asteroids-ui-shield-powerup.aseprite`
Generated: `assets/sprites/generated/ui/asset_59_asteroids_ui_shield_powerup.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_59_asteroids_ui_shield_powerup.generated.ts`

---

## ASSET-060 — Asteroids Life / Heart

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-060-asteroids-ui-life-heart.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de corazón o vida, trazo de tinta `#151515`, relleno player silhouette, centro-anchado, estilo minimalista sumi-e para contador de vidas.

**Art Bible Anchors:**
- §3 Shape Language: distinct high-contrast silhouette
- §2 Color System: `player.silhouette` `#151515`, `surface.paper` `#E7DFCB`
- §4.3 UI: minimum sprite readability at mobile resolutions

**Generation Prompt:** sumi-e pixel art icon, heart or life silhouette, crisp black ink #151515 on parchment paper #E7DFCB, centered 20x20, flat lighting, high contrast, minimal detail --ar 1:1 --no blur, soft gradient, photorealism, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-060-asteroids-ui-life-heart.aseprite`
Generated: `assets/sprites/generated/ui/asset_60_asteroids_ui_life_heart.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_60_asteroids_ui_life_heart.generated.ts`

---

## ASSET-061 — Asteroids Score / Points

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-061-asteroids-ui-score-points.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Glifo numérico simbólico de puntuación, estilo PixelFont monospace arcade, trazo tinta, alto contraste, centro-anchado, sin texto dinámico horneado.

**Art Bible Anchors:**
- §4.3 UI: Typography — `PixelFont` / monospace for arcade HUDs, never bake dynamic text into sprites
- §2 Color System: `text.primary` `#151515`
- §7.2 Prohibitions: no dynamic text baked into animated entity sprites

**Generation Prompt:** sumi-e pixel art icon, numeric score glyph symbol, PixelFont monospace arcade style, black ink #151515 on parchment #E7DFCB, centered 16x16, flat lighting, crisp pixel edges --ar 1:1 --no blur, soft gradient, watermark, photorealism

**Status:** Done

Source: `assets/source/asteroids/ASSET-061-asteroids-ui-score-points.aseprite`
Generated: `assets/sprites/generated/ui/asset_61_asteroids_ui_score_points.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_61_asteroids_ui_score_points.generated.ts`

---

## ASSET-062 — Asteroids Pause

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-062-asteroids-ui-pause.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Doble barra vertical, trazo de pincel sumi-e, estados default/press, borde tinta, fondo papel, compartido entre productos.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — ink brush stroke borders, explicit `default`, `hover`, `press`, `disabled`, `loading` states
- §2 Color System: `text.primary` `#151515`, `surface.paper` `#E7DFCB`

**Generation Prompt:** sumi-e pixel art icon, pause symbol two vertical bars, ink brush stroke border #151515, parchment paper #E7DFCB background, centered 20x20, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, lens flare, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-062-asteroids-ui-pause.aseprite`
Generated: `assets/sprites/generated/ui/asset_62_asteroids_ui_pause.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_62_asteroids_ui_pause.generated.ts`

---

## ASSET-063 — Asteroids Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-063-asteroids-ui-sound-audio.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Icono de altavoz simbólico, tinta mínima, trazo seco, centro-anchado, legible a 50 %, estilo sumi-e minimalista.

**Art Bible Anchors:**
- §3 Shape Language: simple geometric shapes
- §2 Color System: `text.primary` `#151515`, `surface.paper` `#E7DFCB`

**Generation Prompt:** sumi-e pixel art icon, speaker sound symbol, minimal ink #151515 on parchment #E7DFCB, centered 20x20, dry-brush edges, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, watermark, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-063-asteroids-ui-sound-audio.aseprite`
Generated: `assets/sprites/generated/ui/asset_63_asteroids_ui_sound_audio.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_63_asteroids_ui_sound_audio.generated.ts`

---

## ASSET-064 — Asteroids Restart

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-064-asteroids-ui-restart.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Flecha circular o símbolo de reinicio, trazo de tinta sumi-e, fondo papel, centro-anchado, estilo botón de acción arcade.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — explicit default/press/disabled states
- §3 Shape Language: simple geometric core with crisp outline

**Generation Prompt:** sumi-e pixel art icon, restart circular arrow symbol, black ink brush #151515 on parchment #E7DFCB, centered 24x24, flat graphic lighting, high contrast --ar 1:1 --no blur, soft gradient, lens flare, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-064-asteroids-ui-restart.aseprite`
Generated: `assets/sprites/generated/ui/asset_64_asteroids_ui_restart.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_64_asteroids_ui_restart.generated.ts`

---

## ASSET-065 — Asteroids Hyperspace / Warp

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-065-asteroids-ui-hyperspace-warp.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Anillo concéntrico o espiral de tinta, efecto de desplazamiento, `player.projectile` `#4DA3FF` como núcleo de energía, centro-anchado, estilo movimiento como tinta.

**Art Bible Anchors:**
- §2 Color System: `player.projectile` `#4DA3FF`, `player.trail` `#4DA3FF`
- §4 Shape Language: Motion as Ink — expressive motion, afterimages

**Generation Prompt:** sumi-e pixel art icon, hyperspace warp spiral concentric rings, spirit blue #4DA3FF core, black ink #151515 rings, parchment paper #E7DFCB, centered 24x24, flat lighting, motion as ink style --ar 1:1 --no blur, soft gradient, photorealism, 3d

**Status:** Done

Source: `assets/source/asteroids/ASSET-065-asteroids-ui-hyperspace-warp.aseprite`
Generated: `assets/sprites/generated/ui/asset_65_asteroids_ui_hyperspace_warp.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_65_asteroids_ui_hyperspace_warp.generated.ts`

---

## ASSET-066 — Asteroids Combo Multiplier

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/asteroids/ASSET-066-asteroids-ui-combo-multiplier.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Sello hanko vermellón con número de multiplicador, rotación -1° a -8°, `ui.seal` `#D7473F`, fondo papel, estilo sello de capítulo/badge.

**Art Bible Anchors:**
- §4.3 UI: Hanko Seals — vermillion stamp containers `ui.seal`, rotation -1° to -8°
- §2 Color System: `ui.seal` `#D7473F`, `reward.primary` `#E3A92F` for multiplier number

**Generation Prompt:** sumi-e pixel art icon, vermillion hanko seal #D7473F with combo multiplier number, slight rotation -5 degrees, black ink border #151515, parchment #F1EBDD, centered 24x24, flat lighting --ar 1:1 --no blur, soft gradient, watermark

**Status:** Done

Source: `assets/source/asteroids/ASSET-066-asteroids-ui-combo-multiplier.aseprite`
Generated: `assets/sprites/generated/ui/asset_66_asteroids_ui_combo_multiplier.atlas.png`
Manifest: `src/games/shared/sprites/generated/asset_66_asteroids_ui_combo_multiplier.generated.ts`

---

