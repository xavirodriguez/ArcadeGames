# Epic: EP-009 — Game: Vertical Shmup

> **⚠️ Re-baselined (2026-12-04):** v1.0 scope lives in **EP-009A**; 1.x scope
> lives in **EP-009B**. This file is kept for history. Do not implement from
> this 25d/46d estimate.
>
> **Status:** PLANNING
> **Priority:** P1 (showcase: bullet hell, graze economy, deterministic patterns)
> **Estimated:** 25 dev-days
> **Sprint Target:** sprint-006-vshmup → sprint-007-polish
> **Owner:** gameplay-programmer + engine-programmer
> **Created:** 2026-12-03

---

## Scope

Implement **complete Vertical Shmup** per GDD-VERTICAL_SHMUP — bullet hell with graze scoring:

| System | GDD Ref | Dependencies |
|--------|---------|--------------|
| `VerticalShmupGame` (extends `BaseGame`) | — | EP-001, EP-002, EP-003, EP-004 |
| `PlayerSystem` (3 ships, power, options, hitbox/graze) | GDD-VSHMUP-03.1 | EP-004 (Combat, PowerUp, Juice) |
| `WaveSystem` (formations, mid-bosses, stage flow) | GDD-VSHMUP-03.2 | EP-004 (SpawnDirector) |
| `BulletSystem` (7 types, 512 max, patterns, spatial hash) | GDD-VSHMUP-03.3 | EP-001 (Determinism), EP-002 (Batch Draw) |
| `BossSystem` (5 bosses, 3-6 phases, pattern library) | GDD-VSHMUP-03.4 | EP-004 (AI), EP-002 (Shaders) |
| `ScoringSystem` (base, graze multiplier, extends, bonuses) | GDD-VSHMUP-03.5 | EP-004 (Combo) |
| `CoopSystem` (local shared-screen + network rollback) | GDD-VSHMUP-03.6 | EP-003 (Network) |
| `PracticeSystem` (per-stage/boss, ghost replay, save) | GDD-VSHMUP-07 | EP-001 (Replay), EP-007 (Ghost) |
| `ShmupInputSystem` (drag/focus/bomb → InputFrame) | GDD-VSHMUP-05.3 | EP-001 (Input Contract) |
| Assets: 3 ships, 6 enemies, 2 mid-bosses, 5 bosses, 7 bullets, BGs | GDD-VSHMUP-06.1 | EP-002 (Sprite Pipeline) |
| Sounds: FM synth (YM2612), graze chime, bomb, 5 stage + 5 boss tracks | GDD-VSHMUP-06.2 | EP-004 (Sound Kit) |

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-001** | ALL patterns deterministic — seeded per enemy, frame-perfect |
| **ADR-002** | 512 bullet batch draw, layers, hitbox viz (focus shader), slowdown |
| **ADR-003** | Co-op sync: deterministic bullets, shared bomb pool, ghost revive |
| **ADR-004** | Fixed timestep — slowdown holds simulation (no frameskip) |
| **ADR-005** | FM synthesis (YM2612 style), graze chime = pentatonic pitch |
| **ADR-006** | Bullet atlas (8×8 to 32×32), pattern data JSON (~50KB) |
| **ADR-007** | Practice mode as separate system, ghost replay format |
| **ADR-010** | Drag/focus/bomb unified, portrait touch optimized |

---

## GDD Requirements Coverage

| GDD Section | Requirement IDs | Status |
|-------------|-----------------|--------|
| 3.1 Player | GDD-VSHMUP-03.1.1 – 03.1.4 | 📋 Planned |
| 3.2 Waves | GDD-VSHMUP-03.2.1 – 03.2.3 | 📋 Planned |
| 3.3 Bullets | GDD-VSHMUP-03.3.1 – 03.3.3 | 📋 Planned |
| 3.4 Bosses | GDD-VSHMUP-03.4.1 – 03.4.3 | 📋 Planned |
| 3.5 Scoring | GDD-VSHMUP-03.5.1 – 03.5.3 | 📋 Planned |
| 3.6 Co-op | GDD-VSHMUP-03.6.1 – 03.6.2 | 📋 Planned |
| 4.1 Determinism | REQ-VSHMUP-04.1 | 📋 Planned |
| 4.2 Rendering | REQ-VSHMUP-04.2 | 📋 Planned |
| 4.3 Collision | REQ-VSHMUP-04.3 | 📋 Planned |
| 4.4 Audio | REQ-VSHMUP-04.4 | 📋 Planned |
| 5.1–5.3 UI/UX | GDD-VSHMUP-05.1 – 05.3 | 📋 Planned |
| 6.1–6.2 Content | GDD-VSHMUP-06.1 – 06.2 | 📋 Planned |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| 512 bullets @ 60fps mobile | Very High | Critical | Object pool, single draw call per type, spatial hash (64×64), LOD |
| Determinism drift in bullet patterns | High | Critical | Seeded per-enemy, integration test per pattern, golden replays |
| Graze feel unsatisfying | High | High | Audio-visual sync (chime pitch = streak), multiplier ring, haptics |
| Boss patterns too hard/easy | High | Medium | Practice mode telemetry, designer iteration, config-driven |
| Touch controls obscure screen | High | High | Portrait: finger offset, focus mode zoom, auto-fire default |
| Co-op bullet sync | Very High | Critical | Deterministic patterns (same seed), shared RNG stream |

---

## Stories (to be created via `/create-stories EP-009`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-091 | VerticalShmupGame + System Registration | 2d | All |
| ST-092 | PlayerSystem (3 ships, power, options, hitbox/graze) | 4d | 3.1 |
| ST-093 | WaveSystem (50+ formations, mid-bosses, stage flow) | 4d | 3.2 |
| ST-094 | BulletSystem (7 types, 512 max, spatial hash, patterns) | 5d | 3.3 |
| ST-095 | BossSystem (5 bosses, 3-6 phases, pattern library) | 5d | 3.4 |
| ST-096 | ScoringSystem (graze multiplier, extends, bonuses) | 3d | 3.5 |
| ST-097 | CoopSystem (local + network, shared bombs, ghost revive) | 4d | 3.6, EP-003 |
| ST-098 | PracticeSystem (per-stage, ghost replay, save/load) | 3d | 7, EP-001 |
| ST-099 | ShmupInputSystem (drag/focus/bomb, portrait optimized) | 2d | 5.3 |
| ST-100 | Assets: Ships, Enemies, Bosses, Bullets, Backgrounds | 4d | 6.1 |
| ST-101 | Sounds: FM Synth, Graze Chime, Bomb, 10 Music Tracks | 3d | 6.2 |
| ST-102 | UI: HUD, Ship Select, Stage Select, Rankings, Practice | 3d | 5.1, 5.2 |
| ST-103 | Playtest + Balance (difficulty, graze, patterns, co-op) | 4d | All ACs |

---

## Acceptance Criteria (from GDD)

| AC ID | Criterion | Test |
|-------|-----------|------|
| AC-01 | 512 bullets at 60fps (mobile) | Profile test (low-end device) |
| AC-02 | Deterministic replay matches | 10 seeds × full run comparison |
| AC-03 | Graze detection frame-perfect | Automated input test |
| AC-04 | All 5 bosses completable no-miss | Playtest (designer) |
| AC-05 | Score system matches spec | Unit test (all multipliers) |
| AC-06 | Co-op sync (local + network) | 2-player soak 30 min, 0 desyncs |
| AC-07 | Practice mode saves ghost | Ghost replay test |
| AC-08 | Dual renderer bullet parity | Visual diff (bullet positions) |
| AC-09 | Slowdown behavior correct | Bullet count > 300 test |
| AC-10 | All CI gates pass | `check:agent-guardrails` |

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 | Core ECS, Determinism, Snapshots, Fixed Timestep |
| EP-002 | Dual Renderer, **Batch Draw**, Spatial Hash, Focus Shader |
| EP-003 | Network Stack (co-op rollback) |
| EP-004 | Combat, PowerUp, SpawnDirector, AI, Combo, Juice |

---

## Definition of Done (Epic Level)

- [ ] All 13 stories `DONE`
- [ ] All 10 ACs verified
- [ ] **Performance:** 512 bullets @ 60fps on iPhone 12 / Pixel 5 (both renderers)
- [ ] **Determinism:** 10 seeds × full 5-stage run → bit-identical replays
- [ ] **Graze:** Frame-perfect detection, multiplier visual/audio sync, haptics
- [ ] **Bosses:** All 5 completable no-miss by designer (practice mode)
- [ ] **Co-op:** Local shared-screen (zoom fit) + Network (30min soak, 0 desyncs)
- [ ] **Practice:** Per-stage/boss, ghost save/load, replay deterministic
- [ ] **Slowdown:** Intentional — bullets > 300 holds simulation, no frameskip
- [ ] **Touch:** Portrait drag (2-frame lag), focus zoom, auto-fire default
- [ ] **Documentation:** `src/games/vertical-shmup/README.md` + pattern authoring guide
- [ ] Architecture review: `/architecture-review` PASS

---

## Notes

> **Performance Critical** — this game pushes the renderer and collision to limits. **Engine-programmer** owns bullet system + spatial hash + batch draw.
>
> **Pattern Authoring:** 50+ formations + 30+ boss phases = significant content. Need **pattern editor/visualizer** tool (post-v1.0) or very clean JSON schema.
>
> **Shared RNG for Co-op:** Both clients + server must use identical bullet RNG stream. Seed per enemy at spawn, advance deterministically.
>
> **Scope Lock:** 3 ships, 5 stages, 5 bosses. Arrange mode / online rankings / tate mode = post-v1.0.
>
> **Playtest Loop:** Designer plays practice mode daily → telemetry → pattern config tweaks → repeat.