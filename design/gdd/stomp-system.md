# Stomp System (Platformer)

> **Status**: Designed — revision 2
> **Author**: Game Designer
> **Last Updated**: 2026-12-09
> **Implements Pillar**: Challenge + Sensation (MDA); Competence + Autonomy (SDT)
> **Game**: Platformer (`src/games/platformer/PlatformerGame.ts`)
> **System Category**: Combat, damage, health

---

## 1. Overview

The Stomp System lets the player defeat or stun enemies by landing on them while falling. A successful stomp produces an immediate upward bounce, awards score, and can build a combo while the player remains airborne. Side or underside contact remains harmful and continues through the existing contact-damage flow. The system runs before contact damage, synchronously marks killed enemies as non-damaging for the current tick, and keeps defeated entities inert so the existing `RespawnSystem` can reconstruct them on player death. Gameplay outcomes are deterministic during rollback; audio, particles, hit-stop, and camera shake are suppressed during resimulation.

---

## 2. Player Fantasy

**Target MDA aesthetics:** Challenge and Sensation.

The player should feel skillful and empowered: a well-timed landing converts a threat into a launch pad. The bounce, impact effect, and sound make success readable within one frame. Airborne stomp chains create a mastery loop without becoming mandatory for basic level completion.

The outcome must always be understandable:

- Falling onto an enemy from above → stomp.
- Touching an enemy from the side or below → player damage.
- Stomping a charging `charger` → stun, not a kill.

This supports **Competence** (clear cause and effect) and **Autonomy** (avoid, evade, or attack).

---

## 3. Detailed Rules

### 3.1 Required State

Add these serializable components; no mutable gameplay state may be stored in system instance fields.

**Player — `StompState`**

| Field | Type | Initial value | Description |
|---|---|---:|---|
| `combo` | int | 0 | Consecutive scoring stomps since last grounded frame |
| `bonusScore` | int | 0 | Score earned through stomps during the run |

**Enemy — `Stompable`**

| Field | Type | Description |
|---|---|---|
| `normalBehavior` | `"kill" \| "stun" \| "immune"` | Result outside the enemy's special attack state |
| `attackBehavior` | `"kill" \| "stun" \| "immune"` | Result during `StateMachine.currentState === "Attack"` |
| `stunDuration` | float | Stun duration in seconds when behavior is `stun` |

Defaults:

| Enemy blueprint | `normalBehavior` | `attackBehavior` | `stunDuration` |
|---|---|---|---:|
| `enemy_sentinel` | `kill` | `kill` | 0 |
| `enemy_hopper` | `kill` | `kill` | 0 |
| `enemy_charger` | `kill` | `stun` | 1.0 s |
| Future bosses | `immune` | `immune` | 0 |

### 3.2 Candidate Contacts

Each simulation tick, `PlatformerStompSystem` evaluates living players against active enemies before `PlatformerDamageSystem`.

A player–enemy pair is a candidate when:

1. The player has `PlatformerInput`, `Transform`, `Velocity`, `Health`, `Collider2D`, and `StompState`.
2. The enemy has `Enemy`, `Transform`, `Velocity`, `Health`, `Collider2D`, and `Stompable`.
3. The player does not have `Dead`.
4. The enemy does not have `Dead` and `enemy.Health.current > 0`.
5. Their AABBs overlap after expanding both by `STOMP_CONTACT_SKIN` (default 2 px).

Candidate evaluation uses transforms and colliders directly; it does not depend on `CollisionEvents`, which are produced later in the schedule.

### 3.3 Stomp Classification

A candidate is a stomp only when all conditions hold:

1. `player.Velocity.vy > STOMP_VY_THRESHOLD`.
2. The player's previous bottom was at or above the enemy's previous top, allowing `STOMP_TOP_TOLERANCE` px of error.
3. The current horizontal AABB overlap is greater than zero.
4. The player is not invulnerable, or `vy > STOMP_INVULN_VY_THRESHOLD`.
5. The resolved behavior for the enemy's current state is not `immune`.

Previous positions are reconstructed from current velocity and fixed `deltaTime`; no additional history component is required:

- `previousPlayerY = playerY - playerVy * deltaTime`
- `previousEnemyY = enemyY - enemyVy * deltaTime`
- `previousPlayerBottom = previousPlayerY + playerHalfHeight`
- `previousEnemyTop = previousEnemyY - enemyHalfHeight`

If classification fails, this system applies no effect. The existing contact-damage system handles the contact normally.

### 3.4 Kill Resolution

For behavior `kill`, in this order:

1. Synchronously set `enemy.Health.current = 0`.
2. Synchronously set `enemy.Collider2D.enabled = false` and `enemy.Render.visible = false`.
3. Set enemy velocity to zero.
4. Queue `{ type: "Dead" }` through the command buffer.
5. Keep the entity and its `Respawnable` component in the world; do not remove it immediately.
6. Apply the shared successful-stomp effects in section 3.6.

Setting health and disabling collision synchronously prevents same-tick contact damage even though structural commands are deferred.

### 3.5 Stun Resolution

For behavior `stun`:

1. Do not change enemy health and do not add `Dead`.
2. Set `StateMachine.currentState = "Stunned"` and reset its elapsed timers.
3. Set enemy velocity to zero.
4. The charger state machine transitions `Stunned → Recovery` after `stunDuration`.
5. Apply the shared successful-stomp effects, except score and combo increment.
6. The brief player contact grace in section 3.6 prevents immediate retaliation from the stunned enemy.

Add the `Stunned` state to the charger state machine. It is not a new global enemy state requirement.

### 3.6 Shared Successful-Stomp Effects

For both kill and stun:

1. Set `player.Velocity.vy = STOMP_BOUNCE_SPEED` once per player per tick.
2. Set `Health.invulnerableRemaining = max(current, STOMP_CONTACT_GRACE)` to prevent same-contact retaliation.
3. Emit `EnemyStomped` with `playerEntity`, `enemyEntity`, `behavior`, `combo`, and `scoreAwarded`.
4. When not resimulating, trigger the existing `"enemy:stomp"` juice event and play the `stomp` SFX once.

For kills only:

1. Increment `StompState.combo`.
2. Calculate `scoreAwarded` using section 4.3.
3. Add `scoreAwarded` to `StompState.bonusScore`.

The system does not alter `jumpsRemaining`; normal double-jump rules remain unchanged.

### 3.7 Combo Reset and Persistence

- Reset `combo` to 0 when `PlatformerGroundState.isGrounded === true`.
- Reset `combo` on player death and level transition.
- Preserve `bonusScore` on respawn and between levels.
- Reset `bonusScore` only when starting a new run.
- A charging-charger stun neither increments nor resets the combo.

### 3.8 Same-Tick Contact-Damage Contract

`updatePlayerInvulnerabilityAndContactDamage` must ignore an enemy when any of these is true:

- `enemy.Health.current <= 0`
- `enemy` has `Dead`
- `enemy.Collider2D.enabled === false`

AI and enemy movement systems must likewise skip dead/disabled enemies so inert defeated entities cannot move, attack, or deal damage while awaiting respawn.

### 3.9 Respawn and Level Unload

Defeated enemies remain inert with their `Respawnable` component. On player death, the existing `RespawnSystem` queries those entities, removes them, and recreates them from their blueprint and initial arguments. This restores defeated enemies for the next attempt without a second spawn ledger.

On level transition or run teardown, all inert enemy entities are destroyed with the rest of the level.

### 3.10 Multiple Enemies in One Tick

- Resolve candidates in ascending enemy entity ID for determinism.
- Apply kill/stun and score to every valid enemy.
- Apply bounce, contact grace, SFX, and juice only once per player per tick.
- Combo increments once per killed enemy.

---

## 4. Formulas

### 4.1 AABB Candidate Test

`candidate = |dx| <= playerHalfWidth + enemyHalfWidth + STOMP_CONTACT_SKIN AND |dy| <= playerHalfHeight + enemyHalfHeight + STOMP_CONTACT_SKIN`

| Variable | Type | Range | Description |
|---|---|---|---|
| `dx` | float | (-∞, ∞) | `playerX - enemyX` |
| `dy` | float | (-∞, ∞) | `playerY - enemyY` |
| `playerHalfWidth/Height` | float | [1, 100] | Player collider half extents |
| `enemyHalfWidth/Height` | float | [1, 100] | Enemy collider half extents |
| `STOMP_CONTACT_SKIN` | float | [0, 8] | Contact forgiveness in px; default 2 |

**Output:** boolean.

### 4.2 Stomp Detection

`isStomp = candidate AND vy > STOMP_VY_THRESHOLD AND previousPlayerBottom <= previousEnemyTop + STOMP_TOP_TOLERANCE AND horizontalOverlap > 0 AND invulnerabilityAllowed AND behavior != immune`

| Variable | Type | Range | Description |
|---|---|---|---|
| `vy` | float | (-∞, ∞) | Player vertical velocity; positive is downward |
| `STOMP_VY_THRESHOLD` | float | [0, 500] | Minimum downward speed; default 80 px/s |
| `previousPlayerBottom` | float | (-∞, ∞) | Previous player AABB bottom |
| `previousEnemyTop` | float | (-∞, ∞) | Previous enemy AABB top |
| `STOMP_TOP_TOLERANCE` | float | [0, 16] | Positional tolerance; default 4 px |
| `horizontalOverlap` | float | [0, ∞) | Current horizontal AABB overlap |
| `invulnerabilityAllowed` | bool | — | `invulnRemaining <= 0 OR vy > STOMP_INVULN_VY_THRESHOLD` |

**Output:** boolean.

**Example:** Player half-height 15 at y=200 with vy=150, enemy half-height 11 at y=220 with vy=0, `deltaTime=1/60`:

- Previous player bottom = `200 - 2.5 + 15 = 212.5`
- Previous enemy top = `220 - 11 = 209`
- `212.5 <= 209 + 4` is false, so this is not a stomp; normal contact rules apply.

### 4.3 Score and Combo

`scoreAwarded = STOMP_SCORE_VALUE * comboMultiplier(combo)`

| `combo` after increment | Multiplier |
|---:|---:|
| 1 | 1.0 |
| 2 | 1.2 |
| 3 | 1.5 |
| 4 or more | 2.0 |

`comboMultiplier(n) = 1.0 if n=1; 1.2 if n=2; 1.5 if n=3; 2.0 if n>=4`

| Variable | Type | Range | Description |
|---|---|---|---|
| `STOMP_SCORE_VALUE` | int | [1, 1000] | Base kill score; default 50 |
| `combo` | int | [1, 2^31-1] | Combo after current kill |

**Output:** integer score after rounding to nearest integer.

**Examples:** first kill = 50; second consecutive kill = 60; third = 75; fourth and later = 100.

### 4.4 Total Score Contribution

`platformerScore = temporalCount * 10 + permanentCount * 100 + player.StompState.bonusScore`

`bonusScore` persists across levels within a run and is included in the Stage Clear and Victory totals defined in `level-transition-system.md`.

---

## 5. Edge Cases

- **If the player touches two enemies in one tick:** resolve both in entity-ID order; bounce and feedback occur once, while each kill awards score.
- **If an enemy is already dead or disabled:** skip it; no duplicate score, event, or bounce.
- **If the player is rising or nearly stationary:** never stomp; contact damage remains possible.
- **If the player crosses an enemy at high speed:** previous-position classification prevents a side contact from being mislabeled as a top stomp.
- **If the player stomps during damage invulnerability:** allow it only above `STOMP_INVULN_VY_THRESHOLD`; otherwise normal invulnerability prevents damage and no stomp occurs.
- **If a charger is stunned:** it cannot move or deal contact damage during the stun; repeated stuns refresh neither score nor combo and reset the stun timer only after the contact grace expires.
- **If the player dies on the same tick as a stomp:** stomp resolves first, then `DeathSystem`; earned score persists through respawn, while combo resets.
- **If the player dies before another respawn:** inert enemies are reconstructed once by `RespawnSystem`; no duplicate entities are created.
- **If a level changes:** combo resets, inert enemies are unloaded, and `bonusScore` persists.
- **If resimulation occurs:** all gameplay mutations and deferred events remain deterministic; presentation effects do not fire.
- **If a ceiling is immediately above the player:** ordinary tile collision resolves the bounce; no special stomp handling is required.
- **If score approaches numeric overflow:** clamp `bonusScore` to `Number.MAX_SAFE_INTEGER`; multiplier remains capped at 2.0.

---

## 6. Dependencies

### 6.1 Upstream

| Dependency | Required contract | Nature |
|---|---|---|
| Movement and gravity systems | Provide current `Velocity` before stomp evaluation | Hard |
| `Transform`, `Velocity`, `Collider2D`, `Health` | Serializable ECS state used for detection | Hard |
| `PlatformerGroundState.isGrounded` | Combo reset signal | Hard |
| `StateMachineSystem` | Charger `Attack` and new `Stunned` states | Hard for charger |
| `ContactDamageUtils` | Skip dead, zero-health, and disabled enemies | Hard modification |
| Enemy AI/movement systems | Skip inert defeated enemies | Hard modification |
| `RespawnSystem` | Reconstruct retained `Respawnable` entities | Hard |
| `JuiceOrchestrator` | Existing `"enemy:stomp"` profile | Soft |
| Audio manifest | Existing `stomp` sound | Soft |

### 6.2 Downstream

| Consumer | Contract | Nature |
|---|---|---|
| `PlatformerGame.getGameState()` | Add `StompState.bonusScore` to displayed score | Hard |
| `RespawnSystem` | Reset combo; preserve bonus score | Hard |
| Level Transition System | Reset combo; preserve bonus score | Hard |
| Onboarding System | Segment `stomp_practice` uses these rules | Soft |
| HUD | Optional combo and score popup events | Soft |

### 6.3 Data Flow

```text
Movement/Gravity → Velocity + Transform
PlatformerStompSystem → Health/Render/Collider/Velocity/StompState
PlatformerDamageSystem → ignores defeated or disabled enemies
EnemyStomped event → HUD + Juice + SFX (presentation only outside resimulation)
Player death → RespawnSystem reconstructs retained Respawnable enemies
Level transition → combo reset + bonusScore retained
```

---

## 7. Tuning Knobs

| Knob | Default | Intended range | Category | Rationale |
|---|---:|---|---|---|
| `STOMP_VY_THRESHOLD` | 80 px/s | [40, 200] | feel | Prevents stationary stomps without demanding excessive speed |
| `STOMP_BOUNCE_SPEED` | -320 px/s | [-450, -220] | feel | Produces a useful but controllable rebound |
| `STOMP_CONTACT_SKIN` | 2 px | [0, 6] | feel | Small tolerance for contact alignment |
| `STOMP_TOP_TOLERANCE` | 4 px | [0, 10] | feel | Corrects fixed-step positional error |
| `STOMP_INVULN_VY_THRESHOLD` | 160 px/s | [80, 300] | feel | Allows deliberate high-speed stomps during i-frames |
| `STOMP_CONTACT_GRACE` | 0.12 s | [0.05, 0.25] | feel | Prevents instant retaliation after a valid stomp |
| `STOMP_SCORE_VALUE` | 50 | [10, 200] | curve | Base kill reward |
| `STOMP_COMBO_CAP` | 2.0 | [1.5, 3.0] | curve | Limits airborne score scaling |
| `CHARGER_STUN_DURATION` | 1.0 s | [0.5, 1.5] | gate | Creates a readable escape/counter window |

All knobs must be externalized under `assets/data/`; systems must not store mutable tuning or gameplay state in instance fields.

---

## 8. Acceptance Criteria

### Functional

- **GIVEN** a falling player whose previous bottom was above a sentinel's previous top, **WHEN** their AABBs overlap, **THEN** the sentinel reaches zero health, becomes non-collidable, and the player bounces.
- **GIVEN** a valid stomp, **WHEN** contact damage runs later in the same tick, **THEN** the stomped enemy deals no damage.
- **GIVEN** side or underside contact, **WHEN** stomp classification fails, **THEN** the existing damage result is unchanged.
- **GIVEN** three kills without a grounded frame, **WHEN** score is calculated, **THEN** the awards are 50, 60, and 75 respectively.
- **GIVEN** a fourth consecutive kill, **WHEN** score is calculated, **THEN** the award is capped at 100.
- **GIVEN** the player becomes grounded or dies, **WHEN** the next frame is evaluated, **THEN** combo is zero and bonus score is preserved.
- **GIVEN** a charger in `Attack`, **WHEN** it is stomped, **THEN** it enters `Stunned` for 1.0 second, survives, and awards no score or combo.
- **GIVEN** a stomped respawnable enemy, **WHEN** the player dies and respawns, **THEN** exactly one live enemy is reconstructed from its original blueprint arguments.
- **GIVEN** rollback resimulation, **WHEN** the same inputs are replayed, **THEN** gameplay state matches the original simulation and no duplicate audio or VFX occur.
- **GIVEN** a level transition, **WHEN** the next level starts, **THEN** combo is zero, defeated enemies are unloaded, and bonus score persists.

### Experiential

- Bounce and impact feedback begin within one rendered frame of contact.
- New players can correctly predict stomp versus damage after the onboarding stomp segment.
- A three-stomp chain feels rewarding but is never required for baseline level completion.
- Charger stun has a distinct visual state and an understandable recovery window.

### Performance

- With 20 active enemies, stomp evaluation adds at most 0.05 ms per simulation tick on the project's reference test environment.
- The detection loop performs no per-tick array allocations.
- Repeated player deaths do not increase enemy entity counts.

---

## 9. Visual/Audio Requirements

### Visual

- Use the existing `"enemy:stomp"` juice profile: `pixelfx_impact`, green tint, 0.28 s TTL, 40 ms hit-stop, and light camera shake.
- Hide defeated enemies immediately; the impact effect communicates the defeat.
- Show `Stunned` with a readable dizzy/stun icon and stopped movement.
- Optional score popup at contact position; optional compact combo indicator in the HUD.
- Presentation effects must not be spawned during resimulation.

### Audio

- Play the existing `stomp` SFX once per player per successful stomp tick.
- Do not play a stomp sound for a failed candidate or an already-defeated enemy.
- Optional pitch variation for higher combos must remain deterministic and presentation-only.

---

## 10. UI Requirements

- Optional world-space score popup (`+50`, `+60`, `+75`, `+100`).
- Optional HUD combo label visible only while `combo >= 2`.
- Stage Clear and Victory score totals include `bonusScore`.
- No modal UI and no gameplay interruption.

---

## 11. Open Questions

| # | Question | Owner | Required before |
|---|---|---|---|
| 1 | Should stomped enemies drop collectibles in addition to score? | Game Designer | Implementation |
| 2 | Should bounce strength remain fixed or scale modestly with impact speed? | Game Designer | Feel tuning |
| 3 | Should combo persist through a level goal until the next level starts, or reset at goal contact? | Game Designer | Implementation |
| 4 | Is the optional combo HUD needed for MVP, or are score popups sufficient? | UX Designer | UX specification |

Default assumptions until resolved: no drops, fixed bounce, combo resets at level transition, and score popups only for MVP.

---

## 12. Implementation Plan

| Phase | Task | Effort | Owner |
|---|---|---|---|
| 1 | Add serializable `StompState` and `Stompable` components to the platformer registry and blueprints | Low | Gameplay Programmer |
| 2 | Implement deterministic `PlatformerStompSystem` before contact damage | Medium | Gameplay Programmer |
| 3 | Update contact-damage and enemy AI filters for inert defeated enemies | Medium | Gameplay Programmer |
| 4 | Add charger `Stunned` state and recovery transition | Medium | AI Programmer |
| 5 | Add combo, bonus score, respawn, and level-transition integration | Medium | Gameplay Programmer |
| 6 | Connect `EnemyStomped` to existing juice and audio with presentation guards | Low | Gameplay Programmer |
| 7 | Add optional score popup and combo HUD | Low | UI Programmer + UX Designer |
| 8 | Add unit tests for the full contact matrix, combo, stun, same-tick damage, respawn, and resimulation | Medium | QA Tester |
| 9 | Run existing platformer suites plus agent guardrails and CI; playtest feel knobs | Medium | QA Lead |

---

## 13. Metrics

| Metric | Target | Measurement |
|---|---|---|
| Stomp success rate | >60% of downward enemy contacts | Valid stomps / downward contacts |
| Average combo length | >1.5 kills per chain | Kills / completed chains |
| Enemy contact damage | Lower than pre-stomp baseline | Damage events per completed level |
| Stomp adoption | >40% of enemy encounters resolved by stomp | Stomped enemies / encounters |
| Respawn integrity | 0 duplicate enemies | Entity counts across repeated deaths |

---

📌 **Asset Spec** — Visual/Audio requirements are defined. After the art bible is approved, run `/asset-spec system:stomp` to produce per-asset specifications from this section.

📌 **UX Flag — Stomp System** — Optional combo and score-popup UI is specified. If included beyond MVP defaults, run `/ux-design` before writing UI implementation stories.
