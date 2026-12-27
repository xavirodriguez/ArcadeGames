# Art Bible — ArcadeKernel

> **Status:** APPROVED — Canonical v1.0.0
> **Version:** 1.0.0
> **Last Updated:** 2026-12-08
> **Owner:** art-director
> **Canonical Sources:** `docs/sumi-e/ART_BIBLE.md`, `docs/sumi-e/SEMANTIC_TOKENS.md`

---

## 1. Visual Identity Statement

### 1.1 Core Aesthetic
- **Primary Style:** Sumi-e (墨絵) / Shan Shui ink-wash painting hybrid with crisp arcade pixel art.
- **Mood:** High-contrast silhouettes on breathable negative space, expressive ink strokes, and strictly semantic color signals so gameplay clarity always dominates.
- **Inspiration:** Traditional Japanese ink painting (Sumi-e, Ukiyo-e, Shan Shui) + 80s arcade cabinets + modern indie polish.

### 1.2 Style Pillars
| Pillar | Description | Application |
|---|---|---|
| **墨 (Sumi)** | Ink brush strokes — variable pressure, dry-brush edges, splatter accents | Backgrounds, silhouettes, UI frames, VFX |
| **余白 (Ma)** | Intentional negative space separating planes of depth | Screen framing, HUD clarity, menus |
| **素 (Raw Pixel Precision)** | Crisp pixel silhouettes, controlled palettes, deterministic animation | Sprites, tilesets, icons, projectiles |
| **動 (Motion as Ink)** | Expressive motion — afterimages, ink trails, brush-stroke particles | Juice, hit-stop, dashes, transitions |

---

## 2. Color System

### 2.1 Semantic Token Palette (Canonical: `src/theme/sumi-e/SumiESemanticTokens.ts`)

Color communicates gameplay meaning before decoration. Never invent unvalidated ad-hoc hex colors in game code or sprite sheets when a semantic token or game override applies.

| Semantic Group | Role | Hex | Intended Use |
|---|---|---|---|
| `surface` | `paper` | `#E7DFCB` | Aged washi background / parchment base |
| `surface` | `paperLight` | `#F1EBDD` | Clean high-negative-space paper panels |
| `text` | `primary` | `#151515` | Primary ink contours, silhouettes, readable text |
| `text` | `secondary` | `#5F6466` | Secondary ink washes, rocks, distant structures |
| `threat` | `body` | `#B3261E` | Hostile enemy pigment and banners |
| `threat` | `shadow` | `#A8281F` | Threat shading and seal depth |
| `threat` | `glow` | `#FF3B30` | Hostile projectiles, critical glints, boss telegraphs |
| `player` | `silhouette` | `#151515` | Crisp player core silhouette |
| `player` | `trail` | `#4DA3FF` | Player movement trails and dash ribbons |
| `player` | `projectile` | `#4DA3FF` | Player attacks and shots |
| `player` | `projectileGlow` | `#9CD0FF` | Player projectile core highlights |
| `player` | `shield` | `#4DA3FF` | Defensive aura / safe-zone highlights |
| `reward` | `primary` | `#E3A92F` | Pickups, talismans, checkpoints, extend cues |
| `landscape` | `mist` | `#C9D1D2` | Layered mist separating foreground from background |
| `landscape` | `mountain` | `#8FA3B3` | Distant Shan Shui mountain washes |
| `landscape` | `water` | `#2E86B0` | Safe water bands and nautical washes |
| `landscape` | `sand` | `#E2D1A5` | Shorelines and warm ground accents |
| `landscape` | `safeGround` | `#7FA38A` | Walkable safe platforms |
| `landscape` | `foliage` | `#4A5A52` | Pine and environmental accents |
| `ui` | `frame` | `#B9A272` | Ornamental scroll borders |
| `ui` | `seal` | `#D7473F` | Hanko stamp seals and decorative red discs |

**Proportion Rule:** ~80–85% of the frame remains paper, ink, and muted landscape washes; saturated semantic colors are reserved for player, threats, projectiles, and rewards.

### 2.2 Per-Game Palette Overrides (`design/games/<game>-art-overrides.md`)
Each game may extend the semantic palette while preserving role contrast:
- **Flappy Bird:** Neon-cosmic arcade override (`#00D9FF` player/cyan lifeline, scenario-tinted nebulae) documented in `design/games/flappybird-art-overrides.md`.
- **Hit & Run:** Sumi-e ink + vermillion (`#E34234` / `#B3261E`) and spirit indigo/blue combat accents (`docs/hitandrun/sumi-e/ART_DIRECTION_BRIEF.md` takes precedence for Hit & Run specifics).
- **Vertical Shmup:** `SHMUP_SUMI_E_THEME` derived directly from `SumiESemanticTokens.ts` (player spirit blue, enemy threat red/glow, high-contrast bullet readability).
- **Asteroids:** Monochrome ink + vermillion thrust.
- **Outrun:** Synthwave gradient overlays over dark ink base.
- **EchoRunner:** Sumi-e mountain/forest landscapes with seasonal accents.

---

## 3. Shape Language, Lighting & Atmosphere

### 3.1 Shape Language
- **Player / Hero:** Distinct, high-contrast silhouette readable at 50% scale (rounded/aerodynamic silhouettes for arcade flight; strong stance + flowing cloth/blade silhouette for action characters).
- **Enemies / Hazards:** Angular, spiky, or heavy-armored silhouettes contrasting cleanly against the player shape.
- **Projectiles:** Simple geometric cores (diamonds, orbs, needles) with bright inner core (`projectileGlow` or `#FFFFFF`) and saturated rim (`threat.glow` or `player.projectile`).
- **Environment:** Layered horizontal/parallax bands with soft mist separation so interactive actors never blend into background noise.

### 3.2 Lighting & Contrast
- Flat graphic lighting with 2–3 value steps per sprite (base, shadow, highlight) plus a crisp 1–2px ink outline (`#151515` or `#0D0D0D`).
- Text and UI labels must maintain at least `4.5:1` contrast (high-contrast mode `>= 7:1`).
- Glow effects are sparse and strictly functional (projectiles, graze rings, weak points, active hazards).

---

## 4. Character, Environment & UI Visual Direction

### 4.1 Characters & Enemies
- Grounded entities use **bottom-center** anchor (`{ x: 0.5, y: 1 }`) so feet align cleanly on walkable floors in both Canvas2D and Skia.
- Flying/rotating entities and projectiles use **center** anchor (`{ x: 0.5, y: 0.5 }`).
- Minimum sprite readability at mobile portrait/landscape resolutions without sub-pixel shimmer.

### 4.2 Environment & Parallax
- Tileable horizontally/vertically as required by scrolling games (`flappybird`, `vertical-shmup`, `echorunner`).
- Background layers remain lower contrast than gameplay actors; no fake text or garbled glyphs inside background textures.

### 4.3 UI & Typography
- **Components:**
  - **Buttons / Panels:** Ink brush stroke borders, paper/surface fill, explicit `default`, `hover`, `press`, `disabled`, `loading` states.
  - **Hanko Seals:** Vermillion stamp containers (`ui.seal`, subtle rotation `-1°` to `-8°`) for badges, chapter headers, or lives.
- **Typography:** Code-rendered (`PixelFont` / monospace for arcade HUDs, `BrushFont` / serif for titles, `MonoFont` for debug). Never bake dynamic UI numbers into sprite sheets.

---

## 5. VFX & Animation Standards

### 5.1 Frame Rate & Determinism
- **Simulation / Gameplay Rate:** 60 FPS fixed timestep (`1/60s`).
- **Animation Timing:** Uniform positive `frameDuration` (ms in Aseprite/LibreSprite, normalized to seconds in `SpriteAnimationDefinition`) per clip; variable per-frame durations within a single clip are rejected by `AsepriteJsonParser.ts`.
- **Determinism:** Gameplay VFX events (`hit`, `sfx`, `vfx`) use zero-based playback indices in `events.json`; visual-only randomness uses `world.renderRandom`, never `world.gameplayRandom`.

### 5.2 Animation Tag Naming
Normalized to lowercase `snake_case` by `AsepriteJsonParser.ts`:
- Standard clips: `idle`, `move`/`walk`, `attack`/`strike`, `dash`, `parry`, `hit`/`hurt`, `death`, `spawn`, `fly`, `flap`.
- Directional/loop variants when needed: `<anim>_<direction>` (e.g. `idle_down`, `attack_right`).
- Supported directions: `forward`, `reverse`, `pingpong`. Finite tag `repeat` counts are disallowed.

---

## 6. VFX Guidelines
- **Ink Brush VFX:** Organic brush arcs and splatter bursts (6–16 frames), ink-to-fade alpha falloff.
- **Pixel VFX:** 16×16 to 64×64 crisp pixel bursts (sparks, muzzle flash, graze ring, explosions).
- **Shader VFX (Skia Only):** Deterministic SDF/chromatic/bloom shaders under `packages/renderer-skia/src/shaders/` (never time-dependent non-deterministic noise).

---

## 7. Accessibility & Style Prohibitions

### 7.1 Accessibility
- Never rely on hue alone: pair threat/player/reward colors with distinct shapes, outlines, or icons.
- Respect `prefers-reduced-motion` (static/minimal VFX fallbacks, disabled screen shake).
- Support high-contrast mode (`ink-900` / `paper-900`, >= 7:1 contrast).

### 7.2 Style Prohibitions
- **No** photorealism, 3D pre-renders, blurry soft airbrush gradients, lens flares, or watermarks.
- **No** rotated or trimmed frames in exported Aseprite/LibreSprite JSON (`rotated: false`, `trimmed: false` required by `SpritePipeline.ts`).
- **No** dynamic text baked into animated entity sprites.

---

## 8. Asset Standards & Pipeline

### 8.1 Technical Constraints (Tiered Budgets)
| Asset Tier | Max Frame Dimensions | Anchor | Format |
|---|---|---|---|
| **Small / Projectile / Icon** | 16×16 to 32×32 px | Center `{0.5, 0.5}` | `.aseprite` + PNG RGBA8888 |
| **Standard Actor / Prop** | 32×32 to 64×64 px (chars up to 64×96) | Bottom-center `{0.5, 1}` (grounded) / Center (aerial) | `.aseprite` + PNG RGBA8888 |
| **Mid-Boss / Large Prop** | 128×128 px | Bottom-center `{0.5, 1}` or Center `{0.5, 0.5}` | `.aseprite` + PNG RGBA8888 |
| **Boss / Large Setpiece** | 256×256 px | Bottom-center `{0.5, 1}` or Center `{0.5, 0.5}` | `.aseprite` + PNG RGBA8888 |
| **Atlas Sheet Max** | 2048×2048 px | — | Single PNG texture bind |

*(Per-game overrides such as Flappy Bird's `800×120` scrolling ground or `60×256` pipe columns are documented in `design/games/<game>-art-overrides.md`.)*

### 8.2 Naming & Directory Convention
- Source `.aseprite` working files: `assets/source/<game>/ASSET-NNN-<game>-<category>-<name>.aseprite` (or `<game>-<category>-<name>.aseprite`).
- Pipeline build sources (`scripts/sprites/SpritePipeline.ts`):
  `assets/sprites/sources/<category>/<snake_case_id>/` containing `config.json` + (`sheet.png` + `sheet.json` for `sourceMode: "frames"`, or `image.png` for `sourceMode: "full-image"`).
- Generated runtime outputs (committed together with sources):
  - `assets/sprites/generated/<category>/<id>.atlas.png`
  - `src/games/shared/sprites/generated/<id>.generated.ts`
  - `src/games/shared/sprites/generated/index.generated.ts`

### 8.3 Commands (LibreSprite 1.3 + Pipeline)
```bash
# Export .aseprite -> sheet.png + sheet.json (LibreSprite 1.3 CLI bridge)
pnpm run sprites:export -- export \
  --in assets/source/<game>/<file>.aseprite \
  --sheet assets/sprites/sources/<category>/<id>/sheet.png \
  --data assets/sprites/sources/<category>/<id>/sheet.json \
  --format json-array

# Build atlases & typed TypeScript manifests
pnpm run sprites:build

# Validate runtime catalog, generated artifacts & ESLint
pnpm run sprites:validate
pnpm run sprites:ci
```

---

## 9. Review & Approval Gates

| Gate | Criteria | Approver |
|---|---|---|
| **AD-ART-BIBLE (v1.0.0)** | All sections 1–8 complete, semantic palette & tiers locked | art-director + creative-director |
| **Per-Game Overrides** | Matches Art Bible, technical constraints met | art-director + gameplay-programmer |
| **Asset Specs** | Anchored to Art Bible §2/§3/§8 and GDD Visual/Audio requirements | art-director + technical-artist |
| **Asset Batch** | `pnpm run sprites:ci` and `sprites:validate` pass with Canvas/Skia parity | technical-artist |

**AD-ART-BIBLE Sign-off:** Approved v1.0.0 (2026-12-08) — ready for `/asset-spec` and `/art-generate`.
