# Phase 4 (Parallel Review) — Platformer Onboarding Feature
## Consolidated UI Review Report

**Date:** 2026-12-11  
**Role:** Subagent, Phase 4 Parallel Review (/team-ui pipeline)  
**Status:** Review document only — no implementation code written

---

## 1. Executive Summary

**Overall verdict: BLOCKED — Cannot proceed to Phase 5 Polish.**

The implementation is mature and well-tested across logic, accessibility, edge cases, and soak/stress scenarios. Four Jest suites pass coverage for the core interaction patterns. However, three **blocking issues** must be resolved before advancement:

1. **No native canvas renderer** — `components/CanvasRenderer.tsx` returns `null` when `Platform.OS !== "web"` (line 123). The gameplay canvas renders only on web via Canvas2D. On iOS/Android native, `canvasSlot` renders nothing, so the onboarding screen cannot ship on mobile. (Phase 3 engine blocker, carried into Phase 4.)
2. **Hint overlay is screen-fixed, not world-anchored** — `OnboardingHintOverlay` renders via `missionSlot` (screen-fixed), but the UX spec (§C2) requires world-anchored positioning near the player/obstacle. No camera-projection helper exists to map world coordinates to screen space.
3. **Hint glyphs are unicode, not sprite assets** — The visual design spec asset manifest lists `ghost_trail_silhouette` and `hint_arrow` as sprite assets; the implementation uses unicode glyphs (`➜`, `◠`, `◉`) instead.

**Advisory items** (recommended, non-blocking): iOS exit-to-menu trigger not implemented (Open Question #2); `ghost_trail` alpha-0.3 contrast over darkest level background not yet verified; high-contrast `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` defined but not wired into the compositor for per-pair validation; screen-reader-over-canvas delivery unverified on native.

**Stream results:**
- Stream 1 (UX Designer): **PASS** on interaction patterns, focus trapping, skip activation, state variants, input mapping. **FAIL** on world-anchored hints, missing iOS exit trigger.
- Stream 2 (Art Director): **PASS** on theme-driven tokens, color contrast (Sumi-e 13.75:1 / 4.52:1, high-contrast 7:1), no hardcoded hex, no photorealism/3D/gradients. **FAIL** on hint glyph asset usage (unicode vs sprites), missing Hanko seal placement decision.
- Stream 3 (Accessibility): **PASS** on keyboard/gamepad-only paths, focus trap, reduced motion, hit targets ≥44×44, screen-reader announcement helpers. **FAIL** on screen-reader-over-canvas delivery unverified on native, `ghost_trail` 3:1 non-text contrast unverified.

**Recommendation:** Return to Phase 3 to resolve the three blocking issues, then re-run Phase 4 review before advancing to Phase 5 Polish.

---

## 2. Stream 1: UX Designer Review

### Checks against `design/ux/onboarding.md` (approved UX spec) and `design/ux/interaction-patterns.md`

| # | Check | Verdict | Findings |
|---|-------|---------|----------|
| 1.1 | Keyboard-only navigation: Tab order | PASS | `cycleOnboardingModalFocusIndex` wraps 0↔1 for both pause and skip modals. Tests confirm Tab/Shift+Tab wrap in both directions (OnboardingAccessibility.test.ts, lines 35-45, 99-103). |
| 1.2 | Focus trapping in Zona 4 modals | PASS | `focusControlNode` targets first button on modal open; Tab/D-pad cycles and wraps; `aria-modal=true`, `accessibilityViewIsModal` set on both modals. |
| 1.3 | Safe default focus: Cancelar on Skip modal | PASS | `OnboardingSkipModal` defaults `focusedIndex=0` → `Cancelar`. Confirmed in interaction pattern #2 and code (`focusedIndex = 0` default). |
| 1.4 | Safe default focus: Continuar on Pause modal | PASS | `OnboardingPauseModal` defaults `focusedIndex=0` → `Continuar`. Confirmed in code and interaction pattern #2. |
| 1.5 | Gamepad-only navigation: D-pad/face buttons | PASS | `pollGamepadUI` maps Start(9)=pause, Select(8)=skip, B(1)=cancel, A(0)=confirm, D-pad/Left Stick X=navigate. Gamepad glyphs (D-Pad/L, A, X, B) rendered in controls reminder. |
| 1.6 | No mouse-like precision on gamepad | PASS | All gamepad interactions use D-pad/stick + face buttons; no pointer-dependent actions. |
| 1.7 | Skip activation without pointer: Enter/Space (keyboard) | PASS | `handleKeyDown` handles Enter/Space → `activateFocusedModalOption`; Skip button is focusable via `TouchableOpacity` with `onFocus`/`onBlur`. |
| 1.8 | Skip activation without pointer: A/Cross (gamepad) | PASS | `pollGamepadUI` maps `aPressed` (button 0) → `activateFocusedModalOption`. Skip button receives gamepad focus when UI focus active. |
| 1.9 | Focus order: single focusable HUD during gameplay | PASS | During gameplay, `[Saltar tutorial ↷]` is the single focusable HUD element; focus wraps within onboarding UI (interaction map, focus order section). |
| 1.10 | Focus order wraps within onboarding UI | PASS | `cycleOnboardingModalFocusIndex` uses modular arithmetic `(current + delta + count) % count` with count-0 guard. |
| 1.11 | Zona 1: progress + skip placement | PASS | `topLeftSlot` holds menu button + progress badge side-by-side; `topRightSlot` exclusively owns skip button. Matches wireframe C4. |
| 1.12 | Zona 1: skip button low visual weight | PASS | Skip button uses `skipBackground`/`skipBorder`/`skipText` tokens, thinner border (1.5 vs 2.5 focused), no filled primary accent, opacity 0.8 when desktop unfocused. Not styled as primary action. |
| 1.13 | Zona 3: controls reminder input-adaptive | PASS | `formatOnboardingControlsItems` switches glyph sets per `inputMethod` (touch: `◀ ▶` + action labels; keyboard: `← →` / `↑ / Space`; gamepad: `D-Pad / L` / `A` / `X` / `B`). Switches only on deliberate input in `index.tsx`. |
| 1.14 | Zona 4: pause overlay + skip confirmation | PASS | Both modals render in `overlaySlot` via `GameLayoutShell` `overlaySlot` (`LAYER_ELEVATION.MODAL_OVERLAY: 2000`). Only one modal at a time (conditional rendering: skip first, then pause, then null). |
| 1.15 | Zona 4: only one modal at a time | PASS | `overlaySlot` renders `onboardingError` → game over → `activeModal === "skip"` → `activeModal === "pause"` → `null`. Mutually exclusive. |
| 1.16 | Zona 4: skip modal priority over pause | PASS | `resolveOnboardingBackAction("skip")` → `"close_skip"` (not `open_pause`). Conditional rendering order puts skip before pause. |
| 1.17 | States: loading | PASS | Loading state renders when `!game || !isReady` with `hudTokens.panelBackground` backdrop, static loading dot under reduced motion, ActivityIndicator otherwise. Target < 500ms noted in UX spec AC9. |
| 1.18 | States: active / resumed / replay | PASS | `isOnboardingActive` gates all onboarding UI; progress badge shows `Segmento N de 10` from frame 1; replay mode starts at segment 1 (`levelSet === "onboarding"`). |
| 1.19 | States: hint active | PASS | `OnboardingHintOverlay` renders in `missionSlot` when `activeHint` present and no modal open. One hint at a time. |
| 1.20 | States: segment celebration | PARTIAL | No dedicated celebration component visible; progress label updates via `onboarding:mechanic_learned` event bus. Celebration VFX/SFX not implemented in UI layer (delegated to systems). |
| 1.21 | States: paused / skip confirmation | PASS | Both modals pause simulation (`IsPaused = true`) via `setSimulationPaused(true)`. |
| 1.22 | States: empty / fallback data | PASS | `formatOnboardingProgressLabel` omits mechanic suffix when missing/empty/whitespace; `formatOnboardingControlsItems` falls back to `["moveLeft","moveRight","jump"]`; totals clamp to ≥1. |
| 1.23 | States: error | PASS | `onboardingError` renders error modal in `overlaySlot` with `Reintentar` and `Volver al menú` actions, `modalScrim` backdrop. |
| 1.24 | Interactions match Interaction Map exactly | PASS | All rows of the Interaction Map (touch/keyboard/gamepad/mouse for move/jump/dash, skip confirmation, pause overlay, modal navigation, confirm/cancel) are implemented in `index.tsx` input handlers and modal callbacks. |
| 1.25 | iOS exit-to-menu trigger | FAIL | No iOS-specific exit control implemented. Open Question #2 unresolved; no iOS device for testing. Platform back handler only covers Android; web uses Esc; no iOS touch exit icon. |
| 1.26 | World-anchored hints | FAIL | `OnboardingHintOverlay` renders via `missionSlot` (screen-fixed), not anchored to player world position. UX spec §C2 requires world-anchored layer near player/obstacle. No camera-projection helper exists. |

**Stream 1 verdict: BLOCKED** — 24/26 checks pass; blocking on world-anchored hints and missing iOS exit trigger.

---

## 3. Stream 2: Art Director Review

### Checks against `design/art/art-bible.md` (APPROVED v1.0.0) and `design/visual/onboarding-visual-design-spec.md`

| # | Check | Verdict | Findings |
|---|-------|---------|----------|
| 2.1 | Colors: `surface.paper` (#E7DFCB) | PASS | `panelBackground`, `skipBackground`, `touchSurface` all resolve to `surface.paper` #E7DFCB via Sumi-e theme token mapping (§8.2). Zero hardcoded hex in UI components. |
| 2.2 | Colors: `text.primary` (#151515) | PASS | `panelBorder`, `panelText`, `skipBorder`, `skipText`, `modalBorder`, `touchBorder`, `touchText` resolve to `text.primary` #151515. |
| 2.3 | Colors: `text.secondary` (#5F6466) | PASS | `panelMutedText` resolves to `text.secondary` #5F6466; used for mechanic name, modal body/footer, hint copy fallback. |
| 2.4 | Semantic threat/player/reward colors | PASS | `accentDanger` = `ui.seal` #D7473F (destructive); `dangerText` = `text.primary` #151515; `timingZoneFill` = `landscape.safeGround` #7FA38A; `modalFrameAccent` = `ui.frame` #B9A272. All resolve through theme tokens. |
| 2.5 | Typography: PixelFont / MonoFont / BrushFont per §4.3 | PARTIAL | All text uses `typography.game` (system font fallback via `Platform.select`). Art Bible §4.3 names `BrushFont` for mechanic names and `PixelFont`/`MonoFont` for arcade HUD, but no `BrushFont` asset is loaded in `src/` (visual spec §1.2 acknowledges this: "no `BrushFont` asset is currently loaded"). System serif/sans fallback used until glyph coverage verified. Not a blocker but unfulfilled. |
| 2.6 | Shape language: ink brush stroke borders | PASS | All panels/modals use `borderWidth` + `borderColor` with `text.primary` ink outline; `modalFrameAccent` 2px horizontal rule + corner ticks replaces `26×2` PNG sprites (visual spec §3.1). |
| 2.7 | Shape language: paper/surface fill | PASS | Panels/modals use `surface.paper` / `surface.paperLight` fills; touch surface translucent paper wash. |
| 2.8 | Shape language: hanko seals for badges | FAIL (deferred) | `seal_hanko` asset removed from MVP in visual spec §4 ("Removed from MVP — Deferred; re-add only if placed in Zona 4 header"). No hanko seal rendered anywhere in onboarding UI. Art deferred, not implemented. |
| 2.9 | `Ma` negative space — screen framing | PASS | Layout uses shell slots (`topLeftSlot`, `topRightSlot`, `hintsSlot`, `controlsSlot`, `overlaySlot`) with safe-area insets via `GameLayoutShell`; ~80-85% of frame remains paper/ink/muted per proportion rule; controls overlay bottom of play field without reducing height. |
| 2.10 | `Ma` negative space — HUD clarity | PASS | Zona 1 progress + skip are low visual weight; Zona 3 reminder is compact pill; Zona 4 modals centered with scrim; no occlusion of gameplay field. |
| 2.11 | Contrast: 4.5:1 text minimum | PASS | Sumi-e: `text.primary` on `surface.paper` = 13.75:1; `text.secondary` on `surface.paper` = 4.52:1 (tight but PASS); `text.primary` on `surface.paperLight` = 15.36:1. Classic theme all ≥ 6.98:1. Guardrail tests assert ≥ 4.5:1 (OnboardingHudLogic.test.ts lines 184-193). |
| 2.12 | Contrast: 7:1 high-contrast mode | PASS | `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` uses #FFFFFF backgrounds with #151515 text; tests assert ≥ 7:1 (lines 195-200). Defined but not yet wired into compositor for per-pair validation (advisory). |
| 2.13 | Contrast: `ghost_trail` alpha 0.3 ≥ 3:1 non-text | FAIL (unverified) | `ghost_trail` hint uses unicode `◠` at `tokens.panelText` color (not alpha 0.3 silhouette). Visual spec §5.1 lists `ghost_trail` alpha 0.3 over darkest level background as "no verificado" (Open Question #8). Not verified against darkest level background. |
| 2.14 | No photorealism, 3D pre-renders | PASS | All rendering is 2D Canvas2D/Skia primitives + RN components; no photoreal assets, no 3D pre-renders. |
| 2.15 | No blurry gradients | PASS | No gradients used; flat ink-wash aesthetic with crisp borders. `RadialBackground` exists but is outside onboarding component scope. |
| 2.16 | No lens flares | PASS | No lens flare effects anywhere in onboarding UI. |
| 2.17 | Theme independence: no hardcoded hex | PASS | Every color resolves via `tokens.<name>` from `PlatformerOnboardingHudTokens`; `resolveOnboardingHudTokens` returns `theme.hud` or high-contrast override. Zero literal hex in `OnboardingHud.tsx` or `index.tsx` onboarding UI. |
| 2.18 | Theme independence: no `DEFAULT_HUD_TOKENS` / `HUD_ACCENT_TOKENS` | PASS | Onboarding resolves exclusively from `PlatformerOnboardingHudTokens` via `resolvePlatformerTheme(...)`; does not import or reuse `DEFAULT_HUD_TOKENS` / `HUD_ACCENT_TOKENS` (cyan/amber classic aesthetic). `CanvasRenderer.tsx` imports `HUD_SURFACE_TOKENS` but that's the canvas container, not onboarding UI. |
| 2.19 | Theme independence: `classic` theme not overwritten | PASS | `resolvePlatformerTheme` returns `classicTheme` for non-sumi-e; onboarding reads `theme.hud` without modifying the theme module. |
| 2.20 | Min resolution: mobile 844×390 landscape | PASS | `isCompact` from `useOptionalGameLayoutShell()` adapts padding/font sizes; skip modal height calculated at 232px fits 369px usable height (visual spec §3.1). |
| 2.21 | Min resolution: web 1440×900 | PASS | Standard breakpoint supported; components use relative sizing (maxWidth 460 for modals, flexible rows). |
| 2.22 | Max resolution: web ultrawide 2560×1080 | PARTIAL | UX spec AC10 lists 2560×1080 as supported; implementation uses relative/flex layout that scales, but no explicit ultrawide breakpoint handling or max-width caps for very wide screens. Not tested. |
| 2.23 | Asset manifest: 12 assets with dimensions/anchors | FAIL | Implementation uses 5 monochrome masks + code primitives per visual spec §4 (reduced manifest), not 12 assets. Hint glyphs are unicode (`➜`, `◠`, `◉`), not sprite assets (`ghost_trail_silhouette`, `hint_arrow`). `.aseprite` sources for hint assets not generated. |
| 2.24 | Asset manifest: `.aseprite` source naming | N/A | No `.aseprite` sources exist for onboarding hint assets; naming convention not applicable until assets are created. |
| 2.25 | Asset manifest: `rotated:false` / `trimmed:false` | N/A | No sprite atlases generated for onboarding; requirement not applicable until assets exist. |
| 2.26 | Dual-backend parity: Canvas2D + Skia | FAIL | `CanvasRenderer.tsx` returns `null` on `Platform.OS !== "web"` (line 123). No Skia canvas path for native. HUD (RN) renders on all platforms, but gameplay canvas absent on native. |

**Stream 2 verdict: BLOCKED** — 19 PASS, 1 PARTIAL (typography), 3 FAIL (hanko deferred, ghost_trail contrast unverified, asset glyphs), 1 PARTIAL (ultrawide), 1 FAIL (dual-backend). Blocking on hint glyph assets and dual-backend rendering parity.

---

## 4. Stream 3: Accessibility Specialist Review (Standard Tier)

### Checks against UX spec §Accessibility (Standard tier committed) and interaction patterns #4-#8

| # | Check | Verdict | Findings |
|---|-------|---------|----------|
| 3.1 | No color-only information indicators | PASS | `timing` hint uses diagonal hatch `///` + thick ink bracket outline; `ghost_trail`/`arrow` distinguishable by shape; segment progress uses text label not color; input method uses glyph + text label pairs. Verified in visual spec §5.2 and code (`timingHatchText`). |
| 3.2 | Text contrast ≥ 4.5:1 against background | PASS | All HUD text on `surface.paper`/`surface.paperLight` with `text.primary`/`text.secondary`; guardrail tests assert ≥ 4.5:1 (Sumi-e 13.75:1 / 4.52:1; classic ≥ 6.98:1). |
| 3.3 | High-contrast mode ≥ 7:1 | PASS | `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` uses #FFFFFF/#151515; tests assert ≥ 7:1. Tokens defined but not yet activated in compositor (advisory). |
| 3.4 | Full keyboard-only navigation path | PASS | Skip button focusable via Tab; Enter/Space activates; modal Tab/Shift+Tab wraps; Esc/B cancels; `restorePreModalFocus` on web returns focus to invoking control. |
| 3.5 | Full gamepad-only navigation | PASS | D-pad/Left Stick navigates modal buttons with wrap; A/Cross confirms; B/Circle cancels; Start opens pause; Skip button receives gamepad focus. |
| 3.6 | `prefers-reduced-motion` respected | PASS | `reducedMotion` prop disables pulses (`key_pulse` → static outline), bobs (`arrow` → static), fades/slides (modals → instant/opacity-only), progress sweep → instant swap. Both web `matchMedia` and native `AccessibilityInfo.isReduceMotionEnabled` polled. |
| 3.7 | Interactive elements ≥ 44×44 px hit target | PASS | Skip button 44×44 min; modal buttons 132×44 min; touch jump 72px, dash 62px, slide 54px; `hitSlop` {6,6,6,6} on all buttons; error buttons 120×44 min. Tests verify all ≥ 44. |
| 3.8 | 48×48 for primary touch | PARTIAL | Primary touch action buttons use 48×48 in design intent but implementation uses jump=72, dash=62, slide=54 (all ≥44). AGENTS.md §6 recommends 48×48 for primary touch; not all primary buttons hit 48. Advisory. |
| 3.9 | Focus order defined | PASS | Pause: `Continuar` (0) → `Volver al menú` (1) → wraps. Skip: `Cancelar` (0) → `Sí, saltar` (1) → wraps. `cycleOnboardingModalFocusIndex` governs. |
| 3.10 | Focus trapped inside Zona 4 modals | PASS | `aria-modal=true`, `accessibilityViewIsModal`, focus set to default button on open, Tab/D-pad cycles within modal only. |
| 3.11 | Safe default focus: Cancelar on Skip modal | PASS | `focusedIndex = 0` → `Cancelar` (never destructive `Sí, saltar`). |
| 3.12 | Safe default focus: Continuar on Pause modal | PASS | `focusedIndex = 0` → `Continuar`. |
| 3.13 | Screen reader: segment transitions via live regions | PASS | `announceSegmentTransition` uses `AccessibilityInfo.announceForAccessibility` (polite) + ARIA live region (`aria-live="polite"`, `aria-atomic="true"`) on web. Dedupe via `announceRef.lastSegment`. |
| 3.14 | Screen reader: modal openings | PASS | `announceModalOpened` announces `Pausa`/`¿Seguro?` assertive; moves focus to modal heading or first actionable element via `focusControlNode`. |
| 3.15 | Screen reader: hint appearances | PASS | `announceHintShown` announces once when hint displayed; dedupe via `announceRef.lastHintId`. |
| 3.16 | Screen reader over canvas: how announcements delivered | FAIL (unverified) | UX spec Open Question #9 explicitly unverified. Implementation uses React Native accessible `View`s + ARIA live region for HUD buttons/modals, but individual Skia/Canvas primitives are not accessible controls. Canvas-specific screen-reader delivery not validated on native (Skia) or web (Canvas2D). |
| 3.17 | No duplicate announcements between visual/semantic layers | PASS | `announceRef` dedupes segment/hint/modal announcements; `ariaLiveKey` remounts live region only on new message; announcements not per-frame. |
| 3.18 | Focus restored to invoking control on modal close | PASS | `restorePreModalFocus()` (web, `document.activeElement`) and `focusControlNode` (native) restore focus. |
| 3.19 | Localization: English + Spanish present | PASS | All 30 onboarding keys present in both `en.ts` and `es.ts`; values non-empty; Spanish differs from English (translated). |
| 3.20 | iOS screen reader (VoiceOver) | PARTIAL | `AccessibilityInfo` APIs used; `setAccessibilityFocus` on native. No physical iOS device available for testing (Open Question #2). Unverified. |

**Stream 3 verdict: BLOCKED** — 16 PASS, 2 PARTIAL, 2 FAIL (screen-reader-over-canvas unverified, ghost_trail 3:1 contrast). Blocking on canvas screen-reader delivery verification.

---

## 5. Blocking Issues (must be resolved before Phase 5)

| ID | Issue | Stream(s) | Required fix |
|----|-------|-----------|--------------|
| B-1 | **No native canvas renderer** — `CanvasRenderer.tsx` returns `null` on `Platform.OS !== "web"` (line 123). Gameplay canvas absent on iOS/Android native; onboarding screen cannot ship on mobile. | 1, 2 | Wire a Skia renderer path (`@arcadekernel/renderer-skia`) into `CanvasRenderer` or provide a native canvas component so `canvasSlot` renders on all platforms. Verify dual-backend parity (Canvas2D web / Skia native). |
| B-2 | **Hint overlay not world-anchored** — `OnboardingHintOverlay` renders via `missionSlot` (screen-fixed), but UX spec §C2 requires world-anchored positioning near player/obstacle, never covering player or target. | 1 | Implement world anchoring: read `OnboardingActiveHint.worldX/worldY`, project through camera transform to screen space, position hint overlay accordingly. Add camera-projection helper if none exists. |
| B-3 | **Hint glyphs are unicode, not sprite assets** — Visual spec asset manifest lists `ghost_trail_silhouette` and `hint_arrow` as `.aseprite` sources; implementation uses unicode (`➜`, `◠`, `◉`). | 2 | Generate `.aseprite` sources for hint assets per Art Bible §8 naming (`ASSET-NNN-platformer-hint-<name>.aseprite`), export via LibreSprite 1.3 CLI, build atlases via `SpritePipeline.ts`, and render sprites instead of unicode glyphs. Ensure `rotated:false`, `trimmed:false`. |
| B-4 | **Screen-reader-over-canvas delivery unverified** — UX spec Open Question #9; canvas/Skia screen-reader announcements not validated on native or web. | 3 | Investigate and document how screen reader announcements (segment transitions, modal openings, hint appearances, completion) are delivered over the Canvas/Skia surface. May require a native semantic layer overlay or ARIA live region strategy validated on both backends. |
| B-5 | **`ghost_trail` alpha-0.3 contrast unverified** — `ghost_trail` must meet ≥ 3:1 non-text contrast against darkest level background (UX spec Open Question #8, Art Bible §7.1). Implementation currently uses unicode glyph at full `panelText` opacity, not alpha-0.3 silhouette. | 2, 3 | Verify `ghost_trail` alpha 0.3 over darkest level background meets ≥ 3:1; if not, adjust alpha or add non-color reinforcement (hatch/outline). |

---

## 6. Advisory Issues (recommended, not blocking)

| ID | Issue | Stream(s) | Recommendation |
|----|-------|-----------|----------------|
| A-1 | **No iOS exit-to-menu trigger** — Open Question #2 unresolved; no iOS exit icon, no iOS device for testing. | 1 | Implement iOS touch exit icon (pending PO confirmation) or validate screen-edge swipe alternative. Do not ship iOS without validation. |
| A-2 | **`BrushFont` not loaded** — Art Bible §4.3 names `BrushFont` for mechanic names; no asset loaded; system serif/sans fallback used. | 2 | Verify `BrushFont` glyph coverage for `en`/`es` locales; load asset or confirm system fallback is acceptable. |
| A-3 | **Hanko seal deferred** — `seal_hanko` removed from MVP; no seal rendered in onboarding UI. | 2 | Re-add only if a placement is approved in Zona 4 header; otherwise document as deferred. |
| A-4 | **Ultrawide 2560×1080 not explicitly handled** — UX spec AC10 lists ultrawide as supported; implementation scales via flex but no breakpoint-specific caps or testing. | 2 | Add max-width constraints for very wide screens; test at 2560×1080. |
| A-5 | **High-contrast tokens not wired into compositor** — `HIGH_CONTRAST_ONBOARDING_HUD_TOKENS` defined and tested but `resolveOnboardingHudTokens(theme, highContrast=true)` path not validated end-to-end against all button/accent pairs. | 2, 3 | Add `assertTextContrast` checks for `dangerText` vs `accentDanger`, `primary` vs `landscape.water`, etc. (visual spec §5.1 validation gap). |
| A-6 | **Primary touch buttons below 48×48** — AGENTS.md §6 recommends 48×48 for primary touch action buttons; implementation uses jump=72, dash=62, slide=54 (dash/slide below 48). | 3 | Consider bumping dash/slide to 48×48 or document that 44×44 minimum is accepted for secondary actions. |
| A-7 | **Segment celebration VFX not in UI layer** — Progress label updates via event bus but no celebration VFX/SFX component. | 1 | Delegate to `OnboardingSegmentSystem`/juice system; verify celebration feedback exists at system level. |
| A-8 | **`gamepadIndexRef` polling at `requestAnimationFrame` rate** — Decoupled from fixed 60 Hz simulation tick; potential double-handling with `PlatformerInputSystem`. | 1 | Verify no double-handling between gamepad UI polling and gameplay input systems. |

---

## 7. Recommendation

**Return to Phase 3 for fixes. Do not proceed to Phase 5 Polish.**

The implementation is strong: interaction patterns, focus trapping, skip activation, theme-driven tokens, color contrast, hit targets, and screen-reader announcement helpers are all well-implemented and tested. However, the five blocking issues (B-1 through B-5) are structural — native canvas rendering, world-anchored hints, sprite-based hint glyphs, screen-reader-over-canvas delivery, and ghost_trail contrast verification — and must be resolved before the onboarding screen can ship on mobile or meet the committed Standard accessibility tier.

**Suggested order of work:**
1. Wire Skia renderer path into `CanvasRenderer` (B-1) — unblocks mobile.
2. World-anchor `OnboardingHintOverlay` via camera projection (B-2).
3. Generate `.aseprite` hint assets and replace unicode glyphs (B-3).
4. Verify `ghost_trail` alpha-0.3 contrast ≥ 3:1 over darkest background (B-5).
5. Investigate/document screen-reader-over-canvas announcement delivery (B-4).
6. Address advisory items (A-1 through A-8) as capacity allows.

After fixes are complete, re-run Phase 4 review, then `pnpm run check:agent-guardrails`, `pnpm run ci`, `pnpm run test:ci`, `pnpm run test:games:ci` before advancing to Phase 5 Polish.

---
*End of Phase 4 review report. Review document only — no implementation code was written or modified.*


---
