# Interaction Patterns — Platformer Onboarding

**Status:** Created during Phase 3 (Implementation) of the `/team-ui` pipeline.
**Scope:** Platformer onboarding screen only. All patterns below are new — no prior `design/ux/interaction-patterns.md` existed.
**Relationship to UX spec:** These patterns implement and document the interaction behavior specified in `design/ux/onboarding.md` (Zones 1/3/4, states, interaction map, accessibility) and the visual design specs (Parts 1–4). They do not modify the UX spec.

---

## 1. Input-Adaptive Controls Reminder (Zona 3)

**Intent:** Show the player exactly the inputs active in the current segment, using the glyph set matching their last deliberate input method.

**Trigger:** Onboarding active; `SEGMENT_INPUT_GATES[currentSegment]` defines the active input set.

**Behavior:**
- The reminder displays only inputs unlocked for the current segment (e.g., `["moveLeft", "moveRight", "jump"]`).
- Glyph sets are mutually exclusive: keyboard (`← →`, `↑ / Space`), gamepad (`D-Pad / L`, `A`, `X`, `B`), or touch (virtual joystick + action buttons).
- The active glyph set switches **only on deliberate input**: a new key press, gamepad button press, or touch begin.
- Mouse movement and stick drift (within deadzone) are ignored and do **not** switch the glyph set.
- The last deliberate input method determines which glyph set shows until the next deliberate input on a different method.
- When `key_pulse` hint is active, the target action item pulses (scale 1.0 → 1.15 → 1.0, 1s loop). Under `prefers-reduced-motion`, the pulse is replaced with a static bold outline highlight.

**Pattern name:** `onboarding.input-adaptive-controls-reminder`

**Acceptance criteria coverage:** UX spec AC2.

---

## 2. Zona 4 Modal Focus Trap (Pause & Skip Confirmation)

**Intent:** Ensure keyboard/gamepad users can navigate modal actions without losing focus to the canvas or background, and restore focus when the modal closes.

**Trigger:** Any Zona 4 modal opens (Pause overlay or Skip confirmation).

**Behavior:**
- Focus is trapped inside the modal while it is open; Tab / D-pad cycles between the modal's buttons and wraps.
- Safe default focus: `Continuar` on Pause modal, `Cancelar` on Skip confirmation modal (safe default — never the destructive action).
- `Esc` / `B` / `Circle` cancels the Skip modal (returns to gameplay, does **not** open Pause) and closes the Pause overlay (resumes gameplay).
- `Enter` / `Space` (keyboard) or `A` / `Cross` (gamepad) confirms the focused button.
- On modal close, focus returns to the invoking control (Skip button for Skip modal; gameplay for Pause modal).
- Only one modal occupies Zona 4 at a time. Skip modal takes priority over Pause if both are triggered.

**Pattern name:** `onboarding.zona4-modal-focus-trap`

**Acceptance criteria coverage:** UX spec AC5, accessibility focus-management requirements.

---

## 3. Skip Confirmation with Modal Priority

**Intent:** Prevent accidental tutorial skipping while keeping the skip path frictionless for experienced players.

**Trigger:** Player activates `Saltar tutorial ↷` (touch, click, Enter/Space on focus, A/Cross on gamepad focus).

**Behavior:**
- Activation pauses simulation (`IsPaused = true`) and opens the Skip confirmation modal.
- The modal body states the consequence (`Saltarás el tutorial`) and notes replay availability (`(Replay disponible desde el menú)`).
- `Cancelar` (default focus) or `Esc`/`B` dismisses the modal and resumes gameplay without opening Pause.
- `Sí, saltar` confirms, emits `onboarding:skip_confirmed`, and transitions (Level 1 if first-time; Main Menu if replay).
- The skip button is always visible during onboarding but styled with low visual weight (not a primary action).
- Skip activation without pointer: the skip button receives keyboard/gamepad focus and is activatable via Enter/Space or A/Cross when focused.

**Pattern name:** `onboarding.skip-confirmation-with-modal-priority`

**Acceptance criteria coverage:** UX spec AC5, AC6.

---

## 4. Screen Reader Announcements (Semantic Accessibility Layer)

**Intent:** Deliver meaningful, non-spammy announcements for significant onboarding events independent of the Skia/Canvas rendering layer.

**Trigger:** Segment transition, hint appearance, modal open/close, tutorial completion.

**Behavior:**
- Uses React Native `AccessibilityInfo.announceForAccessibility` (native) and DOM `aria-live` equivalents (web).
- Segment transitions: one polite announcement (`Segmento N de 10 · <Mecánica>`).
- Hint appearance: announced once when displayed (not every frame).
- Modal opening: moves accessibility focus to the modal heading or first actionable element.
- Modal closing: restores focus to the invoking control.
- Tutorial completion: high-priority announcement.
- Announcements do **not** occur every frame or for continuously changing gameplay values.
- No duplicate announcements between visual and semantic layers.
- Individual Skia/Canvas drawing primitives are **not** treated as independently accessible controls.

**Pattern name:** `onboarding.screen-reader-announcements`

**Acceptance criteria coverage:** UX spec accessibility section (AC1–AC9 of screen reader criteria).

---

## 5. Gamepad Modal Navigation

**Intent:** Full gamepad-only navigation through all interactive onboarding elements without mouse-like precision.

**Trigger:** Gamepad connected; onboarding active.

**Behavior:**
- D-pad / Left Stick left-right navigates between modal buttons.
- `A` / `Cross` confirms the focused action; `B` / `Circle` cancels or closes.
- `Start` / `Menu` opens the Pause overlay during gameplay.
- Skip button receives gamepad focus when UI focus is active; `A` / `Cross` activates it.
- No interaction requires pointer/mouse-like precision on gamepad.

**Pattern name:** `onboarding.gamepad-modal-navigation`

**Acceptance criteria coverage:** UX spec accessibility (gamepad-only navigation), interaction map.

---

## 6. Reduced-Motion Degradation

**Intent:** Replace decorative motion with static high-contrast indicators when `prefers-reduced-motion` is enabled.

**Trigger:** `prefers-reduced-motion` media query or native reduce-motion setting.

**Behavior:**
- `key_pulse`: static bold ink outline highlight instead of scale pulse.
- `ghost_trail`: static semi-transparent silhouette at key jump apex/takeoff instead of trajectory playback.
- `arrow`: static arrow near target instead of directional bob.
- `timing`: indicator tick without shake/flash; static high-contrast bracket on sweet-spot.
- Modals: instant show/hide (no scale/slide); 150ms scrim fade becomes opacity-only or cut.
- Segment progress: immediate text swap (no underline sweep or slide).
- Screen enter/exit: instant cut or 100ms opacity-only crossfade.
- Celebration VFX: no particles; text swap only in Zona 1.
- Controls reminder input switch: immediate swap (no crossfade).

**Pattern name:** `onboarding.reduced-motion-degradation`

**Acceptance criteria coverage:** UX spec AC3 (reduced-motion variant), accessibility motion-reduction requirement.

---

## 7. Hit-Target Minimum (44×44px)

**Intent:** All interactive elements meet minimum accessible touch target size.

**Behavior:**
- Skip button: 44×44px minimum hit target (48×48 recommended for primary touch action buttons per AGENTS.md §6).
- Modal buttons: 44×44px minimum, ideally 180×48px.
- Touch joystick base: 64×64px; touch action buttons: 44×44px minimum.
- iOS exit icon: 44×44px (when implemented).
- All touch controls include `hitSlop` padding to exceed the visual target.

**Pattern name:** `onboarding.hit-target-minimum`

**Acceptance criteria coverage:** UX spec accessibility touch-target requirement, AC4/AC10.

---

## 8. Theme-Driven Visual Tokens (Zero Hardcoded Palette)

**Intent:** All onboarding UI colors resolve from the active theme mod via `resolvePlatformerTheme(...)`, never hardcoded hex.

**Behavior:**
- `surface.paper` / `surface.paperLight` for panel and modal backgrounds.
- `text.primary` / `text.secondary` for text.
- `accentPrimary` / `accentDanger` for accents and destructive actions.
- `modalScrim` (text.primary @ 0.72 alpha) for modal scrim.
- High-contrast override (`>= 7:1`) available via `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS`.
- No modification of `classic` theme or any other game's aesthetic. New aesthetics are added as independent theme mods under `src/games/platformer/mods/<theme-id>/`.

**Pattern name:** `onboarding.theme-driven-tokens`

**Acceptance criteria coverage:** UX spec AC4, Theme & Mod Independence (Non-Negotiable).

---

## 9. Touch Controls Visibility by Pointer Type

**Intent:** Show on-screen touch controls only where touch is the primary input, so desktop web players are not blocked by virtual joysticks or action buttons covering the canvas.

**Trigger:** Every game screen that renders `controlsSlot` (virtual joystick, drag zone, action buttons) through `GameLayoutShell`.

**Behavior:**
- Native platforms (iOS/Android): controls are always shown — touch hardware is the primary input.
- Web with a coarse primary pointer (`(pointer: coarse)` media query, e.g. phone/tablet touch screen): controls are shown.
- Web with a fine primary pointer (mouse/trackpad): controls are hidden (`controlsSlot` renders `null`); the canvas and HUD receive all pointer events. Keyboard and gamepad input systems are unchanged and remain fully usable.
- The decision lives in `useShowTouchControls()` (`src/hooks/useShowTouchControls.ts`), delegating detection to `useTouchDevice()` and exposing the pure policy `resolveShowTouchControls(platformOS, isTouchDevice)` for tests.
- Hybrid devices re-evaluate when the coarse-pointer media query changes (touch vs mouse).
- Existing per-screen conditions (e.g. hidden on game over or pause) compose with this gate: `showTouchControls && <screen condition>`.

**Pattern name:** `shared.touch-controls-visibility-by-pointer-type`

**Acceptance criteria coverage:** UX audit fix — desktop web touch controls hidden (Fix E); input adaptability for pointer type.

---

## Open Questions Carried Into Implementation

| # | Question | Status | Impact on patterns |
|---|----------|--------|-------------------|
| 1 | iOS exit-to-menu trigger (Open Question #2) | Pending PO | iOS exit icon pattern not yet implemented; exit-to-menu uses platform back → Pause overlay → "Volver al menú" |
| 2 | key_pulse target inside controls reminder (Open Question #4) | Implemented | key_pulse pulses the target action item inside Zona 3 controls reminder (no separate floating element) |
| 3 | Labeling hint form (Open Question #5) | Not needed | No new hint type; current 4 hint types suffice |
| 4 | Skip confirmation text content (Open Question #6) | Not decided | Modal body uses existing `skip_confirm_prompt` ("Saltarás el tutorial") |
| 5 | Required languages beyond en/es (Open Question #7) | MVP: en/es only | Localization scope limited to English + Spanish |
| 6 | ghost_trail contrast alpha (Open Question #8) | Provisional 0.3 | Alpha 0.3 used pending Art Director verification ≥3:1 |
| 7 | accentDanger text contrast (~4.2:1) | Mitigated | "Sí, saltar" uses `accentDanger` border + text with ink outline consideration; confirmed 4.9:1 when pressed on danger bg |

---

*End of interaction patterns document.*
