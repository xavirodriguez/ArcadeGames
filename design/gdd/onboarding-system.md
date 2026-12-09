# Onboarding System (Platformer)

> **Status**: Designed
> **Author**: Game Designer (with systems-designer input)
> **Last Updated**: 2026-12-08
> **Implements Pillar**: Competence (SDT) — Scaffolded Challenge (Flow)
> **Game**: Platformer (`src/games/platformer/PlatformerGame.ts`)
> **System Category**: Level/World + UI (onboarding flow)

---

## 1. Overview

The Onboarding System teaches new players the core platformer mechanics (movement, jumping, wall jump, dash, stomp, checkpoints, collectibles, enemies) through a dedicated, linearly-structured onboarding level composed of isolated teaching segments. Each segment introduces exactly one mechanic in a safe environment, validates mastery through a simple challenge, and provides contextual hints only when the player is stuck. The system uses the existing segment-based level generation infrastructure, the checkpoint/respawn systems, and the input-gating mechanism to progressively disclose mechanics. No text-heavy tutorials are used; teaching relies on affordances, physical constraints, and immediate feedback.

---

## 2. Player Fantasy

**Target MDA Aesthetics**: Challenge, Discovery, Sensation

The player should feel a sense of **growing mastery** — each segment delivers a small "aha!" moment where a new capability clicks into place. The onboarding should feel like the first level of a game the player already knows how to play, not a separate tutorial mode. The emotional arc is: curiosity ("what can I do?") → experimentation ("let me try this") → competence ("I did it!") → confidence ("I'm ready for the real game").

The system serves the **Competence** pillar of SDT: the player must know *why* they succeeded or failed, with readable feedback within 0.5 seconds. It also serves **Autonomy** by keeping the player in control (no forced sequences, no pausing for text).

---

## 3. Detailed Rules

### 3.1 Onboarding Level Structure

The onboarding is a dedicated level (`level-onboarding.json`) with 10 linear segments, each teaching one mechanic:

| # | Segment ID | Mechanic Taught | Input Gate | Mastery Gate |
|---|-----------|-----------------|------------|-------------|
| 1 | `first_steps` | Horizontal movement | moveLeft, moveRight, jump | Reach end of segment |
| 2 | `the_gap` | Jump (basic) | moveLeft, moveRight, jump | Cross a 3-tile gap |
| 3 | `coyote_practice` | Jump buffer + coyote time | moveLeft, moveRight, jump | Cross a 4-tile gap with timing |
| 4 | `the_wall` | Wall jump | moveLeft, moveRight, jump | Climb a 3-tile wall |
| 5 | `the_dash` | Dash | moveLeft, moveRight, jump, dash | Cross a 5-tile gap using dash |
| 6 | `stomp_practice` | Stomp | moveLeft, moveRight, jump | Defeat 1 sentinel by stomping |
| 7 | `checkpoint` | Checkpoints | moveLeft, moveRight, jump | Activate checkpoint, fall, respawn at checkpoint |
| 8 | `collectibles` | Fragments vs coins | moveLeft, moveRight, jump | Collect 1 fragment + 1 coin |
| 9 | `enemies` | Enemy avoidance + stomp | moveLeft, moveRight, jump, dash | Defeat 1 hopper + 1 charger |
| 10 | `goal` | Level completion | moveLeft, moveRight, jump, dash | Touch the goal |

### 3.2 Segment Transition Rules

1. When the player reaches the exit of a segment, the `OnboardingSegmentSystem` detects the transition (player X > segment exit X).
2. The system marks the current mechanic as "learned" in `OnboardingState.mechanicsLearned`.
3. A celebration VFX/SFX plays (duration: `ONBOARDING_CELEBRATION_DURATION`).
4. The player continues seamlessly into the next segment (no loading screen, no pause).
5. A checkpoint is automatically activated at the start of each new segment.

### 3.3 Input Gating

The `PlatformerInputSystem` checks `OnboardingState.currentSegment` and only processes inputs listed in `SEGMENT_INPUT_GATES[currentSegment]`. Unlearned mechanics' inputs are ignored (not queued, not buffered).

```
SEGMENT_INPUT_GATES = {
  first_steps:      ["moveLeft", "moveRight", "jump"],
  the_gap:          ["moveLeft", "moveRight", "jump"],
  coyote_practice:  ["moveLeft", "moveRight", "jump"],
  the_wall:         ["moveLeft", "moveRight", "jump"],
  the_dash:         ["moveLeft", "moveRight", "jump", "dash"],
  stomp_practice:   ["moveLeft", "moveRight", "jump"],
  checkpoint:       ["moveLeft", "moveRight", "jump"],
  collectibles:     ["moveLeft", "moveRight", "jump"],
  enemies:          ["moveLeft", "moveRight", "jump", "dash"],
  goal:             ["moveLeft", "moveRight", "jump", "dash"],
}
```

### 3.4 Vidas y Respawn durante Onboarding

1. Durante el onboarding, el jugador tiene vidas infinitas (`ONBOARDING_LIVES_INFINITE = true`).
2. Al morir (daño o caída), el `DeathSystem` marca al jugador como `Dead` y el `RespawnSystem` respawnea en el **inicio del segmento actual** (no en el checkpoint anterior).
3. No se decrementa `RunState.lives` ni se incrementa `RunState.deaths` durante el onboarding.
4. El `RespawnSystem` detecta onboarding mode via `world.getResource("OnboardingMode") === true` y usa `OnboardingState.currentSegment` para determinar el respawn point.

### 3.5 Sistema de Hints Contextuales

El `OnboardingHintSystem` evalúa condiciones cada frame y spawnea hint entities cuando se cumplen:

**Condiciones de activación:**
1. **Stuck detection**: El jugador no ha avanzado más de 5px en X en los últimos `ONBOARDING_HINT_DELAY` segundos.
2. **Failure trigger**: El jugador ha fallado (daño o caída) `ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT` veces en el segmento actual.
3. **First encounter**: Al entrar a un segmento con mecánica nueva, mostrar hint una vez (si no se ha mostrado antes).

**Reglas de desactivación:**
1. El hint se oculta cuando el jugador ejecuta la acción requerida correctamente.
2. Cooldown de `ONBOARDING_HINT_COOLDOWN` segundos entre hints del mismo tipo.
3. Máximo `ONBOARDING_HINT_MAX_SHOWS` veces por hint; después se desactiva permanentemente.

**Tipos de hints:**
| Tipo | Visual | Cuándo usar |
|------|--------|-------------|
| `key_pulse` | Ícono de tecla/botón pulsando | "Presiona este botón" |
| `ghost_trail` | Silueta del jugador mostrando trayectoria ideal | "Salta aquí" |
| `arrow` | Flecha apuntando a un objetivo | "Ve hacia allá" |
| `timing` | Barra de timing con zona verde | "Salta en este momento" |

### 3.6 Onboarding State Component

```typescript
interface OnboardingState {
  type: "OnboardingState";
  currentSegment: string;
  mechanicsLearned: string[];
  hintsShown: Record<string, number>;
  stuckTimer: number;
  lastProgressX: number;
  segmentStartTime: number;
  segmentAttempts: number;
  onboardingComplete: boolean;
}
```

### 3.7 Segment Completion and Mastery

1. Al completar un segmento (llegar al exit), el `OnboardingSegmentSystem`:
   - Añade la mecánica a `mechanicsLearned`.
   - Emite `onboarding:mechanic_learned { mechanic, segment }`.
   - Spawnea VFX de celebración (confetti + sonido).
   - Incrementa `segmentAttempts` a 0 para el siguiente segmento.
2. Al completar el segmento 10 (`goal`), el sistema:
   - Marca `onboardingComplete = true`.
   - Emite `onboarding:completed`.
   - Transiciona al nivel 1 (via sistema de transición de niveles).

### 3.8 Skip Onboarding

1. El jugador puede saltar el onboarding desde el menú principal ("Skip Tutorial").
2. Al saltar, se marca `onboardingComplete = true` y se carga el nivel 1 directamente.
3. Todas las mecánicas se desbloquean inmediatamente (input gating desactivado).
4. El skip se registra en `MetaProgressionService` para no mostrar el onboarding en futuras partidas (a menos que se reinicie el progreso).

---

## 4. Formulas

### 4.1 Stuck Detection

```
stuck = (currentX - lastProgressX) < STUCK_THRESHOLD_PX
        AND (currentTime - segmentStartTime) > ONBOARDING_HINT_DELAY
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `currentX` | cx | float | [0, ∞) | Posición X actual del jugador |
| `lastProgressX` | lpx | float | [0, ∞) | Posición X del jugador hace ONBOARDING_HINT_DELAY segundos |
| `STUCK_THRESHOLD_PX` | stp | int | [1, 20] | Píxeles mínimos de avance para no considerarse "atascado" |
| `currentTime` | ct | float | [0, ∞) | Tiempo actual de la simulación |
| `segmentStartTime` | sst | float | [0, ∞) | Tiempo en que se entró al segmento actual |
| `ONBOARDING_HINT_DELAY` | ohd | float | [1, 10] | Segundos de stuck antes de mostrar hint |

**Output Range:** boolean (true = atascado)
**Example:** Si el jugador está en X=100 y hace 3s estaba en X=98, con `STUCK_THRESHOLD_PX=5` y `ONBOARDING_HINT_DELAY=3`: `100 - 98 = 2 < 5` → atascado = true.

### 4.2 Hint Cooldown

```
canShowHint = (currentTime - lastShownTime[hintId]) >= ONBOARDING_HINT_COOLDOWN
              AND hintsShown[hintId] < ONBOARDING_HINT_MAX_SHOWS
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `currentTime` | ct | float | [0, ∞) | Tiempo actual |
| `lastShownTime[hintId]` | lst | float | [0, ∞) | Última vez que se mostró este hint |
| `ONBOARDING_HINT_COOLDOWN` | ohc | float | [1, 15] | Segundos de cooldown entre hints |
| `hintsShown[hintId]` | hs | int | [0, ∞) | Veces que se ha mostrado este hint |
| `ONBOARDING_HINT_MAX_SHOWS` | ohms | int | [1, 10] | Máximo de veces que se muestra un hint |

**Output Range:** boolean
**Example:** Si `ONBOARDING_HINT_COOLDOWN=5`, `lastShownTime=10`, `currentTime=14`: `14-10=4 < 5` → no se puede mostrar.

### 4.3 Segment Progress

```
segmentProgress = (playerX - segmentStartX) / (segmentExitX - segmentStartX)
```

**Variables:**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| `playerX` | px | float | [0, ∞) | Posición X del jugador |
| `segmentStartX` | ssx | float | [0, ∞) | X de inicio del segmento |
| `segmentExitX` | sex | float | [0, ∞) | X de salida del segmento |

**Output Range:** [0.0, 1.0] (clamped)
**Example:** Segmento de X=0 a X=20, jugador en X=10: `10/20 = 0.5` → 50% completado.

---

## 5. Edge Cases

- **If the player skips the onboarding mid-segment**: Mark `onboardingComplete = true`, deshabilitar input gating, cargar nivel 1. No penalización.
- **If the player dies during a hint display**: El hint se oculta al morir; se re-evalúa al respawnear.
- **If the player completes a segment without triggering the mastery gate** (ej: usa un glitch para saltar el segmento): El `OnboardingSegmentSystem` detecta la entrada al siguiente segmento por posición, no por mastery. El segmento se marca como completado de todos modos (el mastery gate es una validación suave, no un bloqueo duro).
- **If `ONBOARDING_HINT_MAX_SHOWS` se alcanza para todos los hints de un segmento**: El jugador debe completar el segmento sin ayuda. Si está atascado, no hay más hints (diseño intencional: evita dependencia).
- **If el jugador pausa durante el onboarding**: `IsPaused = true` congela la simulación. Los timers de hint se pausan también (no acumulan tiempo).
- **If el onboarding se juega en resimulación (rollback)**: Los hints no se spawnean en resim (`if (world.isReSimulating) return` en `OnboardingHintSystem`). La lógica de segmentos y mastery se ejecuta normalmente (determinista).
- **If el jugador no tiene touch controls (teclado/gamepad)**: Los hints se adaptan al input method detectado (ícono de tecla vs. botón táctil).
- **If el jugador tiene `ONBOARDING_ENABLED = false` en config**: El onboarding se salta automáticamente; se carga nivel 1 con todas las mecánicas desbloqueadas.

---

## 6. Dependencies

### 6.1 Upstream (sistemas que este sistema necesita)

| Sistema | Interfaz | Naturaleza |
|---------|----------|-----------|
| `PlatformerInputSystem` | Lee `OnboardingState.currentSegment` para gating de inputs | Hard |
| `DeathSystem` | Chequea `OnboardingMode` para no decrementar vidas | Soft |
| `RespawnSystem` | Lee `OnboardingState.currentSegment` para respawn point | Hard |
| `CheckpointSystem` | Activa checkpoint automáticamente al cambiar de segmento | Soft |
| `JuiceOrchestrator` | Spawnea VFX de celebración y hints | Soft |
| `AnimationSystem` | Animación de celebración del jugador | Soft |
| `SegmentGenerator` | Genera el nivel de onboarding desde `level-onboarding.json` | Hard |
| `MetaProgressionService` | Registra skip/completion del onboarding | Soft |

### 6.2 Downstream (sistemas que dependen de este)

| Sistema | Interfaz | Naturaleza |
|---------|----------|-----------|
| `PlatformerGame` | Lee `OnboardingState.onboardingComplete` para transicionar a nivel 1 | Hard |
| `PlatformerTransitionSystem` | Recibe `onboarding:completed` event para cargar nivel 1 | Hard |
| HUD | Lee `OnboardingState.currentSegment` para mostrar progreso | Soft |

### 6.3 Data Flow

```
OnboardingSegmentSystem → OnboardingState (currentSegment, mechanicsLearned)
OnboardingSegmentSystem → EventBus (onboarding:segment_entered, onboarding:mechanic_learned)
OnboardingHintSystem → reads OnboardingState → spawns hint entities
PlatformerInputSystem → reads OnboardingState.currentSegment → gates inputs
DeathSystem → reads OnboardingMode → skips life decrement
RespawnSystem → reads OnboardingState.currentSegment → respawn at segment start
PlatformerGame → reads OnboardingState.onboardingComplete → triggers level transition
```

---

## 7. Tuning Knobs

| Knob | Default | Range | Category | Rationale |
|------|---------|-------|----------|-----------|
| `ONBOARDING_ENABLED` | true | bool | gate | Activa/desactiva el onboarding completo. |
| `ONBOARDING_HINT_DELAY` | 3.0s | [1, 10] | feel | Tiempo de stuck antes de mostrar hint. |
| `ONBOARDING_HINT_COOLDOWN` | 5.0s | [1, 15] | feel | Cooldown entre hints del mismo tipo. |
| `ONBOARDING_HINT_MAX_SHOWS` | 3 | [1, 10] | gate | Máximo de veces que se muestra un hint. |
| `ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT` | 2 | [1, 5] | feel | Intentos fallidos antes de mostrar hint. |
| `ONBOARDING_LIVES_INFINITE` | true | bool | gate | Vidas infinitas durante onboarding. |
| `ONBOARDING_SKIP_ALLOWED` | true | bool | gate | Permite saltar el onboarding. |
| `ONBOARDING_CELEBRATION_DURATION` | 1.5s | [0.5, 3] | feel | Duración de la celebración al completar segmento. |
| `STUCK_THRESHOLD_PX` | 5 | [1, 20] | feel | Píxeles mínimos de avance para no considerarse "atascado". |
| `ONBOARDING_SEGMENT_COUNT` | 10 | [5, 15] | gate | Número de segmentos del onboarding. |

Todos los tuning knobs viven en `assets/data/` (config externalizada), nunca hardcoded.

---

## 8. Acceptance Criteria

### Funcionales
- **GIVEN** un jugador nuevo inicia el juego, **WHEN** el onboarding está habilitado, **THEN** se carga `level-onboarding.json` con 10 segmentos.
- **GIVEN** el jugador está en el segmento `first_steps`, **WHEN** intenta usar dash, **THEN** el input se ignora (no se procesa).
- **GIVEN** el jugador no avanza en 3s en un segmento, **WHEN** el stuck timer se cumple, **THEN** aparece un hint visual cerca del jugador.
- **GIVEN** el jugador ejecuta la acción requerida, **WHEN** el hint está visible, **THEN** el hint desaparece.
- **GIVEN** el jugador muere durante el onboarding, **WHEN** el respawn ocurre, **THEN** el jugador aparece en el inicio del segmento actual sin perder vidas.
- **GIVEN** el jugador completa el segmento 10, **WHEN** toca el goal, **THEN** se emite `onboarding:completed` y se carga el nivel 1.
- **GIVEN** el jugador selecciona "Skip Tutorial", **WHEN** se inicia el juego, **THEN** se carga nivel 1 con todas las mecánicas desbloqueadas.

### Experienciales (playtest)
- Un jugador nuevo puede completar el onboarding en < 5 minutos.
- El jugador no se siente "atrapado" o confundido en ningún segmento.
- El jugador puede identificar qué mecánica aprendió en cada segmento.
- El jugador siente satisfacción al completar cada segmento (celebración visible).
- El onboarding no se siente como "tarea obligatoria" (ritmo natural).
- Hints aparecen solo cuando el jugador está atascado, no antes.

### Rendimiento
- El `OnboardingHintSystem` no añade más de 0.1ms de frame time.
- El `OnboardingSegmentSystem` no añade más de 0.05ms de frame time.
- No se crean entidades hint innecesarias (máximo 1 hint activo a la vez).

---

## 9. Visual/Audio Requirements

### Visual
- **Hints**: Íconos de tecla/botón con animación de pulso (escala 1.0 → 1.15 → 1.0, 1s loop). Color: blanco con outline negro (legible sobre cualquier fondo).
- **Celebración de segmento**: Confetti (partículas verdes/doradas) + flash de pantalla sutil (0.1s). Duración: `ONBOARDING_CELEBRATION_DURATION`.
- **Segment transition**: Fade suave (0.2s) entre segmentos, sin loading screen.
- **Ghost trail hint**: Silueta semitransparente del jugador (alpha 0.3) mostrando la trayectoria ideal, con flechas indicando dirección.

### Audio
- **Hint appear**: Sonido suave de "pop" (no intrusivo).
- **Segment complete**: Sonido de "success" (acorde ascendente, 3 notas).
- **Onboarding complete**: Fanfare corta (2s).
- **All SFX respetan `isReSimulating` guard** (no se reproducen en resimulación).

---

## 10. UI Requirements

- **Progress indicator**: Barra de progreso en la parte superior de la pantalla mostrando "Segmento X de 10" con el nombre de la mecánica actual.
- **Hint overlay**: Non-modal, posicionado cerca del jugador o del obstáculo relevante. No bloquea el gameplay.
- **Skip button**: Botón "Saltar tutorial" en la esquina superior derecha, siempre visible durante el onboarding. Requiere confirmación ("¿Seguro? Saltarás el tutorial").
- **Controls reminder**: Mini-panel en la esquina inferior que muestra solo los inputs activos en el segmento actual (ej: "← → Mover | ↑ Saltar").

---

## 11. Open Questions

| # | Pregunta | Owner | Target Resolution |
|---|----------|-------|-------------------|
| 1 | ¿El onboarding debe ser obligatorio la primera vez o siempre opcional? | Game Designer | Antes de implementación |
| 2 | ¿Los hints deben ser desactivables por el jugador o siempre activos? | UX Designer | Antes de implementación |
| 3 | ¿El onboarding debe incluir una narrativa mínima (ej: "Despierta en un mundo desconocido")? | Narrative Director | Antes de implementación |
| 4 | ¿El sistema de onboarding debe ser reutilizable para otros juegos del monorepo (Echo Runner, etc.)? | Systems Designer | Antes de implementación |
| 5 | ¿Los segmentos de onboarding deben ser aleatorios o fijos? | Level Designer | Antes de implementación |

---

## 12. Implementation Plan

| Fase | Tarea | Esfuerzo | Dependencias |
|------|-------|----------|-------------|
| 1 | Crear `level-onboarding.json` con 10 segmentos diseñados | Medio (diseño) | Level Designer |
| 2 | Implementar `OnboardingState` component | Bajo | Core Programmer |
| 3 | Implementar `OnboardingSegmentSystem` | Medio | Gameplay Programmer |
| 4 | Implementar input gating en `PlatformerInputSystem` | Bajo | Gameplay Programmer |
| 5 | Implementar `OnboardingHintSystem` con 4 tipos de hints | Medio | Gameplay Programmer + Technical Artist |
| 6 | Modificar `DeathSystem` y `RespawnSystem` para onboarding mode | Bajo | Gameplay Programmer |
| 7 | Añadir VFX/SFX de celebración y hints | Bajo | Technical Artist + Sound Designer |
| 8 | Implementar UI (progress bar, skip button, controls reminder) | Medio | UI Programmer + UX Designer |
| 9 | Integrar con sistema de transición de niveles | Bajo | Gameplay Programmer |
| 10 | Playtest con 3-5 jugadores nuevos, iterar | Medio | QA Lead |
| 11 | Tests unitarios para `OnboardingHintSystem` y `OnboardingSegmentSystem` | Bajo | QA Tester |

---

## 13. Metrics (Analytics)

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Completion rate | > 90% | Jugadores que completan / total que inician |
| Time to complete | < 5 min (mediana) | Tiempo desde inicio hasta goal |
| Hint usage | < 3 hints por jugador (mediana) | Hints mostrados por jugador |
| Segment retry rate | < 2 intentos por segmento (mediana) | Intentos por segmento |
| Drop-off point | Ningún segmento con > 10% de abandono | Segmento con más abandonos |
| Skip rate | < 20% | Jugadores que saltan el onboarding |

---

📌 **Asset Spec** — Visual/Audio requirements are defined. After the art bible is approved, run `/asset-spec system:onboarding` to produce per-asset visual descriptions, dimensions, and generation prompts from this section.

**📌 UX Flag — Onboarding System**: This system has UI requirements (progress bar, skip button, controls reminder, hint overlay). In Phase 4 (Pre-Production), run `/ux-design` to create a UX spec for each screen/HUD element before writing epics. Stories that reference UI should cite `design/ux/[screen].md`, not the GDD directly.
