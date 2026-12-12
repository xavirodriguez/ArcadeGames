# Asset Specs — System: Platformer

> **Source**: design/gdd/platformer.md (manual description — no GDD exists yet)
> **Art Bible**: design/art/art-bible.md
> **Generated**: 2026-12-11
> **Status**: 12 assets specced / 0 approved / 0 in production / 0 done

Common UI icon tier (Art Bible §8): 16×16–32×32 px, center anchor {0.5, 0.5}, `.aseprite` source → PNG RGBA8888, naming `assets/source/platformer/ASSET-NNN-platformer-ui-<name>.aseprite`, pipeline output `assets/sprites/sources/ui/<snake_case_id>/` and `assets/sprites/generated/ui/<id>.atlas.png`.

---

## ASSET-067 — Platformer Player / Hero

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-067-platformer-ui-player-hero.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de héroe de plataforma, stance fuerte y flowing cloth/blade, trazo tinta `#151515`, centro-anchado, estilo sumi-e action character.

**Art Bible Anchors:**
- §3 Shape Language: strong stance + flowing cloth/blade silhouette for action characters
- §4.1 Characters: grounded entities bottom-center anchor `{x: 0.5, y: 1}`
- §2 Color System: `player.silhouette` `#151515`

**Generation Prompt:** sumi-e pixel art icon, platformer hero silhouette, strong stance flowing cloth blade, black ink #151515 on parchment #E7DFCB, centered 24x24, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---

## ASSET-068 — Platformer Enemy

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-068-platformer-ui-enemy.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta angular/enemigo con espinas o armadura, amenaza semántica threat body `#B3261E`, contorno tinta, estilo enemigo de acción.

**Art Bible Anchors:**
- §3 Shape Language: enemies angular, spiky, or heavy-armored silhouettes
- §2 Color System: `threat.body` `#B3261E`, `threat.shadow` `#A8281F`
- §7 Accessibility: pair threat colors with distinct shapes

**Generation Prompt:** sumi-e pixel art icon, angular spiky enemy silhouette, threat vermillion #B3261E, black ink outline #151515, parchment paper #E7DFCB, centered 24x24, flat lighting --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-069 — Platformer Coin / Reward

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-069-platformer-ui-coin-reward.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Disco o talismán de recompensa, `reward.primary` `#E3A92F`, brillo suave, centro-anchado, estilo coleccionable arcade.

**Art Bible Anchors:**
- §2 Color System: `reward.primary` `#E3A92F` for pickups, talismans, checkpoints
- §3.2 Lighting: glow effects sparse and strictly functional

**Generation Prompt:** sumi-e pixel art icon, coin or talisman reward disc, reward gold #E3A92F, soft inner glow, black ink border #151515, parchment #E7DFCB, centered 16x16 --ar 1:1 --no blur, soft gradient airbrush, lens flare

**Status:** Needed

---

## ASSET-070 — Platformer Heart / Life

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-070-platformer-ui-heart-life.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de corazón/vida, trazo tinta `#151515`, relleno player silhouette, estilo minimalista sumi-e para contador de vidas.

**Art Bible Anchors:**
- §3 Shape Language: distinct high-contrast silhouette
- §2 Color System: `player.silhouette` `#151515`

**Generation Prompt:** sumi-e pixel art icon, heart life silhouette, crisp black ink #151515 on parchment #E7DFCB, centered 20x20, flat lighting, high contrast --ar 1:1 --no blur, soft gradient, photorealism

**Status:** Needed

---

## ASSET-071 — Platformer Checkpoint

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-071-platformer-ui-checkpoint.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Marcador de punto de control, sello hanko, rotación leve -1° a -8°, `ui.seal` `#D7473F`, fondo papel, estilo sello de progreso.

**Art Bible Anchors:**
- §4.3 UI: Hanko Seals — vermillion stamp containers `ui.seal`
- §2 Color System: `ui.seal` `#D7473F`

**Generation Prompt:** sumi-e pixel art icon, checkpoint hanko seal #D7473F, slight rotation -3 degrees, black ink border #151515, parchment #F1EBDD, centered 20x20 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-072 — Platformer Key / Door

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-072-platformer-ui-key-door.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Llave simbólica o puerta, trazo de tinta sumi-e, fondo papel, centro-anchado, estilo objeto interactivo de entorno.

**Art Bible Anchors:**
- §3 Shape Language: simple geometric cores
- §2 Color System: `text.primary` `#151515`, `surface.paper` `#E7DFCB`

**Generation Prompt:** sumi-e pixel art icon, key or door symbol, black ink #151515 on parchment #E7DFCB, centered 20x20, flat lighting, crisp edges --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---

## ASSET-073 — Platformer Spike / Hazard

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 16×16 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-073-platformer-ui-spike-hazard.aseprite` |
| Texture Res | 16 px — Art Bible §8 Tier 1 |

**Visual Description:** Pico o peligro angular, amenaza semántica, trazo tinta seco, estilo hazard de plataforma.

**Art Bible Anchors:**
- §3 Shape Language: enemies/hazards angular or spiky silhouettes
- §2 Color System: `threat.body` `#B3261E`
- §7 Accessibility: distinct shape for hazard recognition

**Generation Prompt:** sumi-e pixel art icon, spike hazard symbol, angular spiky shape, threat vermillion #B3261E, black ink #151515, parchment #E7DFCB, centered 16x16 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-074 — Platformer Pause

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-074-platformer-ui-pause.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Doble barra vertical, trazo de pincel sumi-e, estados default/press, borde tinta, fondo papel, compartido con Asteroids y Racing.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — explicit default/press/disabled states
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, pause two vertical bars, ink brush stroke #151515, parchment #E7DFCB, centered 20x20, flat lighting --ar 1:1 --no blur, soft gradient, lens flare

**Status:** Needed

---

## ASSET-075 — Platformer Sound / Audio

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 20×20 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-075-platformer-ui-sound-audio.aseprite` |
| Texture Res | 20 px — Art Bible §8 Tier 1 |

**Visual Description:** Icono de altavoz simbólico, tinta mínima, trazo seco, centro-anchado, compartido entre productos.

**Art Bible Anchors:**
- §3 Shape Language: simple geometric shapes
- §2 Color System: `text.primary` `#151515`

**Generation Prompt:** sumi-e pixel art icon, speaker sound symbol, minimal ink #151515 on parchment #E7DFCB, centered 20x20 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-076 — Platformer Restart

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-076-platformer-ui-restart.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Flecha circular de reinicio, trazo de tinta sumi-e, fondo papel, centro-anchado, compartido entre productos.

**Art Bible Anchors:**
- §4.3 UI: Buttons/Panels — explicit states
- §3 Shape Language: simple geometric core with crisp outline

**Generation Prompt:** sumi-e pixel art icon, restart circular arrow, black ink #151515 on parchment #E7DFCB, centered 24x24, flat lighting --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---

## ASSET-077 — Platformer Level Complete

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-077-platformer-ui-level-complete.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Bandera o fin de nivel, `reward.primary` `#E3A92F`, sello hanko, estilo celebración de progreso.

**Art Bible Anchors:**
- §2 Color System: `reward.primary` `#E3A92F`
- §4.3 UI: Hanko Seals — vermillion stamp containers

**Generation Prompt:** sumi-e pixel art icon, level complete flag, reward gold #E3A92F, hanko seal style, black ink border #151515, parchment #E7DFCB, centered 24x24 --ar 1:1 --no blur, soft gradient, watermark

**Status:** Needed

---

## ASSET-078 — Platformer Wall Jump

| Field | Value |
|-------|-------|
| Category | UI (Icon) |
| Dimensions | 24×24 px |
| Format | `.aseprite` source → PNG RGBA8888 |
| Naming | `assets/source/platformer/ASSET-078-platformer-ui-wall-jump.aseprite` |
| Texture Res | 24 px — Art Bible §8 Tier 1 |

**Visual Description:** Silueta de salto en pared, `movement as ink`, afterimage trazo seco, estilo movimiento expresivo de plataformas, centro-anchado.

**Art Bible Anchors:**
- §4 Shape Language: Motion as Ink — afterimages, ink trails
- §2 Color System: `player.trail` `#4DA3FF`

**Generation Prompt:** sumi-e pixel art icon, wall jump silhouette, ink trail afterimage, spirit blue #4DA3FF, black ink #151515, parchment #E7DFCB, centered 24x24, flat lighting --ar 1:1 --no blur, soft gradient, 3d

**Status:** Needed

---
