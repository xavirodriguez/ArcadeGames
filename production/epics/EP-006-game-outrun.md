# Epic: EP-006 — Game: Outrun

> **Status:** PLANNING
> **Priority:** P1 (showcase: pseudo-3D, palette cycling, mods)
> **Estimated:** 25 dev-days
> **Sprint Target:** sprint-004-outrun → sprint-005-polish
> **Owner:** engine-programmer + technical-artist
> **Created:** 2026-12-03

---

## Scope

Implement **complete Outrun** per GDD-OUTRUN — pseudo-3D sprite scaler with branching routes:

| System | GDD Ref | Dependencies |
|--------|---------|--------------|
| `OutrunGame` (extends `BaseGame`) | — | EP-001, EP-002, EP-004 |
| `RoadSystem` (projection, curves, hills, forks, color script) | GDD-OUTRUN-03.1 | EP-001 (Determinism), EP-002 (Renderer) |
| `TrafficSystem` (spawn, behavior, collision, drafting) | GDD-OUTRUN-03.2 | EP-004 (SpawnDirector) |
| `CarSystem` (physics, gears, visual feedback) | GDD-OUTRUN-03.3 | EP-001 (Input), EP-002 (Shaders) |
| `CheckpointSystem` (time, extension, fork choice, endings) | GDD-OUTRUN-03.4 | EP-004 (Juice) |
| `ModsSystem` (visual + gameplay mods, hot-swap) | REQ-OUTRUN-04.4 | EP-007 (Module System) |
| `OutrunInputSystem` (tilt/touch/wheel → InputFrame) | GDD-OUTRUN-05.3 | EP-001 (Input Contract) |
| Assets: Road strips, 4 cars, 4 traffic types, 20+ scenery, sky gradients | GDD-OUTRUN-06.1 | EP-002 (Sprite Pipeline, Palette) |
| Sounds: FM engine, tire squeal, crash, adaptive music | GDD-OUTRUN-06.2 | EP-004 (Sound Kit) |

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-001** | Road/traffic deterministic from seed |
| **ADR-002** | Canvas (sprite scaling) + Skia (shaders: scanlines, palette swap, speed lines) |
| **ADR-004** | Fixed timestep — road position derived from tick count |
| **ADR-005** | FM synthesis for engine, adaptive music layers |
| **ADR-006** | Road/sprite atlas with 4 LODs, palette indices |
| **ADR-007** | Mods isolated, hot-swappable, validated on load |
| **ADR-010** | Tilt/touch/wheel unified to `InputFrame` |

---

## GDD Requirements Coverage

| GDD Section | Requirement IDs | Status |
|-------------|-----------------|--------|
| 3.1 Road System | GDD-OUTRUN-03.1.1 – 03.1.3 | 📋 Planned |
| 3.2 Traffic | GDD-OUTRUN-03.2.1 – 03.2.3 | 📋 Planned |
| 3.3 Car Physics | GDD-OUTRUN-03.3.1 – 03.3.3 | 📋 Planned |
| 3.4 Checkpoints | GDD-OUTRUN-03.4.1 – 03.4.3 | 📋 Planned |
| 4.1 Determinism | REQ-OUTRUN-04.1 | 📋 Planned |
| 4.2 Rendering | REQ-OUTRUN-04.2 | 📋 Planned |
| 4.3 Audio | REQ-OUTRUN-04.3 | 📋 Planned |
| 4.4 Mods | REQ-OUTRUN-04.4 | 📋 Planned |
| 5.1–5.3 UI/UX | GDD-OUTRUN-05.1 – 05.3 | 📋 Planned |
| 6.1–6.2 Content | GDD-OUTRUN-06.1 – 06.2 | 📋 Planned |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Road projection jitter at high speed | High | Medium | Fixed-point segment positions, sub-pixel camera interp |
| Palette cycling banding on Canvas | Medium | Low | Dithering, 60-frame cycle, Skia shader for smooth |
| Traffic spawn clustering | Medium | High | Poisson-disc distribution, seeded per segment |
| Mod system conflicts/crashes | Low | High | Strict validation, sandboxed execution, versioned API |
| 15 endings content scope | Medium | Medium | Procedural variation + palette swap (not unique assets) |
| Sprite scaling performance (mobile) | Medium | High | Batch draw, LOD culling, atlas packing |

---

## Stories (to be created via `/create-stories EP-006`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-052 | OutrunGame + System Registration | 2d | All |
| ST-053 | RoadSystem (projection, curves, hills, forks) | 5d | 3.1 |
| ST-054 | Road Color Scripting + Palette Cycling | 3d | 3.1, ADR-002 |
| ST-055 | TrafficSystem (spawn, behavior, collision, drafting) | 4d | 3.2 |
| ST-056 | CarSystem (physics, gears, visual feedback) | 3d | 3.3 |
| ST-057 | CheckpointSystem (time, fork, 15 endings) | 3d | 3.4 |
| ST-058 | ModsSystem (visual + gameplay, hot-swap) | 4d | 4.4 |
| ST-059 | OutrunInputSystem (tilt/touch/wheel) | 2d | 5.3 |
| ST-060 | Assets: Road Atlas (4 LODs), Cars, Traffic, Scenery | 4d | 6.1 |
| ST-061 | Sky Gradients (5 stages × 60 frames) | 2d | 3.1, 6.1 |
| ST-062 | Sounds: FM Engine, Adaptive Music, SFX | 3d | 6.2 |
| ST-063 | UI: HUD, Car Select, Route Map, Endings | 3d | 5.1, 5.2 |
| ST-064 | Playtest + Balance (time, difficulty, endings) | 3d | All ACs |

---

## Acceptance Criteria (from GDD)

| AC ID | Criterion | Test |
|-------|-----------|------|
| AC-01 | Road generates deterministically from seed | Replay test (10 seeds × 5 stages) |
| AC-02 | Traffic spawns/despawns correctly | Density test + visual |
| AC-03 | Car physics matches spec | Unit test + playtest feel |
| AC-04 | Checkpoint time extension works | Integration test |
| AC-05 | Fork choice commits correctly | 100 runs each fork → correct ending |
| AC-06 | All 15 endings reachable | Automated traversal test |
| AC-07 | Palette cycling smooth (60fps) | Performance test |
| AC-08 | Dual renderer parity | Visual diff < 2px |
| AC-09 | Mods hot-swap without restart | Manual test each mod |
| AC-10 | All CI gates pass | `check:agent-guardrails` |

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 | Core ECS, Determinism, Input |
| EP-002 | Dual Renderer, Sprite Pipeline, **Skia Shaders** (palette, scanlines) |
| EP-004 | SpawnDirector (traffic), Juice |

---

## Definition of Done (Epic Level)

- [ ] All 13 stories `DONE`
- [ ] All 10 ACs verified
- [ ] **Full route:** All 15 endings reachable, completable in < 20 min
- [ ] **Determinism:** Same seed = identical road + traffic + palette phase
- [ ] **Mods:** Classic / Arcade / Time Attack mods load/unload at runtime
- [ ] **Visuals:** Palette cycling smooth on Canvas + Skia, scanlines on Skia
- [ ] **Performance:** 60fps on mobile (both renderers), 512 sprites max
- [ ] **Audio:** FM engine pitch = speed, music layers at checkpoints
- [ ] **Controls:** Tilt / touch / wheel / keyboard all feel good
- [ ] **Documentation:** `src/games/outrun/README.md` + mods API doc
- [ ] Architecture review: `/architecture-review` PASS

---

## Notes

> **Engine-programmer** owns road projection + mods system (technical core). **Technical-artist** owns palette system + asset pipeline.
>
> **Unique Technical Challenge:** Pseudo-3D road projection + palette cycling + mods hot-swap. This game validates the **renderer abstraction** (ADR-002) and **module system** (ADR-007) more than any other.
>
> **Scope Lock:** 15 endings via procedural variation + palette swap. **No unique assets per ending** — only palette + scenery mix.