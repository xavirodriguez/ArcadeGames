# Stomp System (Platformer)

> **Status**: Designed
> **Author**: Game Designer (with systems-designer input)
> **Last Updated**: 2026-12-08
> **Implements Pillar**: Challenge + Sensation (MDA) — Competence (SDT)
> **Game**: Platformer (`src/games/platformer/PlatformerGame.ts`)
> **System Category**: Combat, damage, health

---

## 1. Overview

The Stomp System gives the player an offensive option against enemies by jumping on them from above. When the player is falling and contacts an enemy from above, the enemy is defeated, the player bounces upward, and score/combo is awarded. The system runs before the existing contact-damage system and marks stomped enemies as dead so they are excluded from damage processing. Visual and audio feedback is provided via the existing `JuiceOrchestrator` catalog entry `"enemy:stomp"` (already defined but never triggered). The system is deterministic and rollback-safe: stomp logic executes during resimulation, but VFX/SFX are suppressed.

---

## 2. Player Fantasy

**Target MDA Aesthetics**: Challenge, Sensation

The player should feel **empowered and skillful** — defeating an enemy with a well-timed stomp is satisfying and readable. The bounce gives immediate tactile feedback (MDA Sensation), and chaining stomps without touching the ground creates a mastery loop (Flow). The player must understand *why* a stomp succeeded or failed (SDT Competence): falling from above = stomp; side contact = damage.

The system transforms enemies from pure obstacles into interactive targets, supporting the **Challenge** aesthetic and giving players agency (SDT Autonomy): avoid, evade, or defeat.

---

## 3. Detailed Rules

### 3.1 Detection Conditions

A player↔enemy contact is classified as a **stomp** when ALL conditions hold:

1. The player has `PlatformerInput`, `Transform`, `Velocity`, and `Health`.
2. The enemy has `Enemy` and `Transform`, and does NOT have `Dead`.
3. The enemy is stompeable (default: `sentinel`, `hopper`; `charger` requires special handling).
4. The player is falling: `player.Velocity.vy > STOMP_VY_THRESHOLD` (default 80 px/s).
5. The player is above the enemy: `player.Transform.y < enemy.Transform.y - enemyHalfHeight * STOMP_VERTICAL_BIAS` (default 0.25).
6. The contact is not predominantly lateral: `|player.Transform.x - enemy.Transform.x| <= enemyHalfWidth * STOMP_LATERAL_TOLERANCE` (default 0.6).
7. The player is not in post-damage invulnerability (`Health.invulnerableRemaining <= 0`), OR `vy > STOMP_INVULN_VY_THRESHOLD` (default 160 px/s) to allow skilled stomps during i-frames.
8. The contact distance is within `contactDist` (same as existing contact damage: 22).

If conditions 1-3 and 8 hold but stomp conditions fail, the contact falls through to the existing contact-damage flow.

### 3.2 Stomp Effects

When a stomp is confirmed:

1. Mark enemy as `Dead` via `world.commands.addComponent(enemy, { type: "Dead" })`.
2. Remove the enemy via `world.commands.removeEntity(enemy)` (unless it should respawn on player death — see 3.6).
3. Bounce the player: `player.Velocity.vy = STOMP_BOUNCE_SPEED` (default -320 px/s, negative = upward).
4. If `STOMP_CHAIN_ENABLED` and the player is chaining (has not touched ground since last stomp), preserve `jumpsRemaining` (do not reset jump count).
5. Increment combo counter: `stompCombo++`.
6. Award score: `runState.bonusScore += STOMP_SCORE_VALUE * comboMultiplier(stompCombo)`.
7. Emit `EnemyStomped { playerEntity, enemyEntity, combo, scoreAwarded }`.
8. If NOT resimulating:
   - Trigger juice: `juice.triggerEvent("platformer", "enemy:stomp", { x, y })`.
   - Play SFX: `audio.playSFX("stomp")`.

### 3.3 Combo Rules

- `stompCombo` increments on each successful stomp.
- `stompCombo` resets to 0 when the player touches the ground (`PlatformerGroundState.grounded === true`).
- `comboMultiplier(n)`:
  - `n = 1`: 1.0
  - `n = 2`: 1.2
  - `n = 3`: 1.5
  - `n >= 4`: 2.0 (capped)

### 3.4 Non-Stompeable Enemies

| Enemy | Behavior |
|-------|----------|
| `sentinel` | Stompeable (1 hit) |
| `hopper` | Stompeable (1 hit) |
| `charger` | Stompeable only when NOT charging; when charging, stomp stuns for 1.0s instead of killing |
| Future bosses | Not stompeable; contact always damages |

A `stompable: boolean` flag (or `stompBehavior: "kill" | "stun" | "immune"`) on the enemy component controls this.

### 3.5 Execution Order

`PlatformerStompSystem` runs in `SystemPhase.Simulation` with a priority that places it **before** `PlatformerDamageSystem`. The damage system (`updatePlayerInvulnerabilityAndContactDamage`) must skip enemies that have `Dead` (add this filter to the enemy query/loop in `ContactDamageUtils`).

### 3.6 Respawn Interaction

Enemies defeated by stomp are removed from the world. If the enemy blueprint includes `Respawnable`, the `RespawnSystem` will recreate them when the player dies and respawns (existing behavior). This means stomped enemies return on player death — intentional, to preserve level challenge.

### 3.7 Simultaneous Stomps

If the player stomps multiple enemies in the same frame:
- Process all valid stomps (each enemy dies, each awards score).
- Apply bounce only once (use the first valid stomp's bounce).
- Combo increments per enemy.

---

## 4. Formulas

### 4.1 Stomp Detection

The stomp detection formula is defined as:

`isStomp = (vy > STOMP_VY_THRESHOLD) AND (dy < -enemyHalfHeight * STOMP_VERTICAL_BIAS) AND (|dx| <= enemyHalfWidth * STOMP_LATERAL_TOLERANCE) AND stompable AND NOT dead AND invulnOk`

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `vy` | vy | float | (-∞, ∞) | Player vertical velocity (px/s), positive = falling |
| `STOMP_VY_THRESHOLD` | svt | float | [0, 500] | Minimum fall speed to stomp |
| `dx` | dx | float | (-∞, ∞) | `playerX - enemyX` |
| `dy` | dy | float | (-∞, ∞) | `playerY - enemyY` |
| `enemyHalfHeight` | ehh | float | [1, 100] | Half height of enemy collider |
| `enemyHalfWidth` | ehw | float | [1, 100] | Half width of enemy collider |
| `STOMP_VERTICAL_BIAS` | svb | float | [0, 1] | How far above center the player must be |
| `STOMP_LATERAL_TOLERANCE` | slt | float | [0, 1] | Max lateral offset fraction |
| `invulnOk` | io | bool | — | `invulnRemaining <= 0 OR vy > STOMP_INVULN_VY_THRESHOLD` |

**Output Range:** boolean
**Example:** Player at (100, 200) falling at vy=150, enemy at (105, 220) with ehh=12, ehw=10: dy=-20 < -3 (12*0.25), |dx|=5 <= 6 (10*0.6), vy=150 > 80 → stomp = true.

### 4.2 Bounce Velocity

The bounce formula is defined as:

`player.vy = STOMP_BOUNCE_SPEED`

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `STOMP_BOUNCE_SPEED` | sbs | float | [-600, -100] | Upward velocity after stomp (negative = up) |

**Output Range:** `player.vy` in [-600, -100] px/s
**Example:** Default `STOMP_BOUNCE_SPEED = -320` → player moves upward at 320 px/s after stomp.

### 4.3 Score Award

The score award formula is defined as:

`scoreAwarded = STOMP_SCORE_VALUE * comboMultiplier(stompCombo)`

`comboMultiplier(n) = min(2.0, 1.0 + 0.25 * (n - 1))` for n >= 1, with stepped overrides at n=2 (1.2) and n=3 (1.5).

Simplified stepped table:
| Combo n | Multiplier |
|---------|-----------|
| 1 | 1.0 |
| 2 | 1.2 |
| 3 | 1.5 |
| ≥4 | 2.0 |

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `STOMP_SCORE_VALUE` | ssv | int | [1, 1000] | Base score per stomp |
| `stompCombo` | sc | int | [0, ∞) | Consecutive stomps without landing |

**Output Range:** [STOMP_SCORE_VALUE, STOMP_SCORE_VALUE * 2]
**Example:** Base 50, combo 3 → `50 * 1.5 = 75`.

---

## 5. Edge Cases

- **If two enemies are stomped in the same frame**: process both deaths and score; apply bounce once; combo increments by 2.
- **If the enemy already has `Dead`**: skip (no double-kill, no double score).
- **If the player contacts an enemy laterally while falling fast**: if `|dx| > ehw * STOMP_LATERAL_TOLERANCE`, treat as damage (not stomp) even if vy is high.
- **If the player is rising (vy < 0) and touches an enemy from below**: damage (not stomp), regardless of position.
- **If the player is standing still on top of an enemy (vy ≈ 0)**: not a stomp; contact damage applies on next tick unless the enemy moves away.
- **If a `charger` is stomped while charging**: apply stun (set state machine to stunned for 1.0s), do NOT kill, do NOT award score, still bounce the player.
- **If the player stomps during resimulation**: execute death, bounce, and score deterministically; suppress VFX/SFX via `if (world.isReSimulating) return` guard.
- **If the player stomps an enemy and dies in the same frame** (e.g., spikes): stomp resolves first (system order), then death. Score is awarded; death proceeds normally.
- **If `STOMP_BOUNCE_SPEED` would push the player through a ceiling**: normal tile collision handles it; no special case.
- **If combo counter overflows**: cap at `Number.MAX_SAFE_INTEGER`; multiplier already capped at 2.0.

---

## 6. Dependencies

### 6.1 Upstream (systems this system needs)

| System | Interface | Nature |
|--------|-----------|--------|
| `PlatformerMovementSystem` / `PlatformerGravitySystem` | Provides `Velocity.vy` for fall detection | Hard |
| `CollisionSystem2D` / `TileCollisionSystem` | Provides contact events / positions | Hard |
| `PlatformerGroundState` | Grounded flag for combo reset | Hard |
| `EnemySensorSystem` / `StateMachineSystem` | Enemy states (charger charging) | Soft |
| `ContactDamageUtils` | Must skip `Dead` enemies | Hard (modification) |
| `JuiceOrchestrator` | `"enemy:stomp"` catalog entry (already defined) | Soft |
| `RunState` | `bonusScore` accumulation | Hard |

### 6.2 Downstream (systems that depend on this)

| System | Interface | Nature |
|--------|-----------|--------|
| `PlatformerGame.getGameState()` | Score includes `bonusScore` | Hard |
| `RespawnSystem` | Recreates stomped enemies on player death (via `Respawnable`) | Soft |
| `OnboardingSystem` | Segment 6 (`stomp_practice`) teaches stomp | Soft |
| HUD | Displays combo counter | Soft |

### 6.3 Data Flow

```
CollisionSystem2D → CollisionEvents (player↔enemy contacts)
PlatformerStompSystem → reads Velocity/Transform/Enemy → marks Dead, sets vy, updates bonusScore/combo
PlatformerDamageSystem → skips Dead enemies → no damage on stomp
EventBus → EnemyStomped → JuiceOrchestrator (VFX) + AudioPlayer (SFX) [non-resim only]
RespawnSystem → recreates Respawnable enemies on player death
```

---

## 7. Tuning Knobs

| Knob | Default | Range | Category | Rationale |
|------|---------|-------|----------|-----------|
| `STOMP_VY_THRESHOLD` | 80 px/s | [0, 500] | feel | Minimum fall speed; too low allows standing stomps, too high feels unresponsive. |
| `STOMP_BOUNCE_SPEED` | -320 px/s | [-600, -100] | feel | Bounce height; tuned for reaching next platform (~2 tiles). |
| `STOMP_VERTICAL_BIAS` | 0.25 | [0, 1] | feel | How high above enemy center the player must be. |
| `STOMP_LATERAL_TOLERANCE` | 0.6 | [0, 1] | feel | Lateral forgiveness; higher = easier stomps. |
| `STOMP_INVULN_VY_THRESHOLD` | 160 px/s | [0, 500] | feel | Fall speed allowing stomp during i-frames. |
| `STOMP_SCORE_VALUE` | 50 | [1, 1000] | curve | Base score per stomp. |
| `STOMP_CHAIN_ENABLED` | true | bool | gate | Allows stomp chains preserving jumps. |
| `STOMP_COMBO_CAP` | 2.0 | [1, 5] | curve | Max combo multiplier. |
| `STOMPABLE_ENEMY_TYPES` | ["sentinel", "hopper"] | string[] | gate | Which enemies can be stomped. |
| `CHARGER_STOMP_BEHAVIOR` | "stun" | "kill"/"stun"/"immune" | gate | Charger-specific stomp rule. |
| `CHARGER_STUN_DURATION` | 1.0s | [0.2, 3] | feel | Stun length when stomping a charging charger. |

All tuning knobs live in `assets/data/` (externalized config), never hardcoded.

---

## 8. Acceptance Criteria

### Functional
- **GIVEN** the player is falling at vy > 80 above a `sentinel`, **WHEN** contact occurs within `contactDist`, **THEN** the sentinel dies, the player bounces at -320 px/s, and score increases by 50.
- **GIVEN** the player contacts a `sentinel` laterally (|dx| > 6), **WHEN** falling fast, **THEN** the player takes damage and the sentinel survives.
- **GIVEN** the player is rising (vy < 0), **WHEN** contacting any enemy from below, **THEN** the player takes damage (no stomp).
- **GIVEN** the player stomps 3 enemies without landing, **WHEN** the third stomp lands, **THEN** score awarded is 75 (50 * 1.5) and combo = 3.
- **GIVEN** the player lands after a stomp, **WHEN** grounded becomes true, **THEN** combo resets to 0.
- **GIVEN** a charging `charger`, **WHEN** stomped, **THEN** it is stunned for 1.0s (not killed), no score awarded, player bounces.
- **GIVEN** resimulation is active, **WHEN** a stomp occurs, **THEN** enemy death, bounce, and score apply, but no VFX/SFX trigger.
- **GIVEN** a stomped enemy, **WHEN** `PlatformerDamageSystem` runs in the same frame, **THEN** no contact damage is applied to the player from that enemy.
- **GIVEN** the player dies after stomping enemies, **WHEN** respawn occurs, **THEN** stomped enemies marked `Respawnable` are recreated.

### Experiential (playtest)
- Stomping feels responsive: bounce and VFX occur within 1 frame of contact.
- Players can distinguish stomp vs. damage outcomes without reading rules.
- Chaining 3+ stomps feels rewarding and skillful.
- Charger stun behavior is readable (visual stun indicator).

### Performance
- `PlatformerStompSystem` adds ≤ 0.05ms frame time with 20 active enemies.
- No allocations per frame in the stomp detection loop (reuse buffers).

---

## 9. Visual/Audio Requirements

### Visual
- **Stomp impact**: Reuse `"enemy:stomp"` juice profile — `pixelfx_impact`, green tint, scale 1.0, ttl 0.28s, hitStop 40ms, shake 2.0/60ms.
- **Enemy death**: Brief flatten/squash animation before removal (0.1s), or particles.
- **Combo indicator**: Small floating text near player showing "x2", "x3" etc. (color shifts green → gold at x4).
- **Charger stun**: Stars/dizzy icon above the charger for the stun duration.

### Audio
- **Stomp**: SFX `stomp` (16-bit FM palette, already in sound-kit manifest).
- **Combo milestone**: Pitch-shifted stomp variant at x3 and x4 (optional).
- **All SFX respect the `isReSimulating` guard** (no audio during rollback resimulation).

---

## 10. UI Requirements

- **Combo counter**: Optional small HUD element near the score showing current stomp chain ("Combo x3").
- **Score popup**: Floating "+50", "+75" text at stomp location (world-space, fades over 0.5s).
- No menus or modal UI required.

---

## 11. Open Questions

| # | Question | Owner | Target Resolution |
|---|----------|-------|-------------------|
| 1 | Should stomped enemies drop collectibles (coins/fragments)? | Game Designer | Before implementation |
| 2 | Should the bounce height scale with fall speed (higher fall = higher bounce)? | Game Designer | Before implementation |
| 3 | Should stomping be available from the start or unlocked via powerup? | Game Designer | Before implementation |
| 4 | Should there be a "ground pound" variant (stomp initiated mid-air with down+jump)? | Game Designer | Future iteration |
| 5 | Should the combo counter persist across levels or reset on level transition? | Game Designer | Before implementation |

---

## 12. Implementation Plan

| Phase | Task | Effort | Dependencies |
|-------|------|--------|-------------|
| 1 | Add `bonusScore` to `RunState` (or a `Score` resource) | Low | Core |
| 2 | Create `PlatformerStompSystem` with detection + effects | Medium | Gameplay Programmer |
| 3 | Modify `ContactDamageUtils` to skip `Dead` enemies | Low | Gameplay Programmer |
| 4 | Add `stompable`/`stompBehavior` to enemy blueprints | Low | Gameplay Programmer |
| 5 | Add combo tracking (component or RunState field) + ground reset | Low | Gameplay Programmer |
| 6 | Wire `EnemyStomped` event → juice + SFX (with resim guard) | Low | Gameplay Programmer |
| 7 | Add charger stun behavior to state machine | Medium | AI Programmer |
| 8 | Add score popups + combo HUD | Low | UI Programmer + UX Designer |
| 9 | Unit tests: detection matrix (fall/rise/lateral), combo, charger stun, resim | Medium | QA Tester |
| 10 | Playtest bounce feel and tune `STOMP_*` knobs | Low | QA Lead |

---

## 13. Metrics (Analytics)

| Metric | Target | Measurement |
|--------|--------|-------------|
| Stomp success rate | > 60% of stomp attempts succeed | Successful stomps / downward contacts with enemies |
| Average combo length | > 1.5 | Mean stomps per chain |
| Damage-from-enemy rate | Decreases vs. pre-stomp baseline | Contact damage events per level |
| Stomp usage | > 40% of enemy encounters resolved by stomp | Stomped enemies / total enemy encounters |

---

📌 **Asset Spec** — Visual/Audio requirements are defined. After the art bible is approved, run `/asset-spec system:stomp` to produce per-asset visual descriptions, dimensions, and generation prompts from this section.

**📌 UX Flag — Stomp System**: This system has minor UI requirements (combo counter, score popups). In Phase 4 (Pre-Production), run `/ux-design` for the HUD additions before writing epics. Stories that reference UI should cite `design/ux/[screen].md`, not the GDD directly.
