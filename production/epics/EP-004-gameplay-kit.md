# Epic: EP-004 — Gameplay Kit (Reusable Arcade Systems)

> **Status:** PLANNING
> **Priority:** P1 (accelerates all game implementation)
> **Estimated:** 20 dev-days
> **Sprint Target:** sprint-002-gameplay → sprint-003-content
> **Owner:** gameplay-programmer + ai-programmer
> **Created:** 2026-12-03

---

## Scope

Build **reusable arcade systems** in `@arcadekernel/gameplay-kit` — zero game-specific code, pure composition:

| System | Purpose | Games Using |
|--------|---------|-------------|
| `CombatSystem` | Damage resolution, armor, resistances, death events | Asteroids, Hit & Run, VSHMUP |
| `HealthComponent` / `ArmorComponent` | HP, invincibility frames, regen, flat/% reduction | All |
| `LootSystem` | Drop tables, rarity weights, quantity rolls | Hit & Run, VSHMUP |
| `PowerUpSystem` + `PowerUpEffectRegistry` | Timed effects, stacking, UI notifications | Asteroids, VSHMUP |
| `SpawnDirectorSystem` | Wave scheduling, difficulty scaling, spawn points | Asteroids, VSHMUP, Hit & Run |
| `EnemyBlueprintRegistry` | Enemy archetypes: stats, AI, drops | All |
| `AISystem` + `BehaviorTreeComponent` | Behavior tree execution, blackboard | Hit & Run, VSHMUP |
| `MutatorSystem` + `MutatorRegistry` | Session modifiers + persistent upgrades | Hit & Run (techniques), All (daily) |
| `ComboSystem` | Hit streaks, multiplier, UI feedback | VSHMUP (graze), Hit & Run |
| `JuiceSystem` | Screen shake, hit-stop, flash, particles | All (ADR-001) |

### System Registration Pattern
```typescript
// In each game's onRegisterSystems()
import { CombatSystem, LootSystem, PowerUpSystem, SpawnDirectorSystem, AISystem, MutatorSystem } from '@arcadekernel/gameplay-kit';

this.world.addSystem(new CombatSystem(combatConfig), { phase: SystemPhase.GameRules });
this.world.addSystem(new LootSystem(lootTables), { phase: SystemPhase.GameRules });
this.world.addSystem(new PowerUpSystem(effectRegistry), { phase: SystemPhase.GameRules });
this.world.addSystem(new SpawnDirectorSystem(waveConfig), { phase: SystemPhase.Simulation });
this.world.addSystem(new AISystem(), { phase: SystemPhase.Simulation });
this.world.addSystem(new MutatorSystem(mutatorRegistry), { phase: SystemPhase.GameRules });
this.world.addSystem(new JuiceSystem(juiceConfig), { phase: SystemPhase.Presentation });
```

---

## Governing ADRs

| ADR | Title | Compliance Required |
|-----|-------|---------------------|
| **ADR-001** | Determinism | All systems use `world.gameplayRandom`, stateless |
| **ADR-007** | Module Boundaries | Gameplay-kit depends ONLY on core |
| **ADR-008** | Type Safety Ratchet | Zero `any` in public API |
| **ADR-009** | Duplication Ratchet | Extract common patterns from game systems |

---

## GDD Requirements Traced

| GDD | Systems Needed | Trace IDs |
|-----|----------------|-----------|
| **Asteroids** | Combat, SpawnDirector, PowerUp, Juice | GDD-ASTEROIDS-03.1, 03.2, 03.4 |
| **Outrun** | SpawnDirector (traffic), Juice | GDD-OUTRUN-03.2, 03.3 |
| **Hit & Run** | Combat, Loot, PowerUp, SpawnDirector, AI, Mutator, Juice | GDD-HITANDRUN-03.1, 03.2, 03.3 |
| **EchoRunner** | Juice (minimal) | GDD-ECHORUNNER-03.2 |
| **Vertical Shmup** | Combat, SpawnDirector, PowerUp, AI, Juice, Combo | GDD-VSHMUP-03.1, 03.2, 03.3, 03.5 |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Over-engineering (too generic) | High | Medium | **YAGNI** — only extract when 2+ games need it |
| Game-specific logic leaking in | Medium | High | Code review gate: no game IDs in gameplay-kit |
| Determinism violation in AI | High | Critical | Behavior trees use ONLY `world.gameplayRandom` |
| Config explosion (per-game params) | Medium | Medium | Schema-validated config objects, documented defaults |
| Versioning breaking changes | Low | High | Semver, migration guides, ADR for breaking changes |

---

## Stories (to be created via `/create-stories EP-004`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-031 | CombatSystem + Health/Armor Components | 4d | Asteroids, Hit & Run, VSHMUP |
| ST-032 | LootSystem + Drop Tables | 3d | Hit & Run, VSHMUP |
| ST-033 | PowerUpSystem + Effect Registry | 3d | Asteroids, VSHMUP |
| ST-034 | SpawnDirectorSystem + Wave Config | 4d | Asteroids, VSHMUP, Hit & Run, Outrun |
| ST-035 | EnemyBlueprintRegistry | 2d | Hit & Run, VSHMUP |
| ST-036 | AISystem + Behavior Tree Nodes | 4d | Hit & Run, VSHMUP |
| ST-037 | MutatorSystem + Registry | 3d | Hit & Run (techniques) |
| ST-038 | ComboSystem (graze/streak multiplier) | 2d | VSHMUP, Hit & Run |
| ST-039 | JuiceSystem (shake, freeze, particles) | 3d | All |
| ST-040 | Gameplay Kit Integration Tests | 2d | All |

---

## Untraced Requirements

| Requirement | Source | Status |
|-------------|--------|--------|
| **Procedural wave generation** | Asteroids (infinite), VSHMUP (arrange) | ❌ SpawnDirector currently config-only |
| **Dynamic difficulty adjustment** | All (accessibility) | ❌ MutatorSystem covers modifiers, not DDA |
| **Boss pattern system** | VSHMUP, Hit & Run | ❌ AI behavior trees need boss-specific nodes |
| **Formation movement (VSHMUP)** | VSHMUP wave patterns | ❌ SpawnDirector spawns, doesn't choreograph |

---

## Definition of Done (Epic Level)

- [ ] All 10 stories `DONE`
- [ ] Each system has: unit tests, config schema, documentation
- [ ] **Asteroids** integrates Combat + SpawnDirector + PowerUp + Juice → works
- [ ] **Hit & Run** integrates Combat + Loot + AI + Mutator + Juice → works
- [ ] **Vertical Shmup** integrates Combat + SpawnDirector + PowerUp + AI + Combo + Juice → works
- [ ] No game-specific code in `@arcadekernel/gameplay-kit` (lint check)
- [ ] Determinism: all systems pass `test:determinism-scope`
- [ ] Documentation: `docs/engine-reference/arcadekernel-gameplay-kit.md` complete
- [ ] Architecture review: `/architecture-review` PASS

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 (Core ECS) | `World`, `System`, `Schedule`, `gameplayRandom`, `Component` |

| Blocks | Epic |
|--------|------|
| EP-005 (Game: Asteroids) | Needs Combat, SpawnDirector, PowerUp, Juice |
| EP-006 (Game: Hit & Run) | Needs Combat, Loot, AI, Mutator, Juice |
| EP-007 (Game: VSHMUP) | Needs Combat, SpawnDirector, PowerUp, AI, Combo, Juice |
| EP-008 (Game: Outrun) | Needs SpawnDirector (traffic), Juice |
| EP-009 (Game: EchoRunner) | Needs Juice (minimal) |

---

## Notes

> **Gameplay-programmer** owns system implementation. **AI-programmer** owns behavior trees.
>
> **Philosophy:** Gameplay-kit is a **library of systems**, not a framework. Games compose what they need. If a game needs custom behavior, it writes its own system — gameplay-kit provides the common 80%.
>
> **Configuration over code:** All systems accept config objects (validated via Zod schemas). Game-specific tuning lives in `src/games/<game>/config/*.ts`.