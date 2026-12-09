# Flappy Bird — Art Overrides

> **Status:** DRAFT — derived from codebase analysis (2026-12-07)
> **Owner:** game-designer (pending art-director sign-off)
> **Art Bible source:** `design/art/art-bible.md` (global, APPROVED v1.0.0)
> **Game:** Flappy Bird (`src/games/flappybird/`)

---

## 1. Visual Identity Anchor (Flappy Bird)

> **One-line rule:** *"A neon-arcade bird threading through glowing pipes in a cosmic void — readable silhouettes against deep space, with cyan as the player's lifeline."*

Flappy Bird inherits the global art bible's **Sumi-e + pixel art** hybrid (墨/余白/素/動) but applies a **neon-cosmic** palette extension: the bird is a bright cyan silhouette, pipes are warm alien structures, and the background is a deep-space nebula with scenario-tinted megastructures. The aesthetic leans toward **arcade cabinet glow** rather than ink wash — high contrast, saturated accents on dark backgrounds.

---

## 2. Palette Extensions

### 2.1 Core Game Colors (from `src/theme/colors.ts` + code)

| Token | Hex | Role | Usage in-game |
|-------|-----|------|---------------|
| `flappy-bird` | Theme accent | Bird tint | `resolveThemeColorStrict(world, "bird", "player")` |
| `pipe` | Theme enemy | Pipe tint | `resolveThemeColorStrict(world, "pipe", "enemy")` |
| `ground` | Theme surface | Ground tint | `resolveThemeColorStrict(world, "ground")` |
| `cyan` | `#00D9FF` | Player glow / flap trail | Bird outline, glide particles, near-miss sparks |
| `white` | `#FFFFFF` | Highlight | Spark particles (40% chance), UI text |
| `success` | `#67F7A7` | Near-miss reward | Points popup (implicit via score) |
| `danger` | `#FF315B` | Game over | Death flash, hit SFX visual |

### 2.2 Scenario Palettes (from `FlappyBirdBackgroundData.ts`)

Each scenario overrides the nebula palette and banner colors:

| Scenario | Nebulae colors | Banner text | Primary glow | Megastructure index |
|----------|---------------|-------------|--------------|---------------------|
| **Open Space** | violet-dark `#4A0082`, slate `#334155`, purple `#A855F7` | cyan `#00D9FF` | cyan `#00D9FF` | 0 |
| **Asteroid Belt** | orange-dark `#FF4500`, surface `#161622`, amber `#F59E0B` | neutral `#E8E8E8` | slate `#334155` | 1 |
| **Solar Storm** | orange-dark `#FF4500`, red-hot `#FF2200`, orange `#F97316` | yellow `#FBBF24` | red `#EF4444` | 2 |
| **Warp Corridor** | blue `#3B82F6`, blue-light `#60A5FA`, background-dark `#06100F` | cyan `#00D9FF` | cyan `#00D9FF` | 3 |

### 2.3 VFX Colors (hardcoded in code)

| Effect | Colors | Source |
|--------|--------|--------|
| Spawn burst | `#D3D9E2`, `#00F3FF` | `FlappyBirdGame.ts` bird blueprint |
| Pipe clearance sparks | `#00F3FF` (60%), `#FFFFFF` (40%) | `pipe:passed` event handler |
| Glide trail | `#00F3FF`, `#AADDFF` | `FlappyBirdGlideSystem.ts` |
| Near-miss particles | Dynamic (cyan range) | `FlappyBirdCollisionSystem.ts` |

### 2.4 Semantic Color Vocabulary

Following the global art bible §2.1 semantic tokens:
- **Cyan (`#00D9FF`)** = player, safety, glide energy, combo
- **Amber/Orange** = asteroid belt, warning, heat
- **Red-hot** = solar storm, danger, damage
- **Blue** = warp corridor, speed, teleport
- **Neutral gray** = asteroids, debris, muted UI

---

## 3. Unique Constraints

| Constraint | Value | Rationale |
|------------|-------|-----------|
| **Max sprite size** | 64×64 px (bird), 60×worldHeight (pipe) | Mobile GPU; pipe is full-height column |
| **Color depth** | 8-bit indexed (256 colors) | Palette swapping per scenario |
| **Animation fps** | 60 FPS (1 frame = 1 tick) | Deterministic rollback |
| **Dithering** | Bayer 4×4 ordered | Consistent with global art bible |
| **Bleed padding** | 2px transparent | Atlas packing |
| **Pivot** | Center (bird), center-bottom (pipe segments) | Rotation + scaling juice |
| **Shape language** | Rounded bird (circle), angular pipes (rectangles), flat ground | Readable at mobile scale |

---

## 4. Shape Language (Flappy Bird specific)

- **Bird**: Circular silhouette (radius 15 render, 11.05 collision). Single dominant shape — no limbs, no detail. Expressive via **rotation** (tilts on flap, dives on fall) and **squash/stretch** (juice). Color is the only identity marker.
- **Pipes**: Rectangular columns with 2px gap between top/bottom. Three visual variants:
  - `standard`: clean metallic surface
  - `damaged`: cracks, dents, rust spots
  - `rusted`: heavy oxidation, pitted surface
- **Ground**: Flat horizontal band with hazard stripes (flickering, per `calculateGroundHazardFlicker`).
- **Background**: Deep-space nebulae (3 per scenario) + megastructures (8 variants, cyclic). Parallax implied by nebula positions.

---

## 5. VFX & Particle Style

| Effect | Visual | Duration | Deterministic |
|--------|--------|----------|---------------|
| **Flap** | Squash 1.2×0.8, 50ms; air gust particles (3 count, cyan/white) | 50ms | Yes (render random) |
| **Glide trail** | 1 particle every ~4 frames, cyan→blue, 0.2-0.45s life | Continuous | Yes |
| **Near-miss sparks** | 3-12 particles (scales with closeness), cyan/white, 0.3-0.6s | 0.3-0.6s | Yes |
| **Pipe clearance** | 6-9 sparks, cyan/white, 0.3-0.6s | 0.3-0.6s | Yes (render random) |
| **Death** | Squash to 0.5× then 0, hit flash 8 frames, shake | 300ms | Yes |
| **Announcement** | Floating text, scenario name, 30-tick fade | 30 ticks (0.5s) | Yes |
| **Scenario transition** | Overlay flicker (sin-based), 30 ticks | 30 ticks (0.5s) | Yes |

---

## 6. Animation Requirements

| Entity | Required animations | Frames | Notes |
|--------|---------------------|--------|-------|
| **Bird** | idle, flap, glide, death | 1-4 | Rotation is primary motion; squash/stretch via juice |
| **Pipe** | static, oscillate, laser-pulse | 1-4 | Oscillation is transform-based, not frame-based |
| **Ground** | hazard-flicker | 1 | Procedural (sin-based) |
| **VFX** | spawn, loop, fade | 2-8 | Frame-perfect, deterministic |

---

## 7. Asset List (for `/asset-spec`)

### Sprites

| ID | Name | Category | Dimensions | Format | Notes |
|----|------|----------|------------|--------|-------|
| ASSET-001 | `flappybird-sprite-bird` | Sprite | 32×32 | .aseprite | Single frame base; rotation via transform |
| ASSET-002 | `flappybird-sprite-pipe-standard` | Sprite | 60×256 (tileable) | .aseprite | Top + bottom variants in one file |
| ASSET-003 | `flappybird-sprite-pipe-damaged` | Sprite | 60×256 (tileable) | .aseprite | Cracks, dents |
| ASSET-004 | `flappybird-sprite-pipe-rusted` | Sprite | 60×256 (tileable) | .aseprite | Heavy oxidation |
| ASSET-005 | `flappybird-sprite-ground` | Sprite | worldWidth×(worldHeight-GROUND_Y) | .aseprite | Hazard stripes, tileable horizontally |

### VFX

| ID | Name | Category | Dimensions | Format | Notes |
|----|------|----------|------------|--------|-------|
| ASSET-006 | `flappybird-vfx-flap-burst` | VFX | 32×32 | .aseprite | 3-4 frames, cyan/white sparks |
| ASSET-007 | `flappybird-vfx-glide-trail` | VFX | 16×16 | .aseprite | 2 frames, fading cyan |
| ASSET-008 | `flappybird-vfx-near-miss-sparks` | VFX | 32×32 | .aseprite | 4-6 frames, intensity scales with closeness |
| ASSET-009 | `flappybird-vfx-pipe-clearance` | VFX | 32×32 | .aseprite | 6-9 sparks, cyan/white |
| ASSET-010 | `flappybird-vfx-death` | VFX | 32×32 | .aseprite | 4-6 frames, red flash + dissolve |

### UI

| ID | Name | Category | Dimensions | Format | Notes |
|----|------|----------|------------|--------|-------|
| ASSET-011 | `flappybird-ui-announcement` | UI | 256×48 | .aseprite | Floating text template, scenario name |
| ASSET-012 | `flappybird-ui-mission-hud` | UI | 200×60 | .aseprite | Mission progress, score bonus |

### Background

| ID | Name | Category | Dimensions | Format | Notes |
|----|------|----------|------------|--------|-------|
| ASSET-013 | `flappybird-bg-nebula-set` | Environment | 256×256 (tileable) | .aseprite | 3 nebula variants per scenario (4 scenarios) |
| ASSET-014 | `flappybird-bg-megastructure-set` | Environment | 256×128 | .aseprite | 8 megastructure variants |

---

## 8. Theme Overrides

Flappy Bird supports two theme modes:
- **Default (neon cosmic)**: cyan bird, warm pipes, deep-space background
- **Office Paper**: warm paper tones, muted colors, "ARCHIVE AISLE" wording (per `officePaperTheme`)

The office paper theme overrides all palette tokens to warm sepia/ink tones while keeping the same shape language and VFX structure.

---

## 9. Accessibility Notes

- **Colorblind safety**: Cyan bird vs. pipes — pipes use warm colors (orange/red/brown) to contrast with cyan. Near-miss uses shape (spark direction) + color.
- **Reduced motion**: VFX have minimal variants (static keyframes). Screen shake disabled.
- **High contrast**: Alternative palette uses ink-900/paper-900 only (per global art bible §8.3).

---

## 10. References (to be curated)

| Source | Take | Avoid |
|--------|------|-------|
| Flappy Bird (original) | Core silhouette readability, tap-to-flap immediacy | Flat 2D, no depth, no juice |
| Geometry Wars | Neon glow on dark background, particle density | Overwhelming visual noise |
| Downwell | Vertical scrolling cosmic aesthetic, limited palette | Monochrome (we use full neon) |
| Luftrausers | High-contrast action, readable projectiles | Military palette (we use cosmic/neon) |

---

*This override extends the global art bible. Any conflict between this document and the global art bible must be resolved in favor of the global art bible, unless explicitly noted here as an intentional divergence.*
