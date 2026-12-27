# Game Design Document: Vertical Shmup

> **Game ID:** `VERTICAL_SHMUP`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director, art-director

---

## 1. Game Overview

### 1.1 Core Concept
**Vertical scrolling shoot-'em-up** — Pilot a fighter through 5 stages of bullet hell. Graze bullets for score multiplier. Bomb for survival. Boss patterns require memorization + improvisation. **Score attack** with replay/ghost system.

### 1.2 Genre & Pillars
| Pillar | Description |
|--------|-------------|
| **Bullet Hell Clarity** | Player hitbox = 2px dot. Bullets readable at 60fps. No visual noise. |
| **Graze Economy** | Risk/reward — graze = score × multiplier. Mastery = dancing in death. |
| **Deterministic Patterns** | Same seed = identical bullet patterns. True practice → true mastery. |
| **Aerial Fantasy** | Floating islands, cloud seas, sky whales — not military, mythical. |

### 1.3 Target Platforms
- **Primary:** Mobile (portrait) — drag to move, auto-fire, tap bomb
- **Secondary:** Landscape/Desktop — stick/keys + fire/bomb buttons
- **Tertiary:** Arcade cabinet — 4-way joystick + 2 buttons

### 1.4 Session Length
- **Single credit:** 20–25 minutes (5 stages × 4-5 min)
- **Practice mode:** Per-stage/boss, infinite lives
- **Score attack:** 30–40 min (optimal route)
- **Designed for:** "One more credit" — 3-5 credits per session

---

## 2. Player Experience

### 2.1 Core Loop
```
STAGE START → DODGE PATTERNS → GRAZE BULLETS → DESTROY ENEMIES
  ↑                                              ↓
  ←───── BOSS PHASES ←───── MID-BOSS ←───────────┘
```

### 2.2 Player Verbs
| Verb | Input (Portrait) | Input (Landscape) | Mechanics |
|------|------------------|-------------------|-----------|
| **Move** | Drag anywhere | Left Stick / WASD | 300 px/s, instant response |
| **Focus** | Two-finger drag | Shift / LB | 100 px/s, shows hitbox |
| **Fire** | Auto (configurable) | Hold Fire / A | Main shot + options |
| **Bomb** | Tap bomb icon / Space / RB | 1 bomb, clears screen, 3s i-frames |
| **Pause** | Pause btn | Esc / Start | Overlay |

### 2.3 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| **Move latency** | ≤ 16ms | Direct position, no acceleration |
| **Focus slowdown** | Instant | Velocity × 0.33, hitbox visible |
| **Graze flash** | 2-tick white ring | Shader pulse on bullet proximity |
| **Bomb flash** | 60-frame screen clear | `GameplayFreeze` 4 ticks + whiteout |
| **Death** | 2s respawn invincibility | Blink + shield effect |

---

## 3. Game Systems

### 3.1 Player Ship System (GDD-VSHMUP-03.1)
**Purpose:** Ship variants, power-ups, hitbox, options.

#### 3.1.1 Ship Types (3, unlockable)
| Ship | Speed | Focus | Shot Type | Option | Bomb |
|------|-------|-------|-----------|--------|------|
| **Type-A (Balanced)** | 300 | 100 | Straight + spread | 2 orbiting | Circle clear |
| **Type-B (Speed)** | 350 | 120 | Narrow piercing | 2 trailing | Forward laser |
| **Type-C (Power)** | 250 | 80 | Wide scatter | 4 fixed | Screen nuke |

#### 3.1.2 Power System
- **Power items (P):** Drop from enemies, float down
- **Levels:** 1 → 2 → 3 → 4 (Max)
- **Effect per level:** Shot density + option behavior
- **On death:** Lose 1 level, spawn 2 power items at death spot

#### 3.1.3 Options (Satellites)
| Ship | Option Count | Behavior |
|------|--------------|----------|
| Type-A | 2 | Orbit player, fire parallel |
| Type-B | 2 | Trail behind, fire backward |
| Type-C | 4 | Fixed positions (N/NE/E/SE/S/SW/W/NW) |

#### 3.1.4 Hitbox & Graze
- **Hitbox:** 2px radius dot (center of sprite)
- **Graze radius:** 18px radius (visual ring in focus)
- **Graze reward:** +100 base × multiplier
- **Multiplier:** 1.0x → 2.0x (max) based on recent grazes

### 3.2 Enemy & Wave System (GDD-VSHMUP-03.2)
**Purpose:** Formations, patterns, mid-bosses, stage flow.

#### 3.2.1 Enemy Types
| Type | HP | Behavior | Score |
|------|----|----------|-------|
| **Drone** | 1 | Straight line, fire once | 100 |
| **Interceptor** | 2 | Dive toward player, fire arc | 200 |
| **Turret** | 3 | Fixed on screen, aimed shots | 300 |
| **Spinner** | 2 | Circular motion, ring shots | 250 |
| **Kamikaze** | 1 | High speed, no fire, body hit | 500 |
| **Mid-Boss** | 50 | Multi-phase, timed patterns | 10,000 |

#### 3.2.2 Wave Structure (Per Stage)
```
Wave 1-3:  Drone formations (teach movement)
Wave 4-6:  Interceptors + Turrets (teach focus)
Wave 7-9:  Spinners + Kamikaze (teach graze)
Wave 10:   Mid-Boss (pattern milestone)
Wave 11-13:Mixed (synthesis)
Wave 14:   Mid-Boss variant
Wave 15-17:Climax density
Wave 18:   Boss warning
Wave 19:   BOSS
```

#### 3.2.3 Spawn Determinism
- **Formation data:** Pre-authored (JSON), selected by seed
- **Timing:** Frame-perfect (relative to stage start frame)
- **RNG:** Only for minor variance (shot angle ±2°, spawn offset ±8px)
- **Source:** `world.gameplayRandom` seeded per stage

### 3.3 Bullet System (GDD-VSHMUP-03.3)
**Purpose:** Bullet hell patterns — the core challenge.

#### 3.3.1 Bullet Types
| Type | Speed | Graphic | Behavior |
|------|-------|---------|----------|
| **Standard** | 200 | Rice grain | Straight |
| **Aimed** | 180 | Arrow | Toward player at spawn |
| **Spread** | 160 | Fan | N-way (3/5/7/11) |
| **Spiral** | 140 | Curve | Rotating origin |
| **Homing** | 120 | Orb | Tracks player (slow turn) |
| **Laser** | ∞ | Beam | Telegraph 60f → instant |
| **Bullet Hell** | Varied | Petal/Star | Complex patterns |

#### 3.3.2 Pattern Categories
| Category | Description | Example |
|----------|-------------|---------|
| **Stream** | Continuous aimed | Boss phase 1 |
| **Curtain** | Wall with gaps | Mid-boss |
| **Spiral** | Rotating arms | Spinner enemy |
| **Flower** | Blooming rings | Boss phase 2 |
| **Rain** | Screen-wide random | Stage climax |
| **Puzzle** | Safe path logic | Boss final phase |

#### 3.3.3 Bullet Limits
- **Max on screen:** 512 (pooled)
- **Culling:** Off-screen + 64px margin
- **Collision:** Spatial hash (64×64 grid) → narrow phase

### 3.4 Boss System (GDD-VSHMUP-03.4)
**Purpose:** Multi-phase encounters with distinct patterns.

#### 3.4.1 Boss Structure (All 5 Stages)
| Stage | Boss | Phases | Theme |
|-------|------|--------|-------|
| 1 | **Cloud Serpent** | 3 | Wind, spiral, lightning |
| 2 | **Temple Guardian** | 4 | Laser walls, aimed, flower |
| 3 | **Sky Whale** | 3 | Bombs, homing, rain |
| 4 | **Twin Dragons** | 5 | Mirror, cross, puzzle |
| 5 | **Celestial Emperor** | 6 | All patterns + final puzzle |

#### 3.4.2 Phase Design
- **HP per phase:** 300-500 (total 1500-2000)
- **Timeout:** 90s per phase → auto-advance (no milking)
- **Pattern duration:** 15-30s each
- **Transitions:** 2s invincibility + pattern clear + visual cue

#### 3.4.3 Boss Scoring
- **Phase bonus:** 50,000 × phase number
- **No-bomb bonus:** 100,000 per phase
- **No-miss bonus:** 200,000 per phase
- **Time bonus:** (90s - time) × 1,000

### 3.5 Scoring & Graze (GDD-VSHMUP-03.5)
**Purpose:** Depth through risk/reward.

#### 3.5.1 Base Values
| Action | Points |
|--------|--------|
| Drone kill | 100 |
| Interceptor kill | 200 |
| Turret kill | 300 |
| Mid-boss kill | 10,000 |
| Boss phase clear | 50,000 × phase |
| Stage clear | 1,000,000 |

#### 3.5.2 Graze Multiplier
| Graze Streak | Multiplier | Visual |
|--------------|------------|--------|
| 0-9 | 1.0x | — |
| 10-29 | 1.2x | Faint ring |
| 30-59 | 1.5x | Solid ring |
| 60-99 | 1.8x | Pulsing ring |
| 100+ | 2.0x | Rainbow ring |

- **Streak breaks:** 2s without graze → resets to 1.0x
- **Max theoretical:** ~50M (perfect run)

#### 3.5.3 Extends (Extra Lives)
- **1st:** 2,000,000
- **2nd:** 6,000,000
- **3rd:** 12,000,000
- **4th+:** Every 10,000,000

### 3.6 Multiplayer (GDD-VSHMUP-03.6)
**Purpose:** 2-player co-op (local + network).

#### 3.6.1 Shared Screen
- **Camera:** Fits both players (max zoom 1.5x)
- **Friendly fire:** OFF
- **Shared bombs:** Pool of 3, either player uses
- **Revive:** Dead player → ghost → partner grazes 10 bullets → revive

#### 3.6.2 Network (Rollback)
- **Determinism:** Critical — bullet patterns must match
- **State:** Player positions, bullet seeds, score, bombs
- **Desync:** Host authoritative, resync on hash mismatch

---

## 4. Technical Requirements

### 4.1 Determinism (REQ-VSHMUP-04.1)
- **Stage seed:** Determines wave selection, pattern variants, bullet RNG
- **Bullet patterns:** Fully deterministic (seeded per enemy)
- **Frame-perfect:** Input at frame N → same result always
- **Replay:** Seed + input log → exact reproduction (ghost data)

### 4.2 Rendering (REQ-VSHMUP-04.2)
- **Bullet count:** 512 max — batch draw (single draw call per type)
- **Layers:** Background → Enemies → Bullets (player) → Bullets (enemy) → Player → UI
- **Hitbox visualization:** Focus mode = 2px dot + 18px ring (shader)
- **Slowdown:** Intentional — when bullets > 300, fixed timestep holds (no frameskip)

### 4.3 Collision (REQ-VSHMUP-04.3)
- **Broad phase:** Spatial hash (64×64 cells)
- **Narrow phase:** Circle-circle (bullet vs player hitbox)
- **Graze check:** Distance < 18px (separate from hit check)
- **Optimization:** Bullet type bitmask → skip irrelevant checks

### 4.4 Audio (REQ-VSHMUP-04.4)
- **Engine:** `@arcadekernel/arcade-sound-kit` + **FM synth** (YM2612 style)
- **Shot:** Sharp FM tone (varies by power level)
- **Enemy death:** Noise burst + pitch drop
- **Graze:** High-pitch chime (pentatonic, pitch = streak)
- **Bomb:** Deep FM explosion + silence 4f
- **Music:** 5 stage tracks (loop), 5 boss tracks (phased)

---

## 5. UI/UX

### 5.1 HUD (GDD-VSHMUP-05.1)
| Element | Position | Style |
|---------|----------|-------|
| **Score** | Top-left | Large pixel font, commas |
| **Hi-Score** | Top-right | Smaller, gray |
| **Lives** | Bottom-left | Ship icons (max 5) |
| **Bombs** | Bottom-right | Bomb icons (max 3) |
| **Power** | Bottom-center | 1-4 pips |
| **Graze Mult** | Center-top | Ring + "×1.5" (fade) |
| **Boss HP** | Top-center | Bar (appears near boss) |

### 5.2 Menus
| Screen | Elements |
|--------|----------|
| **Title** | "VERTICAL SHMUP", Start, Practice, Replay, Rankings, Settings |
| **Ship Select** | 3 ships (locked → unlock), stats preview |
| **Stage Select** | 1-5 + Practice (unlocked sequentially) |
| **Pause** | Resume, Retry, Practice This, Quit |
| **Game Over** | Score, Stage, Graze %, Rank, Enter Name, Retry |
| **Rankings** | Local top 10 + Ghost download (seed) |

### 5.3 Touch Controls (Portrait Mobile)
- **Move:** Drag anywhere (ship follows finger with 2-frame lag)
- **Focus:** Two-finger drag (or hold focus button + drag)
- **Bomb:** Dedicated button (bottom-right, large)
- **Pause:** Top-right small button
- **Haptics:** Light (graze), Medium (hit), Heavy (bomb), Success (extend)

---

## 6. Content Scope

### 6.1 Assets Required
| Asset | Count | Spec |
|-------|-------|------|
| Player ships | 3 × 4 frames | 32×32, options separate |
| Enemies | 6 types × 2 frames | 32×32 |
| Mid-bosses | 2 × 8 frames | 128×128 |
| Bosses | 5 × 12 frames | 256×256 (multi-part) |
| Bullets | 7 types × 4 frames | 8×8 to 32×32 |
| Backgrounds | 5 stages × 4 layers | 480×2720 (scrolling) |
| UI | 1 atlas | Fonts, icons, HUD |
| VFX | 10+ | Explosions, graze ring, bomb flash |

### 6.2 Pattern Data
- **Formations:** 50+ pre-authored (JSON)
- **Boss patterns:** 30+ phases × 3-5 patterns each
- **Total pattern data:** ~50 KB (highly compressible)

---

## 7. Acceptance Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| AC-01 | 512 bullets at 60fps (mobile) | Profile test (low-end device) |
| AC-02 | Deterministic replay matches | 10 seeds × full run comparison |
| AC-03 | Graze detection frame-perfect | Automated input test |
| AC-04 | All 5 bosses completable no-miss | Playtest (designer) |
| AC-05 | Score system matches spec | Unit test (all multipliers) |
| AC-06 | Co-op sync (local + network) | 2-player soak 30 min |
| AC-07 | Practice mode saves ghost | Ghost replay test |
| AC-08 | Dual renderer bullet parity | Visual diff (bullet positions) |
| AC-09 | Slowdown behavior correct | Bullet count > 300 test |
| AC-10 | All CI gates pass | `pnpm run check:agent-guardrails` |

---

## 8. Traceability Matrix

| Requirement | ADR | System | Story | Test |
|-------------|-----|--------|-------|------|
| GDD-VSHMUP-03.1 | ADR-001, ADR-010 | PlayerSystem | ST-041 | `PlayerSystem.test.ts` |
| GDD-VSHMUP-03.2 | ADR-001 | WaveSystem | ST-042 | `WaveSystem.test.ts` |
| GDD-VSHMUP-03.3 | ADR-001 | BulletSystem | ST-043 | `BulletSystem.test.ts` |
| GDD-VSHMUP-03.4 | ADR-001 | BossSystem | ST-044 | `BossSystem.test.ts` |
| GDD-VSHMUP-03.5 | ADR-007 | ScoringSystem | ST-045 | `ScoringSystem.test.ts` |
| GDD-VSHMUP-03.6 | ADR-003 | Multiplayer | ST-046 | `Multiplayer.test.ts` |
| REQ-VSHMUP-04.2 | ADR-002 | Renderers | ST-047 | Perf + visual test |
| REQ-VSHMUP-04.3 | ADR-001 | Collision | ST-048 | `Collision.test.ts` |
| REQ-VSHMUP-04.4 | ADR-005 | Audio | ST-049 | Sound manifest |

---

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Bullet count kills mobile perf | High | Critical | Object pooling, batch draw, spatial hash, LOD |
| Determinism drift in bullet patterns | Medium | Critical | Seeded per-enemy, integration test per pattern |
| Graze feel unsatisfying | High | High | Audio-visual sync, multiplier feedback, haptics |
| Boss patterns too hard/easy | High | Medium | Practice mode telemetry, designer iteration |
| Touch controls obscure screen | Medium | High | Portrait: finger offset, focus mode zoom |

---

## 10. Future Extensions

| Feature | Priority | Notes |
|---------|----------|-------|
| **Arrange Mode** | High | Remixed patterns, new mechanics |
| **Online Rankings** | Medium | Ghost upload/download, weekly seeds |
| **Tate Mode** | Medium | Rotated display for arcade cabs |
| **Replay Theater** | Low | Watch top ghosts, frame advance |
| **Ship Editor** | Low | Custom shot/option config (mod) |

---

*This GDD defines Vertical Shmup's identity: bullet hell clarity + graze economy + deterministic mastery. The 2px hitbox and 18px graze radius are the mechanical heart. Every pattern is practiceable, every death is fair. Changes require `/design-review` and `/propagate-design-change`.*