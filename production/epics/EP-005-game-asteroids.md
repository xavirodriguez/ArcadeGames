# Epic: EP-005 — Game: Asteroids

> **Status:** PLANNING
> **Priority:** P0 (flagship game, validates engine)
> **Estimated:** 15 dev-days
> **Sprint Target:** sprint-003-content → sprint-004-polish
> **Owner:** gameplay-programmer + technical-artist
> **Created:** 2026-12-03

---

## Scope

Implement **complete Asteroids game** per GDD-ASTEROIDS:

| System | GDD Ref | Dependencies |
|--------|---------|--------------|
| `AsteroidsGame` (extends `BaseGame`) | — | EP-001, EP-002, EP-004 |
| `AsteroidSystem` (spawn, move, break, wrap) | GDD-ASTEROIDS-03.1 | EP-004 (SpawnDirector) |
| `PlayerShipSystem` (thrust, rotate, fire, hyperspace) | GDD-ASTEROIDS-03.2 | EP-001 (Input), EP-004 (Combat) |
| `ScoringSystem` (points, waves, extra lives, hi-score) | GDD-ASTEROIDS-03.3 | EP-004 (Combo) |
| `WaveDirector` (progression, UFO spawn) | GDD-ASTEROIDS-03.4 | EP-004 (SpawnDirector) |
| `AsteroidInputSystem` (touch/keyboard/gamepad → InputFrame) | GDD-ASTEROIDS-05.3 | EP-001 (Input Contract) |
| `AsteroidsMultiplayer` (1v1 race, 2v2 co-op) | REQ-ASTEROIDS-04.2 | EP-003 (Network) |
| Assets: Ship, 3 asteroid sizes, projectile, VFX, fonts | GDD-ASTEROIDS-06.1 | EP-002 (Sprite Pipeline) |
| Sounds: Thrust, fire, hit, break, death, extra life | GDD-ASTEROIDS-06.2 | EP-004 (Sound Kit) |

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-001** | All systems deterministic, `gameplayRandom` only |
| **ADR-002** | Works on Canvas + Skia, visual parity |
| **ADR-003** | Multiplayer via rollback netcode |
| **ADR-004** | Fixed 1/60s timestep |
| **ADR-005** | Procedural sounds via `@arcadekernel/arcade-sound-kit` |
| **ADR-006** | All assets via Aseprite → manifest pipeline |
| **ADR-007** | Game code in `src/games/asteroids/`, no engine deps |
| **ADR-010** | Touch + keyboard + gamepad unified |

---

## GDD Requirements Coverage

| GDD Section | Requirement IDs | Status |
|-------------|-----------------|--------|
| 3.1 Asteroid System | GDD-ASTEROIDS-03.1.1 – 03.1.4 | 📋 Planned |
| 3.2 Player Ship | GDD-ASTEROIDS-03.2.1 – 03.2.4 | 📋 Planned |
| 3.3 Scoring | GDD-ASTEROIDS-03.3.1 – 03.3.2 | 📋 Planned |
| 3.4 Wave Progression | GDD-ASTEROIDS-03.4 | 📋 Planned |
| 4.1 Determinism | REQ-ASTEROIDS-04.1 | 📋 Planned |
| 4.2 Network | REQ-ASTEROIDS-04.2 | 📋 Planned |
| 4.3 Rendering | REQ-ASTEROIDS-04.3 | 📋 Planned |
| 4.4 Audio | REQ-ASTEROIDS-04.4 | 📋 Planned |
| 5.1–5.3 UI/UX | GDD-ASTEROIDS-05.1 – 05.3 | 📋 Planned |
| 6.1–6.2 Content | GDD-ASTEROIDS-06.1 – 06.2 | 📋 Planned |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Asteroid split determinism | Medium | High | Seeded per-asteroid, golden replay test |
| Hyperspace 25% death rate accuracy | Low | Medium | Statistical test (1000 runs) in CI |
| UFO pattern sync (multiplayer) | High | High | Deterministic spawn + movement seed |
| Touch controls feel (mobile) | High | High | Prototype early, playtest iteration |
| Visual parity: ink thrust particles | Medium | Medium | Shared sprite manifest, Canvas fallback |

---

## Stories (to be created via `/create-stories EP-005`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-041 | AsteroidsGame + System Registration | 2d | All |
| ST-042 | AsteroidSystem (spawn, move, break, wrap) | 3d | 3.1 |
| ST-043 | PlayerShipSystem (thrust, rotate, fire, hyperspace) | 3d | 3.2 |
| ST-044 | ScoringSystem + Hi-Score Persistence | 2d | 3.3 |
| ST-045 | WaveDirector + UFO Spawn | 2d | 3.4 |
| ST-046 | AsteroidInputSystem (touch/keyboard/gamepad) | 2d | 5.3, ADR-010 |
| ST-047 | Asteroids Multiplayer Integration | 3d | 4.2, EP-003 |
| ST-048 | Assets: Sprites + Manifest (Aseprite → TS) | 2d | 6.1, ADR-006 |
| ST-049 | Sounds: Recipes + Manifest (Sound Kit) | 1d | 6.2, ADR-005 |
| ST-050 | UI: HUD, Menus, Game Over, Settings | 2d | 5.1, 5.2 |
| ST-051 | Playtest + Polish (juice, feel, balance) | 3d | All ACs |

---

## Acceptance Criteria (from GDD)

| AC ID | Criterion | Test |
|-------|-----------|------|
| AC-01 | Ship moves/thrusts/rotates per spec | Input test + visual |
| AC-02 | Asteroids spawn, wrap, break correctly | Determinism test (seed replay) |
| AC-03 | Scoring matches table exactly | Unit test + playtest |
| AC-04 | Wave progression follows table | Integration test |
| AC-05 | Hyperspace 25% death rate | Statistical test (1000 runs) |
| AC-06 | Deterministic replay works | `test:determinism-scope` |
| AC-07 | Dual renderer parity | Visual diff < 1px |
| AC-08 | Touch controls responsive | Playtest ≥ 4/5 feel |
| AC-09 | Multiplayer desync < 1% | Soak test 4 players × 10 min |
| AC-10 | All CI gates pass | `check:agent-guardrails` |

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 | Core ECS, Determinism, Input, Snapshots |
| EP-002 | Dual Renderer, Sprite Pipeline |
| EP-003 | Network Stack (for MP) |
| EP-004 | Combat, SpawnDirector, PowerUp, Juice, Combo |

---

## Definition of Done (Epic Level)

- [ ] All 11 stories `DONE`
- [ ] All 10 ACs verified (automated + playtest)
- [ ] **Single-player:** Complete run (waves 1-10) works on web + native
- [ ] **Multiplayer:** 1v1 race + 2v2 co-op tested, 0 desyncs in soak
- [ ] **Assets:** All sprites via pipeline, validated, manifest generated
- [ ] **Sounds:** All recipes generated, manifest loaded, playback works
- [ ] **UI:** All menus functional, touch + keyboard + gamepad
- [ ] **Performance:** 60fps on 5-year-old mobile (both renderers)
- [ ] **Documentation:** `src/games/asteroids/README.md` with build/run instructions
- [ ] Architecture review: `/architecture-review` PASS

---

## Notes

> **Flagship game** — validates the entire engine stack. **Gameplay-programmer** owns systems, **Technical-artist** owns assets/feel.
>
> **Scope Lock:** v1.0 = GDD exactly. No power-ups, no ship variants, no meta-progression. Those are post-v1.0 extensions (GDD §10).
>
> **Playtest Early:** ST-046 (input) + ST-042 (asteroids) should be playable by end of week 1 for feel iteration.