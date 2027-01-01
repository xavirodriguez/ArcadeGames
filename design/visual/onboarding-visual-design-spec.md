# Visual Design Spec: Platformer Onboarding Screen

> **Fuente de verdad vigente (Fase 3):** esta especificación (2026-12-11) consolida el diseño visual para implementación sobre la propuesta previa de Fase 2 en `design/ux/onboarding-visual-design-PART1.md`–`PART4.md`.
> **Status:** Draft — for ui-programmer implementation (Phase 3 of `/team-ui` pipeline)
> **Author:** art-director
> **Date:** 2026-12-11
> **Art Bible:** `design/art/art-bible.md` (APPROVED v1.0.0)
> **UX Spec:** `design/ux/onboarding.md` (APPROVED by `/ux-review`)
> **Interaction Patterns:** `design/ux/interaction-patterns.md`
> **Theme Reference:** `src/games/platformer/mods/sumi-e/SumiETheme.ts`, `resolvePlatformerTheme(...)`

---

## 0. Overview

The onboarding screen is a gameplay overlay rendered atop the platformer level canvas. It carries **no separate game-state ownership**: all UI actions emit `onboarding:*` events (per UX spec §Events Fired) and read state from ECS/progression resources (`OnboardingMode`, `OnboardingState`, `OnboardingAllowedInputs`, `OnboardingActiveHint`, `IsPaused`).

Two theme mods exist for the platformer: `classic` (default) and `sumi-e` (Sumi-e Parchment). This spec targets the **`sumi-e` theme mod** as the primary aesthetic direction, consistent with the Art Bible's Sumi-e ink-wash + crisp pixel art style. All colors resolve through `resolvePlatformerTheme(...)` → `PlatformerOnboardingHudTokens` — zero hardcoded hex in UI components (interaction pattern #8, UX spec §Theme & Mod Independence).

**Breakpoints & landscape safe-area supported** (UX spec AC10):
- `844×390` mobile landscape (compact) — safe-area insets applied via `GameLayoutShell` (`useGameLayoutInsets()`); typical iPhone landscape notch/indicator insets (`left/right ~47px`, `bottom ~21px`, `top 0px` — **no verificado** on physical iOS hardware) yield `750×369px` usable area.
- `1440×900` web desktop (regular)
- `2560×1080` web ultrawide (regular)

**Renderer parity:** Dual Canvas2D + Skia backend (technical-preferences.md §Rendering). All visual treatments must verify both backends.

---

## 1. Zone 1 — Progress Indicator + Skip Button (Top Row)

### 1.1 Placement & Hierarchy

UZ spec §C2 assigns Zona 1 (fila superior) two slots:
- `topLeft` + `center` shared slot: progress + mechanic name ("Segmento X de 10 · <Mecánica>")
- `topRightSlot` (exclusive): skip button ("Saltar tutorial ↷")

Per UX spec §C1, progress is priority #4 (low visual weight, visible from first frame). Skip button is priority #5 (always visible, low visual weight, **not** styled as a primary action).

### 1.2 Visual Treatment (Sumi-e Theme)

| Element | Token | Value (Sumi-e) | Treatment |
|---------|-------|----------------|-----------|
| Panel background | `panelBackground` | `surface.paper` `#E7DFCB` | Aged washi base |
| Panel border | `panelBorder` | `text.primary` `#151515` | Crisp 1px ink outline |
| Progress text | `panelText` | `text.primary` `#151515` | Main ink |
| Mechanic name | `panelMutedText` | `text.secondary` `#5F6466` | Secondary ink wash |
| Skip background | `skipBackground` | `surface.paper` `#E7DFCB` | Same as panel |
| Skip border | `skipBorder` | `text.primary` `#151515` | Ink outline |
| Skip text | `skipText` | `text.primary` `#151515` | Main ink |

- Progress text: `Segmento {current} de {total}` + `· {mechanic}` (`{total}` read from `level-onboarding.json` via Level Loader / `OnboardingSegmentSystem`, not hardcoded to `10`; mechanic name localized via `onboarding.mechanic.<id>`).
- Typography: `BrushFont` (calligraphic/display brush face — **no verificado**: Art Bible §4.3 labels it `BrushFont / serif`, and no `BrushFont` asset is currently loaded in `src/`) for the mechanic name, with **system serif/sans-serif fallback** (`Platform.select` system font) until `BrushFont` glyph coverage is verified for all supported locales (`en`, `es`); `MonoFont` or `PixelFont` (system monospace fallback) for the segment counter. Never bake dynamic numbers into sprite sheets (Art Bible §4.3).
- Skip button: low visual weight — thinner border than primary actions, no filled primary accent. Uses `skipBackground`/`skipBorder`/`skipText` tokens. `44×44` min hit target (interaction pattern #7). Renders the text label `Saltar tutorial ↷` directly without a separate `btn_skip` icon sprite (avoids duplicating `↷`).
- Separator `·` between progress and mechanic name uses `panelMutedText`.
- Combined max lengths & i18n (**updated**): `src/locales/` currently supports **only `en` and `es`** (`en.ts`, `es.ts`), using flat `onboarding_*` keys (`onboarding_segment`, `onboarding_desc`, etc.; nested `onboarding.*` keys are not yet in `src/locales/`). Measured lengths show English can exceed Spanish (e.g., `onboarding_desc`: `en` = 26 chars vs `es` = 20 chars; `onboarding_segment`: `en` = 28 vs `es` = 29). For future locales, German `"Tutorial überspringen"` is **21 chars** against the `20`-char `onboarding.skip.button` budget; bump `onboarding.skip.button` max to **24 chars** (and `onboarding.progress` max **24 chars** rendered) so both fit the top row at `750px` usable width (`844×390` minus safe-area).

### 1.3 Animation

- Segment progress update: subtle ink brush underline sweep + 150ms text crossfade when advancing to Segment N+1 (UX spec §Transitions). Reduced-motion: immediate text swap, no sweep.
- First-frame appearance: screen enter 200ms parchment fade-in / ink-wash crossfade (UX spec §Transitions). Reduced-motion: instant cut or 100ms opacity-only crossfade.

---

## 2. Zone 3 — Controls Reminder (Bottom Band)

### 2.1 Placement & Hierarchy

UZ spec §C2 assigns Zona 3 (banda inferior): input-adaptive controls reminder showing **only** inputs active in `SEGMENT_INPUT_GATES[currentSegment]`. Touch controls overlay the bottom of the play field; they do not reduce play field height (UX spec §C4).

Per interaction pattern #1, glyph sets are mutually exclusive: touch (virtual joystick + action buttons), keyboard (key glyphs), gamepad (gamepad glyphs). Switch only on deliberate input — ignore mouse movement and stick drift.

### 2.2 Visual Treatment (Sumi-e Theme)

| Element | Token | Value (Sumi-e) | Treatment |
|---------|-------|----------------|-----------|
| Touch surface | `touchSurface` | `surface.paper` `#E7DFCB` | Paper panel |
| Touch border | `touchBorder` | `text.primary` `#151515` | Ink outline |
| Touch text | `touchText` | `text.primary` `#151515` | Main ink |

**Touch (mobile):** Virtual joystick (left) + action buttons (right), showing only inputs active in the current segment. Joystick base **`112×112px` compact / `140×140px` standard** (`TouchVirtualJoystick.tsx` defaults to `BASE_RADIUS = 70` on phone = `140px` diameter, knob `56px`; `44px` min applies to tap targets, not drag travel); action buttons `48×48px` (`44×44px` min, interaction pattern #7). Rendered as Canvas2D/Skia primitives with **translucent paper wash (`rgba` ~0.78 alpha) or compact corner-anchored pills** (`pointerEvents="box-none"` across the center gap) so lower platforms remain visible rather than occluded by an opaque bottom strip.

**Keyboard:** Compact pill with key glyphs (e.g., "← → Mover | ↑ Saltar"), ink outline on translucent paper background (`0.82` alpha) centered at bottom without blocking playfield width.

**Gamepad:** Compact pill with gamepad glyphs (e.g., "←→ Mover | A Saltar"), distinct from keyboard glyphs.

- Glyph icons: `.aseprite` source, RGBA8888 PNG, center anchor `{0.5, 0.5}`, 16×16–32×32 px (Art Bible §8.1 Small/Icon tier).
- Input labels use `onboarding.controls.<action>` keys (max 12 chars).
- `key_pulse` hint: pulses the target action item inside Zona 3 controls reminder (interaction pattern #2, Open Question #4 resolved as implemented). Scale `1.0 → 1.15 → 1.0`, 1000ms loop, ease-in-out. Reduced-motion: static bold ink outline highlight, no pulsing.

### 2.3 Animation

- Controls reminder input switch: immediate swap (no crossfade) under reduced-motion; subtle crossfade otherwise.
- `key_pulse` inside reminder: scale pulse per above.

---

## 3. Zona 4 — Pause Overlay + Skip Confirmation Modal

### 3.1 Shared Modal Treatment

Zona 4 renders inside `GameLayoutShell` `overlaySlot` using `LAYER_ELEVATION.MODAL_OVERLAY` (`2000` in `src/theme/layers.ts`; note: `Z_INDEX` does not exist as a token name in the repo—`LAYER_ELEVATION` is the canonical elevation map: `CANVAS: 0`, `HUD_SURFACE: 10`, `CONTROLS: 15`, `HUD_INTERACTIVES: 100`, `PAUSE_OVERLAY: 1000`, `MODAL_OVERLAY: 2000`, `DEBUG_OVERLAY: 9999`). Zona 1 mounts in `topLeftSlot`/`centerHudSlot`/`topRightSlot` (`HUD_SURFACE: 10` / `HUD_INTERACTIVES: 100`) and Zona 3 in `controlsSlot` (`CONTROLS: 15`). Gameplay pauses while open (`IsPaused = true`). Only one modal occupies Zona 4 at a time; skip confirmation takes priority over pause if both triggered (interaction pattern #2).

| Element | Token | Value (Sumi-e) | Treatment |
|---------|-------|----------------|-----------|
| Modal scrim | `modalScrim` | `text.primary` @ 0.72 alpha | Dark ink scrim over gameplay |
| Modal surface | `modalSurface` | `surface.paperLight` `#F1EBDD` | Clean paper panel |
| Modal border | `modalBorder` | `text.primary` `#151515` | Ink outline |
| Modal frame accent | `modalFrameAccent` | `ui.frame` `#B9A272` | Ornamental scroll border |
| Modal text | (panelText / panelMutedText) | `text.primary` / `text.secondary` | Ink |

- Scrim covers full `fieldRect` (`GameLayoutShell` inset container); modal centered.
- Modal surface: `paperLight` with 1px `text.primary` border.
- Frame accent: procedural 2px `modalFrameAccent` (`ui.frame` `#B9A272`) horizontal rule + corner ticks along top/bottom edges rendered in Canvas2D/Skia (replaces `26×2` PNG sprites).
- Buttons: `180×48px` ideal, `44×44px` min hit target (interaction pattern #7), **laid out horizontally** on `844×390` landscape. Primary actions (`Continuar` / `Cancelar`) use `paperLight` outline + `accentPrimary` (`landscape.water` `#2E86B0`) border or dark ink text (`#151515` on `#2E86B0` is `4.48:1`, failing 4.5:1); destructive `Sí, saltar` uses `ui.sealShadow` (`#A8281F`) fill with `surface.paperLight` (`#F1EBDD`) text (**5.91:1** PASS) or `paperLight` fill + `accentDanger` (`#D7473F`) 2px border + `threat.body` (`#B3261E`) text (**5.50:1** PASS) — **not** `#151515` on `#D7473F` (`4.23:1` FAIL).
- Landscape `844×390` fit calculation: usable height after typical iOS bottom inset (`21px`) = `369px` (**no verificado** on physical iOS hardware). Skip modal height = `20px` (top pad) + `40px` (title + gap) + `52px` (2-line body + gap) + `52px` (2-line note + gap) + `48px` (horizontal button row) + `20px` (bottom pad) = **`232px`** (fits `369px` with `137px` margin).
- Focus trap: Tab/D-pad cycles buttons, wraps; safe default focus (`Continuar` on Pause, `Cancelar` on Skip). Focus returns to invoking control on close (interaction pattern #2).

### 3.2 Pause Overlay

Header: "Pausa" (`onboarding.pause.title`, max 16 chars).
Buttons: `Continuar` (default focus, max 16 chars) + `Volver al menú` (max 20 chars).
- `Continuar`: resumes gameplay, closes overlay.
- `Volver al menú`: returns to main menu, no second confirmation (UX spec §C2), preserves segment progress saved on segment entry.

### 3.3 Skip Confirmation Modal

Header: "¿Seguro?" (`onboarding.skip.title`, max 24 chars).
Body: "Saltarás el tutorial" (`onboarding.skip.body`, max 48 chars, max 2 lines centered).
Footer: "(Replay disponible desde el menú)" (`onboarding.skip.replay_note`, max 52 chars, muted, max 2 lines).
Buttons: `Cancelar` (default focus, safe default, max 16 chars) + `Sí, saltar` (destructive, max 16 chars).
- `Cancelar` / `Esc` / `B`: dismisses modal, resumes gameplay, does **not** open Pause overlay (interaction pattern #3).
- `Sí, saltar`: emits `onboarding:skip_confirmed`, transitions (Level 1 if first-time; Main Menu if replay).

### 3.4 Animation

- Zona 4 modals: 150ms scrim fade-in + modal scale `0.96 → 1.0` (UX spec §Transitions). Reduced-motion: instant show/hide, no scale/slide; scrim fade becomes opacity-only or cut.
- Dismissal: reverse scale + scrim fade-out.

---

## 4. Asset Manifest (Reduced: 5 Monochrome Masks + Code Primitives)

All sprite assets follow Art Bible §8 Asset Standards & Pipeline:
- Source: `.aseprite` working files in `assets/source/platformer/`
- Pipeline: LibreSprite 1.3 CLI → `assets/sprites/sources/<category>/<id>/` → generated atlases
- Format: **Monochrome alpha-mask PNG** (white `#FFFFFF` + alpha, tinted at runtime via `theme.hud.*` tokens so both `classic` and `sumi-e` render cleanly without baked ink), max atlas `2048×2048` px, **no rotated or trimmed frames** (`rotated: false`, `trimmed: false` required by `SpritePipeline.ts`, Art Bible §7.2)
- Naming: `assets/source/platformer/ASSET-NNN-platformer-<category>-<name>.aseprite` (Art Bible §8.2)

| Asset ID | Decision | Source / Primitive | Dimensions | Tier | Anchor | Usage |
|----------|----------|--------------------|------------|------|--------|-------|
| `glyph_arrow_left` | **(a) Monochrome mask** | `ASSET-002-platformer-ui-glyph-arrow-left.aseprite` | 24×24 | Small/Icon | Center `{0.5,0.5}` | Keyboard/gamepad left arrow (tinted `touchText`) |
| `glyph_arrow_right` | **(a) Monochrome mask** | `ASSET-003-platformer-ui-glyph-arrow-right.aseprite` | 24×24 | Small/Icon | Center `{0.5,0.5}` | Keyboard/gamepad right arrow (tinted `touchText`) |
| `glyph_jump` | **(a) Monochrome mask** | `ASSET-004-platformer-ui-glyph-jump.aseprite` | 24×24 | Small/Icon | Center `{0.5,0.5}` | Jump glyph (tinted `touchText`) |
| `glyph_dash` | **(a) Monochrome mask** | `ASSET-005-platformer-ui-glyph-dash.aseprite` | 24×24 | Small/Icon | Center `{0.5,0.5}` | Dash glyph (tinted `touchText`) |
| `ghost_trail_silhouette` | **(a) Monochrome mask** | `ASSET-012-platformer-hint-ghost-trail.aseprite` | 24×30 | Standard Actor | Bottom-center `{0.5,1}` | `ghost_trail` hint silhouette (tinted `player.trail` @ alpha 0.3) |
| `btn_skip` | **Removed** | Text label `Saltar tutorial ↷` only | — | — | — | Avoids duplicating `↷` glyph |
| `glyph_joystick_base` | **(b) Canvas2D/Skia primitive** | `TouchVirtualJoystick` procedural ring | 112×112 / 140×140 | — | — | Uses `touchSurface` / `touchBorder` |
| `glyph_joystick_knob` | **(b) Canvas2D/Skia primitive** | `TouchVirtualJoystick` procedural knob | 48×48 / 56×56 | — | — | Uses `touchText` / `touchBorder` |
| `glyph_action_btn` | **(b) Canvas2D/Skia primitive** | `TouchActionButton` procedural circle | 48×48 | — | — | Uses `touchSurface` / `touchBorder` |
| `panel_scroll_top` | **(b) Canvas2D/Skia primitive** | 2px horizontal rule + corner ticks | Full modal width × 2px | — | — | Replaces `26×2` sprite; uses `modalFrameAccent` |
| `panel_scroll_bottom` | **(b) Canvas2D/Skia primitive** | 2px horizontal rule + corner ticks | Full modal width × 2px | — | — | Replaces `26×2` sprite; uses `modalFrameAccent` |
| `seal_hanko` | **Removed from MVP** | Unplaced in Zona 1/3/4 | — | — | — | Deferred; re-add only if placed in Zona 4 header |
| `hint_arrow` | **(b) Canvas2D/Skia primitive** | Procedural directional chevron | 32×32 | — | — | Uses `panelText` / `accentPrimary` |
| `font_brush` | **Conceptual (unloaded)** | System serif/sans fallback (`Platform.select`) | — | — | — | Mechanic names (`BrushFont` glyph coverage **no verificado**) |
| `font_mono` | **Conceptual (unloaded)** | System monospace fallback | — | — | — | Debug, labels, segment counter |
| `font_pixel` | **Conceptual (unloaded)** | System monospace fallback | — | — | — | Arcade HUD numbers |

**Atlas budget:** All UI icons + decorative elements fit within a single 2048×2048 atlas sheet (Art Bible §8.1). No dynamic text baked into sprite sheets (Art Bible §7.2).

**Asset spec reference:** This manifest is anchored to Art Bible §2 (color), §3 (shape language), §4.3 (UI/typography), §8 (asset standards). The ui-programmer will use `/asset-spec` and `/art-generate` skills to produce `.aseprite` sources and export PNGs.

---

## 5. Accessibility Verification

**Committed Tier (per `design/ux/onboarding.md` §Accessibility):** **Standard** (WCAG 2.x AA ≥ 4.5:1 normal text, ≥ 3:1 non-text/large UI, keyboard/gamepad nav, reduced motion, 44×44 px hit targets). Items exceeding Standard (`≥ 7:1` high-contrast override and canvas screen-reader announcements) are marked **Posterior** and are not release blockers for this phase.

### 5.1 Color Contrast (Calculated WCAG 2.x)

#### Sumi-e Theme (`SUMI_E_SEMANTIC_TOKENS`)

| Pair | Foreground | Background | Calculated Ratio | Requirement | Status |
|------|-----------|------------|------------------|-------------|--------|
| Progress text | `text.primary` `#151515` | `surface.paper` `#E7DFCB` | **13.75:1** | ≥ 4.5:1 | PASS |
| Mechanic name | `text.secondary` `#5F6466` | `surface.paper` `#E7DFCB` | **4.52:1** | ≥ 4.5:1 | PASS (tight) |
| Skip text | `text.primary` `#151515` | `surface.paper` `#E7DFCB` | **13.75:1** | ≥ 4.5:1 | PASS |
| Touch text | `text.primary` `#151515` | `surface.paper` `#E7DFCB` | **13.75:1** | ≥ 4.5:1 | PASS |
| Modal title / text | `text.primary` `#151515` | `surface.paperLight` `#F1EBDD` | **15.36:1** | ≥ 4.5:1 | PASS |
| Modal muted text | `text.secondary` `#5F6466` | `surface.paperLight` `#F1EBDD` | **5.05:1** | ≥ 4.5:1 | PASS |
| Destructive button *(old)* | `text.primary` `#151515` | `ui.seal` `#D7473F` | **4.23:1** | ≥ 4.5:1 | **FAIL** |
| Destructive button *(fix A — fill)* | `surface.paperLight` `#F1EBDD` | `ui.sealShadow` `#A8281F` | **5.91:1** | ≥ 4.5:1 | **PASS** |
| Destructive button *(fix B — outline)* | `threat.body` `#B3261E` | `surface.paperLight` `#F1EBDD` | **5.50:1** | ≥ 4.5:1 | **PASS** |
| Primary action *(filled)* | `text.primary` `#151515` | `landscape.water` `#2E86B0` | **4.48:1** | ≥ 4.5:1 | **FAIL** (borderline) |
| Primary action *(outline fix)* | `text.primary` `#151515` | `surface.paperLight` `#F1EBDD` (+ `2px` `#2E86B0` border) | **15.36:1** | ≥ 4.5:1 | **PASS** |
| High-contrast override | `ink-900` | `paper-900` | ≥ 7:1 | ≥ 7:1 | **Posterior** |
| `ghost_trail` | silhouette @ alpha 0.3 | darkest level bg | no verificado | ≥ 3:1 (non-text) | Verify (Open Question #8) |

#### Classic Theme (`classicTheme`, default in `registry.ts`, composited over `#0A0E27`)

| Pair | Foreground | Background | Calculated Ratio | Requirement | Status |
|------|-----------|------------|------------------|-------------|--------|
| Progress text (`panelText`) | `#FFFFFF` | `rgba(2,10,10,0.92)` over `#0A0E27` | **19.95:1** | ≥ 4.5:1 | PASS |
| Muted text (`panelMutedText`) | `rgba(243,247,246,0.62)` | `rgba(2,10,10,0.92)` over `#0A0E27` | **7.26:1** | ≥ 4.5:1 | PASS |
| Skip text (`skipText`) | `rgba(243,247,246,0.62)` | `rgba(3,16,15,0.76)` over `#0A0E27` | **7.16:1** | ≥ 4.5:1 | PASS |
| Modal text | `#FFFFFF` | `surface` `#161622` | **17.92:1** | ≥ 4.5:1 | PASS |
| Modal muted text | `rgba(243,247,246,0.62)` | `surface` `#161622` | **6.98:1** | ≥ 4.5:1 | PASS |
| Touch text | `#FFFFFF` | `rgba(30,41,59,0.75)` over `#0A0E27` | **15.87:1** | ≥ 4.5:1 | PASS |
| Destructive button | `#FFFFFF` | `danger` `#FF315B` | **3.59:1** | ≥ 4.5:1 | **FAIL** (use `#161622` surface + `#FF315B` border or `#151515` text) |
| Primary action (`#151515` on cyan) | `#151515` | `cyan` `#00D9FF` | **10.76:1** | ≥ 4.5:1 | PASS |

**Validation gap in `createSumiESemanticTokens` (`src/theme/sumi-e/SumiESemanticTokens.ts:345-348`):** Currently only validates 4 pairs (`text.primary` and `text.secondary` against `surface.paper` and `surface.paperLight`). It does **not** validate `text.primary` / `surface.paperLight` against `ui.seal`, `ui.sealShadow`, `threat.body`, or `landscape.water`, nor does it validate `PlatformerOnboardingHudTokens` (`dangerText` vs `accentDanger`). Required code addition (for programmer): add `assertTextContrast` checks for button/accent pairs in `createSumiESemanticTokens` or `PlatformerThemeArchitecture.test.ts`. `ghost_trail` alpha 0.3 over darkest level background remains **no verificado** until asset sign-off (Art Bible §7.1, UX spec Open Question #8).

### 5.2 Non-Color Indicators (color is never the only indicator of state)

| Element | Color cue | Non-color reinforcement |
|---------|-----------|-------------------------|
| `timing` hint sweet-spot | green zone (`timingZoneFill`) | Diagonal hatch pattern + thick ink bracket outline (`timingZoneBorder`) |
| `ghost_trail` hint | silhouette alpha 0.3 | Silhouette arc shape, no arrows; direction by shape alone |
| `arrow` hint | — | Directional pointer shape, distinct from ghost_trail |
| `key_pulse` hint | pulse motion | Static bold ink outline highlight under reduced-motion |
| Skip confirmation destructive action | `accentDanger` (#D7473F) border / `ui.sealShadow` (#A8281F) fill | Border + text label "Sí, saltar"; use `paperLight` on `ui.sealShadow` (**5.91:1**) or `threat.body` on `paperLight` (**5.50:1**) — not `#151515` on `#D7473F` (`4.23:1` FAIL) |
| Segment progress | fill color | Text label "Segmento {current} de {total}" + mechanic name |
| Input method | glyph set | Text labels paired with glyphs ("Mover", "Saltar") |

### 5.3 Touch Targets

| Element | Min Hit Target | Source |
|---------|---------------|--------|
| Skip button | 44×44px | Interaction pattern #7 |
| Modal buttons | 44×44px min, 180×48px ideal | Interaction pattern #7 |
| Touch joystick base | 112×112px compact / 140×140px standard | `TouchVirtualJoystick.tsx` (`BASE_RADIUS = 70` phone) |
| Touch action buttons | 48×48px (44×44px min) | Interaction pattern #7 / `AGENTS.md` §6 |
| iOS exit icon | 44×44px | Interaction pattern #7 |

All touch controls include `hitSlop` padding to exceed the visual target.

### 5.4 Keyboard & Gamepad Navigation

- Full keyboard-only path: Skip button (Tab → Enter/Space), modal buttons (Tab/arrows → Enter/Space).
- Full gamepad-only path: D-pad/Left Stick between buttons, A/Cross confirm, B/Circle cancel, Start/Menu opens pause.
- Focus trapped inside Zona 4 modals; wraps; safe default focus; focus restored to invoking control on close.
- **Posterior — Screen reader over canvas:** Segment transitions, hint appearances, modal open/close, and tutorial completion announcements over Canvas/Skia are deferred beyond Standard tier (UX spec §Accessibility: unverified on canvas/Skia). Native accessible `View`s (React Native) provide semantics for HUD buttons/modals.

### 5.5 Reduced Motion

Respects `prefers-reduced-motion` across all hints, modals, and transitions (interaction pattern #6): static indicators replace pulses, bobs, and slides; instant or opacity-only modals; immediate text swaps.

---

## 6. Animation Style — Sumi-e Motion as Ink

The onboarding screen expresses motion through the Art Bible's "動 (Motion as Ink)" pillar (Art Bible §1.2): afterimages, ink trails, and brush-stroke particles. All VFX timing follows Art Bible §5.1: 60 FPS fixed timestep, uniform positive `frameDuration` per clip, zero-based playback indices in `events.json`. Visual-only randomness uses `world.renderRandom`, never `world.gameplayRandom` (determinism).

### 6.1 Standard Motion (per UX spec §Transitions)

| Element | Motion | Duration | Easing |
|---------|--------|----------|--------|
| Screen enter / exit | Parchment fade-in / ink-wash crossfade to Level 1 or Main Menu | 200ms | — |
| Segment progress update | Ink brush underline sweep + text crossfade | 150ms text crossfade | — |
| `key_pulse` hint | Scale pulse inside Zona 3 reminder | 1.0 → 1.15 → 1.0, 1000ms loop | ease-in-out |
| `ghost_trail` hint | Fade-in to alpha 0.3, smooth trajectory playback | 150ms fade-in | — |
| `arrow` hint | Gentle 4px directional bob | 800ms loop | — |
| `timing` hint | Smooth indicator tick across bar | — | — |
| Zona 4 modals | Scrim fade-in + modal scale | 150ms, scale 0.96 → 1.0 | — |

### 6.2 Ink VFX Style

- **Ink brush VFX:** Organic brush arcs and splatter bursts (6–16 frames), ink-to-fade alpha falloff (Art Bible §6).
- **Pixel VFX:** 16×16 to 64×64 crisp pixel bursts for celebration feedback on segment crossing (OnboardingSegmentSystem spawns `pixelfx_pickup` + `floating_text`).
- **Afterimages / trails:** Player movement trails use `player.trail` (#4DA3FF); afterimages rendered as semi-transparent ink silhouettes fading over 2–4 frames.
- **Brush-stroke particles:** Celebration VFX on segment completion uses ink splatter particles, not photorealistic or 3D pre-renders (Art Bible §7.2 prohibitions).

### 6.3 Reduced-Motion Variants (per `prefers-reduced-motion`)

| Element | Standard | Reduced-Motion |
|---------|----------|----------------|
| `key_pulse` | Scale pulse loop | Static bold ink outline highlight |
| `ghost_trail` | Trajectory playback | Static semi-transparent silhouette at jump apex/takeoff |
| `arrow` | Directional bob | Static arrow near target |
| `timing` | Tick with shake/flash | Tick without shake/flash; static high-contrast bracket on sweet-spot |
| Zona 4 modals | Scale 0.96 → 1.0 + scrim fade | Instant show/hide; opacity-only or cut |
| Segment progress | Brush underline sweep | Immediate text swap |
| Screen enter/exit | 200ms crossfade | Instant cut or 100ms opacity-only |
| Celebration VFX | Ink particles | Text swap only in Zona 1 |
| Controls reminder switch | Crossfade | Immediate swap |

---

## 7. Consistency Check

### 7.1 Alignment with Existing HUD Components

The platformer onboarding UI deliberately reuses the established HUD component patterns rather than inventing new ones:

**GameHudTop.tsx (`src/components/ui/hud/`):**
- Uses `View`-based panels with `backgroundColor`, `borderWidth`, `borderColor`, `borderRadius` — mirrored in onboarding Zona 1 panels and Zona 4 modals.
- `minimalPanel` style (40px min height, 12px horizontal padding, 6px vertical padding, 6px border radius) informs Zona 1 progress panel sizing.
- `HudPanel` with `TechnicalCorners` corner marks and accent top/bottom bars — onboarding uses the scroll border (`modalFrameAccent` / `ui.frame`) instead of technical corners, since Sumi-e aesthetic is ornamental not technical.
- `useGameTheme()` + `useReduceMotion()` hooks consumed identically; `Platform.OS` checks for pause-button visibility logic (onboarding suppresses pause button entirely per UX spec §C0).
- Accessibility pattern: `accessibilityRole`, `accessibilityLabel`, `accessibilityHint` on all interactive elements; `dataSet={{ hudItem: ... }}` for test identification.

**HudIconButton.tsx (`src/components/ui/hud/`):**
- Variant system (`primary` | `secondary` | `pause`) — onboarding skip button maps to a new low-weight variant styled via theme tokens (`skipBackground`/`skipBorder`/`skipText`), **not** hardcoded cyan surfaces.
- `hitSlop` default `{ top: 8, bottom: 8, left: 8, right: 8 }` — reused for skip button and modal buttons to exceed 44×44 min hit target.
- `buttonSize` from `tokens.hud.interaction.minimumHitTarget` (44) — onboarding respects this floor.
- `TouchableOpacity` with `accessibilityRole="button"` — same pattern for all onboarding buttons.

### 7.2 Platformer's Lack of Existing Presentation UI

The platformer has **no pause menu UI yet** (no `.tsx` presentation files in `src/games/platformer/`, confirmed via glob). The simulation-level pause exists (`IsPaused` resource, `KeyP`) and all platformer systems check it (UX spec §Pause menu finding). The onboarding Zona 4 modals are the platformer's **first** presentation-layer modal UI.

This means:
- No existing modal component to subclass; build Zona 4 modals following `GameOverOverlay.tsx` / `DialogueOverlay.tsx` overlay patterns (absolute fill, centered panel, `TouchableOpacity` buttons, accessibility props).
- No existing `HudAlertRail` usage — UX spec §C2 confirms `HudAlertRail is not used` (not confirmed free for platformer; defined for pilots only).
- The onboarding screen introduces `resolvePlatformerTheme(...)` + `PlatformerOnboardingHudTokens` as the platformer's theme-driven token contract; the ui-programmer implements this for the first time on this screen.

### 7.3 Design Tokens vs. Existing HUD Tokens

Existing `HUD_ACCENT_TOKENS` / `HUD_SURFACE_TOKENS` / `DEFAULT_HUD_TOKENS` (cyan/amber surfaces, dark backgrounds) belong to the **classic/space** aesthetic and must **not** be used by onboarding UI components (interaction pattern #8: never overwrite `classic` or any other game's aesthetic). Onboarding resolves exclusively from `PlatformerOnboardingHudTokens` via `resolvePlatformerTheme(...)`.

---

## 8. Theme Tokens

### 8.1 Resolution Pattern

All onboarding UI colors resolve from the active theme mod:

```ts
const theme = resolvePlatformerTheme(gameTheme); // "sumi-e" | "classic"
const t = theme.hud; // PlatformerOnboardingHudTokens
```

`resolvePlatformerTheme(themeOrId?)` (in `src/games/platformer/mods/registry.ts`):
- `themeOrId === "sumi-e"` → `sumiETheme`
- everything else → `classicTheme`

`PlatformerOnboardingHudTokens` (`src/games/platformer/mods/types.ts`): `panelBackground`, `panelBorder`, `panelText`, `panelMutedText`, `progressTrack`, `progressFill`, `skipBackground`, `skipBorder`, `skipText`, `accentPrimary`, `accentDanger`, `dangerText`, `timingZoneFill`, `timingZoneBorder`, `modalScrim`, `modalSurface`, `modalBorder`, `modalFrameAccent`, `touchSurface`, `touchBorder`, `touchText`.

### 8.2 Sumi-e Theme Token Mapping (canonical)

| Token | Sumi-e Semantic Source | Hex | Role |
|-------|----------------------|-----|------|
| `panelBackground` | `surface.paper` | #E7DFCB | Aged washi panel base |
| `panelBorder` | `text.primary` | #151515 | Ink panel outline |
| `panelText` | `text.primary` | #151515 | Primary panel text |
| `panelMutedText` | `text.secondary` | #5F6466 | Secondary ink wash labels |
| `progressTrack` | `landscape.mist` | #C9D1D2 | Progress track wash |
| `progressFill` | `landscape.foliage` | #4A5A52 | Progress fill |
| `skipBackground` | `surface.paper` | #E7DFCB | Skip button base |
| `skipBorder` | `text.primary` | #151515 | Skip button ink outline |
| `skipText` | `text.primary` | #151515 | Skip button text |
| `accentPrimary` | `landscape.water` | #2E86B0 | Primary action accent |
| `accentDanger` | `ui.seal` | #D7473F | Hanko vermilion / destructive |
| `dangerText` | `text.primary` | #151515 | Text on danger bg |
| `timingZoneFill` | `landscape.safeGround` | #7FA38A | Timing sweet-spot fill |
| `timingZoneBorder` | `text.primary` | #151515 | Timing sweet-spot outline |
| `modalScrim` | `hexToRgba(text.primary, 0.72)` | rgba(21,21,21,0.72) | Dark ink scrim |
| `modalSurface` | `surface.paperLight` | #F1EBDD | Clean paper modal |
| `modalBorder` | `text.primary` | #151515 | Modal ink outline |
| `modalFrameAccent` | `ui.frame` | #B9A272 | Ornamental scroll border |
| `touchSurface` | `surface.paper` | #E7DFCB | Touch control base |
| `touchBorder` | `text.primary` | #151515 | Touch control outline |
| `touchText` | `text.primary` | #151515 | Touch control text |

All mappings reference `SUMI_E_SEMANTIC_TOKENS` from `src/theme/sumi-e/SumiESemanticTokens.ts` (canonical, fail-fast validated at module init — text.primary ≥ 4.5:1 on paper/paperLight enforced).

### 8.3 Zero Hardcoded Hex Rule

No onboarding UI component may contain a literal hex color. Every color must resolve through `theme.hud.<token>`. If a new aesthetic direction is desired (e.g., Pixel-Art-Forward variant), it must be added as an **independent theme mod** under `src/games/platformer/mods/<theme-id>/` implementing `PlatformerThemeModule` and registered in `registry.ts` (Art Bible §Theme & Mod Independence).

### 8.4 High-Contrast Override (**Posterior**)

`HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` (≥ 7:1 override tokens, interaction pattern #8) is **Posterior** to Standard tier and not required for this phase. When implemented later, it will be verified separately from standard 4.5:1 tokens.

---

*End of visual design spec. The ui-programmer will implement Zona 1, Zona 3, and Zona 4 components in Phase 3 using this spec, `resolvePlatformerTheme(...)`, and the existing HUD component patterns (GameHudTop, HudIconButton, GameOverOverlay overlay patterns).*

---
