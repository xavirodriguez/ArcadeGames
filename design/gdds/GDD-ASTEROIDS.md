# Game Design Document: Asteroids

> **Game ID:** `ASTEROIDS`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director

---

## 1. Game Overview

### 1.1 Core Concept
**Twin-stick arcade shooter** — Pilot a spaceship in an infinite asteroid field. Shoot asteroids to break them into smaller pieces. Survive waves, chase high score. Pure arcade loop: **Move → Aim → Shoot → Dodge → Repeat**.

### 1.2 Genre & Pillars
| Pillar | Description |
|--------|-------------|
| **Arcade Purity** | No meta-progression, no crafting, no dialogue. Pure skill expression. |
| **Deterministic Mastery** | Same seed = same asteroid field. Perfect replay, fair competition. |
| **Juice First** | Screen shake, hit-stop, particle bursts, sound sync — every hit feels heavy. |
| **Tiny Scope** | 1 screen, 1 ship, 3 asteroid sizes, 1 weapon. Ship in 2 weeks. |

### 1.3 Target Platforms
- **Primary:** Mobile (iOS/Android) — touch controls
- **Secondary:** Web (Expo Web) — keyboard/gamepad
- **Tertiary:** Desktop (native) — gamepad preferred

### 1.4 Session Length
- **Single run:** 2–5 minutes
- **Play session:** 3–5 runs (10–20 min)
- **Designed for:** Commute, break, "one more run"

---

## 2. Player Experience

### 2.1 Core Loop
```
SPAWN → SCAN FIELD → THRUST/TURN → ACQUIRE TARGET → FIRE
  ↑                              ↓
  ←─── DODGE FRAGMENTS ←─── ASTEROID BREAKS ←─── HIT CONFIRMED
```

### 2.2 Player Verbs
| Verb | Input | Cooldown | Notes |
|------|-------|----------|-------|
| **Thrust** | Hold move-stick up / W / Left Stick Y- | None | Acceleration curve, max speed cap |
| **Rotate** | Move-stick L/R / A-D / Left Stick X | None | Instant rotation, no inertia |
| **Fire** | Tap fire-btn / Space / Right Trigger | 0.15s | Single shot, no charge |
| **Hyperspace** | Double-tap fire-btn / Shift / Left Bumper | 3s | Random teleport, 25% death chance |
| **Pause** | Pause btn / Esc / Start | — | Opens overlay |

### 2.3 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| **Input latency** | ≤ 32ms | Fixed timestep + immediate prediction |
| **Hit-stop** | 4 ticks (66ms) | `GameplayFreezeMixin` on asteroid hit |
| **Screen shake** | 8px, 120ms decay | `JuiceSystem` + `CameraShakeComponent` |
| **Particle burst** | 16 particles, 0.5s | `ParticleSystem` on asteroid break |
| **Sound sync** | Frame-perfect | `@tiny-aster/arcade-sound-kit` procedural |

---

## 3. Game Systems

### 3.1 Asteroid System (GDD-ASTEROIDS-03.1)
**Purpose:** Spawn, move, break, despawn asteroids.

#### 3.1.1 Asteroid Properties
| Size | Radius | Health | Split Into | Score | Speed | Spawn Weight |
|------|--------|--------|------------|-------|-------|--------------|
| **Large** | 48px | 3 hits | 2× Medium | 20 | 20 px/s | 0.5 |
| **Medium** | 24px | 2 hits | 2× Small | 50 | 40 px/s | 0.3 |
| **Small** | 12px | 1 hit | — | 100 | 80 px/s | 0.2 |

#### 3.1.2 Spawn Rules
- **Wave 1:** 4 Large asteroids
- **Wave N+1:** Wave N count + 1 Large (max 12)
- **Spawn positions:** Random edge of screen, velocity inward
- **Safe zone:** 120px radius around player (no spawns)

#### 3.1.3 Movement
- Constant velocity (no acceleration)
- Wrap screen edges (toroidal topology)
- Rotation: visual only (spin rate = size dependent)

#### 3.1.4 Breaking
- On death: spawn 2× next-smaller at same position
- Velocity: parent velocity ± random 30° spread, speed ×1.2
- **Deterministic:** Uses `world.gameplayRandom` seeded per asteroid

### 3.2 Player Ship System (GDD-ASTEROIDS-03.2)
**Purpose:** Ship movement, firing, death, respawn.

#### 3.2.1 Movement Physics
```typescript
// Per tick (1/60s)
acceleration = THRUST_POWER * dt;        // 800 px/s²
velocity += acceleration * forwardVector;
velocity *= DRAG;                        // 0.99 per tick (slow decay)
velocity = clamp(velocity, MAX_SPEED);   // 300 px/s
position += velocity * dt;
rotation = inputRotation;                // Instant, no inertia
```

#### 3.2.2 Firing
- **Projectile:** 8px, 600 px/s, 1.5s lifetime
- **Rate:** 0.15s cooldown (6.67 shots/sec)
- **Pool:** 32 projectiles (object pool)
- **Damage:** 1 hit = 1 asteroid health

#### 3.2.3 Lives & Respawn
- **Starting lives:** 3
- **Death:** Ship explodes, 2s invincibility on respawn
- **Respawn position:** Center screen, zero velocity
- **Game over:** Lives = 0 → high score entry

#### 3.2.4 Hyperspace
- **Cooldown:** 3 seconds
- **Effect:** Random position (uniform across screen)
- **Risk:** 25% chance to spawn on asteroid → instant death
- **Visual:** Screen flash + warp particles

### 3.3 Scoring System (GDD-ASTEROIDS-03.3)
**Purpose:** Track and display score, high scores.

#### 3.3.1 Score Values
| Action | Points |
|--------|--------|
| Large asteroid hit | 20 |
| Large asteroid destroyed | 20 (total 40) |
| Medium asteroid hit | 25 |
| Medium asteroid destroyed | 25 (total 50) |
| Small asteroid destroyed | 100 |
| Wave clear bonus | 1000 × wave number |
| Extra life | Every 10,000 pts |

#### 3.3.2 High Scores
- **Local:** Top 10 stored in `AsyncStorage`
- **Format:** `{ initials: string, score: number, wave: number, seed: string, date: ISO }`
- **Seed stored** for replay verification

### 3.4 Wave Progression (GDD-ASTEROIDS-03.4)
| Wave | Asteroid Count | Large | Medium | Small | UFO Spawn |
|------|----------------|-------|--------|-------|-----------|
| 1 | 4 | 4 | 0 | 0 | No |
| 2 | 5 | 5 | 0 | 0 | No |
| 3 | 6 | 5 | 2 | 0 | Yes (1) |
| 4 | 7 | 5 | 4 | 0 | Yes (1) |
| 5 | 8 | 5 | 4 | 4 | Yes (2) |
| 6+ | +1/wave | 5 | 4 | 4+ | Yes (2) |

**UFO:** Small, fast, fires at player, 200 pts, spawns mid-wave

---

## 4. Technical Requirements

### 4.1 Determinism (REQ-ASTEROIDS-04.1)
- **Seed:** 32-bit integer (displayed as 8-char hex)
- **Same seed = identical:** Asteroid positions, velocities, splits, UFO behavior
- **Random source:** `world.gameplayRandom` only
- **Replay:** Seed + input log → bit-identical run

### 4.2 Network (REQ-ASTEROIDS-04.2)
- **Mode:** Rollback netcode (ADR-003)
- **Players:** 1v1 (race to high score) or 2v2 co-op
- **Shared seed:** Host generates, sends to clients
- **Inputs:** `CompactInputFrame` (moveX, moveY, fire, hyperspace)
- **Desync handling:** Full resync on hash mismatch

### 4.3 Rendering (REQ-ASTEROIDS-04.3)
- **Dual renderer:** Canvas (web) + Skia (native) — ADR-002
- **Visual style:** Sumi-e ink brush strokes (Art Bible)
- **Palette:** Ink scale + vermillion thrust + indigo projectiles
- **Particles:** Ink splatter on hit, brush-stroke thrust trail

### 4.4 Audio (REQ-ASTEROIDS-04.4)
- **Engine:** `@tiny-aster/arcade-sound-kit` (ADR-005)
- **Sounds:** Thrust (tone), Fire (noise), Hit (composite), Break (whoosh), Death (sequence)
- **Music:** None (pure SFX) — optional procedural drone in background

---

## 5. UI/UX

### 5.1 HUD (GDD-ASTEROIDS-05.1)
| Element | Position | Style |
|---------|----------|-------|
| **Score** | Top-left | Brush font, ink-900 |
| **Hi-Score** | Top-center | Brush font, vermillion-500 |
| **Wave** | Top-right | Pixel font, ink-700 |
| **Lives** | Bottom-left | Ship icons (3 max) |
| **Hyperspace CD** | Bottom-right | Circular progress, indigo |

### 5.2 Menus
| Screen | Elements |
|--------|----------|
| **Main Menu** | Title, High Scores, Start, Settings, Credits |
| **Pause** | Resume, Restart, Main Menu, Sound toggle |
| **Game Over** | Final Score, Wave, Enter Initials, Retry, Menu |
| **Settings** | Sound volume, Haptics, Control scheme, Seed display |

### 5.3 Touch Controls (Mobile)
- **Left:** Floating virtual joystick (move + rotate combined)
- **Right:** Fire button (tap) + Hyperspace (double-tap)
- **Deadzone:** 15% radius
- **Haptics:** Light on fire, medium on hit, heavy on death

---

## 6. Content Scope

### 6.1 Assets Required
| Asset | Count | Source | Notes |
|-------|-------|--------|-------|
| Ship sprite | 1 | Aseprite | 32×32, 4-frame thrust anim |
| Large asteroid | 3 variants | Aseprite | 96×96, rotating |
| Medium asteroid | 3 variants | Aseprite | 48×48, rotating |
| Small asteroid | 3 variants | Aseprite | 24×24, rotating |
| Projectile | 1 | Aseprite | 8×8, no anim |
| Explosion VFX | 1 | Aseprite | 16-frame ink burst |
| Thrust VFX | 1 | Aseprite | 8-frame brush trail |
| UFO | 1 | Aseprite | 32×24, 2-frame blink |
| Font: Brush | 1 | Custom | Titles, scores |
| Font: Pixel | 1 | Custom | HUD, wave |

### 6.2 Sound Recipes
| Sound | Recipe Type | Params |
|-------|-------------|--------|
| Thrust | tone | 80Hz, square, 0.1s, fast attack |
| Fire | noise | pink, 0.05s, sharp decay |
| Asteroid Hit | composite | tone(200Hz) + noise |
| Asteroid Break | whoosh | 400→100Hz, 0.3s |
| Ship Death | sequence | 3× tone descending + noise burst |
| UFO Spawn | tone | 150Hz, sine, 0.5s, vibrato |
| Extra Life | sequence | Arpeggio major chord |

---

## 7. Acceptance Criteria (Definition of Done)

| ID | Criterion | Test Method |
|----|-----------|-------------|
| AC-01 | Ship moves/thrusts/rotates per spec | Input test + visual verification |
| AC-02 | Asteroids spawn, wrap, break correctly | Determinism test (seed replay) |
| AC-03 | Scoring matches table exactly | Unit test + playtest |
| AC-04 | Wave progression follows table | Integration test |
| AC-05 | Hyperspace 25% death rate | Statistical test (1000 runs) |
| AC-06 | Deterministic replay works | `test:determinism-scope` passes |
| AC-07 | Dual renderer parity | Visual diff < 1px (Canvas vs Skia) |
| AC-08 | Touch controls feel responsive | Playtest ≥ 4/5 feel rating |
| AC-09 | Multiplayer desync < 1% | Soak test 4 players × 10 min |
| AC-10 | All CI gates pass | `pnpm run check:agent-guardrails` |

---

## 8. Traceability Matrix

| Requirement | ADR | System | Story | Test |
|-------------|-----|--------|-------|------|
| GDD-ASTEROIDS-03.1 | ADR-001, ADR-004 | AsteroidSystem | ST-003 | `AsteroidSystem.test.ts` |
| GDD-ASTEROIDS-03.2 | ADR-001, ADR-010 | PlayerShipSystem | ST-002 | `PlayerShipSystem.test.ts` |
| GDD-ASTEROIDS-03.3 | ADR-007 | ScoringSystem | ST-005 | `ScoringSystem.test.ts` |
| GDD-ASTEROIDS-03.4 | ADR-001 | WaveDirector | ST-004 | `WaveDirector.test.ts` |
| REQ-ASTEROIDS-04.1 | ADR-001 | All | ST-001 | `test:determinism-scope` |
| REQ-ASTEROIDS-04.2 | ADR-003 | Network | ST-008 | `Multiplayer.test.ts` |
| REQ-ASTEROIDS-04.3 | ADR-002 | Renderers | ST-006 | Visual diff |
| REQ-ASTEROIDS-04.4 | ADR-005 | Audio | ST-007 | Sound manifest |

---

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Determinism drift across platforms | Medium | High | Strict `gameplayRandom` audit, CI replay test |
| Touch controls feel mushy | Medium | High | Prototype early, iterate deadzone/curve |
| Multiplayer desync on asteroid break | High | Critical | Deterministic split logic, extra hash verification |
| Canvas/Skia visual parity | Medium | Medium | Shared sprite manifest, pixel-perfect test |
| Scope creep (power-ups, ships, etc.) | High | Medium | **Hard scope lock** — v1.0 = base game only |

---

## 10. Future Extensions (Post v1.0)

| Feature | Priority | Notes |
|---------|----------|-------|
| **Versus Mode** | High | 1v1 split-screen / network race |
| **Daily Seed** | Medium | Shared seed + leaderboard |
| **Ship Skins** | Low | Cosmetic only, no gameplay change |
| **Asteroid Variants** | Low | Ice (splits 3×), Metal (5 HP), Explosive |
| **Replay Ghost** | Medium | Race against best run ghost |

---

*This GDD is the single source of truth for Asteroids implementation. All code, art, and sound must trace back to requirements herein. Changes require `/design-review` approval and `/propagate-design-change` if ADRs affected.*