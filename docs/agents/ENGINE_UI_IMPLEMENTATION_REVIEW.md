# Engine UI Implementation Review — Platformer Onboarding (Phase 3 /team-ui)

**Role:** Engine UI Specialist  
**Target:** Onboarding UI for the Platformer Onboarding feature  
**Status:** Review document only — no implementation code  
**Date:** 2026-12-11  
**Context:** Approved UX spec (`design/ux/onboarding.md`), Phase 2 visual design spec (`design/visual/onboarding-visual-design-spec.md`), technical preferences (`docs/framework/technical-preferences.md`), AGENTS.md operating contract.

---

## 1. Executive Summary

The onboarding UI implementation already exists at `src/components/platformer/` (7 components + `OnboardingHudLogic.ts`) wired by `src/app/platformer/index.tsx`, with 4 Jest test suites covering logic, accessibility, edge cases, and soak/stress scenarios. The implementation follows the approved UX/visual specs closely: theme-driven tokens via `resolvePlatformerTheme(...)`, zero `setState` gameplay-state ownership, `onboarding:*` event emission, and `TouchInputState` resource registration.

**Key blocker for implementation starting:** Dual-backend rendering parity is NOT met. `components/CanvasRenderer.tsx` returns `null` on native platforms (`Platform.OS !== "web"`), so there is no native (Skia) game canvas render path. The onboarding HUD itself is React Native DOM-based and renders on all platforms, but the underlying level canvas is Canvas2D-only on web and absent on native. This prevents onboarding from shipping on iOS/Android until a Skia renderer path is wired.

**No `.tsx` files exist in `src/games/platformer/`** — presentation is correctly kept out of the simulation package, satisfying the platform-agnostic boundary rule.

---

## 2. Engine UI Framework Decision

### Recommended: React Native components (zero-setState architecture) over Canvas2D/Skia drawing

**Decision:** Build Zona 1, Zona 3, and Zona 4 as React Native components (`View`/`Text`/`TouchableOpacity`/`Animated.View`) mounted through `GameLayoutShell` slots, not as Canvas2D or Skia drawing primitives.

### Justification

| Factor | React Native components | Canvas2D / Skia drawing |
|---|---|---|
| **Existing architecture** | Touch controls (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`, `TouchTapZone`) are all React Native gesture-handler components writing to `TouchInputState` via zero-`setState`. | No existing onboarding `.tsx` presentation files in `src/games/platformer/`; no canvas-based HUD drawing primitives exist for this game. |
| **State ownership** | UI components are pure presentational: they read `gameState.onboarding` / ECS resources via props and emit `onboarding:*` events. No gameplay state stored in component instance fields. | Canvas/Skia drawing would require duplicating input-gesture wiring and focus management that React Native already provides natively. |
| **Accessibility** | RN provides `accessibilityRole`, `accessibilityLabel`, `aria-modal`, `focus trap` via `focusControlNode`, plus `AccessibilityInfo.announceForAccessibility` and web ARIA live region. | Canvas/Skia primitives are not independently accessible (per UX spec §Screen Reader Support); a parallel semantic layer would be required. |
| **Focus management** | Keyboard/gamepad focus trapping inside Zona 4 modals is natural with `TouchableOpacity` + `onFocus`/`onBlur` + `document.activeElement` restoration. | Canvas has no native focus ring or Tab traversal; would need custom focus-state machine. |
| **Dual-backend parity** | RN components render identically on web (react-native-web) and native (Expo). The canvas layer underneath remains Canvas2D on web / Skia on native; HUD sits above both. | Drawing HUD into Skia would require reimplementing for Canvas2D too, doubling maintenance. |

### Hybrid caveat
The *canvas gameplay field* continues to use the engine's dual backends (Canvas2D on web via `CanvasRenderer`, Skia on native via `@shopify/react-native-skia`). The onboarding HUD overlays this via RN components. Do **not** attempt to draw Zona 1/3/4 as canvas primitives — that would violate the existing touch-controls architecture and the "no .tsx in src/games/platformer" boundary (presentation belongs in `src/components/`, not `src/games/`).

---

## 3. Widget/Node Structure

Recommended component hierarchy, mapped to `GameLayoutShell` slots (per `src/components/ui/GameLayoutShell.tsx`):

### Shell slot mapping (from `src/app/platformer/index.tsx`)

| Slot | Content | UX Zone |
|---|---|---|
| `topLeftSlot` | `OnboardingMenuButton` + `OnboardingProgressBadge` side-by-side | Zona 1 left/center |
| `topRightSlot` | `OnboardingSkipButton` (exclusive owner) | Zona 1 top-right |
| `centerHudSlot` | `null` during onboarding (suppresses score/lives/attempts HUD) | — |
| `missionSlot` | `OnboardingHintOverlay` (world-anchored hint, screen-fixed slot) | World-anchored layer below Zona 4 |
| `hintsSlot` | `OnboardingControlsReminder` (keyboard/gamepad only) | Zona 3 bottom band |
| `controlsSlot` | `TouchDragZone` + `TouchActionButton` (touch only, mobile) | Zona 3 touch controls |
| `canvasSlot` | `CanvasRenderer` (level gameplay) | Gameplay field |
| `overlaySlot` | `OnboardingPauseModal` / `OnboardingSkipModal` / error modal | Zona 4 MODAL_OVERLAY |

### Recommended hierarchy (top-down)

```
GameLayoutShell
├── backgroundSlot (RadialBackground)
├── canvasSlot (CanvasRenderer — gameplay field)
├── topLeftSlot (Zona 1)
│   └── View (flex row, gap)
│       ├── OnboardingMenuButton  (pause trigger → Zona 4 pause modal)
│       └── OnboardingProgressBadge
│           ├── View (panelBackground, panelBorder)
│           ├── Text "Segmento X de 10"        [tokens.panelText]
│           └── Text "· Mecanico"              [tokens.panelMutedText]
│               └── View progressTrack/progressFill
├── topRightSlot (Zona 1)
│   └── OnboardingSkipButton  ("Saltar tutorial ↷")  [tokens.skip*]
├── hintsSlot (Zona 3 — keyboard/gamepad)
│   └── OnboardingControlsReminder
│       ├── View (panelBackground, panelBorder)
│       └── per input: [keycap glyph] [label text]
├── controlsSlot (Zona 3 — touch, mobile only)
│   └── TouchDragZone
│       ├── View leftZone (empty / joystick placeholder)
│       └── View actions
│           ├── TouchActionButton "DASH"   [buttonName="dash"]
│           ├── TouchActionButton "SLIDE"  [buttonName="slide"]
│           └── TouchActionButton "JUMP"   [buttonName="jump"]
├── missionSlot (world-anchored hint layer)
│   └── OnboardingHintOverlay
│       ├── glyph (➜ / ◠ / ◉ / timing track)
│       └── hint text
└── overlaySlot (Zona 4 MODAL_OVERLAY)
    ├── OnboardingPauseModal
    │   ├── scrim [tokens.modalScrim]
    │   ├── card [tokens.modalSurface]
    │   ├── frame accent bar [tokens.modalFrameAccent]
    │   ├── title "Pausa"
    │   ├── "Continuar" (default focus)
    │   └── "Volver al menú"
    └── OnboardingSkipModal
        ├── scrim
        ├── card
        ├── title "¿Seguro?"
        ├── body "Saltarás el tutorial"
        ├── "Cancelar" (default focus, safe)
        └── "Sí, saltar" (destructive, accentDanger)
        └── footer "(Replay disponible desde el menú)"
```

### Component file locations (existing)

- `src/components/platformer/OnboardingHud.tsx` — all 7 presentational components
- `src/components/platformer/OnboardingHudLogic.ts` — pure logic helpers (token resolution, glyph formatting, focus cycling, label formatting, contrast guardrails)
- `src/components/platformer/index.ts` — barrel exports
- `src/app/platformer/index.tsx` — screen composer wiring shell slots, gamepad/keyboard/touch input, event bus, modals

### Do NOT
- Do not create new `.tsx` files under `src/games/platformer/` (presentation belongs in `src/components/`).
- Do not subclass `HudIconButton` / `HudPanel` from the space-invaders HUD (those use `DEFAULT_HUD_TOKENS` / `HUD_ACCENT_TOKENS` / cyan surfaces — forbidden by theme independence rule). Onboarding resolves exclusively from `PlatformerOnboardingHudTokens` via `resolvePlatformerTheme(...)`.
- Do not use `HudAlertRail` — UX spec §C2 confirms it is not confirmed free for the platformer.

---

## 4. Data Binding Architecture

### Principle: UI owns no state; it reads ECS/progression sources and emits `onboarding:*` events

```
UI Component (read-only props)
    │ emits onboarding:* event ──────────────────────┐
    ▼                                                │
App screen (src/app/platformer/index.tsx)            │
    ├─ togglePause() / game.setInputState()          │
    ├─ eventBus.emit("onboarding:skip_requested")    │
    ├─ eventBus.emit("onboarding:pause_toggled")     │
    └─ router.replace("/") (navigation)              │
                                                       ▼
                                         ECS World / PlatformerGame
                                         ├─ IsPaused resource
                                         ├─ OnboardingState component
                                         ├─ OnboardingSegmentSystem
                                         └─ OnboardingHintSystem
```

### Binding sources (from UX spec §Data Requirements)

| Displayed element | Source | Owner | Update trigger |
|---|---|---|---|
| Current segment | `OnboardingState.currentSegment` | `OnboardingSegmentSystem` | On segment entry |
| Total segments | `level-onboarding.json` segment list | Level Loader | On level load |
| Mechanic name | Segment metadata (`ONBOARDING_SEGMENT_METADATA[].label`) | `OnboardingSegmentSystem` | On segment entry |
| Active controls list | `SEGMENT_INPUT_GATES[currentSegment]` | `PlatformerInputSystem` | On segment entry |
| Active input method | Input device detector | Input Manager (`setInputMethod`) | On deliberate input |
| Active hint | `OnboardingActiveHint` resource | `OnboardingHintSystem` | On hint spawn/dismiss |
| Pause state | `IsPaused` resource | Platformer Runtime | On `onboarding:pause_toggled` |
| Replay flag | Session launch params (`levelSet === "onboarding"`) | Navigation | On screen entry |

### Zero-setState pattern (reference `TouchInputState`)

1. `src/app/platformer/index.tsx` creates a single `TouchInputState` instance in a `useRef`.
2. Registers it as an ECS resource: `game.getWorld().setResource("TouchInputState", touchStateRef.current)`.
3. Touch control components (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`) write directly to `touchState.setMoveAxis`, `setButton`, `setPointer` — **no React `setState`**.
4. Simulation systems poll `TouchInputState` during frame updates.
5. Onboarding UI components (`OnboardingSkipButton`, `OnboardingPauseModal`, etc.) use local React state **only** for ephemeral presentation concerns (focus ring, enter animation) — never for gameplay state (`segmentIndex`, `mechanicsLearned`, `stuckTimer`, `IsPaused`).

### Event flow (UI → simulation)

| UI action | Event | Payload | Consumer |
|---|---|---|---|
| Press skip button | `onboarding:skip_requested` | `{ segment, isReplay }` | Opens skip modal, `IsPaused = true` |
| Press Cancelar / Esc / B | `onboarding:skip_cancelled` | `{ segment }` | Closes modal, `IsPaused = false` |
| Press Sí, saltar | `onboarding:skip_confirmed` | `{ segment, isReplay }` | `OnboardingSegmentSystem` / `MetaProgressionService` |
| Press Esc / P / Back / Start | `onboarding:pause_toggled` | `{ paused }` | `IsPaused` resource + modal visibility |
| Press Continuar | `onboarding:pause_toggled` | `{ paused: false }` | Close pause modal, resume simulation |
| Press Volver al menú | `onboarding:exit_to_menu` | `{ segment, isReplay }` | Scene/navigation manager → main menu |

### Simulation → UI (read-only)

The app screen subscribes to the event bus for screen-reader announcements only:
- `onboarding:mechanic_learned` → announce segment transition
- `onboarding:hint_shown` → announce hint
- `onboarding:completed` → announce completion, exit to menu (replay)

UI never mutates `OnboardingState` directly; it only reads `gameState.onboarding` passed as props.

---

## 5. Input Method Coverage

### Three input methods supported

| Method | Platform | Activation | Zona 3 reminder |
|---|---|---|---|
| Touch | iOS/Android (mobile) | Virtual joystick + action buttons in `controlsSlot` | Touch glyphs (`◀ ▶`, `JUMP`, `DASH`, `SLIDE`) |
| Keyboard | Web / desktop | `keydown`/`keyup` listeners on `window` | Key glyphs (`← →`, `↑ / Space`, `Shift / K`, `↓ / S`) |
| Gamepad | Web Gamepad API | `navigator.getGamepads()` polling loop | Gamepad glyphs (`D-Pad / L`, `A`, `X`, `B`) |

### Input method switching

- `setInputMethod("touch" \| "keyboard" \| "gamepad")` called only on **deliberate input**: touch begin, new key press, gamepad button press / stick movement past deadzone.
- Mouse movement and stick drift are **ignored** for method switching (UX spec §C3).
- The last deliberate input method determines which glyph set shows.

### Skip activation without pointer

- Skip button is focusable; receives keyboard/gamepad focus.
- Activated via `Enter`/`Space` (keyboard) or `A`/`Cross` (gamepad) when focused.
- Focus wraps within the onboarding UI (`cycleOnboardingModalFocusIndex`).
- Focus order during gameplay: `[Saltar tutorial ↷]` is the single focusable HUD element; focus wraps within onboarding UI.

### Focus management for keyboard/gamepad

| Context | Initial focus | Trap | Dismiss |
|---|---|---|---|
| Pause overlay (Zona 4) | `Continuar` (index 0) | Tab/D-pad cycles `Continuar` ↔ `Volver al menú`, wraps | `Continuar`, `Esc`, `B`, `Start` |
| Skip confirmation (Zona 4) | `Cancelar` (index 0, safe default) | Tab/D-pad cycles `Cancelar` ↔ `Sí, saltar`, wraps | `Cancelar`, `Esc`, `B` (cancels modal, does NOT open pause) |
| Restore focus | Returns to invoking control on modal close | — | `restorePreModalFocus()` (web) |

### Platform back handling

| Platform | Trigger | Action |
|---|---|---|
| Web | `Esc` or `P` | Opens pause overlay; closes modal if open |
| Android | System back | `BackHandler.addEventListener("hardwareBackPress")` → `handleBackOrPause()` |
| iOS | **No hardware back** | Open Question #2 — proposal: small exit icon on touch only (NOT yet implemented). No iOS device available for testing. |
| Gamepad | `Start`/`Menu` | Opens pause overlay; `B`/`Circle` cancels skip or closes pause |

---

## 6. Engine-Specific Gotchas

### 6.1 Dual-backend rendering parity (BLOCKER)

- `components/CanvasRenderer.tsx` returns `null` when `Platform.OS !== "web"` (line 123). The gameplay canvas renders **only on web** via Canvas2D. On iOS/Android native, `canvasSlot` renders nothing.
- **Consequence:** Onboarding UI (RN components) renders on all platforms, but the underlying level canvas is absent on native. The onboarding screen cannot ship on mobile until a Skia renderer path (`@shopify/react-native-skia` via `@arcadekernel/renderer-skia`) is wired into `CanvasRenderer` or a native equivalent is provided.
- **Verification requirement:** Any rendering/layout change must be verified on both Canvas2D (web) and Skia (native). Currently impossible on native because there is no Skia canvas component.

### 6.2 Hint overlay is screen-fixed, NOT world-anchored

- UX spec requires hints to be "world-anchored layer below Zona 4 ... positioned near player or relevant obstacle; never covers player or target."
- Current `OnboardingHintOverlay` renders via `missionSlot` (a screen-fixed slot in `GameLayoutShell`), not anchored to the player's world position. The glyphs (`➜`, `◠`, `◉`) are unicode text, not the sprite assets from the visual spec asset manifest (`ghost_trail_silhouette`, `hint_arrow`).
- **Gap:** World anchoring requires reading `OnboardingActiveHint.worldX/worldY` and projecting through the camera transform — no existing helper does this for the HUD layer.

### 6.3 Theme token file is TypeScript-only (not consumable by Skia)

- `PlatformerOnboardingHudTokens` and `resolvePlatformerTheme()` live in `src/games/platformer/mods/` (TypeScript). If any part of the onboarding visual treatment were ever drawn by Skia on native, the tokens would need to be exposed to native rendering code. Currently not an issue because HUD is RN-only, but relevant if Skia canvas is added later.

### 6.4 No iOS exit-to-menu trigger (Open Question #2, unverified)

- `src/app/platformer/index.tsx` handles Android `BackHandler` and web `Esc`, but **no iOS-specific exit control** exists. The visual spec references an iOS exit icon but it is not implemented.
- No iOS device available for testing (UX spec Open Question #2). Do not ship iOS without validating the exit trigger.

### 6.5 Gamepad polling runs on `requestAnimationFrame`, not simulation tick

- The gamepad UI navigation loop (`pollGamepadUI`) runs at display refresh rate, decoupled from the fixed 60 Hz simulation timestep. This is fine for UI navigation but means gamepad input for gameplay (movement/jump) is separate from `TouchInputState` polling — ensure no double-handling between `gamepadIndexRef` polling and `PlatformerInputSystem`.

### 6.6 `KeyP` pause key conflicts with gameplay jump

- `PlatformerGame.ts:127` sets `pauseKey: "KeyP"`. The app screen's keyboard listener (line 618) treats `Escape`/`KeyP` as pause toggle. Ensure `P` does not also trigger gameplay jump (it maps to dash in some segments per `ONBOARDING_SEGMENT_METADATA`). Current code guards: `KeyP` only closes pause when pause modal is open; otherwise it toggles pause. Verified no conflict in current implementation.

### 6.7 Modal focus trap relies on DOM `document.activeElement` (web only)

- `restorePreModalFocus()` uses `document.activeElement` — web-only. On native, focus restoration relies on `AccessibilityInfo.setAccessibilityFocus`. Test both platforms.

### 6.8 `useFieldRect()` throws outside `GameLayoutShell`

- `OnboardingHud.tsx` uses `useOptionalGameLayoutShell()` (safe, returns null outside shell). Do not switch to `useGameLayoutShell()` in standalone component tests.

---

## 7. Implementation Notes for ui-programmer

### File locations

| Concern | File |
|---|---|
| Presentational components | `src/components/platformer/OnboardingHud.tsx` |
| Pure logic helpers | `src/components/platformer/OnboardingHudLogic.ts` |
| Barrel exports | `src/components/platformer/index.ts` |
| Screen composer / shell wiring | `src/app/platformer/index.tsx` |
| Theme tokens | `src/games/platformer/mods/types.ts` (`PlatformerOnboardingHudTokens`) |
| Theme mods | `src/games/platformer/mods/sumi-e/SumiETheme.ts`, `classic/ClassicTheme.ts` |
| Theme registry | `src/games/platformer/mods/registry.ts` (`resolvePlatformerTheme`) |
| Segment metadata + input gates | `src/games/platformer/systems/OnboardingSegmentSystem.ts` |
| Hint system | `src/games/platformer/systems/OnboardingHintSystem.ts` |
| Tests | `src/components/platformer/__tests__/OnboardingHudLogic.test.ts`, `OnboardingHudEdgeCases.test.ts`, `OnboardingAccessibility.test.ts`, `OnboardingSoakStress.test.ts` |

### Component patterns to follow

- **Zero `setState` for gameplay state:** Read `gameState.onboarding.*` as props; use local React state only for ephemeral presentation (focus ring, enter animation scale).
- **Theme-driven:** Every color resolves via `tokens.<name>` from `PlatformerOnboardingHudTokens`. Zero hardcoded hex in UI components.
- **Hit targets:** All interactive elements `minWidth`/`minHeight` ≥ 44px; use `hitSlop` padding to exceed visual target.
- **Accessibility:** `accessibilityRole`, `accessibilityLabel`, `accessibilityHint`, `accessibilityState`, `aria-modal`, `accessibilityViewIsModal`, `nativeID` for headers, `focusControlNode()` for focus management.
- **Reduced motion:** Respect `reducedMotion` prop — instant swaps, no pulses/bobs/slides, opacity-only or cut modals.
- **Animations:** `Animated.timing` with `useNativeDriver: true` for enter (150ms, scale 0.96→1.0) and pulses (key_pulse 1.0→1.15→1.0, 1000ms loop).

### Event naming conventions

- All events: `onboarding:*` lowercase colon-separated (per technical preferences §Naming Conventions).
- Existing: `onboarding:skip_requested`, `onboarding:skip_cancelled`, `onboarding:skip_confirmed`, `onboarding:pause_toggled`, `onboarding:exit_to_menu`, `onboarding:mechanic_learned`, `onboarding:hint_shown`, `onboarding:completed`, `onboarding:segment_entered`, `onboarding:skipped`.
- Do not introduce new event names without checking for collisions.

### Theme token resolution via `resolvePlatformerTheme(...)`

```ts
const theme = resolvePlatformerTheme(gameTheme); // "sumi-e" | "classic"
const tokens = theme.hud; // PlatformerOnboardingHudTokens
```
- `resolvePlatformerTheme(themeOrId?)`: `"sumi-e"` → `sumiETheme`; everything else → `classicTheme`.
- High-contrast: `resolveOnboardingHudTokens(theme, highContrast=true)` → `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` (≥ 7:1).
- Never hardcode a hex. Any new aesthetic → new theme mod under `src/games/platformer/mods/<theme-id>/` implementing `PlatformerThemeModule`, registered in `registry.ts`.

### What must NOT be done (forbidden patterns)

| Forbidden | Why |
|---|---|
| `Math.random()` in simulation | Breaks determinism/rollback; use `world.gameplayRandom` |
| Mutable gameplay state in System instance fields | Breaks snapshot rewindability |
| React Native / Expo / Skia imports in `packages/core`, `packages/network`, `server` | Platform-agnostic boundary |
| `as any`, `as unknown`, `as never` | Type safety (`check:ratchet`) |
| Dynamic `require()` for sprite assets | Use `SpritePipeline.ts` static generation |
| Hardcoded hex in onboarding UI components | Theme/mod independence (non-negotiable) |
| `.tsx` presentation files under `src/games/platformer/` | Presentation belongs in `src/components/` |
| `HudAlertRail` usage | Not confirmed free for platformer (pilots only) |
| Reusing `DEFAULT_HUD_TOKENS` / `HUD_ACCENT_TOKENS` (cyan/amber) | Belongs to classic/space aesthetic; must not overwrite |

### Blockers preventing implementation from starting

1. **No native canvas renderer** — `CanvasRenderer.tsx` returns `null` on `Platform.OS !== "web"`. Onboarding cannot ship on iOS/Android until Skia path is wired. (Highest priority blocker.)
2. **No iOS exit-to-menu trigger** — Open Question #2 unresolved; no iOS device for testing.
3. **Hint not world-anchored** — `OnboardingHintOverlay` is screen-fixed via `missionSlot`; spec requires world anchoring near player/obstacle.
4. **Hint glyphs are unicode, not sprite assets** — Visual spec asset manifest (`ghost_trail_silhouette`, `hint_arrow`) not used.

### Recommended order of work (if resuming implementation)

1. Wire Skia renderer path into `CanvasRenderer` (or provide native canvas component) to unblock mobile.
2. Implement iOS exit-to-menu trigger (pending PO confirmation).
3. World-anchor `OnboardingHintOverlay` to player position using `OnboardingActiveHint.worldX/worldY` + camera projection.
4. Replace unicode hint glyphs with sprite assets from the visual design spec manifest.
5. Run `pnpm run check:agent-guardrails`, `pnpm run ci`, `pnpm run test:ci`, `pnpm run test:games:ci` before declaring complete.

### Verification commands

```
pnpm run check:agent-guardrails
pnpm run ci
pnpm run test:ci
pnpm run test:games:ci
pnpm run sprites:validate
pnpm run sprites:build -- --check
```

---

## 8. Open Questions from UX Spec (relevant to UI)

| # | Question | Status | UI impact |
|---|---|---|---|
| 2 | iOS exit-to-menu trigger | Unverified — no iOS device | No iOS exit icon implemented yet |
| 4 | `key_pulse` pulses inside Zona 3 reminder | Proposed as implemented | `resolveKeyPulseTargetAction` + pulsing keycap in `OnboardingControlsReminder` |
| 5 | Labeling hint form needed? | Not needed (assumption) | No new hint type implemented |
| 9 | Screen reader over canvas | Unverified | RN semantic layer + ARIA live region implemented; canvas-specific a11y not validated |

---

**End of review.** This document is a review only — no implementation code was written or modified.