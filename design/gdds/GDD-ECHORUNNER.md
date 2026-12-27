# Game Design Document: EchoRunner

> **Game ID:** `ECHORUNNER`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director, narrative-director

---

## 1. Game Overview

### 1.1 Core Concept
**Momentum platformer** — Run through a living sumi-e scroll. Build speed through flow, not buttons. The world reacts to your rhythm: ink blooms, bridges form, paths reveal. **No jump button** — momentum carries you. Story told through environmental echoes.

### 1.2 Genre & Pillars
| Pillar | Description |
|--------|-------------|
| **Flow State** | No discrete jumps — continuous momentum, rhythm-based movement |
| **Living Ink** | World painted in real-time — your path leaves permanent brush strokes |
| **Echo Narrative** | Story fragments triggered by flow, not text boxes — "show, don't tell" |
| **Locomotion Lab** | Dedicated sandbox for movement experimentation (separate mode) |

### 1.3 Target Platforms
- **Primary:** Mobile (touch: hold to accelerate, release to glide)
- **Secondary:** Desktop/Web — hold key / gamepad trigger
- **Accessibility:** Auto-flow mode (assist), one-touch option

### 1.4 Session Length
- **Single run:** 8–12 minutes (4 chapters × 2-3 min)
- **Full story:** 30–45 minutes (all echoes collected)
- **Locomotion Lab:** Unlimited (sandbox)
- **Designed for:** Meditative flow, "zen runner"

---

## 2. Player Experience

### 2.1 Core Loop
```
HOLD → ACCELERATE → RELEASE → GLIDE → TOUCH GROUND → HOLD
  ↑                                              ↓
  ←───── INK BLOOMS ←───── ECHO TRIGGERED ←──────┘
```

### 2.2 Player Verbs
| Verb | Input | Mechanic |
|------|-------|----------|
| **Accelerate** | Hold touch / Space / Right Trigger | Builds momentum (0 → max 400 px/s) |
| **Glide** | Release | Momentum decays (drag), slight lift |
| **Dash** | Double-tap hold / Shift / LB | Burst 600 px/s, costs 1 Flow |
| **Anchor** | Tap second finger / Ctrl / RB | Instant stop, plants ink root |
| **Resonate** | Auto at max Flow | Triggers world reaction (bloom, bridge) |

### 2.3 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| **Acceleration curve** | Exponential (ease-out) | `v += (target - v) * 0.15` per tick |
| **Glide lift** | 0.3x gravity | Momentum preserves horizontal |
| **Ground contact** | 4-tick coyote time | Forgives late accelerate |
| **Ink trail** | Persistent, fades 30s | `ParticleSystem` + render texture |
| **Echo trigger** | 0.5s slow-mo + chime | `timeScale = 0.2` + procedural bell |

---

## 3. Game Systems

### 3.1 Locomotion System (GDD-ECHORUNNER-03.1)
**Purpose:** Momentum-based movement — the core innovation.

#### 3.1.1 Physics Model
```typescript
// State
interface LocomotionState {
  velocity: Vec2;        // Current velocity
  momentum: number;      // 0..1 (normalized speed)
  flow: number;          // 0..3 (resource for dash/resonate)
  grounded: boolean;     // Touching ground
  coyoteTicks: number;   // 0..4 (grace after leaving ground)
  anchored: boolean;     // Anchor active
}

// Per tick (1/60s)
if (accelerating && grounded) {
  momentum = min(1, momentum + 0.02);
  flow = min(3, flow + 0.005);
} else if (gliding) {
  momentum *= 0.995;           // Air drag
  velocity.y += GRAVITY * 0.3; // Reduced gravity
} else if (anchored) {
  velocity = Vec2.ZERO;
  momentum = 0;
  flow = min(3, flow + 0.01);  // Flow regen while anchored
}

// Velocity from momentum
velocity.x = sign(inputX) * momentum * MAX_SPEED;
if (grounded) velocity.y = 0;
```

#### 3.1.2 Flow Resource
| Action | Cost | Gain |
|--------|------|------|
| **Dash** | 1 Flow | — |
| **Resonate** | 3 Flow (max) | — |
| **Ground contact** | — | +0.05 Flow |
| **Perfect landing** | — | +0.2 Flow |
| **Anchor hold** | — | +0.01 Flow/tick |

#### 3.1.3 Terrain Response
| Surface | Friction | Effect |
|---------|----------|--------|
| **Paper** | 0.98 | Standard |
| **Wet Ink** | 0.92 | Slippery, harder to anchor |
| **Rough Bark** | 1.02 | Grippy, faster acceleration |
| **Silk** | 0.95 | Smooth, extended glide |
| **Stone** | 1.0 | Neutral |

### 3.2 World Reaction System (GDD-ECHORUNNER-03.2)
**Purpose:** World paints itself in response to player flow.

#### 3.2.1 Ink Bloom
- **Trigger:** Player passes through "bloom zone" with Flow ≥ 1
- **Effect:** Ink particles burst → form permanent brush stroke path
- **Visual:** Sumi-e stroke along player's exact trajectory
- **Gameplay:** Bloomed paths = faster terrain (silk friction)

#### 3.2.2 Bridge Formation
- **Trigger:** Resonate (3 Flow) at marked "bridge points"
- **Effect:** Ink strokes connect across gap → solid bridge forms
- **Permanence:** Bridge stays for run duration
- **Variants:** Horizontal, diagonal, spiral staircase

#### 3.2.3 Path Revelation
- **Hidden paths:** Invisible until player flows near
- **Reveal:** Ink bleeds from player trail → outlines hidden route
- **Types:** Shortcut, echo location, secret area

### 3.3 Echo Narrative System (GDD-ECHORUNNER-03.3)
**Purpose:** Story told through environmental resonance.

#### 3.3.1 Echo Fragments
| Echo | Location | Trigger | Content |
|------|----------|---------|---------|
| **First Step** | Chapter 1 start | Auto | "The scroll remembers every footfall" |
| **Lost Traveler** | Chapter 1 hidden | Resonate at shrine | Memory: "I ran until the ink ran dry" |
| **Master's Lesson** | Chapter 2 | Perfect flow section | "Speed is not haste. Speed is surrender." |
| **Broken Bridge** | Chapter 2 gap | Build bridge | "What breaks can be remade. What stops... stays stopped." |
| **Ink Well** | Chapter 3 center | Max Flow | Origin of the living scroll |
| **Final Echo** | Chapter 4 end | Complete all | The runner becomes the brush |

#### 3.3.2 Delivery
- **No text boxes** — audio whisper + visual ink formation
- **Procedural:** Ink forms kanji/imagery related to echo
- **Collection:** Echoes stored in **Codex** (accessible from menu)
- **Completion:** All 6 → true ending + Locomotion Lab unlock

### 3.4 Chapter Structure (GDD-ECHORUNNER-03.4)
| Chapter | Theme | Mechanics Introduced | Length |
|---------|-------|----------------------|--------|
| 1 | **Awakening** | Accelerate, Glide, Bloom | 2 min |
| 2 | **Flow** | Dash, Anchor, Bridge | 3 min |
| 3 | **Depth** | Resonate, Hidden Paths, Wet Ink | 3 min |
| 4 | **Transcendence** | All combined, Silk, Stone | 3 min |

**Locomotion Lab:** Unlocked after true ending — infinite procedural course, all mechanics, no echoes, pure flow practice.

---

## 4. Technical Requirements

### 4.1 Determinism (REQ-ECHORUNNER-04.1)
- **Seed:** Determines level layout, bloom zones, bridge points, echo positions
- **Physics:** Fixed-point momentum (integer 0-1000) for exact replay
- **Ink simulation:** Deterministic particle seed per bloom
- **Replay:** Seed + input → bit-identical ink trails + echo triggers

### 4.2 Ink Rendering (REQ-ECHORUNNER-04.2)
- **Technique:** Render texture (offscreen) + brush stroke shaders
- **Persistence:** Ink texture accumulates across run (cleared on new run)
- **Resolution:** 2048×2048 render texture (covers full level)
- **Fade:** Shader-based time fade (30s) — no CPU particle update
- **Skia:** Custom fragment shader for brush stroke texture
- **Canvas:** `globalCompositeOperation = 'source-over'` + radial gradient

### 4.3 Procedural Level (REQ-ECHORUNNER-04.3)
- **Algorithm:** Wave Function Collapse (tileset) + Flow graph
- **Constraints:** Always completable, bloom zones reachable, echoes accessible
- **Variants:** 4 chapter templates × procedural variations
- **Validation:** Automated playthrough bot verifies completion

### 4.4 Audio (REQ-ECHORUNNER-04.4)
- **Engine:** `@arcadekernel/arcade-sound-kit` + **Shakuhachi/Guqin** (procedural)
- **Adaptive:** Tempo = player momentum, layers = flow level
- **Echo chimes:** Pentatonic, triggered by resonate
- **Ambience:** Wind through bamboo, distant water, paper rustle
- **Silence:** Intentional — no music during pure flow sections

---

## 5. UI/UX

### 5.1 HUD (Minimal) (GDD-ECHORUNNER-05.1)
| Element | Position | Visibility |
|---------|----------|------------|
| **Flow** | Bottom-center | 3 ink stones (fill with flow) |
| **Momentum** | Behind player | Ink trail thickness = momentum |
| **Echo Count** | Top-right | "3/6" brush numerals (fade after 3s) |
| **Chapter** | Top-left | "Chapter 1" (only on transition) |

**No health, no timer, no score** — pure flow state.

### 5.2 Menus
| Screen | Style |
|--------|-------|
| **Title** | Blank scroll → ink writes title on touch |
| **Chapter Select** | Scroll unfurls → tap chapter |
| **Codex** | Ink paintings animate on select |
| **Locomotion Lab** | Blank canvas → "Draw your path" |
| **Settings** | Minimal: Sound, Haptics, Auto-flow, Language |

### 5.3 Touch Controls (Mobile)
- **Primary:** Hold anywhere → accelerate, release → glide
- **Dash:** Double-tap hold (configurable)
- **Anchor:** Two-finger tap (configurable)
- **Haptics:** Engine rumble (momentum), Light tap (bloom), Medium (echo)
- **Accessibility:** Auto-flow (holds for you), One-touch (tap to toggle)

---

## 6. Content Scope

### 6.1 Assets Required
| Asset | Count | Spec |
|-------|-------|------|
| Player | 1 | 32×48, ink wash animation |
| Terrain tiles | 20 | 64×64, WFC compatible, 5 surfaces |
| Ink brush strokes | 50+ | Procedural variants for blooms/bridges |
| Echo visuals | 6 | Kanji/imagery formation sequences |
| Background layers | 4 chapters × 3 | Parallax, sumi-e landscape |
| Particles | 5 | Ink drops, bloom burst, resonance ring |
| Font: Brush | 1 | Dynamic (ink bleed effect) |

### 6.2 Level Tilesets
| Chapter | Tileset | Palette |
|---------|---------|---------|
| 1 | Bamboo grove | Ink-900 → Paper-900 |
| 2 | Mountain temple | Ink-700 + Indigo |
| 3 | Ink caverns | Ink-900 + Vermillion |
| 4 | Celestial scroll | Full palette + Gold |

---

## 7. Acceptance Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| AC-01 | Momentum physics feels smooth | Playtest ≥ 4.5/5 flow rating |
| AC-02 | Ink blooms at correct flow threshold | Automated test (100 runs) |
| AC-03 | Bridges form permanently | Visual + collision test |
| AC-04 | All 6 echoes trigger correctly | Playthrough test |
| AC-05 | Deterministic replay matches | `test:determinism-scope` |
| AC-06 | Ink render texture performs | 60fps on 5-year-old phone |
| AC-07 | Procedural levels always completable | Bot validation (1000 seeds) |
| AC-08 | Dual renderer ink parity | Visual diff (ink texture) |
| AC-09 | Accessibility modes work | Auto-flow completes chapter 1 |
| AC-10 | All CI gates pass | `pnpm run check:agent-guardrails` |

---

## 8. Traceability Matrix

| Requirement | ADR | System | Story | Test |
|-------------|-----|--------|-------|------|
| GDD-ECHORUNNER-03.1 | ADR-001, ADR-004 | LocomotionSystem | ST-031 | `LocomotionSystem.test.ts` |
| GDD-ECHORUNNER-03.2 | ADR-001, ADR-002 | WorldReactionSystem | ST-032 | `WorldReaction.test.ts` |
| GDD-ECHORUNNER-03.3 | ADR-001 | EchoSystem | ST-033 | `EchoSystem.test.ts` |
| GDD-ECHORUNNER-03.4 | ADR-007 | LevelGenerator | ST-034 | `LevelGenerator.test.ts` |
| REQ-ECHORUNNER-04.2 | ADR-002, ADR-006 | InkRenderer | ST-035 | `InkRenderer.test.ts` |
| REQ-ECHORUNNER-04.3 | ADR-001 | WFC Generator | ST-036 | `WFCGenerator.test.ts` |
| REQ-ECHORUNNER-04.4 | ADR-005 | Audio | ST-037 | Sound manifest |

---

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Momentum physics feels "floaty" | High | Critical | Extensive playtest + curve iteration (config-driven) |
| Ink render texture memory on mobile | Medium | High | 1024×1024 fallback, tile-based for long runs |
| Procedural level generates softlocks | Medium | High | WFC constraints + bot validation in CI |
| No jump button confuses players | High | Medium | Tutorial chapter + auto-flow accessibility |
| Ink shader too slow on Canvas | Medium | Medium | Canvas fallback: simplified radial gradients |

---

## 10. Future Extensions

| Feature | Priority | Notes |
|---------|----------|-------|
| **Ghost Replay** | High | Race against your best ink trail |
| **Daily Scroll** | Medium | Fixed seed + unique echo + leaderboard |
| **Co-op Flow** | Low | Two runners, shared ink canvas |
| **Brush Customization** | Low | Unlock brush styles (calligraphy, splatter, dry) |
| **Level Editor** | Low | Community scrolls (WFC template export) |

---

*This GDD defines EchoRunner's identity: momentum as expression, ink as memory, flow as narrative. The locomotion system is the technical heart — it must feel inevitable, not controlled. World reaction transforms player action into permanent world change. Changes require `/design-review` and `/propagate-design-change`.*