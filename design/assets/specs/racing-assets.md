# Asset Specs — System: Racing

> **Source**: design/gdd/racing.md (manual description — no GDD exists yet)
> **Art Bible**: design/art/art-bible.md
> **Generated**: 2026-12-11
> **Status**: 12 assets specced / 0 approved / 0 in production / 0 done

Common UI icon tier (Art Bible §8): 16×16–32×32 px, center anchor {0.5, 0.5}, `.aseprite` source → PNG RGBA8888, naming `assets/source/racing/ASSET-NNN-racing-ui-<name>.aseprite`, pipeline output `assets/sprites/sources/ui/<snake_case_id>/` and `assets/sprites/generated/ui/<id>.atlas.png`.

---

## ASSET-079 — Racing Player Car

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-079-racing-ui-player-car.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de vehículo de carreras, aerodinámico, trazo tinta `#151515`, centro-anchado, estilo arcade de carreras.

**Art Bible Anchors:**
- §3 Shape Language: player/hero rounded/aerodynamic silhouettes for arcade flight
- §2 Color System: `player.silhouette` `#151515`

**Generation Prompt:** sumi-e pixel art icon, racing car silhouette, aerodynamic arcade vehicle, black ink #151515 on parchment #E7DFCB, centered 24x24, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---

## ASSET-080 — Racing Checkpoint / Lap

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-080-racing-ui-checkpoint-lap.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Marcador de vuelta, sello hanko, rotación leve -1° a -8°, `ui.seal` `#D7473F`, fondo papel.

**Art Bible Anchors:**
- §4.3 UI: Hanko Seals — vermillion stamp containers `ui.seal`, rotation -1° to -8°
- §2 Color System: `ui.seal` `#D7473F`

**Generation Prompt:** sumi-e pixel art icon, lap checkpoint hanko seal #D7473F, slight rotation -3 degrees, black ink border #151515, parchment #F1EBDD, centered 20x20 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-081 — Racing Speed / Speedometer

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-081-racing-ui-speed-speedometer.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Glifo de velocidad o velocímetro, trazo tinta, alto contraste, legible al 50 %, PixelFont arcade.

**Art Bible Anchors:**
- §4.3 UI: Typography — `PixelFont` / monospace for arcade HUDs
- §2 Color System: `text.primary` `#151515`
- §7 Accessibility: 4.5:1 contrast minimum

**Generation Prompt:** sumi-e pixel art icon, speed speedometer symbol, PixelFont arcade style, black ink #151515 on parchment #E7DFCB, centered 20x20, flat lighting, crisp edges --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-082 — Racing Nitro / Boost

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-082-racing-ui-nitro-boost.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Símbolo de impulso, `player.projectile` `#4DA3FF`, brillo de proyéctil, centro-anchado, estilo energía de impulso.

**Art Bible Anchors:**
- §2 Color System: `player.projectile` `#4DA3FF`
- §3 Shape Language: projectiles simple geometric cores with bright inner core

**Generation Prompt:** sumi-e pixel art icon, nitro boost symbol, spirit blue #4DA3FF projectile core, black ink outline #151515, parchment #E7DFCB, centered 20x20, flat lighting --ar 1:1 --no blur, soft gradient, lens flare, 3d

**Status:** Needed

---

## ASSET-083 — Racing Position / Rank

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-083-racing-ui-position-rank.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Número de posición (1º, 2º), PixelFont arcade, alto contraste, centro-anchado, sin texto dinámico horneado.

**Art Bible Anchors:**
- §4.3 UI: Typography — never bake dynamic text into sprites
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, position rank number symbol, PixelFont arcade monospace, black ink #151515 on parchment #E7DFCB, centered 16x16, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-084 — Racing Finish Line

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-084-racing-ui-finish-line.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Bandera de meta, `reward.primary` `#E3A92F`, sello hanko, estilo celebración de meta.

**Art Bible Anchors:**
- §2 Color System: `reward.primary` `#E3A92F`
- §4.3 UI: Hanko Seals — vermillion stamp containers

**Generation Prompt:** sumi-e pixel art icon, finish line flag, reward gold #E3A92F, hanko seal style, black ink border #151515, parchment #E7DFCB, centered 24x24 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-085 — Racing Oil Slick / Hazard

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-085-racing-ui-oil-slick-hazard.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Mancha de aceite o peligro, amenaza semántica, tinta seca, estilo hazard de carreras, centro-anchado.

**Art Bible Anchors:**
- §3 Shape Language: hazards angular or heavy-armored silhouettes
- §2 Color System: `threat.body` `#B3261E`
- §7 Accessibility: distinct shape for hazard recognition

**Generation Prompt:** sumi-e pixel art icon, oil slick hazard symbol, dry-brush ink texture, threat vermillion #B3261E, black ink #151515, parchment #E7DFCB, centered 16x16 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-086 — Racing Power-up / Item

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-086-racing-ui-powerup-item.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Disco de poder, `reward.primary` `#E3A92F`, brillo suave, centro-anchado, estilo objeto coleccionable de carreras.

**Art Bible Anchors:**
- §2 Color System: `reward.primary` `#E3A92F` for pickups, talismans, checkpoints
- §3.2 Lighting: glow effects sparse and strictly functional

**Generation Prompt:** sumi-e pixel art icon, power-up item disc, reward gold #E3A92F, soft inner glow, black ink border #151515, parchment #E7DFCB, centered 20x20 --ar 1:1 --no blur, soft gradient airbrush, lens flare

**Status:** Needed

---

## ASSET-087 — Racing Pause

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-087-racing-ui-pause.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Doble barra vertical, trazo de pincel sumi-e, estados default/press, borde tinta, fondo papel, compartido con Asteroids y Platformer.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — explicit default/press/disabled states
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, pause two vertical bars, ink brush stroke #151515, parchment #E7DFCB, centered 20x20, flat lighting --ar 1:1 --no blur, soft gradient, lens flare

**Status:** Needed

---

## ASSET-088 — Racing Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-088-racing-ui-sound-audio.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Icono de altavoz simbólico, tinta mínima, trazo seco, centro-anchado, compartido entre productos.

**Art Bible Anchors:**
- §3 Shape Language: simple geometric shapes
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, speaker sound symbol, minimal ink #151515 on parchment #E7DFCB, centered 20x20 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-089 — Racing Restart

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-089-racing-ui-restart.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Flecha circular de reinicio, trazo de tinta sumi-e, fondo papel, centro-anchado, compartido entre productos.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — explicit states
- §3 Shape Language: simple geometric core with crisp outline

**Generation Prompt:** sumi-e pixel art icon, restart circular arrow, black ink #151515 on parchment #E7DFCB, centered 24x24, flat lighting --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---

## ASSET-090 — Racing Lap Counter / Timer

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/racing/ASSET-090-racing-ui-lap-counter-timer.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Contador de vueltas/temporizador, PixelFont mono, alto contraste, centro-anchado, sin texto dinámico horneado.

**Art Bible Anchors:**
- §4.3 UI: Typography — `MonoFont` for debug, never bake dynamic text into sprites
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, lap counter timer symbol, PixelFont monospace arcade style, black ink #151515 on parchment #E7DFCB, centered 16x16, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---
