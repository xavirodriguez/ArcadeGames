# Game Design Document: Asteroids

> **Game ID:** `ASTEROIDS`
> **Version:** 2.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director
> **Supersedes:** v1.0.0 (2026-12-03) — v1.0 documented an idealized classic-only
> scope; v2.0 aligns the GDD with the shipped implementation (7,377 LOC + 32 test suites)

---

## 1. Game Overview

### 1.1 Core Concept
**Roguelite arcade shooter** — Pilot a ship through a deterministic asteroid field.
Two play modes: **Deathmatch** (endless score attack) and **Story Mode**
(Kepler's Ghost campaign, 4 narrative encounters). Shoot asteroids to break them;
salvage resources; buy run-bound upgrades between waves; complete missions that
grant permanent mutators. Pure loop: **Move → Shoot → Salvage → Upgrade → Repeat**.

### 1.2 Genre & Pillars

| Pillar | Description |
|--------|-------------|
| **Arcade Core, Roguelite Shell** | Classic 1-6 minute deathmatch runs + optional roguelite progression layer (resources, upgrades, missions). Both modes coexist; neither breaks the other. |
| **Deterministic Mastery** | Same seed = same asteroid field, same UFO behavior. Perfect replay, fair leaderboards. Fixed timestep (ADR-004), seeded `gameplayRandom` (ADR-001). |
| **Juice First** | Screen shake, hit-stop (KineticFlow), particles, screen-flash, combo chimes — every hit feels heavy. |
| **Salvage Economy** | Destroyed asteroids drop resources (energy/minerals/components). Magnetic collection rewards aggressive play. |
| **Modular Presentation** | Visual mods (classic, iceberg) and gameplay mods hot-swap at runtime without recreating the World (ADR-007). |

### 1.3 Target Platforms
- **Primary:** Mobile (iOS/Android) — touch controls (joystick + action buttons)
- **Secondary:** Web (Expo Web) — keyboard/gamepad
- **Tertiary:** Desktop native — gamepad preferred
- **Multiplayer:** Deathmatch (race) + co-op, rollback netcode (ADR-003)

### 1.4 Session Length
| Mode | Length |
|------|--------|
| **Deathmatch run** | 2–5 min (endless, lives = 3) |
| **Story Mode (full)** | 15–25 min (4 encounters + dialogue) |
| **Play session** | 3–5 runs + 1 mission chain (20–40 min) |
| **Designed for:** "One more run" — quick kills filled with loot decisions |

---

## 2. Player Experience

### 2.1 Core Loop (Two Layers)

```
┌─── MOMENT-TO-MOMENT (per second) ──────────────────────────────┐
│  THRUST/TURN → FIRE → ASTEROID BREAKS → RESOURCE DROPS        │
│      ↑                                    ↓                     │
│      └────── DODGE FRAGMENTS ←──── MAGNETIC COLLECTION ←──────┘│
└────────────────────────────────────────────────────────────────┘
┌─── META (per wave / per mission) ──────────────────────────────┐
│  WAVE CLEAR → BUY UPGRADE (minerals) → NEXT WAVE               │
│  MISSION COMPLETE → MUTATOR REWARD → PERMANENT FOR RUN         │
│  RUN END (story/difficulty) → RESET INVENTORY → NEW RUN        │
└────────────────────────────────────────────────────────────────┘
```

### 2.2 Player Verbs

| Verb | Touch | Keyboard | Gamepad | Cooldown | Notes |
|------|-------|----------|---------|----------|-------|
| **Rotate** | Joystick X | A/D | Left Stick X | None | Instant rotation, `SHIP_ROTATION_SPEED = π rad/s` |
| **Thrust** | Joystick Y− | W | Left Stick Y− | None | Acceleration, drag 0.99/tick |
| **Fire** | Tap fire btn | Space | Right Trigger | **0.25s** | Pooled bullets, TTL 2.0s |
| **Hyperspace** | Double-tap fire | Shift / H | Left Bumper | **5.0s** (+0.5s prep) | Random teleport, keeps velocity |
| **Magnet** | Hold magnet btn | M | Left Bumper (hold) | None | `MagneticCollectorMode`: off → active → overcharged (energy drain) |

### 2.3 Canonical Numbers (`config/asteroids.json` — SOURCE OF TRUTH)

| Parameter | Value | Note |
|-----------|-------|------|
| Screen | 800×600 | Center 400,300 |
| Ship thrust | 150 | Acceleration |
| Friction | 0.99 | Per tick (ship + asteroid) |
| Rotation speed | π rad/s | 180° per second |
| Bullet TTL | 2.0s | |
| Bullet speed | 300 px/s | |
| Shoot cooldown | 0.25s | 4 shots/sec |
| Hyperspace cooldown | 5.0s | Prep time 0.5s |
| Initial asteroids | 3 | Wave 1; wave count = value + (level − 1) |
| Max asteroids | 50 | Pool cap |
| Combo timeout | 2000ms | Multiplier resets |
| Max multiplier | 10× | Combo cap |
| Lives | 3 | |

### 2.4 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| Input latency | ≤ 32ms | Fixed timestep + immediate prediction |
| Hit-stop | 4 ticks | `KineticFlow` + hit-stop on collision |
| Screen shake | 8px | `ScreenShakeSystem` (Presentation) |
| Particles | 24 on ship death | `ParticleSystem` + `ParticlePool` |
| Combo chime | Pitch scales with multiplier | `@tiny-aster/arcade-sound-kit` |

---

## 3. Game Systems

### 3.1 Asteroid System (GDD-ASTEROIDS-03.1)

#### Properties
| Size | Score | Fragments | Fragment impulse | Spawn |
|------|-------|-----------|------------------|-------|
| **Large** | 20 | 2× Medium | 80 px/s | Wave spawn |
| **Medium** | 50 | 2× Small | 80 px/s | From large |
| **Small** | 100 | — | — | From medium |

#### Behavior
- Constant velocity, toroidal wrap (BoundarySystem)
- Spin visual only
- Deterministic split via `world.gameplayRandom` (ADR-001)
- **Safe spawn zone** (`SafeSpawn.ts`): no spawns within 120px of player at wave start

#### Waves
- `INITIAL_ASTEROID_COUNT: 3` large asteroids on wave 1 (config)
- Wave count increases with level via `spawnAsteroidWave(world, level)`:
  `count = INITIAL_ASTEROID_COUNT + (level − 1)`
- Because the count is derived from the same constant, this is a whole-curve
  change: every wave spawns 2 fewer large asteroids than before, not only wave 1.
  Wave 1 is 3 large → 6 medium → 12 small = **21 kills** after fragmentation.
- `MAX_ASTEROIDS: 50` hard cap (pool)

### 3.2 Player Ship System (GDD-ASTEROIDS-03.2)

#### Physics (`computeShipPhysics`)
```typescript
acceleration = SHIP_THRUST * dt;          // 150 px/s²
velocity += acceleration * forwardVector;  // forward = from rotation
velocity *= FRICTION;                      // 0.99 per tick
velocity = clamp(velocity, maxSpeed);
// Rotation: instant from input axes (no inertia)
```

#### Lives & Respawn
- Lives = 3, invincibility frames on respawn (`InvulnerabilitySystem`)
- Game over when lives = 0 → `isGameOver` in GameState
- Ship death: 24 particles + hit-stop + game-state transition

#### Hyperspace
- Cooldown 5.0s, prep 0.5s (`HYPERSPACE_PREP_TIME`)
- Random position, keeps velocity
- Cooldown tracked in GameState

### 3.3 Scoring & Combo System (GDD-ASTEROIDS-03.3)

#### Base Values
| Target | Points |
|--------|--------|
| Large asteroid | 20 |
| Medium asteroid | 50 |
| Small asteroid | 100 |
| **UFO Large** | **200** |
| **UFO Small** | **1000** |

#### Combo Multiplier (`ComboSystem`)
- Streak increases multiplier (cap **10×**)
- `COMBO_TIMEOUT: 2000ms` — multiplier resets if no kill in 2s
- Multiplier displayed in HUD, resets on death

#### Scoring Flow
```
Score += basePoints × comboMultiplier
Mission bonus → scoreBonus added via applyMissionReward
```

### 3.4 UFO System (GDD-ASTEROIDS-03.4)

| Type | Score | Behavior |
|------|-------|----------|
| **Large UFO** | 200 | Slower, fires aimed shots |
| **Small UFO** | 1000 | Fast, erratic, fires spread |

- Spawns escalate with level (classic arcade behavior)
- Deterministic spawn timing (seeded)

### 3.5 Roguelite Economy (GDD-ASTEROIDS-03.5) — REQ-ASTEROIDS-04.5

**Purpose:** Run-bound progression via salvaged resources.

#### Resources
| Type | Purpose | Source |
|------|---------|--------|
| **Energy** | Tactical: magnet overcharge, shield recharge | Asteroid salvage |
| **Minerals** | Upgrade currency (between waves) | Asteroid salvage |
| **Components** | Specialized upgrades (modules) | UFO salvage, missions |

#### Components
- `CollectibleResourceComponent` — in-world drops (type, amount, lifetime, collectionRadius)
- `MagneticCollectorComponent` — ship attraction field (mode: off/active/overcharged, radius, pullForce, energyDrainPerSecond)
- `PlayerInventoryComponent` — run-bound: energy, maxEnergy, minerals, components, activeUpgrades. **Resets on run end / game over.**

#### Upgrade Catalog (`economy/UpgradeCatalog.ts` — 5 upgrades)

| ID | Family | Cost | Effect | Trade-off |
|----|--------|------|--------|-----------|
| `thruster_mk2` | propulsion | 50 minerals | +35% thrust | +25% energy drain |
| `gyro_stabilizer` | propulsion | 40 minerals | +25% rotation | +20% friction (less drift) |
| `shield_capacitor` | defense | 60 minerals + 15 components | +50 max energy, shield absorption | — |
| `magnetic_field_amp` | combat_salvage | 45 minerals + 10 components | +magnetic radius/force | — |
| `heavy_pulse_slugs` | combat_salvage | 75 minerals + 25 components | +bullet speed, longer cooldown, penetrating | Cooldown penalty |

Upgrades applied via `UpgradeApplier` → mutate GameConfig/ship stats mid-run.

### 3.6 Loot & Power-Up System (GDD-ASTEROIDS-03.6)

- `LootSystem` (gameplay-kit) drops power-ups on asteroid death: `loot:spawn` event
- `createPowerUp({ lootType })` — shield, weapon, etc.
- `PowerUpSystem` + `PowerUpRegistry` — timed effects
- `MagneticCollectionSystem` — player can attract power-ups
- `ResourceCollectionSystem` — collects minerals/components

### 3.7 Mission System (GDD-ASTEROIDS-03.7)

**12 Missions + Mini-Missions** (`AsteroidsMissions.ts`)

| # | ID | Objective | Reward |
|---|-----|-----------|--------|
| 1 | `rey_del_caos` | Stay in large-asteroid debris cloud 5s | 500 pts + `hyper_drift` mutator |
| 2 | `supervivencia_extrema` | Survive N waves without dying | Score bonus |
| 3 | `caza_cercana` | Kill N asteroids at point-blank range | Score bonus |
| 4 | `contra_el_reloj` | Reach score target within time limit | Score bonus |
| 5 | `maestro_multiplicador` | Reach max 10× combo | Score bonus |
| 6 | `precision_bajo_presion` | Hit N shots without missing during waves | Score bonus |
| 7 | `cazador_nucleos` | Destroy N asteroid cores (small) | Score bonus |
| 8 | `nave_fantasma` | Destroy UFO without taking damage | Score bonus + mutator |
| 9 | `bailarin_espacial` | Hyperspace N times in one wave | Score bonus |
| 10 | `doble_amenaza` | Kill both UFO types in one wave | Score bonus |
| 11 | `escudo_perfecto` | Block N projectiles with shield | Score bonus |
| 12 | `escudo_ofensivo` | Kill while shielded | Score bonus |

- One mission active at a time (`setActiveMission`), first mini-mission auto-selected at run start
- `mission:completed` event → `applyMissionReward` (score bonus + mutator grant)
- **Mini-missions** (`ASTEROIDS_MINI_MISSIONS`): quick objectives during a run

### 3.8 Difficulty Director (GDD-ASTEROIDS-03.8)

- `DifficultyDirectorSystem` (gameplay-kit, GameRules phase)
- Dynamic adjustment of spawn rates / asteroid counts based on player performance
- Deterministic: all adjustments via `gameplayRandom`

### 3.9 Achievements (GDD-ASTEROIDS-03.9)

- `AchievementSystem` (gameplay-kit) — persistent achievements across runs
- Tracks milestones (score thresholds, UFO kills, combo records)

---

## 4. Story Mode — "Kepler's Ghost" (GDD-ASTEROIDS-04.0)

**Purpose:** Narrative campaign using the same arcade core. 4 encounters + dialogue.

### 4.1 Architecture
| Component | Role |
|-----------|------|
| `StoryRuntime` | Data-driven graph execution (from `@tiny-aster/core`) |
| `StoryDirectorSystem` | GameRules phase — triggers beats, encounters |
| `DialogueSystem` | Simulation phase — dialogue box rendering |
| `StoryBeats.ts` | Per-level ready text and beats |
| `KEPLER_TOPICS / KeplerEncounters.ts` | Encounter definitions |
| `EscapeRouteEncounter.ts` | Scripted escape-route encounter |
| `KeplersGhostGraph.ts` / `KeplersGhostCampaign.ts` | Campaign graph story |

### 4.2 Mode Configuration
- `mode: "deathmatch" | "story"` in GameStateComponent
- Story mode **requires** `gameOptions.storyGraph` — throws if missing
- `readyRemaining: 3.0` (story) vs `0` (deathmatch) — countdown before encounter

### 4.3 Encounters
| Encounter | File | Notes |
|-----------|------|-------|
| Escape Route | `EscapeRouteEncounter.ts` | Scripted event |
| Kepler's Ghost campaign | `KeplersGhostCampaign.ts` | Full campaign graph |

### 4.4 Determinism in Story
- Story graph progression is deterministic (seeded encounter selection)
- Story mode uses `readyRemaining` in fixed timestep — no wall-clock dependence

---

## 5. Multiplayer (GDD-ASTEROIDS-05.0) — REQ-ASTEROIDS-04.2

### 5.1 Modes
| Mode | Description |
|------|-------------|
| **Deathmatch** | 1v1 race to high score / 2v2 co-op |
| **Story co-op** | Shared story graph + dialogue (networkRole: server/client) |

### 5.2 Architecture
- `NetworkController` + `NetworkManager.registerGame` (strategy: `full`, interpolationDelay: 100ms)
- Client-side prediction: `LocalPredictionSystem` (Input phase) replicates ship physics immediately
- Server reconciliation: `RemoteInterpolationSystem` (Presentation phase)
- `AsteroidsSnapshotIngressTransport` — bridges Colyseus snapshots into `NetworkManager`
- `networkRole`: `"server" | "client" | "single"` resource — gates GameStateSystem authority

### 5.3 Determinism Requirements
- Shared seed across client/server/host
- `LocalPlayer` marking via `markLocalPlayerEntity`
- All gameplay mutations in shared systems (not client-only)

---

## 6. Visual Mods (GDD-ASTEROIDS-06.0) — REQ-ASTEROIDS-04.3

**Purpose:** Hot-swappable presentation + gameplay adaptation without World recreation.

### 6.1 Registry (`mods/registry.ts`)
| Mod | Type | Status |
|-----|------|--------|
| `classic` | Visual + gameplay | Default, cosmic/neon VFX |
| `iceberg` | Visual + gameplay | Full alternate: fracture geometry, own palette, Skia+Canvas visuals |

### 6.2 Mod Architecture
- `applyVisualMod(world, config, { mod }, theme)` — called in `onRegisterSystems`
- `setVisualMod(id)` — runtime switch, re-initializes renderer
- Split facade: `theme` (visual) + `gameplay` (mechanics) independently registered
- `resolveVisualMod(id)` — unknown IDs fall back to classic

### 6.3 Iceberg Mod (Full Alternate Mode)
- `IcebergGeometry.ts` / `IcebergFacets.ts` / `IcebergFracture.ts` — procedural geometry
- `IcebergPalette.ts` — ice color scheme
- `IcebergGameplayMod` — alternate mechanics
- `IcebergCanvasVisuals` / `IcebergSkiaVisuals` — dual renderer
- 5 dedicated test suites (geometry, atmosphere, particle visuals, visuals, fracture wiring)

### 6.4 Shared Background Effects (Classic)
Registered per renderer type: `diffuse_milky_way`, `drifting_nebula`, `starfield`,
`distant_space_station`, `distant_asteroid_belt`, `ringing_planet`
(Canvas: direct registration; Skia: via `RendererUtils.registerAssets`)

> **Note:** Asteroids visual identity is cosmic/neon. Sumi-e belongs to Hit & Run —
> ink-wash VFX are NOT registered here (deliberate aesthetic decoupling).

---

## 7. Systems Map (25+ Systems, vs v1.0's ~10)

| Phase | Systems |
|-------|---------|
| **Input** | `LocalPredictionSystem` (MP only) |
| **Simulation** | `AsteroidInputSystem`, `MagneticCollectionSystem`, `MovementSystem`, `BoundarySystem`, `FrictionSystem`, `CCDSystem`, `SpatialCullingSystem`, `SpatialPartitioningSystem`, `TTLSystem`, `InvulnerabilitySystem`, `PowerUpSystem`, `ComboSystem`, `DifficultyDirectorSystem`, `AchievementSystem`, `MutatorSystem`, `DialogueSystem` (story) |
| **Transform** | `HierarchySystem` |
| **Collision** | `CollisionSystem2D`, `CombatSystem` |
| **GameRules** | `AsteroidCollisionSystem`, `ResourceCollectionSystem`, `AsteroidGameStateSystem` (non-client), `LootSystem`, `MissionSystem`, `StoryDirectorSystem` (story) |
| **Presentation** (skip if headless) | `ScreenShakeSystem`, `FeedbackSystem`, `JuiceSystem`, `RenderUpdateSystem`, `TrailSystem`, `ParticleSystem`, `AnimationSystem`, `RemoteInterpolationSystem` (MP) |

### Object Pools
| Pool | Purpose |
|------|---------|
| `BulletPool` | Projectiles |
| `ParticlePool` | Juice particles |
| `AsteroidPool` | Asteroid entities |

---

## 8. Technical Requirements

### 8.1 Determinism (REQ-ASTEROIDS-04.1)
- Fixed timestep 1/60s (ADR-004), `World.step()`
- `world.gameplayRandom` for spawns/splits/UFO/DifficultyDirector
- `world.renderRandom` for particles/shake (presentation only)
- Snapshot hash verification for rollback (ADR-003)
- Story graph + encounters fully deterministic from seed
- 32 test suites incl. `test:determinism-scope`, snapshot, migration, contract tests

### 8.2 Rendering (REQ-ASTEROIDS-04.3)
- Dual renderer (ADR-002): `AsteroidsCanvasVisuals` + `AsteroidsSkiaVisuals` + `AsteroidsSkiaMissionHUD` + `AsteroidsMissionHUD`
- `AsteroidsRendererManager` — renderer init + SharedVFX registration
- Visual mod re-initialization via `setVisualMod()`
- Hit-stop authoritative (runs on server too); KineticFlow presentation-only behind headless guard

### 8.3 Audio (REQ-ASTEROIDS-04.4)
- `WebAudioPlayer` default, shared audio manifest preload (`preloadSharedAudioManifest`)
- Procedural sounds via `@tiny-aster/arcade-sound-kit` (ADR-005)
- Combo-scaled chimes, hit-stop sync

### 8.4 Configuration (REQ-ASTEROIDS-04.6)
- `AsteroidConfigSchema` (Zod) validation, `ConfigService.load`
- `loadAndMutateConfig(gameId, schema, raw, gameOptions)` — applies mutators to config
- `runWithUnlockedRandomAndMutators` — scoped deterministic init
- All gameplay tuning in `config/asteroids.json` (canonical)

---

## 9. UI/UX

### 9.1 HUD (GDD-ASTEROIDS-09.1)
| Element | Renderer |
|---------|----------|
| Score / Multiplier | `AsteroidsMissionHUD` / `AsteroidsSkiaMissionHUD` |
| Lives | HUD |
| Hyperspace cooldown | HUD |
| Mission progress | `AsteroidsMissionHUD` |
| Dialogue box | `DialogueSystem` (story mode) |
| Resources (minerals/components) | Economy HUD |

### 9.2 Menus
| Screen | Notes |
|--------|-------|
| Main Menu | Start (deathmatch/story), Settings, Credits |
| Pause | Resume, Restart, Main Menu, Sound |
| Game Over | Score, stats, retry |
| Story Ready | `readyRemaining: 3.0` countdown + `storyBeatText` |

### 9.3 Touch Controls (Mobile)
- **Left:** Virtual joystick — X = rotate, Y− = thrust
- **Right:** Fire (tap), Hyperspace (double-tap), Magnet (hold)
- Haptics: fire (light), hit (medium), death (heavy)

---

## 10. Content Scope (Actual, v2.0)

### 10.1 Assets Required
| Asset | Path | Notes |
|-------|------|-------|
| Ship sprite | `assets/ship.png` | Loaded via AssetLoader |
| Asteroids (3 sizes) | SharedVFX / procedural | |
| Classic backgrounds | 6 SharedVFX effects | Milky way, nebula, starfield, station, belt, planet |
| Iceberg mod assets | `mods/iceberg/` | 13 files, own palette + geometry |
| Mission HUD | Both renderers | |
| Story visuals | Encounter overlays | |

### 10.2 Content Summary
- **12 missions + mini-missions**
- **5 roguelite upgrades** (2 families + salvage)
- **2 UFO types**
- **2 visual/gameplay mods** (classic, iceberg)
- **2 modes** (deathmatch, story — 4 encounters)
- **Mutators** (e.g., `hyper_drift` from mission rewards)

---

## 11. Acceptance Criteria (Definition of Done)

| ID | Criterion | Test |
|----|-----------|------|
| AC-01 | Ship input, thrust, rotate, fire | `AsteroidInputSystem.test.ts`, `AsteroidsGameplay.test.ts` |
| AC-02 | Asteroid spawn/break/wrap deterministic | Determinism scope + `AsteroidsGameplay.test.ts` |
| AC-03 | Scoring + combo (cap 10×) exact | `AsteroidsGameplay.test.ts` |
| AC-04 | Economy: drops, collection, upgrades apply | `AsteroidsEconomy.test.ts` |
| AC-05 | Missions complete + rewards (score/mutator) | `AsteroidsMissions.test.ts` |
| AC-06 | Story mode: graph, dialogue, encounters | `AsteroidsStoryMode.test.ts`, `KeplersGhostCampaign.test.ts`, `EscapeRouteEncounter.test.ts` |
| AC-07 | Multiplayer: prediction, interpolation, roles | `AsteroidsMultiplayer.test.ts`, `NetworkRole.test.ts`, `InputBridge.test.ts` |
| AC-08 | Visual mods: classic + iceberg, hot-swap | `VisualModRegistry.test.ts`, `DecoupledVisualMods.test.ts`, 5 Iceberg suites |
| AC-09 | Dual renderer parity | `AsteroidsVisuals.test.ts`, `IcebergVisuals.test.ts` |
| AC-10 | Hit-stop authoritative (server-safe) | `AsteroidsGame.hitStop.test.ts` |
| AC-11 | Config-driven + mutator-safe | `AsteroidConfigSchema` + `AsteroidsMigration.test.ts` |
| AC-12 | All CI gates | `pnpm run check:agent-guardrails` |

---

## 12. Traceability Matrix

| Requirement | ADR | System/File | Story | Test |
|-------------|-----|-------------|-------|------|
| GDD-ASTEROIDS-03.1 | ADR-001 | AsteroidSystem / EntityFactory | ST-042 | AsteroidsGameplay |
| GDD-ASTEROIDS-03.2 | ADR-001, 010 | PlayerSystem / AsteroidInputSystem | ST-043 | AsteroidInputSystem |
| GDD-ASTEROIDS-03.3 | — | ComboSystem | ST-044 | AsteroidsGameplay |
| GDD-ASTEROIDS-03.5 | ADR-001 | Economy / MagneticCollection / ResourceCollection | ST-NEW-01 | AsteroidsEconomy |
| GDD-ASTEROIDS-03.6 | ADR-001 | LootSystem / PowerUpSystem | ST-NEW-02 | AsteroidsGameplay |
| GDD-ASTEROIDS-03.7 | ADR-001 | MissionSystem | ST-NEW-03 | AsteroidsMissions |
| GDD-ASTEROIDS-04.0 | ADR-001 | StoryRuntime / StoryDirector | ST-NEW-04 | AsteroidsStoryMode |
| GDD-ASTEROIDS-05.0 | ADR-003 | NetworkController / LocalPrediction | ST-047 | AsteroidsMultiplayer |
| GDD-ASTEROIDS-06.0 | ADR-002, 007 | Mods / RendererManager | ST-NEW-05 | VisualModRegistry |
| REQ-ASTEROIDS-04.1 | ADR-001 | All | ST-001–004 | determinism-scope |
| REQ-ASTEROIDS-04.3 | ADR-002 | Renderers | ST-048 | AsteroidsVisuals |
| REQ-ASTEROIDS-04.4 | ADR-005 | Audio | ST-049 | — |
| REQ-ASTEROIDS-04.6 | ADR-007 | ConfigService | ST-NEW-06 | AsteroidsMigration |

---

## 13. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Story mode breaks determinism | Medium | High | Seeded graph, fixed-timestep readyRemaining, dedicated tests |
| Economy balance (upgrade costs) | Medium | Medium | Data-driven catalog, mission rewards tuned |
| Mod hot-swap leaks state | Low | High | `setVisualMod` re-init renderer, registry isolation, tests |
| Server hit-stop divergence | Medium | High | Hit-stop authoritative (runs everywhere); KineticFlow presentation-only |
| Iceberg mod scope creep | Low | Medium | Hard scope lock: geometry + palette + fracture only |
| Config drift (GDD vs JSON) | **High** | Medium | **v2.0 fixes: JSON is canonical, §2.3 mirrors it** |

---

## 14. Roadmap (Post-v2.0)

| Feature | Priority | Notes |
|---------|----------|-------|
| More story encounters | High | Expand Kepler's Ghost campaign |
| Additional mods | Medium | New palettes + geometry variants |
| More upgrades | Low | Catalog expansion (data-driven) |
| Versus mode | Medium | Dedicated 1v1 ruleset |
| Daily seed + leaderboard | High | Determinism makes this trivial |

---

## Appendix A: Version History

| Version | Date | Change |
|---------|------|--------|
| v1.0.0 | 2026-12-03 | Initial GDD (idealized classic scope — **superseded**) |
| **v2.0.0** | **2026-12-03** | **Aligned with implementation: story mode, economy, 12 missions, mods, achievements, DifficultyDirector, canonical config numbers |

## Appendix B: Key Files

| File | Role |
|------|------|
| `AsteroidsGame.ts` | Main game: 25+ systems, lifecycle, MP, mods |
| `EntityFactory.ts` | Ship, asteroid, power-up creation |
| `EntityPool.ts` | Bullet/Particle/Asteroid pools |
| `AsteroidGameStateSystem.ts` | Lives, score, game-over |
| `AsteroidInputSystem.ts` | Input verbs |
| `AsteroidCollisionSystem.ts` | Asteroid/bullet/ship collisions |
| `MagneticCollectionSystem.ts` | Magnet attraction |
| `ResourceCollectionSystem.ts` | Resource pickup |
| `AsteroidsMissions.ts` | 12 mission definitions |
| `economy/UpgradeCatalog.ts` | 5 roguelite upgrades |
| `config/asteroids.json` | **Canonical tuning constants** |
| `mods/` | Visual + gameplay mod registry |
| `story/` | Story runtime, beats, encounters |
| `rendering/` | Dual renderer managers + HUDs |

---

*This GDD is the single source of truth for Asteroids. v2.0 aligns documentation with
the shipped implementation. The canonical tuning source is `config/asteroids.json` —
when GDD and config disagree, the config wins and the GDD must be updated.
Changes require `/design-review` approval and `/propagate-design-change` if ADRs affected.*