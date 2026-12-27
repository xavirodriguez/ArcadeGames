# Game Design Document: Hit & Run

> **Game ID:** `HITANDRUN`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director, art-director

---

## 1. Game Overview

### 1.1 Core Concept
**Top-down action roguelite** — Samurai in a procedural Japanese village. One-hit kill combat. Dash through enemies, parry projectiles, survive waves. **Permadeath + meta-progression** — each run unlocks techniques, shrines, lore.

### 1.2 Genre & Pillars
| Pillar | Description |
|--------|-------------|
| **Lethal Precision** | One hit kills (player & enemies). Combat = positioning + timing, not stats. |
| **Walkable Depth** | Village is a real place — NPCs, shrines, secrets, not just arena. |
| **Sumi-e Motion** | Ink brush animation — every slash leaves a stroke, every step a footprint. |
| **Honor System** | Kill honorably (face-to-face) vs dishonorably (backstab) → different rewards. |

### 1.3 Target Platforms
- **Primary:** Mobile (touch: virtual stick + action buttons)
- **Secondary:** Desktop/Web — keyboard + gamepad
- **Multiplayer:** 2-player co-op (shared screen / network)

### 1.4 Session Length
- **Single run:** 15–30 minutes (5 chapters × 3-6 min)
- **Full clear:** 2–3 hours (all endings, all techniques)
- **Designed for:** "One more run" + lore discovery

---

## 2. Player Experience

### 2.1 Core Loop
```
WAKE AT SHRINE → EXPLORE VILLAGE → ENGAGE ENCOUNTER → PARRY/STRIKE
  ↑                                    ↓
  ←───── TECHNIQUE UNLOCKED ←───── ENEMY FALLS ←──────────────┘
```

### 2.2 Player Verbs
| Verb | Input | Cooldown | Mechanics |
|------|-------|----------|-----------|
| **Move** | Left stick / WASD / Virtual stick | None | 8-direction, 120 px/s |
| **Dash** | Tap dash btn / Space / LB | 0.8s | 300px, i-frames 0.15s, leaves ink trail |
| **Strike** | Tap attack btn / J / RB | 0.3s | 48px arc, 120° front, kill on contact |
| **Parry** | Hold parry btn / K / LT | 1.2s | 0.4s window, reflects projectiles, stuns melee |
| **Sheath** | Double-tap attack / H / RB+LB | 2s | Resets combo, restores 1 resolve, slow walk |
| **Interact** | Tap interact / E / A | None | Shrines, NPCs, doors, items |

### 2.3 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| **Strike impact** | 6-tick freeze | `GameplayFreeze` + screen shake 12px |
| **Parry flash** | 4-tick white flash | Palette swap + timeScale 0.1 |
| **Dash trail** | 12-frame ink stroke | `ParticleSystem` + brush texture |
| **Kill cam** | 0.5s slow-mo | `timeScale = 0.1` on final boss |
| **Footsteps** | Procedural ink drops | `world.renderRandom` per step |

---

## 3. Game Systems

### 3.1 Combat System (GDD-HITANDRUN-03.1)
**Purpose:** One-hit kill melee + projectile parry — the heart of the game.

#### 3.1.1 Hitboxes & Hurtboxes
| Entity | Hitbox | Hurtbox | Notes |
|--------|--------|---------|-------|
| **Player Strike** | 48px arc, 120° | None | Active frames 3-6 of 12 |
| **Player Parry** | 60px front circle | None | Active frames 1-12 of 24 |
| **Player Body** | None | 16px circle | Center of sprite |
| **Enemy Melee** | 32px line | 16px circle | Telegraph 12 frames |
| **Enemy Projectile** | 8px circle | None | Arrow, shuriken, fireball |

#### 3.1.2 Honor System
| Action | Honor | Dishonor | Effect |
|--------|-------|----------|--------|
| **Face strike** | +1 | — | Standard kill |
| **Backstab** | — | +1 | +50% score, -1 resolve |
| **Parry kill** | +2 | — | Restores 1 resolve |
| **Dash-through kill** | +1 | — | Style bonus |
| **Kill civilian** | — | +5 | Immediate ronin ending |

- **Resolve:** Max 3, used for techniques, restored at shrines
- **Ronin state:** Dishonor > 10 → NPCs hostile, shrines closed, different ending

#### 3.1.3 Techniques (Unlockable)
| Technique | Cost | Effect | Unlock |
|-----------|------|--------|--------|
| **Iaijutsu** | 1 Resolve | Sheath → instant 360° kill | Shrine 1 |
| **Kage Bunshin** | 2 Resolve | Dash leaves decoy (2s) | Shrine 2 |
| **Senbonzakura** | 3 Resolve | Strike spawns 8 petal projectiles | Shrine 3 |
| **Mushin** | Passive | Parry window +50% | Shrine 4 |
| **Zanshin** | Passive | Detect enemies through walls | Shrine 5 |

### 3.2 Enemy System (GDD-HITANDRUN-03.2)
**Purpose:** Varied threats requiring different responses.

#### 3.2.1 Enemy Archetypes
| Type | HP | Attack | Behavior | Honor Value |
|------|----|--------|----------|-------------|
| **Ashigaru** | 1 | Spear thrust (telegraph 12f) | Patrol → charge | 1 |
| **Archer** | 1 | Arrow (speed 400px/s) | Keep distance, flank | 1 |
| **Ronin** | 2 | Sword combo (3 strikes) | Mirror player, parries | 2 |
| **Onna-bugeisha** | 2 | Naginata sweep (180°) | Zone control, anti-dash | 2 |
| **Yokai** | 3 | Fireball (homing) + teleport | Phase shift, unpredictable | 3 |
| **Boss: Oni** | 5 | Multi-phase (melee/range/arena) | Chapter guardian | 10 |

#### 3.2.2 Spawn & Encounter Design
- **Village zones:** 5 chapters × 3 sub-zones = 15 areas
- **Encounter density:** 3-5 enemies per screen
- **Elite variants:** 20% chance — +1 HP, faster, technique
- **Patrol paths:** Deterministic (seeded), player can learn

### 3.3 Village & Progression (GDD-HITANDRUN-03.3)
**Purpose:** Walkable world with meta-progression.

#### 3.3.1 Chapter Structure
| Chapter | Theme | Shrines | Boss | Unlock |
|---------|-------|---------|------|--------|
| 1 | **Outskirts** | 2 | Ashigaru Captain | Iaijutsu |
| 2 | **Market District** | 2 | Ronin Duelist | Kage Bunshin |
| 3 | **Temple Grounds** | 3 | Onna-bugeisha | Senbonzakura |
| 4 | **Noble Estate** | 2 | Yokai Courtier | Mushin |
| 5 | **Castle Keep** | 1 | **Oni Daimyo** | Zanshin |

#### 3.3.2 Shrines (Meta-Progression)
- **Function:** Save point, technique unlock, resolve restore, lore entry
- **Cost:** Honor ≥ threshold (increases per shrine)
- **Permanent:** Unlocks persist across runs
- **Lore:** Each shrine reveals village history + boss weakness

#### 3.3.3 NPCs & Secrets
| NPC Type | Role | Interaction |
|----------|------|-------------|
| **Merchant** | Sell consumables (rice ball = heal, talisman = temp buff) | Buy with honor |
| **Storyteller** | Lore entries (unlocks in codex) | Talk (honor +1) |
| **Blacksmith** | Upgrade strike range/dash distance | Honor + resolve |
| **Hidden** | Secret techniques, alternate endings | Exploration reward |

### 3.4 Multiplayer Co-op (GDD-HITANDRUN-03.4)
**Purpose:** 2-player shared-screen / network co-op.

#### 3.4.1 Shared Screen (Local)
- **Camera:** Centers midpoint, zooms to fit both
- **Friendly fire:** ON (honor penalty for hitting partner)
- **Revive:** Downed player → partner parries near body → revive (costs 1 resolve)
- **Shared honor:** Pool combined, ronin threshold shared

#### 3.4.2 Network (Rollback)
- **Protocol:** ADR-003 (Colyseus + rollback)
- **State sync:** Player positions, enemy states, honor/resolve
- **Determinism:** Critical — enemy AI must be deterministic
- **Desync handling:** Host authoritative, full resync on hash mismatch

---

## 4. Technical Requirements

### 4.1 Determinism (REQ-HITANDRUN-04.1)
- **Seed:** Determines village layout, enemy patrols, shrine positions, loot
- **Enemy AI:** Pure deterministic (behavior trees via `world.gameplayRandom`)
- **Combat:** Frame-perfect hitboxes, no float variance
- **Replay:** Seed + 2 input streams → exact co-op replay

### 4.2 Animation System (REQ-HITANDRUN-04.2)
- **Format:** Aseprite → JSON → TS manifest (ADR-006)
- **Style:** Sumi-e brush strokes — variable pressure, bleeding edges
- **Frames:** Strike 12f, Dash 8f, Parry 24f, Walk 8f, Death 16f
- **Layers:** Base, Ink trail, Hit flash, Particle

### 4.3 Walkable Depth (REQ-HITANDRUN-04.3)
- **Tilemap:** Procedural village (wave function collapse)
- **Navigation:** A* on grid, dynamic obstacles (doors, NPCs)
- **Persistence:** Village state saved per run (opened doors, defeated enemies)
- **Streaming:** Chunk-based load/unload (8 chunks max in memory)

### 4.4 Audio (REQ-HITANDRUN-04.4)
- **Engine:** `@arcadekernel/arcade-sound-kit` + **Shakuhachi/Koto samples** (procedural)
- **Combat:** Sword swing (whoosh), Impact (tone+noise), Parry (bell), Kill (silence 2f)
- **Ambience:** Wind, distant temple bell, cicadas (layered, procedural)
- **Music:** Adaptive — adds layers per chapter, silence in combat

---

## 5. UI/UX

### 5.1 HUD (GDD-HITANDRUN-05.1)
| Element | Position | Style |
|---------|----------|-------|
| **Resolve** | Top-left | 3 ink circles (filled/empty) |
| **Honor** | Top-center | Brush counter, color shifts |
| **Technique** | Bottom-center | Icon + cooldown ring |
| **Chapter** | Top-right | "Chapter 1/5" brush text |
| **Minimap** | Bottom-right | Toggle, shows shrines/enemies |

### 5.2 Menus
| Screen | Elements |
|--------|----------|
| **Title** | "Hit & Run", Continue, New Run, Codex, Settings |
| **Shrine** | Technique tree, Lore, Save, Rest (restore resolve) |
| **Codex** | Enemy entries, Lore fragments, Endings unlocked |
| **Pause** | Resume, Abandon Run (confirm), Settings |
| **Death** | "You have fallen", Stats, Honor, Technique progress |

### 5.3 Touch Controls (Mobile)
- **Left:** Virtual stick (move)
- **Right cluster:** Strike (tap), Parry (hold), Dash (swipe), Sheath (double-tap strike)
- **Interact:** Context button appears near NPCs/shrines
- **Haptics:** Light (move), Medium (strike), Heavy (parry success), Success (kill)

---

## 6. Content Scope

### 6.1 Assets Required
| Asset | Count | Spec |
|-------|-------|------|
| Player | 1 | 32×64, 8-dir × anims |
| Enemies | 6 types × 3 variants | 32×64, anims |
| Boss: Oni | 1 | 128×128, multi-phase |
| Village tileset | 1 atlas | 16×16 tiles, WFC compatible |
| Shrines | 5 unique | 64×64, animated |
| NPCs | 4 types | 32×64, idle/talk |
| VFX | 10+ | Ink strokes, petals, fire, teleport |
| UI | 1 atlas | Brush fonts, icons, HUD |

### 6.2 Lore Entries
- **Total:** 30 fragments (6 per chapter)
- **Unlock:** Shrines, NPCs, secrets, boss defeats
- **Codex:** Categorized (History, Techniques, Yokai, People)

---

## 7. Acceptance Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| AC-01 | One-hit kill works both ways | Unit test + playtest |
| AC-02 | Parry window frame-perfect | Automated input test (parry at frame 1-12) |
| AC-03 | Honor system tracks correctly | Integration test (all actions) |
| AC-04 | Techniques unlock at shrines | Progression test |
| AC-05 | Village generates deterministically | 10 seeds → identical layout |
| AC-06 | Enemy patrols deterministic | Replay test |
| AC-07 | Co-op sync (local + network) | 2-player soak test 30 min |
| AC-08 | Sumi-e animation pipeline works | Visual verification + manifest test |
| AC-09 | All 5 chapters completable | Playthrough test |
| AC-10 | All CI gates pass | `pnpm run check:agent-guardrails` |

---

## 8. Traceability Matrix

| Requirement | ADR | System | Story | Test |
|-------------|-----|--------|-------|------|
| GDD-HITANDRUN-03.1 | ADR-001, ADR-010 | CombatSystem | ST-021 | `CombatSystem.test.ts` |
| GDD-HITANDRUN-03.2 | ADR-001 | EnemySystem | ST-022 | `EnemySystem.test.ts` |
| GDD-HITANDRUN-03.3 | ADR-001, ADR-007 | VillageSystem | ST-023 | `VillageSystem.test.ts` |
| GDD-HITANDRUN-03.4 | ADR-003 | Multiplayer | ST-024 | `Multiplayer.test.ts` |
| REQ-HITANDRUN-04.2 | ADR-006 | Animation | ST-025 | `Animation.test.ts` |
| REQ-HITANDRUN-04.3 | ADR-007 | Navigation | ST-026 | `Navigation.test.ts` |
| REQ-HITANDRUN-04.4 | ADR-005 | Audio | ST-027 | Sound manifest |

---

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Parry feel unresponsive on mobile | High | Critical | Input buffering (8-frame), generous window config |
| Village generation creates unwinnable layouts | Medium | High | WFC constraints + validation pass |
| Co-op desync on enemy death | High | Critical | Deterministic enemy AI, extra sync on death |
| Sumi-e animation too heavy for mobile | Medium | High | Atlas packing, frame culling, Skia shader optimization |
| Scope creep (too many techniques) | High | Medium | **Hard cap: 5 techniques** + 1 ultimate |

---

## 10. Future Extensions

| Feature | Priority | Notes |
|---------|----------|-------|
| **Daily Challenge** | High | Fixed seed + modifiers + leaderboard |
| **Boss Rush Mode** | Medium | All bosses sequentially, no village |
| **Custom Runs** | Low | Modifiers (enemy HP, speed, honor drain) |
| **Versus Mode** | Low | 1v1 duel (parry-only) |
| **Level Editor** | Low | Community villages (WFC constraints) |

---

*This GDD defines Hit & Run's identity: lethal precision + walkable depth + sumi-e motion. The honor system and technique progression are the meta-hooks. Village procedural generation + deterministic combat enable true roguelite replayability. Changes require `/design-review` and `/propagate-design-change`.*