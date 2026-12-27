# @arcadekernel/gameplay-kit — Gameplay Systems Reference

> **Version:** Pinned in `package.json` (workspace:*)
> **Depends on:** `@arcadekernel/core`
> **Source:** `packages/gameplay-kit/src/`

---

## Combat & Damage
| System | Purpose |
|--------|---------|
| `CombatSystem` | Central damage resolution: attacker → target, armor, resistances, death events |
| `DamageComponent` | Pending damage payload (amount, type, source, knockback) |
| `HealthComponent` | Current/max health, invincibility frames, regen |
| `ArmorComponent` | Flat/percentage damage reduction per damage type |

## Loot & Economy
| System | Purpose |
|--------|---------|
| `LootSystem` | Drop table resolution, rarity weights, quantity rolls |
| `LootTable` | Data: entries `{ itemId, weight, minQty, maxQty, condition? }` |
| `CurrencyComponent` | Player currency balances (multiple currencies) |

## Power-Ups
| System | Purpose |
|--------|---------|
| `PowerUpSystem` | Timed effect application, stacking rules, UI notifications |
| `PowerUpEffectRegistry` | Effect definitions: `speed`, `damage`, `shield`, `multishot`, custom |
| `PowerUpComponent` | Active effects on entity: `{ effectId, expiresAt, stackCount }` |

## Enemy Waves & Spawning
| System | Purpose |
|--------|---------|
| `SpawnDirectorSystem` | Wave scheduling, difficulty scaling, spawn point management |
| `WaveBlueprint` | Data: `{ enemies: [{ blueprintId, count, delay, formation }], nextWaveDelay }` |
| `EnemyBlueprintRegistry` | Enemy archetypes: stats, AI, drops, power-up chances |

## AI Behaviors
| System/Component | Purpose |
|------------------|---------|
| `AISystem` | Behavior tree execution per entity |
| `BehaviorTreeComponent` | Root node reference + blackboard |
| `MoveToTargetNode` | Steering + pathfinding integration |
| `AttackTargetNode` | Combat integration |
| `FleeNode` | Retreat behavior |

## Mutators & Modifiers
| System | Purpose |
|--------|---------|
| `MutatorSystem` | Session modifiers (curses, blessings) + persistent upgrades |
| `MutatorRegistry` | Definition: `{ id, name, description, effectFn, stackable }` |

---

## Usage Pattern

```typescript
// In your game's onRegisterSystems()
import { CombatSystem, LootSystem, PowerUpSystem, SpawnDirectorSystem } from '@arcadekernel/gameplay-kit';

this.world.addSystem(new CombatSystem(), { phase: SystemPhase.GameRules });
this.world.addSystem(new LootSystem(), { phase: SystemPhase.GameRules });
this.world.addSystem(new PowerUpSystem(), { phase: SystemPhase.GameRules });
this.world.addSystem(new SpawnDirectorSystem(waveConfig), { phase: SystemPhase.Simulation });
```

## Data-Driven Configuration
All systems accept config objects — define in JSON/TS, load at runtime:
```typescript
// src/games/asteroids/config/combat.ts
export const combatConfig = {
  damageTypes: ['kinetic', 'energy', 'explosive'],
  defaultArmor: 0,
  invincibilityFrames: 60,
};
```

---

## Related ADRs
- ADR-001: Determinism (all systems use `world.gameplayRandom`)
- ADR-007: Module Boundaries (gameplay-kit depends only on core)
