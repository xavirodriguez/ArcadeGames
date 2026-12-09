# Level Transition System (Platformer)

> **Status**: Designed
> **Author**: Game Designer (with systems-designer input)
> **Last Updated**: 2026-12-08
> **Implements Pillar**: Progression (MDA) — Macro-loop (progression + reason to return)
> **Game**: Platformer (`src/games/platformer/PlatformerGame.ts`)
> **System Category**: Level/World + Game Rules

---

## 1. Overview

The Level Transition System manages the flow between levels in the Platformer game. When the player reaches the goal of a level, instead of terminating the run, the system pauses the simulation, displays a "Stage Clear" overlay with run statistics, and loads the next level. On the final level, reaching the goal triggers a victory sequence and ends the run. The system reuses the existing segment-based level generation (`SegmentGenerator`), the checkpoint/respawn infrastructure, and the `RunState` resource to persist progress across levels. Level seeds are derived deterministically from the base seed and the level index, ensuring reproducible runs.

---

## 2. Player Fantasy

**Target MDA Aesthetics**: Progression, Challenge, Sensation

The player should feel a sense of **accomplishment and forward momentum** — each completed level is a milestone that rewards the player with a moment of reflection (score, time, collectibles) before launching into the next challenge. The emotional arc per level is: tension (navigating hazards) → triumph (touching the goal) → reflection (Stage Clear screen) → anticipation (next level loads). The system serves the **Progression** aesthetic of MDA and the macro-loop principle: progression + natural stopping point + reason to return.

The system also serves **Competence** (SDT): the player sees measurable growth (score, time improvement) and knows exactly how far they've progressed.

---

## 3. Detailed Rules

### 3.1 Current Behavior (Baseline)

Currently, `PlatformerGoalSystem` emits `level:completed` when the player touches the goal. `PlatformerGame` listens to this event and sets `this.gameOver = true`, terminating the run immediately. There is no level progression, no score screen, and no continuation.

### 3.2 New Behavior: Level Completion Flow

When the player touches the goal entity:

1. `PlatformerGoalSystem` emits `level:completed { level, goalEntity, playerEntity }` (unchanged).
2. `PlatformerGame` listener (guard: `if (world.isReSimulating) return`):
   - **If more levels remain** (`runState.level < LEVEL_COUNT`):
     a. Increment `runState.level`.
     b. Set `LevelTransitionState { pending: true, timer: LEVEL_TRANSITION_DELAY, nextLevel: runState.level, stats: { score, time, collectibles } }`.
     c. Set `world.setResource("IsPaused", true)`.
     d. Emit `stage:cleared { level: oldLevel, score, time, collectibles, collectiblesTotal }`.
     e. Play VFX (celebration) + SFX (`level_complete`).
   - **If this is the last level** (`runState.level >= LEVEL_COUNT`):
     a. Set `this.gameOver = true` (victory).
     b. Emit `game:over { completed: true, score, time, level: runState.level }`.
     c. Play victory VFX/SFX.
     d. Call `MetaProgressionService.incrementMiniGameMastery("platformer", Math.max(1, score))`.

### 3.3 Transition Timer and Auto-Advance

While `LevelTransitionState.pending === true`:

1. `LevelTransitionSystem` (new, `SystemPhase.GameRules`) decrements `timer` by `deltaTime`.
2. If `LEVEL_TRANSITION_AUTO_ADVANCE === true` and `timer <= 0`: trigger `advanceToNextLevel()`.
3. If `LEVEL_TRANSITION_AUTO_ADVANCE === false`: wait for player input (`LEVEL_TRANSITION_SKIP_INPUT`, default "jump") to trigger `advanceToNextLevel()`.
4. If the player presses the skip input before the timer expires: trigger `advanceToNextLevel()` immediately.

### 3.4 Advance to Next Level

`PlatformerGame.advanceToNextLevel()`:

1. Clear all entities from the world except the player (or full reset + recreate player).
2. Derive the new level seed: `levelSeed = baseSeed + runState.level * LEVEL_SEED_STRIDE`.
3. Load level data: if `customLevelData` exists, use it; otherwise use default level data for the new level index.
4. Regenerate `levelPlan` via `SegmentGenerator.generatePlan(templates, grammar, levelSeed)`.
5. `syncLevelWorldDimensions(world, levelPlan, config)`.
6. Instantiate segments via `SegmentGenerator.instantiatePlan(world, levelPlan, TILE_SIZE, tileDefinitions)`.
7. Respawn player at `PlayerStartPoint` (default `{ x: 100, y: 350 }`):
   - Reset `Transform` to start position.
   - Reset `Velocity` to zero.
   - Restore `Health.current = Health.max`.
   - Remove `Dead` component if present.
8. Reset `RunState.activeCheckpoint = null`.
9. Reset `RunState.collectedTemporalIds = []` (permanent IDs persist).
10. Reset `LevelTransitionState.pending = false`.
11. Delete `IsPaused` resource.
12. Emit `level:started { level: runState.level }`.
13. Emit `PlaySFX { name: "level_start" }`.

### 3.5 Level Data Management

The game currently uses a single `levelData` (default `level-01.json` or `locomotion-campaign.json`). For multi-level support:

- **Option A (Recommended)**: Create `level-01.json` through `level-N.json`, each with its own grammar and templates. `PlatformerGame` selects the level file based on `runState.level`.
- **Option B**: Use a single level file with multiple grammar sets, selecting the grammar array based on `runState.level`.

The `PlatformerGame` constructor accepts `config.levelData` override; for multi-level, this becomes `config.levelData[level]`.

### 3.6 LevelTransitionState Component

```typescript
interface LevelTransitionState {
  type: "LevelTransitionState";
  pending: boolean;
  timer: number;
  nextLevel: number;
  stats: {
    score: number;
    time: number;
    collectibles: number;
    collectiblesTotal: number;
  };
}
```

Stored as a world resource: `world.setResource("LevelTransitionState", state)`.

### 3.7 Integration with Existing Systems

| System | Integration |
|--------|-------------|
| `PlatformerGoalSystem` | Emits `level:completed` (unchanged). Guard `goal.reached` prevents double-trigger. |
| `DeathSystem` | During transition (`IsPaused = true`), death checks are skipped (systems already check `IsPaused`). |
| `RespawnSystem` | Not active during transition. After `advanceToNextLevel`, player is respawned manually. |
| `CheckpointSystem` | `activeCheckpoint` reset to null on level change. |
| `Camera2DSystem` | Camera follows player; after level change, camera resets to player position. |
| `SegmentGenerator` | Reused to generate new level plan from derived seed. |
| `JuiceOrchestrator` | Celebration VFX on `stage:cleared`; victory VFX on `game:over`. |

### 3.8 Victory (Final Level)

When the player completes the last level:

1. `gameOver = true`.
2. `update()` returns early (no more simulation).
3. `getGameState()` returns `isGameOver: true`.
4. The UI shows a "Victory!" screen with final score, time, and collectibles.
5. `MetaProgressionService.incrementMiniGameMastery("platformer", score)` is called.
6. The player can restart (new run) or return to menu.

---

## 4. Formulas

### 4.1 Level Seed Derivation

```
levelSeed = baseSeed + (levelIndex * LEVEL_SEED_STRIDE)
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `baseSeed` | bs | int | [1, ∞) | Seed base del run (de `PlatformerConfig.seed`) |
| `levelIndex` | li | int | [0, LEVEL_COUNT-1] | Índice del nivel (0-based) |
| `LEVEL_SEED_STRIDE` | lss | int | [1000, 100000] | Separación entre seeds de niveles consecutivos |

**Output Range:** int (determinista, sin colisiones probables)
**Example:** `baseSeed = 41873`, `levelIndex = 1`, `LEVEL_SEED_STRIDE = 9973`: `41873 + 9973 = 51846`.

### 4.2 Transition Timer

```
timer_remaining = max(0, timer_previous - deltaTime)
auto_advance = (timer_remaining <= 0) AND (LEVEL_TRANSITION_AUTO_ADVANCE === true)
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `timer_previous` | tp | float | [0, LEVEL_TRANSITION_DELAY] | Timer del frame anterior |
| `deltaTime` | dt | float | [0, 0.1] | Delta time del frame |
| `LEVEL_TRANSITION_DELAY` | ltd | float | [1, 10] | Delay antes de auto-advance |
| `LEVEL_TRANSITION_AUTO_ADVANCE` | laa | bool | — | Si true, avanza automáticamente |

**Output Range:** [0, LEVEL_TRANSITION_DELAY]
**Example:** `timer_previous = 2.5`, `deltaTime = 0.016`: `2.5 - 0.016 = 2.484`.

### 4.3 Collectibles Persistence

```
collectedPermanentIds_after = collectedPermanentIds_before ∪ newPermanentIds
collectedTemporalIds_after = [] (reset on level change)
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `collectedPermanentIds_before` | cpb | string[] | — | IDs permanentes recolectados antes del cambio |
| `newPermanentIds` | npi | string[] | — | IDs permanentes del nivel completado |
| `collectedTemporalIds_after` | cta | string[] | — | Siempre vacío después del cambio |

**Output:** `collectedPermanentIds` persiste; `collectedTemporalIds` se resetea.

### 4.4 Score Calculation (Extended)

```
score = (collectedTemporalIds.length * 10) + (collectedPermanentIds.length * 100) + bonusScore
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `collectedTemporalIds.length` | ctl | int | [0, ∞) | Fragments recolectados (temporales) |
| `collectedPermanentIds.length` | cpl | int | [0, ∞) | Coins recolectados (permanentes) |
| `bonusScore` | bs | int | [0, ∞) | Score de stomp, combos, etc. |

**Output Range:** [0, ∞)
**Example:** 3 fragments + 2 coins + 150 bonus = `3*10 + 2*100 + 150 = 480`.

---

## 5. Edge Cases

- **If the player dies during a level transition** (`IsPaused = true`): El `DeathSystem` chequea `IsPaused` y retorna early. No se procesa muerte. El jugador no puede morir durante la transición.
- **If the goal is touched multiple times** (ej: por colisión múltiple en un frame): `PlatformerGoalSystem` chequea `goal.reached` y skip si ya fue activado. Solo se emite `level:completed` una vez.
- **If the level data is missing or malformed**: `loadLevel` lanza un error. El juego muestra un mensaje de error y retorna al menú. No se corrompe el estado.
- **If the player presses skip before the celebration VFX termina**: El skip tiene prioridad; `advanceToNextLevel()` se ejecuta inmediatamente. La VFX se cancela.
- **If `LEVEL_TRANSITION_AUTO_ADVANCE = false` y el jugador no presiona skip**: El juego queda pausado indefinidamente. El overlay muestra "Presiona [botón] para continuar".
- **If the base seed es 0 o negativo**: `SegmentGenerator` usa `levelSeed || 41873` como fallback (ya implementado en `onInitializeEntities`).
- **If `runState.level` excede `LEVEL_COUNT`**: Se trata como victoria (último nivel). No se carga un nivel inexistente.
- **If la resimulación ocurre durante una transición**: El listener de `level:completed` chequea `isReSimulating` y retorna early. No se pausa ni se cambia de nivel durante resim. La transición solo ocurre en simulación real.
- **If el jugador no tiene checkpoint y muere en el nuevo nivel**: Respawn en `PlayerStartPoint` (default). El `RespawnSystem` usa `playerStart` resource.
- **If el nuevo nivel no tiene goal**: `LevelTransitionSystem` no auto-advance (no hay `level:completed`). El jugador queda atascado. Validación en `loadLevel` previene esto.

---

## 6. Dependencies

### 6.1 Upstream (sistemas que este sistema necesita)

| Sistema | Interfaz | Naturaleza |
|---------|----------|-----------|
| `PlatformerGoalSystem` | Emite `level:completed` event | Hard |
| `SegmentGenerator` | `generatePlan()` e `instantiatePlan()` | Hard |
| `PlatformerArcadeGame` | `setupCommonArcadeResources()`, `RunState` | Hard |
| `MetaProgressionService` | `incrementMiniGameMastery()` | Soft (solo en victoria) |
| `JuiceOrchestrator` | VFX de celebración y victoria | Soft |

### 6.2 Downstream (sistemas que dependen de este)

| Sistema | Interfaz | Naturaleza |
|---------|----------|-----------|
| `PlatformerGame` | `advanceToNextLevel()`, `loadLevel()` | Hard |
| `LevelTransitionSystem` | Lee `LevelTransitionState.pending` y `timer` | Hard |
| UI | Lee `LevelTransitionState` para overlay | Soft |
| `OnboardingSystem` | Recibe `onboarding:completed` → carga nivel 1 | Soft |

### 6.3 Data Flow

```
PlatformerGoalSystem → emits level:completed
PlatformerGame listener → sets LevelTransitionState.pending = true
LevelTransitionSystem → decrements timer → calls advanceToNextLevel()
advanceToNextLevel() → clears entities → generates new level → respawns player
PlatformerGame → emits level:started
UI → reads LevelTransitionState → shows overlay
```

---

## 7. Tuning Knobs

| Knob | Default | Range | Category | Rationale |
|------|---------|-------|----------|-----------|
| `LEVEL_COUNT` | (niveles disponibles) | [1, 10] | gate | Número de niveles en el run. |
| `LEVEL_TRANSITION_DELAY` | 2.5s | [1, 10] | gate | Delay antes de auto-advance. |
| `LEVEL_TRANSITION_AUTO_ADVANCE` | true | bool | gate | Si true, avanza automáticamente. |
| `LEVEL_SEED_STRIDE` | 9973 | [1000, 100000] | curve | Separación entre seeds de niveles. |
| `LEVEL_TRANSITION_SKIP_INPUT` | "jump" | string | feel | Input que permite skip. |
| `LEVEL_CELEBRATION_VFX` | true | bool | feel | Activa VFX de celebración. |
| `LEVEL_VICTORY_FANFARE` | true | bool | feel | Activa fanfare de victoria. |

Todos los tuning knobs viven en `assets/data/` (config externalizada), nunca hardcoded.

---

## 8. Acceptance Criteria

### Funcionales
- **GIVEN** el jugador toca el goal del nivel 1 (con más niveles restantes), **WHEN** se procesa la colisión, **THEN** se emite `level:completed` y `LevelTransitionState.pending = true`.
- **GIVEN** `LevelTransitionState.pending = true`, **WHEN** el timer llega a 0 con auto-advance activo, **THEN** se ejecuta `advanceToNextLevel()` y se carga el nivel 2.
- **GIVEN** `advanceToNextLevel()` se ejecuta, **WHEN** el nuevo nivel se carga, **THEN** el jugador aparece en `PlayerStartPoint`, las vidas se restauran, y `collectedTemporalIds` se resetea.
- **GIVEN** `collectedPermanentIds` tiene IDs del nivel anterior, **WHEN** se cambia de nivel, **THEN** los IDs permanentes persisten.
- **GIVEN** el jugador toca el goal del último nivel, **WHEN** se procesa la colisión, **THEN** `gameOver = true` y se emite `game:over { completed: true }`.
- **GIVEN** la resimulación está activa, **WHEN** se toca el goal, **THEN** la transición se ignora (no se pausa ni se cambia de nivel).
- **GIVEN** el jugador presiona skip durante la transición, **WHEN** el input se procesa, **THEN** `advanceToNextLevel()` se ejecuta inmediatamente.

### Experienciales (playtest)
- El jugador siente satisfacción al completar un nivel (overlay de "Stage Clear" con score y tiempo).
- La transición entre niveles es fluida (sin loading screen visible, < 0.5s).
- El jugador puede saltar la pantalla de resultados si lo desea.
- La victoria final se siente como un logro (fanfare + pantalla de victory).

### Rendimiento
- `advanceToNextLevel()` completa en < 16ms (un frame).
- `LevelTransitionSystem` no añade más de 0.05ms de frame time.
- La carga de nivel no causa frame drops (usar command buffer para spawn de entidades).

---

## 9. Visual/Audio Requirements

### Visual
- **Stage Clear overlay**: Panel semitransparente centrado con score, tiempo, coleccionables (X/Y), y botón "Continuar" (si auto-advance desactivado).
- **Celebration VFX**: Confetti + flash de pantalla (reutilizar VFX de onboarding).
- **Victory screen**: Pantalla completa con "VICTORY!", score final, tiempo total, y botones "Reintentar" / "Menú".
- **Level transition**: Fade out/in suave (0.3s) entre niveles.

### Audio
- **Level complete**: SFX `level_complete` (acorde ascendente, 4 notas).
- **Level start**: SFX `level_start` (nota única, tono neutro).
- **Victory**: SFX `victory_fanfare` (fanfare corta, 2s).
- **All SFX respetan `isReSimulating` guard**.

---

## 10. UI Requirements

- **Stage Clear overlay**: Score, tiempo, coleccionables, botón "Continuar" (si manual), timer visual (si auto-advance).
- **Victory screen**: Score final, tiempo total, coleccionables totales, botones "Reintentar" / "Menú".
- **Progress indicator**: "Nivel X de Y" en la esquina superior.
- **Skip hint**: "Presiona [botón] para continuar" (si auto-advance desactivado).

---

## 11. Open Questions

| # | Pregunta | Owner | Target Resolution |
|---|----------|-------|-------------------|
| 1 | ¿Los niveles deben ser secuenciales (1→2→3) o el jugador puede elegir el orden? | Game Designer | Antes de implementación |
| 2 | ¿El score se acumula entre niveles o se resetea por nivel? | Game Designer | Antes de implementación |
| 3 | ¿Los coleccionables permanentes deben persistir entre runs o solo entre niveles? | Game Designer | Antes de implementación |
| 4 | ¿El sistema de transición debe ser reutilizable para otros juegos (Echo Runner)? | Systems Designer | Antes de implementación |
| 5 | ¿Debe haber un sistema de "estrellas" (1-3 estrellas por nivel según performance)? | Game Designer | Antes de implementación |

---

## 12. Implementation Plan

| Fase | Tarea | Esfuerzo | Dependencias |
|------|-------|----------|-------------|
| 1 | Añadir `level: number` a `RunState` | Bajo | Core |
| 2 | Crear `LevelTransitionState` interface + resource | Bajo | Core |
| 3 | Refactor `onInitializeEntities` → extraer `loadLevel(index)` | Medio | Gameplay Programmer |
| 4 | Implementar listener de `level:completed` en `PlatformerGame` | Medio | Gameplay Programmer |
| 5 | Implementar `LevelTransitionSystem` | Bajo | Gameplay Programmer |
| 6 | Implementar `advanceToNextLevel()` | Medio | Gameplay Programmer |
| 7 | Crear niveles adicionales (`level-02.json`, etc.) | Alto (diseño) | Level Designer |
| 8 | Añadir VFX/SFX de celebración y victoria | Bajo | Technical Artist + Sound Designer |
| 9 | Implementar UI (Stage Clear overlay, Victory screen) | Medio | UI Programmer + UX Designer |
| 10 | Integrar con `MetaProgressionService` | Bajo | Gameplay Programmer |
| 11 | Tests de determinismo para transición de niveles | Medio | QA Tester |

---

## 13. Metrics (Analytics)

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Level completion rate | > 80% por nivel | Jugadores que completan nivel N / que inician nivel N |
| Average time per level | < 3 min (mediana) | Tiempo desde `level:started` hasta `level:completed` |
| Skip rate (Stage Clear) | < 30% | Jugadores que skipean el overlay |
| Victory rate | > 50% | Jugadores que completan todos los niveles |
| Drop-off level | Ningún nivel con > 20% de abandono | Nivel con más abandonos |

---

📌 **Asset Spec** — Visual/Audio requirements are defined. After the art bible is approved, run `/asset-spec system:level-transition` to produce per-asset visual descriptions, dimensions, and generation prompts from this section.

**📌 UX Flag — Level Transition System**: This system has UI requirements (Stage Clear overlay, Victory screen, progress indicator). In Phase 4 (Pre-Production), run `/ux-design` to create a UX spec for each screen before writing epics.
