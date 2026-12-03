# Epic: EP-007 — Game: Hit & Run

> **Status:** PLANNING
> **Priority:** P1 (showcase: procedural world, sumi-e animation, co-op)
> **Estimated:** 30 dev-days
> **Sprint Target:** sprint-005-hitandrun → sprint-006-polish
> **Owner:** gameplay-programmer + ai-programmer + technical-artist
> **Created:** 2026-12-03

---

## Scope

Implement **complete Hit & Run** per GDD-HITANDRUN — top-down roguelite with procedural village:

| System | GDD Ref | Dependencies |
|--------|---------|--------------|
| `HitAndRunGame` (extends `BaseGame`) | — | EP-001, EP-002, EP-003, EP-004 |
| `CombatSystem` (1-hit kill, honor, parry, techniques) | GDD-HITANDRUN-03.1 | EP-004 (Combat), EP-001 (Input) |
| `EnemySystem` (archetypes, AI, patrols, elites) | GDD-HITANDRUN-03.2 | EP-004 (AI, SpawnDirector) |
| `VillageSystem` (WFC generation, shrines, NPCs, secrets) | GDD-HITANDRUN-03.3 | EP-001 (Determinism), EP-007 (WFC) |
| `ProgressionSystem` (techniques, honor, resolve, ronin) | GDD-HITANDRUN-03.3 | EP-004 (Mutator) |
| `CoopSystem` (local shared-screen + network rollback) | GDD-HITANDRUN-03.4 | EP-003 (Network) |
| `SumiAnimationSystem` (ink brush strokes, variable pressure) | REQ-HITANDRUN-04.2 | EP-002 (Renderer), EP-006 (Sprite Pipeline) |
| `NavigationSystem` (A* on grid, dynamic obstacles) | REQ-HITANDRUN-04.3 | EP-001 (Core) |
| `HitAndRunInputSystem` (virtual stick + action cluster) | GDD-HITANDRUN-05.3 | EP-001 (Input Contract) |
| Assets: Player, 6 enemies, boss, village tileset, shrines, NPCs, VFX | GDD-HITANDRUN-06.1 | EP-002 (Sprite Pipeline) |
| Sounds: Shakuhachi/koto procedural, adaptive ambience | GDD-HITANDRUN-06.2 | EP-004 (Sound Kit) |

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-001** | Village layout, enemy patrols, combat ALL deterministic |
| **ADR-002** | Sumi-e ink shaders (Skia), Canvas fallback (radial gradients) |
| **ADR-003** | Co-op sync: deterministic enemy AI, shared honor pool |
| **ADR-004** | Fixed timestep for frame-perfect parry (6-tick freeze) |
| **ADR-005** | Procedural shakuhachi/koto + adaptive music layers |
| **ADR-006** | Animation: 12f strike, 8f dash, 24f parry, layers (base/ink/hit) |
| **ADR-007** | Village WFC as separate module, navigation as shared system |
| **ADR-010** | Touch cluster (stick + strike/parry/dash/sheath) unified |

---

## GDD Requirements Coverage

| GDD Section | Requirement IDs | Status |
|-------------|-----------------|--------|
| 3.1 Combat | GDD-HITANDRUN-03.1.1 – 03.1.3 | 📋 Planned |
| 3.2 Enemies | GDD-HITANDRUN-03.2.1 – 03.2.2 | 📋 Planned |
| 3.3 Village | GDD-HITANDRUN-03.3.1 – 03.3.3 | 📋 Planned |
| 3.4 Co-op | GDD-HITANDRUN-03.4.1 – 03.4.2 | 📋 Planned |
| 4.1 Determinism | REQ-HITANDRUN-04.1 | 📋 Planned |
| 4.2 Animation | REQ-HITANDRUN-04.2 | 📋 Planned |
| 4.3 Walkable Depth | REQ-HITANDRUN-04.3 | 📋 Planned |
| 4.4 Audio | REQ-HITANDRUN-04.4 | 📋 Planned |
| 5.1–5.3 UI/UX | GDD-HITANDRUN-05.1 – 05.3 | 📋 Planned |
| 6.1–6.2 Content | GDD-HITANDRUN-06.1 – 06.2 | 📋 Planned |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Parry feel unresponsive (mobile) | Very High | Critical | Input buffering (8f), generous window config, playtest early |
| Village WFC generates softlocks | High | High | Constraints + validation pass in CI, bot playthrough |
| Co-op desync on enemy death | Very High | Critical | Deterministic AI (seeded per enemy), extra sync on death |
| Sumi-e animation performance | High | High | Atlas packing, frame culling, Skia shader for ink trails |
| Ink render texture memory | Medium | High | 1024×1024 fallback, tile-based for long runs |
| 5 techniques balance | Medium | High | Playtest telemetry, config-driven tuning |
| Ronin state complexity | Low | Medium | Clear state machine, integration tests |

---

## Stories (to be created via `/create-stories EP-007`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-065 | HitAndRunGame + System Registration | 2d | All |
| ST-066 | CombatSystem (strike, parry, dash, honor, techniques) | 5d | 3.1 |
| ST-067 | EnemySystem (6 archetypes, AI, patrols, elites) | 5d | 3.2 |
| ST-068 | VillageSystem (WFC generation, 5 chapters, shrines) | 6d | 3.3 |
| ST-069 | ProgressionSystem (techniques, honor, resolve, ronin) | 3d | 3.3 |
| ST-070 | CoopSystem (local shared-screen + network) | 5d | 3.4, EP-003 |
| ST-071 | SumiAnimationSystem (ink brush, variable pressure, layers) | 4d | 4.2, ADR-006 |
| ST-072 | NavigationSystem (A* grid, dynamic obstacles, streaming) | 3d | 4.3 |
| ST-073 | HitAndRunInputSystem (touch cluster + keyboard/gamepad) | 2d | 5.3 |
| ST-074 | Assets: Sprites, Tileset (WFC), Shrines, NPCs, VFX | 5d | 6.1 |
| ST-075 | Sounds: Procedural Shakuhachi/Koto, Adaptive Ambience | 3d | 6.2 |
| ST-076 | UI: HUD, Shrine Menu, Codex, Death Screen | 3d | 5.1, 5.2 |
| ST-077 | Playtest + Balance (parry, honor, techniques, co-op) | 4d | All ACs |

---

## Acceptance Criteria (from GDD)

| AC ID | Criterion | Test |
|-------|-----------|------|
| AC-01 | One-hit kill works both ways | Unit test + playtest |
| AC-02 | Parry window frame-perfect | Automated input test (parry frames 1-12) |
| AC-03 | Honor system tracks correctly | Integration test (all actions) |
| AC-04 | Techniques unlock at shrines | Progression test |
| AC-05 | Village generates deterministically | 10 seeds → identical layout |
| AC-06 | Enemy patrols deterministic | Replay test |
| AC-07 | Co-op sync (local + network) | 2-player soak 30 min, 0 desyncs |
| AC-08 | Sumi-e animation pipeline works | Visual verification + manifest test |
| AC-09 | All 5 chapters completable | Playthrough test |
| AC-10 | All CI gates pass | `check:agent-guardrails` |

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 | Core ECS, Determinism, Input, Snapshots |
| EP-002 | Dual Renderer, **Skia Ink Shaders**, Sprite Pipeline |
| EP-003 | Network Stack (co-op rollback) |
| EP-004 | Combat, AI, SpawnDirector, Mutator, Juice |
| EP-006 | **WFC Module** (village generation) — new module |

---

## Definition of Done (Epic Level)

- [ ] All 13 stories `DONE`
- [ ] All 10 ACs verified
- [ ] **Single-player:** Full 5-chapter run completable, all techniques unlockable
- [ ] **Co-op Local:** 2 players shared screen, revive works, honor shared
- [ ] **Co-op Network:** 2 players remote, 30min soak, 0 desyncs
- [ ] **Determinism:** Same seed = identical village + patrols + combat outcomes
- [ ] **Animation:** Sumi-e ink strokes render correctly on Canvas + Skia
- [ ] **Performance:** 60fps on mobile, village streaming works
- [ ] **Audio:** Procedural instruments, adaptive layers per chapter
- [ ] **Documentation:** `src/games/hitandrun/README.md` + WFC module doc
- [ ] Architecture review: `/architecture-review` PASS

---

## Notes

> **Most Complex Game** — combines procedural generation (WFC), deterministic AI, co-op rollback, AND custom animation pipeline.
>
> **Team:** **Gameplay-programmer** (combat/progression), **AI-programmer** (enemies/navigation), **Technical-artist** (sumi-e animation/ink shaders), **Network-programmer** (co-op sync).
>
> **New Module Needed:** `engine-wfc` (Wave Function Collapse for village) — add to `.opencode/modules/`
>
> **Scope Lock:** 5 techniques max (GDD §9). No additional weapons, no skill trees. Honor system is the meta-progression.