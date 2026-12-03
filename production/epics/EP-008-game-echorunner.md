# Epic: EP-008 — Game: EchoRunner

> **Status:** PLANNING
> **Priority:** P1 (showcase: momentum locomotion, ink world reaction, narrative)
> **Estimated:** 25 dev-days
> **Sprint Target:** sprint-005-echorunner → sprint-006-polish
> **Owner:** gameplay-programmer + technical-artist + narrative-designer
> **Created:** 2026-12-03

---

## Scope

Implement **complete EchoRunner** per GDD-ECHORUNNER — momentum platformer with living ink world:

| System | GDD Ref | Dependencies |
|--------|---------|--------------|
| `EchoRunnerGame` (extends `BaseGame`) | — | EP-001, EP-002, EP-004 |
| `LocomotionSystem` (momentum, flow, dash, anchor, surfaces) | GDD-ECHORUNNER-03.1 | EP-001 (Determinism), EP-004 (Juice) |
| `WorldReactionSystem` (ink bloom, bridge formation, path reveal) | GDD-ECHORUNNER-03.2 | EP-002 (Ink Renderer), EP-001 |
| `EchoSystem` (narrative fragments, trigger, codex) | GDD-ECHORUNNER-03.3 | EP-004 (Juice), EP-007 (Codex) |
| `LevelGenerator` (WFC tileset + flow graph, 4 chapters) | GDD-ECHORUNNER-03.4 | EP-001 (Determinism), EP-006 (WFC) |
| `InkRenderer` (render texture, brush stroke shaders, fade) | REQ-ECHORUNNER-04.2 | EP-002 (Renderer), **Skia Shader** |
| `EchoRunnerInputSystem` (hold→accelerate, release→glide) | GDD-ECHORUNNER-05.3 | EP-001 (Input Contract) |
| `LocomotionLab` (sandbox mode, unlocked after true ending) | GDD-ECHORUNNER-03.4 | EP-004 (Prototype) |
| Assets: Player, 20 terrain tiles, 50+ ink brushes, 6 echoes, 4 BG layers | GDD-ECHORUNNER-06.1 | EP-002 (Sprite Pipeline) |
| Sounds: Shakuhachi/Guqin procedural, adaptive tempo/layers | GDD-ECHORUNNER-06.2 | EP-004 (Sound Kit) |

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-001** | Level layout, bloom zones, echo positions deterministic from seed |
| **ADR-002** | Ink render texture (Skia shader), Canvas fallback (radial gradients) |
| **ADR-004** | Fixed-point momentum (integer 0-1000) for exact replay |
| **ADR-005** | Procedural shakuhachi/guqin, adaptive tempo = momentum |
| **ADR-006** | Ink brush stroke assets (procedural variants for blooms/bridges) |
| **ADR-007** | LevelGenerator as module, InkRenderer as shared system |

---

## GDD Requirements Coverage

| GDD Section | Requirement IDs | Status |
|-------------|-----------------|--------|
| 3.1 Locomotion | GDD-ECHORUNNER-03.1.1 – 03.1.3 | 📋 Planned |
| 3.2 World Reaction | GDD-ECHORUNNER-03.2.1 – 03.2.3 | 📋 Planned |
| 3.3 Echo Narrative | GDD-ECHORUNNER-03.3.1 – 03.3.2 | 📋 Planned |
| 3.4 Chapters | GDD-ECHORUNNER-03.4 | 📋 Planned |
| 4.1 Determinism | REQ-ECHORUNNER-04.1 | 📋 Planned |
| 4.2 Ink Rendering | REQ-ECHORUNNER-04.2 | 📋 Planned |
| 4.3 Procedural Level | REQ-ECHORUNNER-04.3 | 📋 Planned |
| 4.4 Audio | REQ-ECHORUNNER-04.4 | 📋 Planned |
| 5.1–5.3 UI/UX | GDD-ECHORUNNER-05.1 – 05.3 | 📋 Planned |
| 6.1–6.2 Content | GDD-ECHORUNNER-06.1 – 06.2 | 📋 Planned |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Momentum feels "floaty" or unresponsive | Very High | Critical | Config-driven curves, extensive playtest, auto-flow accessibility |
| Ink render texture memory on mobile | High | High | 1024×1024 fallback, tile-based for long runs, fade shader |
| Procedural level generates softlocks | Medium | High | WFC constraints + bot validation in CI (1000 seeds) |
| No jump button confuses players | High | Medium | Tutorial chapter, visual affordances, auto-flow mode |
| Ink shader too slow on Canvas | Medium | Medium | Canvas fallback: simplified radial gradients, no brush texture |
| Echo trigger timing precision | Low | Medium | Fixed-timestep ensures frame-perfect triggers |

---

## Stories (to be created via `/create-stories EP-008`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-078 | EchoRunnerGame + System Registration | 2d | All |
| ST-079 | LocomotionSystem (momentum, flow, dash, anchor, surfaces) | 5d | 3.1 |
| ST-080 | WorldReactionSystem (bloom, bridge, path reveal) | 4d | 3.2 |
| ST-081 | EchoSystem (6 fragments, trigger, codex, true ending) | 3d | 3.3 |
| ST-082 | LevelGenerator (WFC + flow graph, 4 chapters) | 5d | 3.4, WFC module |
| ST-083 | InkRenderer (render texture, brush shaders, 30s fade) | 4d | 4.2, Skia shader |
| ST-084 | EchoRunnerInputSystem (hold/glide/dash/anchor) | 2d | 5.3 |
| ST-085 | LocomotionLab (sandbox, unlocked post-ending) | 2d | 3.4 |
| ST-086 | Assets: Player, Terrain Tiles, Ink Brushes, Echo Visuals | 4d | 6.1 |
| ST-087 | Background Layers (4 chapters × 3 parallax) | 2d | 6.1 |
| ST-088 | Sounds: Procedural Shakuhachi/Guqin, Adaptive Tempo | 3d | 6.2 |
| ST-089 | UI: Minimal HUD, Chapter Select, Codex, Lab | 2d | 5.1, 5.2 |
| ST-090 | Playtest + Polish (flow feel, accessibility, pacing) | 4d | All ACs |

---

## Acceptance Criteria (from GDD)

| AC ID | Criterion | Test |
|-------|-----------|------|
| AC-01 | Momentum physics feels smooth | Playtest ≥ 4.5/5 flow rating |
| AC-02 | Ink blooms at correct flow threshold | Automated test (100 runs) |
| AC-03 | Bridges form permanently | Visual + collision test |
| AC-04 | All 6 echoes trigger correctly | Playthrough test |
| AC-05 | Deterministic replay matches | `test:determinism-scope` |
| AC-06 | Ink render texture performs | 60fps on 5-year-old phone |
| AC-07 | Procedural levels always completable | Bot validation (1000 seeds) |
| AC-08 | Dual renderer ink parity | Visual diff (ink texture) |
| AC-09 | Accessibility modes work | Auto-flow completes chapter 1 |
| AC-10 | All CI gates pass | `check:agent-guardrails` |

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 | Core ECS, Determinism, Input, Fixed-point math |
| EP-002 | Dual Renderer, **Skia Ink Shaders**, Sprite Pipeline |
| EP-004 | Juice (minimal), Prototype (LocomotionLab) |
| EP-006 | **WFC Module** (level generation) |
| EP-007 | **Ink Renderer Module** (shared brush stroke shaders) |

---

## Definition of Done (Epic Level)

- [ ] All 13 stories `DONE`
- [ ] All 10 ACs verified
- [ ] **Full Story:** All 4 chapters + 6 echoes + true ending completable in 30-45 min
- [ ] **Locomotion Lab:** Unlocked after true ending, infinite procedural course
- [ ] **Determinism:** Same seed = identical level + ink trails + echo triggers
- [ ] **Ink Rendering:** Brush strokes persistent, fade at 30s, 60fps mobile
- [ ] **Accessibility:** Auto-flow mode completes chapter 1 hands-free
- [ ] **Audio:** Tempo = momentum, layers = flow, echo chimes pentatonic
- [ ] **Visual Parity:** Ink texture matches on Canvas (simplified) + Skia
- [ ] **Documentation:** `src/games/echorunner/README.md` + InkRenderer module doc
- [ ] Architecture review: `/architecture-review` PASS

---

## Notes

> **Unique Technical Innovation:** Momentum as expression (no jump), ink as memory (persistent world reaction), flow as narrative (echoes triggered by mastery).
>
> **Team:** **Gameplay-programmer** (locomotion - the heart), **Technical-artist** (ink renderer/shaders), **Narrative-designer** (echo placement/writing).
>
> **Shared Modules:** 
> - `engine-wfc` (with Hit & Run) — level generation
> - `renderer-ink` (with Hit & Run) — brush stroke shaders
>
> **Scope Lock:** No jump button. No combat. No score. Pure flow. Accessibility modes are first-class.
>
> **Playtest Early:** ST-079 (LocomotionSystem) must be playable by week 1 — feel is everything.