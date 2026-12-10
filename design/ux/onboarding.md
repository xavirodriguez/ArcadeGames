# UX Spec: Onboarding

> **Status**: Ready for Review
> **Author**: user + ux-designer
> **Last Updated**: 2026-12-10
> **Platform Target**: Mobile (iOS/Android landscape) + Web (Desktop keyboard/mouse + Gamepad)
> **GDD Reference**: `design/gdd/onboarding-system.md`
> **Journey Phase(s)**: unknown — no player journey map exists at `design/player-journey.md`
> **Template**: UX Spec

---

## Purpose & Player Need

**Player Need:** New and returning players need a safe, uninterrupted space to learn the platformer's core mechanics by playing — with immediate, non-intrusive guidance only when they need it, and a frictionless way to skip or leave at any time. The tutorial is required because several game elements are ambiguous on first sight: enemies vs. checkpoints, whether something launches or slows the player, and which inputs are active in each segment.

**Player Goal on Arrival:**
- **New to platformers:** "I want to start playing right away, figure out how to move and jump without being punished or stopped by walls of text, and feel confident before the real levels begin."
- **Experienced:** Knows platformer conventions (move, jump) but does not know this game's specific elements — needs to quickly distinguish enemies from checkpoints, confirm what each input does, or skip with minimal friction.
- **Replayer:** "I want a quick, no-stakes refresher on the controls and an easy exit back to the main menu."

**If this screen didn't exist:** New players would enter Level 1 without knowing how to move, jump, dash, or stomp — leading to avoidable failures and frustration. Experienced players would have no way to confirm this game's specific mechanics or opt out. Replayers would have no refresher path.

**If this screen is badly built:** Forced reading of text walls breaks the "learn by doing" principle. No visible way out (skip, pause, back) makes players feel trapped. Hints that cover the player or teaching target obstruct the very thing they're meant to clarify. Ambiguous elements (enemy vs. checkpoint) go unidentified, leading to incorrect mental models.

**Core design principle:** Teaching happens as a side effect of playing. Every UI element must shorten the path to "I know what I can do":
- **Progress indicator:** Shows where the player is in the learning sequence at a glance — reduces uncertainty about how much more there is to learn.
- **Hint overlay:** Appears only when needed (stuck, failed, first encounter) — provides just-in-time guidance without front-loading explanations. Hint types identify *actions* but not *element identity* — see Open Question #4 on whether a labeling hint form is needed.
- **Skip button:** Always visible, low visual weight — lets experienced players exit immediately without penalty.
- **Controls reminder:** Shows only inputs active in the current segment — gives the player exactly what they can do right now, nothing more.

**Internationalization:** All player-facing text routes through the existing i18n system (`src/locales/en.ts`, `src/locales/es.ts`). No hardcoded UI copy. Keys use nested structure (`onboarding.progress`, `onboarding.skip.button`, etc.) with Spanish as reference text. Required languages beyond English/Spanish: open question (see Open Question #5).

**Shared top row max lengths:** `onboarding.progress` (`Segmento {current} de {total}`) and `onboarding.skip.button` (`Saltar tutorial ↷`) share Zona 1. Combined they must fit within the top row width at all supported breakpoints; Spanish is the longest reference language for this content.

---

## Player Context on Arrival

**When does a player encounter this screen?**
- When they haven't finished or skipped the tutorial: triggered by "Start Game" from the main menu while incomplete
- When they have completed or skipped: they pick "Replay Tutorial" from the main menu

**What were they doing immediately before?**
- **New player:** Title screen → Main menu → "Start Game"
- **Returning player who quit mid-tutorial:** Reopens the game and presses "Start Game"; resumes the tutorial at segment N
- **Player who completed or skipped:** Main menu → "Replay Tutorial"

**Emotional state (per arrival profile):**

| Profile | State | What they need |
|---|---|---|
| New to platformers | Wary of failing in the real game; wants to play and feel in control without being stopped | Safe room to try controls; learn by doing |
| Experienced | Knows platformer conventions, does not know this game's elements (enemy vs. checkpoint, what launches vs. slows); wants to confirm quickly or skip | Minimal friction; clear skip path; element disambiguation |
| Voluntary returner (chose "Replay Tutorial") | Wants to practice or refresh; restarts from segment 1 | A quick refresher and an easy way out |

**What the player brings:**
- **Knowledge:** None (new), platformer conventions (experienced), knows mechanics but may be rusty (replayer)
- **Expectation:** To be playing and in control without being stopped to read explanations
- **Time already spent:** Up to segment N of 10; none in this session for the replayer (has finished or skipped before)

**Voluntary or sent by the game?** The player who quit at segment 4 and presses "Start Game" is sent by the game (not voluntary). Only the replay ("Replay Tutorial") is voluntary.

---

## Navigation Position

**This screen lives at:** Main menu → Start Game / Replay Tutorial

**Reachability:** Reached via "Start Game" while incomplete; via "Replay Tutorial" when complete.

**Context-dependent:** No separate tutorial entry while incomplete (a player cannot restart from segment 1 while incomplete). When complete, "Replay Tutorial" appears as a menu entry when complete.

**Entry point:** Entered only from the main menu; not from pause or gameplay.

---

## Entry & Exit Points

| Entry Source | Trigger | Player carries this context |
|---|---|---|
| Main menu → "Start Game" | Tutorial incomplete | Resume at start of segment N (last segment reached kept when entering the segment; position within segment not kept) |
| Main menu → "Replay Tutorial" | Voluntary replay selection (complete only) | Restart from segment 1 |

| Entry type | Exit destination | Trigger | Notes |
|---|---|---|---|
| First-time ("Start Game", incomplete) | Level 1 | Complete segment 10 or skip | Tutorial marked finished; all mechanics unlocked |
| Replay ("Replay Tutorial", complete) | Main menu | Complete segment 10 or skip | Does NOT change tutorial-finished state or game progress |
| Any (leaves to main menu) | Main menu | Exit-to-menu control (platform back mechanism, "Volver al menú"; see UI section) | Last segment reached kept; resumes at segment start on next "Start Game". Replay: nothing is kept; next replay starts at segment 1 |
| Any (closes app/tab) | — | Close app or tab | Last segment reached kept (saved on segment entry, not on quit); same resume behavior as above on return |

**Progress on resume:** The progress indicator shows the resumed segment ("Segmento N de 10") from the first frame. No extra dialog. The always-visible skip button is the choice mechanism.

**Known limitation:** No restart from segment 1 while incomplete. A player who wants segments 1–3 again must skip, land in Level 1, return to the menu, and use "Replay Tutorial". This is clumsy but should be rare; revisit if playtesting shows it.

**Persistence:** Open question. Working assumption: device-local for MVP. An experienced player on a new device gets the tutorial again; replay doesn't help them, only skip does. Risk accepted for now; revisit when there is data on how players reach the game.

**Decisions pending product owner confirmation:**
- **iOS exit-to-menu trigger:** iOS has no hardware/system back button. Proposal (unverified on iOS — no iOS device available for testing): a small, low-weight exit icon on touch only; `Esc` on web; a gamepad button on gamepad. Confirm whether this is acceptable or whether a screen-edge swipe should be used instead.

---

## Layout Specification

### C0. Standard HUD in the Onboarding Level

**Which standard HUD elements are shown or suppressed:**

| Element | Shown? | Rationale |
|---|---|---|
| Lives | Suppressed | Infinite lives during onboarding (confirmed in GDD §3.4); deaths don't decrement lives |
| Score | Suppressed | Not needed for teaching; bonus score exists but is not decision-critical during onboarding |
| Pause button | Suppressed | No platformer pause menu UI exists yet. Skip button owns top-right. |
| Progress indicator | Shown | Required by GDD §10; visible from first frame |
| Controls reminder | Shown | Required by GDD §10; input-adaptive |
| Hint overlay | Shown | Required by GDD §10; contextual, non-modal |
| Skip button | Shown | Required by GDD §10; top-right, always visible |

**Skip vs. pause/back competition (top-right corner):** Resolved by giving the skip button exclusive ownership of Zona 1 top-right. Exit-to-menu is **not** a permanent on-screen element. It is triggered by the platform back mechanism, which surfaces a "Volver al menú" option in the pause overlay. Since the platformer has no pause menu UI yet, the minimal version is specified below.

**Implementation note** (belongs in implementation section, not here): `IsPaused` resource, `KeyP`, and `RunState.lives` are referenced only for context; the system-level pause exists at the simulation level. All specifics of how pause is triggered and what the overlay contains are defined below as UX decisions.

### C1. Information Hierarchy

**Ranked by priority (gameplay first):**

1. **Gameplay** — the level itself; no HUD element may cover the player or the current teaching target
2. **Controls reminder** — most important UI element; shows the player what they can do *right now*
3. **Hint overlay** — appears when stuck/failed/first-encounter; contextual, near the relevant obstacle
4. **Progress + mechanic name** — one low-weight unit ("Segmento X de 10" + mechanic name), visible from the first frame on resume
5. **Skip button** — always visible, but not styled as a primary action (low visual weight)
6. **Exit ("Volver al menú")** — discoverable only via platform back mechanism; not a permanent on-screen control

### C2. Layout Zones

Using shell slots / z-index tokens (not absolute coordinates). **HudAlertRail is not used** — not confirmed free for the platformer (defined for pilots only; the platformer is not a pilot).

| Element | Zone | Placement rule |
|---|---|---|
| Progress + mechanic name | Zona 1 (fila superior) | `topLeft` + `center` shared slot; low visual weight; visible from first frame |
| Skip button | Zona 1 (top-right) | Exclusive owner of `topRightSlot`; low visual weight; always visible |
| Controls reminder | Zona 3 (banda inferior) | Input-adaptive: see C3 below |
| Hint overlay | World-anchored layer below Zona 4 | Not a HUD zone; positioned near player or relevant obstacle; never covers player or target; one at a time |
| Pause overlay | Zona 4 (MODAL_OVERLAY) | Gameplay pauses while open; contains "Continuar" and "Volver al menú" |
| Skip confirmation | Zona 4 (MODAL_OVERLAY) | Gameplay pauses while open; modal dialog |

**Pause vs. skip modal priority:** If the skip modal is open, pressing back/Esc cancels the modal (returns to gameplay) rather than opening the pause overlay. The pause overlay takes priority over gameplay; only one modal occupies Zona 4 at a time.

**"Volver al menú" confirmation:** No second confirmation is required. Progress is saved on segment entry (not on quit), so closing the app or tab preserves progress. The player can safely exit at any time without losing segment-level progress.

### C3. Component Inventory

| Component | Type | Interactive? | Pattern | Notes |
|---|---|---|---|---|
| Progress indicator | Text + label | No | — | "Segmento X de 10" + mechanic name; low visual weight |
| Skip button | Button (`44×44` min hit target) | Yes | — | Top-right; low visual weight; not primary action style; confirmation dialog on press |
| Controls reminder | Mini-panel / touch controls | No (display) | — | Input-adaptive: see below |
| Hint overlay | Floating visual near player/obstacle | No | `key_pulse`, `ghost_trail`, `arrow`, `timing` | One at a time; shape+motion distinguishable (not color alone); reduced-motion variant; never covers player or target |
| Pause overlay | Modal dialog (Zona 4) | Yes | — | "Continuar" and "Volver al menú"; gameplay pauses while open |
| Skip confirmation | Modal dialog (Zona 4) | Yes | — | "¿Seguro? Saltarás el tutorial"; states tutorial is replayable from menu; gameplay pauses while open |
| Exit-to-menu | Platform back mechanism | Yes (gesture/key) | — | Not a permanent on-screen element; triggers pause overlay |

**Controls reminder input adaptation:**
- **Touch:** The reminder *is* the touch controls themselves — virtual joystick (left) plus action buttons (right) in Zona 3, showing only the inputs active in the current segment. Touch controls overlay the bottom of the play field; they do not reduce the play field height. On mobile the play field extends behind the controls.
- **Keyboard:** Mini-panel with key glyphs (e.g., "← → Mover | ↑ Saltar"), showing only inputs active in the current segment.
- **Gamepad:** Mini-panel with gamepad glyphs (e.g., "←→ Mover | A Saltar"), distinct from keyboard glyphs.
- **Input detection:** Switch the reminder only on deliberate input — a new key press, gamepad button press, or touch begin. Ignore mouse movement and stick drift. The last deliberate input method determines which glyph set shows.
- **Skip activation without pointer/touch:** Skip button receives keyboard/gamepad focus; activatable via Enter/Space (keyboard) or A/Cross (gamepad) when focused. Focus wraps within the onboarding UI.

**Hints (4 types, one shared visual language):**
- **key_pulse:** Ícono de tecla/botón con animación de pulso (escala 1.0 → 1.15 → 1.0, 1s loop). **Proposed**: pulse the input inside the controls reminder instead of adding a separate element — reuses the reminder as the hint target. Not yet confirmed; the reminder does not exist yet.
- **ghost_trail:** Silueta semitransparente del jugador (alpha 0.3) mostrando trayectoria ideal. **No arrows** — the trail itself indicates direction by shape. Distinct from `arrow`.
- **arrow:** Flecha apuntando a un objetivo. Distinct shape from `ghost_trail`.
- **timing:** Barra de timing con zona verde. **Non-color cue**: the green zone has a distinct outline or pattern fill so it is distinguishable without color.
- **Distinguishability:** By shape and motion, not color alone.
- **Reduced-motion variant:** Disables pulsing, shakes, and slides; shows static indicator instead.
- **Constraints:** One hint at a time; disappears when the player performs the required action; never covers the player or the teaching target.
- **Contrast check:** ghost_trail alpha 0.3 over level art must meet 3:1 contrast; verify against the darkest level background before finalizing.

**Contrast backing:** 4.5:1 cannot be assumed over level art. All HUD text (progress, mechanic name, controls reminder) renders on a theme-provided backing panel (e.g., `paper` `#E7DFCB` with `text.primary` `#151515` in Sumi-e themes, or the equivalent surface/ink tokens in `classic` / other themes), plus dark contour/shadow for legibility over any background. Skip button and touch controls (joystick + action buttons) consume the active theme's surface/ink tokens with minimum 4.5:1 contrast verified against the darkest level background beneath them.

**Theme & Mod Independence (Non-Negotiable):**
- Never overwrite existing game aesthetics (`classic` in `src/games/platformer/mods/classic/ClassicTheme.ts` or any other game's default theme).
- All Onboarding UI components (Zona 1, Zona 3, hints, Zona 4 modals) must be strictly **theme-driven** via `resolvePlatformerTheme(...)` / semantic tokens — zero hardcoded palette hexes inside UI components.
- Any new aesthetic direction (e.g., a Sumi-e or Pixel-Art-Forward variant from the mockups) must be added as an **independent theme/mod** under `src/games/platformer/mods/<theme-id>/` implementing `PlatformerThemeModule` and registered in `src/games/platformer/mods/registry.ts`.

### C4. ASCII Wireframes

**Orientation:** Mobile landscape (`844×390`, side safe-area insets — confirmed via `app.json` `"orientation": "landscape"`, not an assumption). Touch controls overlay the bottom of the play field.

**Play-field height check (Zona 3 + touch controls):** On mobile at `844×390`, Zona 1 (~44px) + Zona 3 touch controls (~130px) consume ~174px of the 390px height, leaving ~216px (~55%) for the play field. Touch controls overlay the bottom of the play field; they do not reduce its height. This is acceptable for a tutorial where the play field doesn't need full height.

**Mobile (landscape, 844×390):**

```
┌──────────────────────────────────────────────────────────┐ ← safe-area top
│[Segmento 4 de 10 · Salto]          [Saltar tutorial ↷]   │ ← Zona 1: progress + skip
├──────────────────────────────────────────────────────────┤
│                                                          │
│                          [hint overlay]                  │ ← world-anchored layer
│                    (near player or obstacle)             │   never covers player or target
│                                                          │
│                   ┌──────────────┐                       │
│                   │   PLAYER     │                       │ ← gameplay field
│                   │              │                       │   (controls overlay bottom)
│                   └──────────────┘                       │
│                                                          │
│                                                          │
│                                                          │
│  [joystick]           [A Salar]   [⬅️] [Volver]          │ ← Zona 3: touch controls + iOS exit
│  (virtual L)         (action R)  [iOS exit icon]        │   overlay bottom of play field
├──────────────────────────────────────────────────────────┘ ← safe-area bottom
```

**Web (1440×900):**

```
┌──────────────────────────────────────────────────────────┐
│ [Segmento 4 de 10 · Salto]          [Saltar tutorial ↷]  │ ← Zona 1
├──────────────────────────────────────────────────────────┤
│                                                          │
│                    [hint overlay]                        │ ← world-anchored
│                                                          │
│              ┌──────────────┐                            │
│              │   PLAYER     │                            │ ← gameplay
│              └──────────────┘                            │
│                                                          │
│                                                          │
├──────────────────────────────────────────────────────────┤
│ [← → Mover | ↑ Saltar]                                   │ ← Zona 3: keyboard reminder
└──────────────────────────────────────────────────────────┘
```

**Pause overlay (Zona 4, gameplay paused):**

```
┌──────────────────────────────────────────────────────────┐
│                     Pausa                                 │ ← Zona 4 MODAL_OVERLAY
│                                                           │
│             [Continuar]          [Volver al menú]         │
│                                                           │
└──────────────────────────────────────────────────────────┘
```

**Skip confirmation modal (Zona 4, gameplay paused):**

```
┌──────────────────────────────────────────────────────────┐
│                     ¿Seguro?                              │ ← Zona 4 MODAL_OVERLAY
│           Saltarás el tutorial                            │
│                                                           │
│             [Cancelar]      [Sí, saltar]                  │
│                                                           │
│         (Replay disponible desde el menú)                 │
└──────────────────────────────────────────────────────────┘
```

**iOS exit icon (touch only, pending PO confirmation):** Small low-weight icon on mobile touch, overlaying bottom-right of play field near Zona 3. Unverified on iOS — no iOS device available for testing.

**Exit path per platform:**
- **Web:** Esc opens pause overlay
- **Android:** System back opens pause overlay
- **iOS:** Small exit icon on touch (pending PO confirmation, unverified — no iOS device for testing)
- **Gamepad:** Start/Menu button opens pause overlay; B/Circle cancels skip modal or closes pause overlay
- **P key:** Opens the same pause overlay (not disabled). Today it pauses with no UI; the overlay gives it a visible target.

**Skip activation without pointer:** Skip button is focusable; activated via Enter/Space (keyboard) or A/Cross (gamepad) when focused.

**Pause overlay dismissal:** "Continuar" resumes gameplay and closes the overlay. "Volver al menú" returns to main menu. Back/Esc while pause overlay open closes it and resumes gameplay. Back/Esc while skip modal open cancels the modal (returns to gameplay).

---

**Pause menu finding (open item from B):** The platformer has **no pause menu UI yet** — no `.tsx` presentation files exist in `src/games/platformer/`. The simulation-level pause exists (`IsPaused` resource, `KeyP`), and all platformer systems check it. Per the product owner's instruction, the minimal exit-to-menu version is specified above: platform back → pause overlay → "Volver al menú" → main menu.

**Art Bible note (legibility risk):** Several game elements require the tutorial to be told apart — enemies vs. checkpoints, whether something launches or slows the player. The current hint types (`key_pulse`, `ghost_trail`, `arrow`, `timing`) identify *actions* but not *element identity*. This is a legibility risk that the art direction must account for: element silhouettes need to be distinguishable without relying on the tutorial. See Open Question #4 on whether a labeling hint form is needed.

---

## States & Variants

| State / Variant | Trigger | Visual & Behavioral Specification | Auto-Dismiss / Duration |
|---|---|---|---|
| **Loading** | Entering onboarding from Main Menu (`Start Game` or `Replay Tutorial`) | Sumi-e parchment backdrop (`#E7DFCB`) with subtle ink-wash loading indicator while `level-onboarding.json` and `OnboardingState` hydrate. No interactive HUD elements until first playable frame. | Until level ready (target < 500ms) |
| **Active (First-Time / Populated)** | Gameplay running in Segment `1..10` | Zona 1 shows `Segmento X de 10 · <Mechanic>` and `Saltar tutorial ↷`. Zona 3 shows input-adaptive controls reminder for `SEGMENT_INPUT_GATES[currentSegment]`. Lives & score suppressed. | Persistent during gameplay |
| **Resumed (Segment N)** | Returning player who quit mid-tutorial presses `Start Game` | Loads directly at Segment `N` start; Zona 1 displays `Segmento N de 10 · <Mechanic>` from frame 1. No extra resume dialog. | Persistent until segment advance |
| **Replay Mode** | Player who already completed/skipped selects `Replay Tutorial` | Identical HUD to Active, always starts at Segment 1. Completing Segment 10 or skipping exits to Main Menu without altering `onboardingComplete` or campaign progress. | Persistent during replay |
| **Hint Active** | `OnboardingHintSystem` triggers (first encounter, stuck > `ONBOARDING_HINT_DELAY`, or `segmentAttempts >= ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT`) | One world-anchored hint (`key_pulse`, `ghost_trail`, `arrow`, or `timing`) renders below Zona 4, never covering player or target. | Dismisses immediately when required action is performed; respects `ONBOARDING_HINT_COOLDOWN` and `ONBOARDING_HINT_MAX_SHOWS` |
| **Segment Celebration** | Player crosses segment exit X | Brief non-blocking celebration VFX/SFX + Zona 1 progress label updates seamlessly to Segment `N+1`. Gameplay does not pause. | `ONBOARDING_CELEBRATION_DURATION` |
| **Paused (Zona 4)** | Platform back / `Esc` / `P` / Gamepad `Start` | Simulation pauses (`IsPaused = true`). Dark ink scrim covers gameplay; centered parchment modal shows `Pausa`, `Continuar` (default focus), and `Volver al menú`. | Until dismissed (`Continuar` / `Esc` / `B`) or exit |
| **Skip Confirmation (Zona 4)** | Player activates `Saltar tutorial ↷` | Simulation pauses (`IsPaused = true`). Dark ink scrim covers gameplay; centered parchment modal shows `¿Seguro?`, `Saltarás el tutorial`, `Cancelar` (default focus), `Sí, saltar`, and `(Replay disponible desde el menú)`. | Until `Cancelar` / `Esc` / `B` or `Sí, saltar` |
| **Empty / Fallback Data** | Segment metadata or mechanic label missing | Zona 1 falls back to `Segmento X de 10` (omitting mechanic name); Zona 3 falls back to base movement + jump glyphs. Never renders `undefined` or raw keys. | Until valid segment state arrives |
| **Error** | `level-onboarding.json` fails to load or persistence read fails | Non-blocking error modal in Zona 4 with parchment backing: brief message + `Reintentar` and `Volver al menú` actions. Persistence failure falls back gracefully to Segment 1 in-memory without blocking play. | Until user retries or exits |

---

## Interaction Map

| Control / Action | Touch (Mobile) | Keyboard (Web) | Gamepad | Mouse / Pointer |
|---|---|---|---|---|
| **Move / Jump / Dash** | Zona 3 virtual joystick + action buttons (gated to current segment) | `←`/`→` or `A`/`D`, `↑`/`Space`, `Shift`/`K` (gated to current segment) | Left Stick / D-pad, `A`/`Cross` (Jump), `X`/`Square` or `RT` (Dash) | N/A (gameplay uses keyboard/gamepad/touch) |
| **Open Skip Confirmation** | Tap `Saltar tutorial ↷` (min 44×44) | `Tab` to focus Skip button → `Enter` / `Space` | Focus Skip button (when UI focus active) → `A` / `Cross` | Click `Saltar tutorial ↷` |
| **Open Pause Overlay** | Android system back (iOS: open question — see Open Questions) | `Esc` or `P` | `Start` / `Menu` | N/A (not a permanent on-screen button) |
| **Navigate Zona 4 Modal** | Tap target button | `Tab` / `Shift+Tab` or `←`/`→` between modal buttons | D-pad / Left Stick `←`/`→` | Hover + Click |
| **Confirm Focused Modal Action** | Tap button | `Enter` / `Space` | `A` / `Cross` | Click |
| **Cancel Modal / Resume** | Tap `Continuar` or `Cancelar`; Android back | `Esc` (cancels Skip modal → gameplay; closes Pause → gameplay) | `B` / `Circle` (or `Start` while paused) | Click `Continuar` / `Cancelar` |

**Focus Order:**
- **During gameplay (Zona 1):** `[Saltar tutorial ↷]` (single focusable HUD element; focus wraps within onboarding UI).
- **Pause Overlay (Zona 4):** `Continuar` (initial focus) → `Volver al menú` (wraps; focus trapped inside modal while open).
- **Skip Confirmation (Zona 4):** `Cancelar` (initial focus, safe default) → `Sí, saltar` (wraps; focus trapped inside modal while open).
- **Gamepad precision:** No interaction requires pointer/mouse-like precision on gamepad.

---

## Events Fired

> UI components **never** mutate game state directly; they emit events consumed by the game runtime / ECS systems.

| Player Action / Trigger | Event Fired | Payload | Consumer |
|---|---|---|---|
| Press `Saltar tutorial ↷` | `onboarding:skip_requested` | `{ segment: string, isReplay: boolean }` | Onboarding UI controller (opens Skip modal, sets `IsPaused = true`) |
| Press `Cancelar` (or `Esc`/`B`) in Skip modal | `onboarding:skip_cancelled` | `{ segment: string }` | Onboarding UI controller (closes modal, sets `IsPaused = false`) |
| Press `Sí, saltar` in Skip modal | `onboarding:skip_confirmed` | `{ segment: string, isReplay: boolean }` | `OnboardingSegmentSystem` / `MetaProgressionService` (if first-time: marks `onboardingComplete = true`, unlocks all inputs, transitions to Level 1; if replay: exits to Main Menu without altering state) |
| Trigger Pause (`Esc` / `P` / Back / `Start`) | `onboarding:pause_toggled` | `{ paused: boolean }` | Platformer runtime (`IsPaused` resource + Pause modal visibility) |
| Press `Continuar` in Pause modal | `onboarding:pause_toggled` | `{ paused: false }` | Platformer runtime (closes Pause modal, resumes simulation) |
| Press `Volver al menú` in Pause modal | `onboarding:exit_to_menu` | `{ segment: string, isReplay: boolean }` | Scene/Navigation manager (returns to Main Menu; segment progress already persisted on segment entry) |
| *(Simulation → UI)* Segment exit crossed | `onboarding:mechanic_learned` | `{ mechanic: string, segment: string }` | Onboarding HUD (updates Zona 1 progress label + triggers celebration feedback) |
| *(Simulation → UI)* Segment 10 completed | `onboarding:completed` | `{ isReplay: boolean }` | Scene/Navigation manager (Level 1 if first-time; Main Menu if replay) |

---

## Transitions & Animations

| Element / Transition | Standard Motion | Reduced-Motion Variant (`prefers-reduced-motion`) |
|---|---|---|
| **Screen Enter / Exit** | 200ms parchment fade-in / ink-wash crossfade to Level 1 or Main Menu | Instant cut (0ms) or 100ms opacity-only crossfade |
| **Segment Progress Update** | Subtle ink brush underline sweep + 150ms text crossfade when advancing to Segment `N+1` | Immediate text swap (no sweep or slide) |
| **Hint: `key_pulse`** | Scale pulse `1.0 → 1.15 → 1.0` (1000ms loop, ease-in-out) | Static bold ink outline highlight (no pulsing) |
| **Hint: `ghost_trail`** | 150ms fade-in to `alpha 0.3`; smooth trajectory playback | Static semi-transparent silhouette at key jump apex/takeoff |
| **Hint: `arrow`** | Gentle 4px directional bob (800ms loop) | Static arrow positioned near target |
| **Hint: `timing`** | Smooth indicator tick across bar + hatched green sweet-spot | Indicator tick moves without shake/flash; static high-contrast bracket on sweet-spot |
| **Zona 4 Modals (Pause / Skip)** | 150ms scrim fade-in + modal scale `0.96 → 1.0` | Instant show/hide (no scale/slide) |

---

## Data Requirements

> All data is owned by simulation/progression systems — **never** by the UI layer.

| Displayed Element | Source System / Resource | Owner | Update Frequency | Null / Unavailable Handling |
|---|---|---|---|---|
| **Current Segment Number (`1..10`)** | `OnboardingState.currentSegment` | `OnboardingSegmentSystem` | On segment entry (`onboarding:mechanic_learned` / load) | Default to `1` |
| **Total Segments (`10`)** | `level-onboarding.json` segment list | Level Loader / `OnboardingSegmentSystem` | On level load | Default to `10` |
| **Mechanic Name** | Segment metadata table (localized key) | `OnboardingSegmentSystem` | On segment entry | Omit mechanic suffix (`Segmento X de 10`) |
| **Active Controls List** | `SEGMENT_INPUT_GATES[currentSegment]` | `PlatformerInputSystem` | On segment entry | Fallback to `["moveLeft", "moveRight", "jump"]` |
| **Active Input Method** | Input device detector (`touch` / `keyboard` / `gamepad`) | Input Manager | On deliberate input event (ignores mouse drift / stick deadzone) | Default to `touch` on mobile, `keyboard` on web |
| **Active Hint State** | `OnboardingHintSystem` active hint entity | `OnboardingHintSystem` | On hint spawn / dismiss (event-driven; position per-frame for world-anchored) | Render nothing (no hint overlay) |
| **Pause State** | `IsPaused` world resource | Platformer Runtime | On `onboarding:pause_toggled` / modal open-close | Default to `false` |
| **Replay Mode Flag** | Session launch params (`isReplay`) | Navigation / `MetaProgressionService` | On screen entry | Default to `false` (first-time mode) |

---

## Accessibility

- **Committed Tier:** Standard (no `design/accessibility-requirements.md` exists; tier committed here for this screen).
- **What Standard means for this screen:**
  - No information conveyed by color alone — all color-coded elements (hints, timing sweet-spot, threat/reward colors) have shape, outline, icon, or text alternatives.
  - Text contrast ≥ 4.5:1 against background; high-contrast mode ≥ 7:1.
  - Full keyboard-only navigation path through all interactive elements (Skip button, modal buttons).
  - Full gamepad-only navigation with D-pad/face button mapping; no interaction requires mouse-like precision.
  - `prefers-reduced-motion` respected — static indicators replace pulses, bobs, and slides.
  - All interactive elements meet minimum 44×44 px hit target.
  - Focus order defined and trapped inside Zona 4 modals.
- **Screen reader support over canvas:** Open question — the onboarding renders via canvas/Skia, not DOM. How screen reader announcements (segment transitions, modal openings, hint appearances) are delivered over a canvas surface is unverified and needs platform-specific investigation.

- **Color Contrast:**
  - All HUD text (progress, mechanic name, controls reminder, modal copy) renders on `surface.paper` (`#E7DFCB`) with `text.primary` (`#151515`), meeting **≥ 4.5:1** contrast over any level art.
  - High-contrast mode (`ink-900` / `paper-900`) meets **≥ 7:1**.
  - `ghost_trail` (`alpha 0.3`) must meet **≥ 3:1** non-text contrast against the darkest level background (verified before asset sign-off).
- **Non-Color Indicators:**
  - `timing` hint green sweet-spot includes a distinct diagonal-hatch pattern and thick ink bracket outline.
  - `ghost_trail` (silhouette arc, no arrows) and `arrow` (directional pointer) are distinguishable by shape alone.
- **Motion Reduction:** Respects `prefers-reduced-motion` across all hints, modals, and transitions (static indicators replace pulses, bobs, and slides).
- **Touch Targets:** All interactive elements (`Saltar tutorial ↷`, modal buttons, touch controls) meet a minimum **44×44 px** hit target (48×48 px for primary touch action buttons per `AGENTS.md` §6).
- **Keyboard & Gamepad Navigation:** Full focus trapping inside Zona 4 modals, predictable Tab/D-pad order, safe default focus (`Cancelar` on Skip modal, `Continuar` on Pause modal), and `Esc`/`B` dismissal.

---

## Localization Considerations

All player-facing strings must route through the localization system (`src/locales/en.ts`, `src/locales/es.ts`; zero hardcoded UI copy). Budgets assume +35% expansion for German/French/Spanish relative to English. English and Spanish locales exist; which additional languages are needed is an open question (see Open Question #4).

| String Key (Proposed) | Spanish Reference Copy | Max Chars | Truncation / Layout Rule |
|---|---|---|---|
| `onboarding.progress` | `Segmento {current} de {total}` | 24 | Single line; never wraps |
| `onboarding.mechanic.<id>` | `Salto`, `Salto en pared`, `Impulso` | 20 | Ellipsis only if >20 chars; paired with `·` separator |
| `onboarding.skip.button` | `Saltar tutorial ↷` | 20 | Single line inside Zona 1 `topRightSlot` |
| `onboarding.pause.title` | `Pausa` | 16 | Centered modal header |
| `onboarding.pause.resume` | `Continuar` | 16 | Single-line button label |
| `onboarding.pause.exit` | `Volver al menú` | 20 | Single-line button label |
| `onboarding.skip.title` | `¿Seguro?` | 24 | Centered modal header |
| `onboarding.skip.body` | `Saltarás el tutorial` | 48 | Max 2 lines centered |
| `onboarding.skip.cancel` | `Cancelar` | 16 | Single-line button label |
| `onboarding.skip.confirm` | `Sí, saltar` | 16 | Single-line button label |
| `onboarding.skip.replay_note` | `(Replay disponible desde el menú)` | 52 | Max 2 lines muted footer |
| `onboarding.controls.<action>` | `Mover`, `Saltar`, `Impulso` | 12 | Paired with dynamic input glyph |

**Shared top row max lengths:** `onboarding.progress` and `onboarding.skip.button` share Zona 1. Combined they must fit within the top row width at all supported breakpoints; Spanish is the longest reference language for this content.

---

## Screen Reader Support — Semantic Accessibility Layer

**Status:** Design approved, implementation and device validation pending.

### Architecture

The onboarding UI must expose a native semantic representation independent of the Skia rendering layer.

- Skia remains responsible for visual rendering.
- React Native accessible Views provide semantic information and interaction targets.
- The semantic layer reads from the existing onboarding state and event model.
- The semantic layer MUST NOT mutate gameplay state directly.
- Accessible actions MUST dispatch through the same interaction contracts as visual controls.

### Screen Reader Detection

Use React Native `AccessibilityInfo` to detect whether a screen reader is active and subscribe to state changes.

Supported native screen readers:
- iOS: VoiceOver.
- Android: TalkBack.

Web accessibility must use the corresponding DOM accessibility semantics and browser screen reader support.

### Semantic Elements

The following information MUST be discoverable without inspecting individual Skia drawing primitives:

1. Current onboarding segment and total segment count.
2. Current learning objective.
3. Available controls for the current segment.
4. Contextual hints.
5. Checkpoint and respawn status when relevant.
6. Tutorial completion status.
7. Skip tutorial and menu navigation actions.

All interactive elements MUST provide appropriate accessible labels and roles.

### Announcements

Use `AccessibilityInfo.announceForAccessibility` or `announceForAccessibilityWithOptions` for significant onboarding events.

- Segment transitions: polite announcement.
- Hint appearance: announce once when displayed.
- Checkpoint activation: polite announcement.
- Death and respawn: concise announcement.
- Tutorial completion: high-priority announcement.

Announcements MUST NOT occur every frame or for continuously changing gameplay values.

Avoid duplicate announcements when the same state is rendered by both visual and semantic layers.

### Canvas Treatment

Individual Skia drawing primitives MUST NOT be treated as independently accessible controls.

The Canvas may expose a concise overall description, but important information and interactions must be represented by native accessible elements.

Avoid exposing duplicate visual and semantic elements in the screen reader traversal order.

### Focus Management

- Modal opening: move accessibility focus to the modal heading or first actionable element.
- Modal closing: restore focus to the invoking control.
- Segment transitions: do not unnecessarily interrupt the user's current accessibility navigation.
- Navigation order must follow the logical interaction hierarchy.

### Acceptance Criteria

1. VoiceOver can identify the onboarding screen, current segment, objective and available controls.
2. TalkBack can identify the same information.
3. Segment transitions generate one meaningful announcement.
4. Contextual hints are announced once when they appear.
5. Skip, pause, resume, restart and exit controls are discoverable and actionable.
6. Modals correctly manage and restore accessibility focus.
7. No duplicated or continuous announcements interfere with navigation.
8. The semantic layer does not mutate gameplay state or bypass existing interaction contracts.
9. Web accessibility is validated independently from native iOS and Android accessibility.

### Verification

Required manual validation:
- iOS with VoiceOver on a physical device.
- Android with TalkBack on a physical device.
- Web using a compatible browser screen reader.

Implementation verification is separate from UX design approval.

**Scope limitation:** This requirement guarantees accessibility of the onboarding interface and its navigation. It does not certify that the real-time platformer gameplay is independently playable without visual input. Full gameplay accessibility requires a separate design and implementation initiative.

---

## Acceptance Criteria

1. **First-Frame Progress & HUD Suppression:** Entering onboarding (fresh, resumed at Segment `N`, or replay) displays `Segmento N de 10 · <Mecánica>` in Zona 1 and `Saltar tutorial ↷` in Zona 1 top-right from frame 1, while lives, score, and a permanent pause button remain suppressed.
2. **Input-Adaptive Controls Reminder:** Zona 3 displays only the inputs active in `SEGMENT_INPUT_GATES[currentSegment]` and switches glyph sets (Touch / Keyboard / Gamepad) exclusively on deliberate input, ignoring mouse movement and stick drift.
3. **Contextual World-Anchored Hints:** At most one hint renders at a time, never overlapping the player or teaching target; it dismisses immediately upon performing the required action and degrades to a static indicator when `prefers-reduced-motion` is enabled.
4. **Non-Color Accessibility & Contrast:** All HUD text renders on `paper` (`#E7DFCB`) with `text.primary` (`#151515`) at ≥ 4.5:1 contrast, and the `timing` hint sweet-spot remains distinguishable in grayscale via its hatch pattern and bracket outline.
5. **Skip Confirmation Flow & Modal Priority:** Activating `Saltar tutorial ↷` (via touch, click, or keyboard/gamepad focus) pauses simulation (`IsPaused = true`) and opens the Skip Confirmation modal with `Cancelar` focused by default. Pressing `Esc`/`B` cancels the modal and resumes gameplay without opening the Pause overlay.
6. **First-Time vs. Replay Exit Integrity:** Confirming skip or completing Segment 10 in first-time mode marks `onboardingComplete = true`, unlocks all inputs, and transitions to Level 1; doing the same in Replay mode returns to Main Menu without altering `onboardingComplete` or campaign progress.
7. **Minimal Pause Overlay & Safe Exit:** Pressing `Esc`, `P`, Android Back, or Gamepad `Start` during gameplay pauses simulation and opens the Pause overlay (`Continuar` / `Volver al menú`). Selecting `Volver al menú` exits immediately without a second confirmation while preserving segment-level progress saved on segment entry.
8. **Zero UI State Ownership:** All UI actions emit `onboarding:*` events and read state strictly from ECS/progression sources; no gameplay state is stored or mutated inside UI components.

9. **Performance:** Entrar al onboarding desde el menú principal (`Start Game` o `Replay Tutorial`) muestra el primer frame jugable (Zona 1 con `Segmento N de 10 · <Mecánica>` + `Saltar tutorial ↷` visibles) dentro de los **500 ms** contados desde el pulso del botón hasta el primer frame renderizado. No hay pantalla de bloqueo ni espera adicional antes de que el jugador pueda interactuar con el skip button.

10. **Resolución y aspect ratio:** Todos los elementos interactivos (Zona 1: progreso + skip button; Zona 3: controls reminder; Zona 4: modales de pausa y confirmación de skip) permanecen completamente visibles, sin solapes y alcanzables en todos los breakpoints soportados: `844×390` (compact, móvil landscape), `1440×900` (regular, web desktop) y `2560×1080` (regular, web ultrawide). Ningún elemento queda recortado, truncado más allá de su presupuesto de caracteres máximos, ni requiere desplazamiento horizontal.

---

## Open Questions

| # | Question | Impact | Current Working Assumption | Owner |
|---|---|---|---|---|
| 1 | **Mobile orientation:** Confirm mobile landscape (`844×390`) vs. portrait. | Affects Zona 3 touch control layout and safe-area insets. | **Confirmed via `app.json` `"orientation": "landscape"`** — not an assumption. | Resolved |
| 2 | **iOS exit-to-menu trigger:** iOS has no hardware/system back button. Proposal (unverified on iOS — no iOS device available): small low-weight exit icon on touch only; `Esc` on web; gamepad button on gamepad. | Required for iOS parity on `Volver al menú` without crowding Zona 1 top-right. | Exit icon on touch (pending PO confirmation). | Product Owner + UX |
| 3 | **Cross-device persistence:** Should `onboardingComplete` and last segment reached sync across devices or stay device-local for MVP? | Experienced players on a new device will see onboarding again (mitigated by Skip). | Device-local for MVP. | Product Owner |
| 4 | **`key_pulse` target:** Confirm whether `key_pulse` pulses the active key/button *inside* the Zona 3 controls reminder rather than spawning a separate floating element. | Reduces HUD clutter and unifies visual language. | Proposed: pulse inside controls reminder. | UX + Art Director |
| 5 | **Labeling hint form:** Do the 10 segments teach element identity (enemy vs. checkpoint, what launches vs. slows)? Current hint types (`key_pulse`, `ghost_trail`, `arrow`, `timing`) identify *actions* but not *element identity*. Is a labeling hint form needed? | If yes, a new hint type is required; Art Bible must account for element distinguishability. | Not needed (affordances sufficient) — pending PO confirmation. | Product Owner |
| 6 | **Skip confirmation text:** Should the confirmation say what the tutorial covers (e.g., "You'll miss learning movement, jump, dash, stomp")? | Affects skip modal body copy and player decision clarity. | Not decided — PO to confirm whether to include. | Product Owner |
| 7 | **Required languages:** English and Spanish locales exist. Which additional languages are needed for the onboarding? | Affects localization scope and max-length budgets. | English + Spanish only for MVP. | Product Owner |
| 8 | **ghost_trail contrast:** `ghost_trail` at `alpha 0.3` over level art must meet ≥ 3:1 non-text contrast against the darkest background. | Affects hint visibility and art direction. | Verified before asset sign-off. | Art Director |
| 9 | **Screen reader over canvas:** Onboarding renders via canvas/Skia, not DOM. How are screen reader announcements delivered? | Affects accessibility compliance for visually impaired players. | Unverified — needs platform-specific investigation. | UX + Platform |
