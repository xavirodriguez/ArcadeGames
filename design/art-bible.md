# Art Bible — Tiny Aster

> **Status:** DRAFT — Complete before asset production
> **Version:** 0.1.0
> **Last Updated:** 2026-12-03
> **Owner:** art-director

---

## 1. Visual Identity

### 1.1 Core Aesthetic
- **Primary Style:** Sumi-e (墨絵) / Ink wash painting hybrid with arcade pixel art
- **Mood:** Minimalist, expressive brush strokes, high contrast, negative space mastery
- **Inspiration:** Traditional Japanese ink painting + 80s arcade cabinets + modern indie polish

### 1.2 Style Pillars
| Pillar | Description | Application |
|--------|-------------|-------------|
| **墨** | Ink brush strokes — variable pressure, dry/wet brush, bleeding edges | Backgrounds, UI accents, VFX |
| **余白** | Ma (negative space) — intentional emptiness as design element | Layout, HUD, menus |
| **素** | Raw pixel precision — crisp edges, deliberate dithering, palette control | Sprites, tiles, UI chrome |
| **動** | Motion as ink — trails, afterimages, brush-stroke particles | Juice, hit-stop, transitions |

---

## 2. Color System

### 2.1 Semantic Token Palette (Source: `docs/sumi-e/SEMANTIC_TOKENS.md`)
```typescript
// Core semantic tokens — DO NOT use raw hex in assets
const tokens = {
  // Ink scale
  'ink-900': '#0D0D0D',   // Deepest ink (near black)
  'ink-700': '#1A1A1A',   // Dark ink
  'ink-500': '#2D2D2D',   // Mid ink
  'ink-300': '#4A4A4A',   // Light ink
  'ink-100': '#8C8C8C',   // Faded ink
  
  // Paper scale
  'paper-900': '#F5F0E8', // Warm paper white
  'paper-700': '#E8E0D0', // Light paper
  'paper-500': '#D4C8B8', // Mid paper
  'paper-300': '#B8A898', // Dark paper
  'paper-100': '#8C7C6C', // Stained paper
  
  // Accent: Vermillion (朱)
  'vermilion-500': '#E34234',  // Primary accent
  'vermilion-400': '#F06050',  // Light accent
  'vermilion-600': '#B83028',  // Dark accent
  
  // Accent: Indigo (藍)
  'indigo-500': '#2A4B8C',     // Secondary accent
  'indigo-400': '#4A7BD0',     // Light secondary
  'indigo-600': '#1A3060',     // Dark secondary
  
  // Gameplay signals
  'signal-good': '#4CAF50',    // Health, success
  'signal-warn': '#FF9800',    // Warning, low health
  'signal-bad': '#F44336',     // Damage, danger
  'signal-info': '#2196F3',    // Info, mana, shield
};
```

### 2.2 Per-Game Palette Overrides
Each game may define a **palette override** extending the semantic tokens:
- **Asteroids:** Monochrome ink + vermillion thrust
- **Outrun:** Synthwave gradient overlays on ink base
- **EchoRunner:** Sumi-e landscapes with seasonal accents
- **HitAndRun:** High contrast vermillion/indigo combat flashes

---

## 3. Asset Standards

### 3.1 File Formats
| Asset Type | Source Format | Runtime Format | Tool |
|------------|---------------|----------------|------|
| Sprites | `.aseprite` | `.json` (Aseprite export) + `.ts` manifest | Aseprite + `scripts/sprites/` |
| Tilesets | `.aseprite` | `.json` + `.ts` manifest | Aseprite + `scripts/sprites/` |
| UI/Icons | `.aseprite` / `.svg` | `.json` + `.ts` / `.svg` | Aseprite / Figma |
| VFX Textures | `.aseprite` | `.json` + `.ts` | Aseprite |
| Fonts | `.ttf` / `.otf` | `.ttf` (web) / BMFont (native) | Custom |

### 3.2 Naming Convention
```
<game>-<category>-<name>[-<variant>][-<state>].aseprite

Examples:
  asteroids-ship-player.aseprite
  outrun-scenery-palm-tree-day.aseprite
  hitandrun-vfx-slash-heavy-01.aseprite
  echorunner-ui-btn-primary-default.aseprite
```

### 3.3 Technical Constraints
| Constraint | Value | Rationale |
|------------|-------|-----------|
| **Max sprite size** | 256×256 px | Mobile GPU texture limits |
| **Atlas max** | 2048×2048 px | Single texture bind |
| **Color depth** | 8-bit indexed (256 colors) | Palette swapping, small size |
| **Dithering** | Bayer 4×4 ordered | Consistent cross-platform |
| **Bleed padding** | 2px transparent | Prevents atlas bleeding |
| **Pivot** | Center-bottom (entities), Center (VFX) | Consistent rotation/scaling |

---

## 4. Pipeline

### 4.1 Workflow
```mermaid
graph LR
  A[Artist: .aseprite] --> B[pnpm run sprites:build]
  B --> C[scripts/sprites/parsers/AsepriteJsonParser.ts]
  C --> D[TypeScript Manifest: src/games/<game>/sprites/*.ts]
  D --> E[Runtime: SpriteManifestValidator.ts]
  E --> F[Renderer: Canvas/Skia SpriteDrawer]
```

### 4.2 Commands
```bash
# Build all sprites (validates + generates manifests)
pnpm run sprites:build

# Validate only (CI gate)
pnpm run sprites:validate

# Watch mode (development)
pnpm run sprites:build -- --watch
```

### 4.3 Validation Rules (Enforced in CI)
- [ ] All sprites have correct pivot
- [ ] No sprite exceeds 256×256
- [ ] Palette uses only approved semantic tokens (+ game overrides)
- [ ] Atlas packing efficiency > 85%
- [ ] No duplicate frames (deduped by hash)
- [ ] Animation frame timing specified in `.aseprite` tags

---

## 5. Animation Standards

### 5.1 Frame Rate
- **Gameplay animations:** 60 FPS (1 frame = 1 simulation tick)
- **UI animations:** 60 FPS (driven by Reanimated)
- **VFX:** Variable (specified per effect in `.aseprite` frame tags)

### 5.2 Naming in Aseprite
```
# Frame tags (required for all animations)
<anim-name>_<direction>_<loop|once|pingpong>

Examples:
  idle_down_loop
  attack_right_once
  dash_up_pingpong
  hit_front_once
  death_loop
```

### 5.3 Required Animations per Entity Type
| Entity | Required Animations |
|--------|---------------------|
| **Player** | idle, move, attack, dash, hit, death, spawn |
| **Enemy** | idle, move, attack, hit, death, spawn |
| **Projectile** | fly, impact, trail |
| **VFX** | spawn, loop, fade |
| **UI** | default, hover, press, disabled, loading |

---

## 6. Visual Effects (VFX) Guidelines

### 6.1 Ink Brush VFX
- **Base:** Hand-drawn brush stroke frames (12-24 frames)
- **Palette:** ink-900 → ink-100 gradient + vermillion/indigo accent
- **Behavior:** Spawn → expand → fade → dissolve
- **Examples:** Slash trails, impact splashes, dash lines, screen transitions

### 6.2 Pixel VFX
- **Base:** 8×8 to 32×32 pixel art frames
- **Palette:** Game-specific override + signal colors
- **Behavior:** Deterministic, frame-perfect
- **Examples:** Explosions, sparks, muzzle flashes, pickup glints

### 6.3 Shader VFX (Skia Only)
- **Allowed:** Distortion, bloom, chromatic aberration, SDF shapes
- **Forbidden:** Non-deterministic noise, time-based randomness
- **Source:** `packages/renderer-skia/src/shaders/`

---

## 7. UI/UX Visual Language

### 7.1 Components
| Component | Style | States |
|-----------|-------|--------|
| **Button** | Ink brush stroke border, paper fill | default, hover, press, disabled, loading |
| **Panel** | Subtle ink wash background, ink-300 border | default, focus, error |
| **Text** | Pixel font (gameplay), Brush font (titles) | normal, emphasis, disabled |
| **Icon** | 16×16 or 24×24 pixel art, single color | default, active, disabled |

### 7.2 Typography
- **Gameplay/UI Text:** `PixelFont` (monospace, 8×8 grid)
- **Titles/Logos:** `BrushFont` (custom, variable width)
- **Debug/Console:** `MonoFont` (system monospace)

---

## 8. Accessibility

### 8.1 Color Blind Safe
- All signal colors tested with Coblis simulator
- Vermillion/Indigo distinguishable for protanopia/deuteranopia/tritanopia
- Never rely on color alone — use shape + icon + text

### 8.2 Reduced Motion
- All animations respect `prefers-reduced-motion`
- VFX have "minimal" variant (static keyframes only)
- Screen shake disabled

### 8.3 High Contrast Mode
- Alternative palette: ink-900 / paper-900 only
- 7:1 contrast ratio minimum

---

## 9. Per-Game Overrides (Templates)

### 9.1 Template: `design/games/<game>-art-overrides.md`
```markdown
# <Game> Art Overrides

## Palette Extensions
- token-name: #HEX — usage description

## Unique Constraints
- Max sprite size: XXX×XXX
- Special shader: yes/no
- Animation fps: XX

## Asset List (Auto-generated from manifest)
<!-- Run: pnpm run sprites:manifest <game> -->
```

---

## 10. Review & Approval Gates

| Gate | Criteria | Approver |
|------|----------|----------|
| **Art Bible v1.0** | All sections complete, palette locked | art-director + creative-director |
| **Per-Game Overrides** | Matches art bible, technical constraints met | art-director + gameplay-programmer |
| **Asset Batch** | Validation passes, manifest generated | technical-artist |
| **VFX Suite** | Deterministic, budget met, accessible | technical-artist + performance-analyst |

---

## 11. References
- `docs/sumi-e/ART_BIBLE.md` — Legacy sumi-e style guide (migrate relevant sections here)
- `docs/sumi-e/SEMANTIC_TOKENS.md` — Token definitions
- `scripts/sprites/` — Pipeline implementation
- `packages/renderer-canvas/src/drawers/` — Canvas drawing
- `packages/renderer-skia/src/drawers/` — Skia drawing

---

*This document is the single source of truth for all visual production. Any asset not compliant will fail CI validation.*