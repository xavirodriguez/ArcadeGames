# Game Design Document: Platformer

> **Game ID:** `platformer`
> **Version:** 1.0.0 (DRAFT)
> **Status:** DRAFT — pendiente de revisión y aprobación del PO
> **Last Updated:** 2026-12-12
> **Owner:** game-designer
> **Approved By:** —
> **Supersedes:** —
> **Notas:** Documento alineado con la implementación real en `src/games/platformer`
> y `src/app/platformer/index.tsx` (verificado contra el código, no contra
> afirmaciones previas). Alcance v1 según cabecera del PO: onboarding
> (10 segmentos) + campaign (4 niveles). Sin aprobación expresa del PO este
> documento no debe marcarse como aprobado.

---

## 1. Game Overview

### 1.1 Core Concept

**Plataformas 2D con onboarding progresivo** — El jugador controla un personaje
que se desplaza por niveles generados por segmentos (templates + grammar),
aprendiendo mecánicas de movimiento (movimiento, salto, coyote time, wall jump,
dash, stomp, checkpoints, coleccionables, enemigos y meta) a través del nivel
`onboarding`. Cada segmento introduce una mecánica antes de combinarlas en los
niveles de campaign.

**Modalidad de lanzamiento (v1):** Onboarding (10 segmentos) + Campaign
(4 niveles secuenciales). El modo locomotion y los niveles individuales
(level-01 a level-04) existen en el código pero quedan **fuera de alcance**
para v1 (decisión de alcance del PO, §1.5). No se requiere infraestructura de
red (Colyseus) para iniciar o jugar: el manifest declara `usesNetwork: false`
por defecto (`src/manifests/all-manifests.ts:29`) y esta pantalla no registra
ningún cliente de red.

**Loop principal:** Mover → Saltar → Evitar obstáculos → Alcanzar meta →
Siguiente nivel.

### 1.2 Genre & Pillars

| Pillar | Descripción (verificado en código) |
|--------|-------------|
| **Campaña + Onboarding** | Experiencia principal de v1: onboarding de 10 segmentos seguido de una campaign de 4 niveles (`LevelCatalog.ts:76-84`). |
| **Onboarding por segmentos** | Cada segmento tiene bounds espaciales, gates de input y un objetivo; los hints se muestran al atascarse (`OnboardingSegmentSystem`, `OnboardingHintSystem`). |
| **Accesibilidad** | Alto contraste y reduced motion desde `GameThemeContext` + preferencia del sistema; anuncios para lector de pantalla (Web) y `announceForAccessibility`; etiquetas de accesibilidad en botones touch (`src/app/platformer/index.tsx:74-86,482-484,1099-1158`). |
| **Determinismo** | La generación de niveles usa semilla: `baseSeed = getSeed() \|\| 41873` y `levelSeed = baseSeed + index * 9973` (`PlatformerGame.ts:520-522`). |
| **Juice y feedback** | Eventos de juice (`player:dash`, `player:slide`, `platform:reversed`, `pixelfx_pickup`) vía `JuiceOrchestrator`; hit-stop registrado con `registerSharedJuiceSystems` (`PlatformerGame.ts:192,248-261,442`). |
| **Temas visuales** | 2 temas seleccionables (`classic`, `sumi-e`) en `mods/registry.ts`; por defecto `classic`. |

### 1.3 Target Platforms

- **Primary:** Mobile (iOS/Android) — touch controls (drag zone + action buttons)
- **Secondary:** Web (Expo Web) — teclado
- **Tertiary:** Desktop native — teclado y touch
- **Multiplayer:** No (v1). Sin infraestructura de red.
- **Identidad de release:** `com.ensable.platformer` / scheme `tinyaster-platformer`
  (`production/release/release-targets.json`, target `platformer`). Las tres
  plataformas figuran como `NOT VERIFIED` en ese manifest.

### 1.4 Session Length

Sin evidencia en el código: las duraciones objetivo son una decisión pendiente
de aprobación del PO (§11). No se afirma ninguna duración en este documento.

### 1.5 Alcance de producto v1 (IN SCOPE / OUT OF SCOPE)

Decisión registrada en la cabecera del PO (2026-12-11): onboarding + campaign.

| Categoría | IN SCOPE (v1) | OUT OF SCOPE (v1) |
|-----------|---------------|-------------------|
| **Modalidad** | Onboarding (10 segmentos) + Campaign (4 niveles secuenciales) | Modo locomotion (campaña dedicada) |
| **Niveles** | Onboarding (1 nivel, 10 segmentos), Campaign (4 niveles), `classic` (alias de level-01) | Niveles individuales seleccionables (level-01 a level-04) |
| **Controles** | Teclado, touch | Gamepad como control de gameplay (ver §2.2) |
| **Multiplayer** | No. Sin infraestructura de red. | — |
| **Pausa / Reanudación** | Requisito de release (implementación en §8.1; verificación en runtime pendiente) | — |
| **Temas** | 2 temas (classic, sumi-e) | — |

**Discrepancia código ↔ alcance (pendiente del PO, §11):** la pantalla actual
expone selectores para `level-02`, `level-03`, `level-04` y `locomotion`
(`src/app/platformer/index.tsx:843-887`), es decir, modos declarados fuera de
alcance v1 siguen siendo alcanzables desde la UI de desarrollo. Este GDD
documenta el alcance v1; ocultar o no esos selectores en el build de release
es una decisión del PO.

**Rationale:** El onboarding y la campaña son la experiencia core. Los modos
experimentales (locomotion, niveles individuales) no han sido playtested.
Incluirlos en el release diluiría el alcance y la QA. Los sistemas existentes
se mantienen sin ampliar y no se eliminan.

### 1.6 Estado real de implementación

- **Código:** `src/games/platformer` — 9 archivos de test en `__tests__/`.
- **Onboarding:** 10 segmentos reales (`first_steps`, `the_gap`,
  `coyote_practice`, `the_wall`, `the_dash`, `stomp_practice`, `checkpoint`,
  `collectibles`, `enemies`, `goal`) en `level-onboarding.json` +
  `ONBOARDING_SEGMENT_METADATA` (`OnboardingSegmentSystem.ts:48`).
  `ONBOARDING_SEGMENT_COUNT` por defecto: 10 (`assets/data/platformer-onboarding.json`).
- **Campaign:** 4 niveles (`PLATFORMER_CAMPAIGN_LEVELS`, `LevelCatalog.ts:37-42`).
- **Locomotion:** implementado (`locomotion-campaign.json`, perfil momentum en
  el spawn del jugador, `PlatformerGame.ts:358-385`) pero **fuera de alcance v1**.
- **Temas:** 2 (`classic`, `sumi-e`) en `mods/registry.ts`.
- **Multiplayer:** no implementado.

---

## 2. Player Experience

### 2.1 Core Loop

```
┌─── ONBOARDING (por segmento) ──────────────────────────────────────┐
│  SEGMENTO N → MECÁNICA INTRODUCIDA → HINT VISUAL + AUDIO          │
│      ↑                                    ↓                        │
│      └────── MECÁNICA DOMINADA → CELEBRACIÓN → SIGUIENTE SEGMENTO ┘│
└────────────────────────────────────────────────────────────────────┘
┌─── CAMPAIGN (por nivel) ───────────────────────────────────────────┐
│  INICIO NIVEL → RECOLECTAR OBJETOS → EVITAR OBSTÁCULOS → META      │
│      ↑                                    ↓                        │
│      └────── VIDA PERDIDA → REINTENTO ←── GAME OVER (sin vidas) ───┘│
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Player Verbs (verificado contra `src/app/platformer/index.tsx` y el sistema de input)

| Verb | Touch | Keyboard | Gamepad | Cooldown | Notes |
|------|-------|----------|---------|----------|-------|
| **Move Left/Right** | Drag zone (eje X) y botones `moveLeft`/`moveRight`: `touchState.moveX < -0.2 \|\| getButton("moveLeft")` (`PlatformerInputSystem` compartido:51) | A/D o ←/→ (`index.tsx:637-638`) | — (solo navegación de UI, ver abajo) | None | `moveLeft` / `moveRight` |
| **Jump** | Botón `jump` de 72px (`index.tsx:1137-1141`) | Space, W o ↑ (`index.tsx:639`) | — | None (grounded/coyote/buffer) | Altura variable: `PLAYER_JUMP_VEL` 350 / `PLAYER_MIN_JUMP_VEL` 150 |
| **Dash** | Botón `dash` de 62px, condicionado por gates de onboarding (`index.tsx:1081-1100`) | K o ShiftLeft (`index.tsx:640`) | — | `cooldownMax` 0.8s, duración 0.15s, `dashSpeed` 500 (`PlatformerGame.ts:401-408`) | El hint de onboarding dice «Dash en el aire» (`OnboardingSegmentSystem.ts` `the_dash`); no se afirma restricción de suelo |
| **Slide** | Botón `slide` de 54px (`index.tsx:1109-1128`) | S o ↓ (`index.tsx:641`) | — | None | **Ningún gate de onboarding incluye `slide`** (§2.4): bloqueado durante onboarding por `allowSlide`; activo en campaign |
| **Brake** | Declarado en `PlatformerInput` (`brake?: boolean`, `PlatformerGame.ts:76`) y en las acciones del juego; sin botón touch en pantalla ni tecla en el mapeo de teclado de la pantalla | — | — | None | Pendiente del PO (§11) |
| **Wall Jump** | Botón jump cerca de una pared | Jump cerca de una pared | — | — | `PlatformerWallJumpSystem`; el jugador spawnea con `WallJumpUnlocked` (`PlatformerGame.ts:409`) |
| **Stomp** | Caer sobre un enemigo | Caer sobre un enemigo | — | — | `PlatformerStompSystem` (§3.3) |

**Gamepad (realidad del código):** la pantalla implementa navegación por
gamepad **solo para la UI de onboarding/pausa en Web** (Gamepad API):
Start = pausa, Select = skip, B = cancelar, A = confirmar, D-pad/stick =
navegar (`index.tsx:233,486-535`). No hay verbos de gameplay por gamepad.
Gamepad como control oficial de lanzamiento: **fuera de alcance v1** (PO).

### 2.3 Canonical Numbers (fuente: schemas + `assets/data/*.json`)

Configuración validada por Zod: `PlatformerConfigSchema`
(`src/games/platformer/types/PlatformerConfigSchema.ts`) compone
`ScreenDimensionsSchema`, `TileGridSchema`, `PlayerMovementSchema` y
`JumpPhysicsSchema` de gameplay-kit, más overrides locales.

| Parameter | Default actual | Fuente |
|-----------|------|------|
| Screen | 800×600, aspect 4/3 | `ScreenDimensionsSchema` |
| TILE_SIZE | 40 | `TileGridSchema` |
| PLAYER_SPEED | 200 | `PlayerMovementSchema` |
| PLAYER_ACCEL | 1600 | override local en `PlatformerConfigSchema.ts:18` (sobre el 800 compartido) |
| PLAYER_DECEL / AIR_DECEL | 1200 / 600 | `PlayerMovementSchema` |
| PLAYER_AIR_ACCEL | 400 | `PlayerMovementSchema` |
| PLAYER_JUMP_VEL / MIN_JUMP_VEL | 350 / 150 | `JumpPhysicsSchema` |
| RISE_GRAVITY / FALL_GRAVITY | 800 / 1200 | `JumpPhysicsSchema` |
| Coyote time / Jump buffer | 0.15s / 0.1s | spawn del jugador (`PlatformerGame.ts:412-415`) |
| Max jumps | 2 | spawn del jugador (`PlatformerGame.ts:416-417`) |
| Dash speed / cooldownMax / duración | 500 / 0.8s / 0.15s | `DashUnlocked` (`PlatformerGame.ts:404-407`, `PlatformerDashSystem`) |
| Salud / vidas | Health 3/3; vidas de `RunState` (fallback 3) | `PlatformerGame.ts:351,669` |
| Coleccionables | fragment 10 pts, coin 20 pts | `PlatformerGame.ts:284-303` |
| Score temporal / permanente | 10 / 100 por id | `getGameState()` (`PlatformerGame.ts:655-656`) |

#### Tuning de stomp (`assets/data/platformer-stomp.json`)

| Parameter | Valor | Rango en schema |
|-----------|-------|------|
| STOMP_VY_THRESHOLD | 80 | 0–500 |
| STOMP_BOUNCE_SPEED | -320 | < 0 |
| STOMP_CONTACT_SKIN | 2 | 0–8 |
| STOMP_TOP_TOLERANCE | 4 | 0–16 |
| STOMP_INVULN_VY_THRESHOLD | 160 | 0–600 |
| STOMP_CONTACT_GRACE | 0.12 | 0–1 |
| STOMP_SCORE_VALUE | 50 | 1–1000 |
| STOMP_COMBO_CAP | 2.0 | 1–5 |
| CHARGER_STUN_DURATION | 1.0 | 0.1–5 |

#### Tuning de onboarding (`assets/data/platformer-onboarding.json`)

| Parameter | Valor | Rango en schema |
|-----------|-------|------|
| ONBOARDING_ENABLED | true | boolean |
| ONBOARDING_HINT_DELAY | 3.0s | 1–10 |
| ONBOARDING_HINT_COOLDOWN | 5.0s | 1–15 |
| ONBOARDING_HINT_MAX_SHOWS | 3 | 1–10 |
| ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT | 2 | 1–5 |
| ONBOARDING_LIVES_INFINITE | true | boolean |
| ONBOARDING_SKIP_ALLOWED | true | boolean |
| ONBOARDING_CELEBRATION_DURATION | 1.5s | 0.5–3 |
| STUCK_THRESHOLD_PX | 5 | 1–20 |
| ONBOARDING_SEGMENT_COUNT | 10 | 5–15 |

### 2.4 Onboarding Segments (10 reales, verificados en `level-onboarding.json`)

Grammar: `first_steps, the_gap, coyote_practice, the_wall, the_dash,
stomp_practice, checkpoint, collectibles, enemies, goal` (10 templates).

| # | Segmento (`id`) | Mecánica (`mechanic`) | Label | Gate de input (`SEGMENT_INPUT_GATES`) |
|---|-----------------|------------------------|-------|----------------------------------------|
| 1 | `first_steps` | movement | Movimiento | moveLeft, moveRight, jump |
| 2 | `the_gap` | jump | Salto | moveLeft, moveRight, jump |
| 3 | `coyote_practice` | coyote_time | Coyote Time | moveLeft, moveRight, jump |
| 4 | `the_wall` | wall_jump | Salto en Pared | moveLeft, moveRight, jump |
| 5 | `the_dash` | dash | Dash | moveLeft, moveRight, jump, **dash** |
| 6 | `stomp_practice` | stomp | Pisotón (Stomp) | moveLeft, moveRight, jump |
| 7 | `checkpoint` | checkpoint | Checkpoint | moveLeft, moveRight, jump |
| 8 | `collectibles` | collectibles | Coleccionables | moveLeft, moveRight, jump |
| 9 | `enemies` | enemies | Enemigos | moveLeft, moveRight, jump, **dash** |
| 10 | `goal` | goal | Meta | moveLeft, moveRight, jump, **dash** |

Nota: `slide` y `brake` no aparecen en ningún gate; el sistema de input
compartido los bloquea durante onboarding (`allowSlide`/`allowBrake` en
`src/games/shared/systems/PlatformerInputSystem.ts:26-27`).

### 2.5 Level Sets (LevelCatalog)

Resolución en `resolvePlatformerLevelSequence` (`LevelCatalog.ts:61-91`):

| Set | Secuencia resuelta | Notas |
|-----|--------------------|-------|
| `onboarding` | `[onboarding, level-01 … level-04]` | Onboarding seguido de campaign — IN SCOPE v1 |
| `campaign` | 4 niveles (+ onboarding si `includeOnboarding`) | Modo principal — IN SCOPE v1 |
| `classic` | Alias de `level-01` (`LevelCatalog.ts:45`) | IN SCOPE v1 |
| `level-01` … `level-04` | Un nivel suelto cada uno | Existen en código; OUT OF SCOPE v1 como selección individual |
| `locomotion` | Campaña de locomoción dedicada (3 templates) | OUT OF SCOPE v1 |
| (sin set / desconocido) | `level-01` | Fallback (`LevelCatalog.ts:90`) |
| `levelData` custom | Un nivel `custom` | Para tests/harness |

| Nivel | `name` en JSON | Templates | Grammar |
|-------|---------------|-----------|---------|
| level-01 | Platformer Level 1 | 7 | intro, movement, combat, precision, checkpoint, movement, combat, precision, reward, goal |
| level-02 | Crystal Rush | 10 | intro, ice-run, precision, checkpoint, bounce-run, reward, goal |
| level-03 | Guardian's Ruins | 12 | intro, spike-approach, combat-intro, movement, checkpoint, combat-arena, precision, reward, goal |
| level-04 | The Moving Citadel | 13 | intro, ramp-climb, precision, combat, precision, checkpoint, combat-arena, bounce-chain, reward, precision-final, goal |
| onboarding | Platformer Onboarding | 10 | (ver §2.4) |
| locomotion | Locomotion Campaign | 3 | momentum, surface-mastery, traversal |

### 2.6 HUD

Verificado en `src/app/platformer/index.tsx` y `getGameState()`:

| Elemento | Fuente | Notas |
|----------|--------|-------|
| Score récord | `HighScoreText` (`index.tsx:918`) | Pantalla de título |
| Score | `gameState.score` (`index.tsx:1027-1028`) | HUD |
| Vidas | `"❤️ ".repeat(gameState.lives)` (`index.tsx:1031-1032`) | HUD |
| Intentos | `gameState.attempts` (`index.tsx:1035-1036`) | HUD |
| Nivel / total | `gameState.level / totalLevels` (estado, `PlatformerGame.ts:702-703`) | Recursos `CurrentLevel`/`TotalLevels` |
| Onboarding progress badge | `gameState.onboarding` (`index.tsx:980-1005`) | Solo en onboarding: segmento, label, progreso |
| Onboarding skip button | Solo si `skipAllowed` (`index.tsx:1006`) | Abre modal de confirmación |
| Onboarding hint overlay | `activeHint` (`index.tsx:1043-1049`) | Hints visuales + audio; recordatorio de controles |
| Score final | `gameState.score` en game over (`index.tsx:1263`) | Modal de fin |

### 2.7 Game Feel Targets

Sin métricas verificables en código (latencias, duraciones de transición):
pendiente de medición/aprobación del PO (§11). Lo sí verificable es la
implementación: timestep fijo del motor (§8.1), hints tras
`ONBOARDING_HINT_DELAY` (3s) o `ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT`
(2 intentos), y celebración de segmento con juice `pixelfx_pickup` (ttl 0.45s).

---

## 3. Game Systems

### 3.1 Movement System

Registrado vía `registerCommonPlatformerSystems(world, { includeMovingPlatforms: true })`
(`PlatformerGame.ts:445`), que en gameplay-kit registra: `MovingPlatformSystem`,
`PlatformCarrySystem`, `PlatformerSlideSystem`, `PlatformerMovementSystem`,
`PlatformerGravitySystem`, `PlatformerCoyoteSystem`, `PlatformerJumpSystem`,
`PhysicsIntegrateSystem` (Simulation, priority -10), `EnemySensorSystem`,
`StateMachineSystem`, `CheckpointSystem`, `DeathSystem`, `RespawnSystem`
(Simulation), `CollisionSystem2D`, `TileCollisionSystem`, `CollectibleSystem`,
`HitDetectionSystem` (Collision), `HierarchySystem` (Transform),
`Camera2DSystem`, `TilemapRenderSystem` (Presentation)
(`packages/gameplay-kit/src/arcade/helpers/platformerSystemRegistry.ts:39-82`).

El jugador spawnea con perfil de locomotion «momentum»
(`LOCOMOTION_PROFILE_PRESETS.momentum`) ajustado con la config
(`PlatformerGame.ts:359-385`): braking 1800, turnAcceleration 1400 en suelo;
steeringMultiplier 0.55 en aire.

### 3.2 Dash & Wall Jump

- **Dash** (`PlatformerDashSystem`, fase Input): burst horizontal a
  `dashSpeed` (500) durante 0.15s, `vy = 0` mientras dura, cooldown 0.8s;
  respeta `IsPaused`; emite juice `player:dash` y SFX `jump` fuera de
  re-simulación.
- **Wall jump** (`PlatformerWallJumpSystem`, fase Simulation): rebote al
  saltar junto a una pared; el jugador spawnea con `WallJumpUnlocked: true`.

### 3.3 Stomp, Damage & Health

- **Stomp** (`PlatformerStompSystem`): rechaza rápido si no cae por encima de
  `STOMP_VY_THRESHOLD` (80); clasifica por contacto superior con
  `STOMP_TOP_TOLERANCE` (4); al matar, rebota a `STOMP_BOUNCE_SPEED` (-320),
  suma `STOMP_SCORE_VALUE` (50) con multiplicador por combo (cap 2.0) a
  `StompState.bonusScore`, y muestra texto flotante `+N`.
- **Daño** (`PlatformerDamageSystem`): colisión jugador-enemigo aplica
  `damageAmount: 1` (con snapshot de salud previo para observabilidad en el
  primer frame).
- **Muerte/vidas:** el evento `PlayerDied` reproduce SFX `game_over`; si
  `RunState.lives <= 0`, marca game over (no victoria), activa `IsPaused` y
  emite `game:over` (`PlatformerGame.ts:262-278`).

### 3.4 Onboarding System

- **Segmentos:** `buildOnboardingSegmentBounds` construye bounds desde el
  `LevelPlan` generado; `OnboardingSegmentSystem` (Simulation) sigue el
  progreso horizontal clamped [0,1] del jugador, actualiza gates de input y
  punto de respawn por segmento, y al completarlo marca
  `onboardingComplete`, emite `onboarding:completed` (si es el nivel de
  onboarding) con SFX `onboarding_fanfare` fuera de re-simulación, y celebra
  con juice `pixelfx_pickup` (ttl 0.45s).
- **Hints:** `OnboardingHintSystem` (Simulation; **no** Presentation) muestra
  hints cuando el jugador se atasca (`STUCK_THRESHOLD_PX` 5, delay 3s,
  cooldown 5s, máx. 3 shows, tras 2 intentos por segmento), deduplicados por
  segmento en `OnboardingState.hintsShown`.
- **Skip:** `skipOnboarding()` (`PlatformerGame.ts:624-651`) marca el
  onboarding completo, emite `onboarding:skipped` y carga el siguiente nivel;
  la UI pide confirmación modal antes (con pausa de simulación). Solo si
  `ONBOARDING_SKIP_ALLOWED` (true por defecto).
- **Vidas infinitas en onboarding:** `ONBOARDING_LIVES_INFINITE` (true) se
  publica como recurso `OnboardingInfiniteLives` al cargar el nivel.
- **Anuncios:** la pantalla anuncia segmento, hint y completado a lector de
  pantalla (Web) y con `AccessibilityInfo.announceForAccessibility`.

### 3.5 Goal & Progression

- **Meta** (`PlatformerGoalSystem`): detecta el trigger `LevelGoal` por
  CollisionEvents o fallback de solape (|dx| < 30, |dy| < 40) y emite
  `platformer:stage_cleared` si quedan niveles, o `level:completed` en el
  último nivel.
- **Avance:** al recibir `platformer:stage_cleared`, el juego guarda
  `pendingNextLevelIndex` y `update()` carga el siguiente nivel tras el tick;
  al recibir `level:completed` emite `game:over` con `isVictory: true`.
  Al cambiar de nivel se conservan el bonus de stomp y el score bancado
  (temporales: 10 por id; se limpia `activeCheckpoint`).

### 3.6 Power-ups & Collectibles

- **Registro de efectos** (`PowerUpRegistry`): `double_jump` (maxJumps = 2,
  jumpsRemaining = 2), `dash_unlock` (añade `DashUnlocked`), `wall_jump_unlock`
  (añade `WallJumpUnlocked`) — `PlatformerGame.ts:154-187`.
- **Triggers registrados:** `powerup_double_jump`, `powerup_dash`
  (`PlatformerGame.ts:308-309`). No hay trigger registrado para
  `wall_jump_unlock`.
- **Discrepancia:** el jugador ya spawnea con dash desbloqueado, wall jump
  desbloqueado y 2 saltos (`PlatformerGame.ts:401-418`); recoger esos
  power-ups en el estado actual es redundante. Pendiente del PO (§11).
- **Coleccionables:** `collectible_fragment` (10 pts) y `collectible_coin`
  (20 pts), integración con `RunState` (temporales/permanentes) y juice
  `pixelfx_pickup` al recoger fuera de re-simulación.

### 3.7 Enemies & Environment

- **Enemigos:** blueprints de gameplay-kit (`registerPlatformerEnemyBlueprints`)
  y drawers `drawSentinel`, `drawHopper`, `drawCharger` registrados en el
  renderer (`PlatformerGame.ts:471-473`). El stomp sobre un `charger` lo
  aturde durante `CHARGER_STUN_DURATION` (1.0s).
- **Entorno:** `registerPlatformerEnvironmentBlueprints` (plataformas,
  spikes, checkpoints…), tilemap (`registerPlatformerTilemapBlueprint`),
  plataformas móviles y carry (vía sistemas comunes).

### 3.8 Camera

`createMainCamera2D` al cargar cada nivel: lookAheadX 90, lookAheadMaxSpeed
200, smoothingX 9, smoothingY 3.5, verticalDeadzone 45
(`PlatformerGame.ts:583-589`). `syncLevelWorldDimensions` sincroniza el mundo
con el `LevelPlan` generado.

### 3.9 Themes

| Tema | Descripción |
|------|-------------|
| `classic` | Tema por defecto (`resolvePlatformerTheme` devuelve classic ante cualquier id no `sumi-e`) |
| `sumi-e` | Tema tinta; la UI resuelve tokens semánticos sumi-e para onboarding/HUD |

Ambos seleccionables desde la pantalla de título (`index.tsx:895-912`).

---

## 4. Input & Controls

### 4.1 Input State

```typescript
interface PlatformerInput {   // PlatformerGame.ts:70-78
  moveLeft: boolean;
  moveRight: boolean;
  jump: boolean;
  dash?: boolean;
  slide?: boolean;
  brake?: boolean;
  [key: string]: unknown;
}
```

Acciones declaradas en `PlatformerDefinition.inputSchema`:
`["moveLeft", "moveRight", "jump", "dash", "slide", "brake"]`
(`PlatformerGame.ts:721-723`). El censo de input actual (teclado/touch) se
detalla en §2.2; `brake` no tiene enlace directo en la pantalla.

### 4.2 Touch Controls

- **TouchDragZone:** área de drag que mapea el gesto a movimiento horizontal
  (`touchState.moveX/moveY`, `index.tsx:1064`).
- **TouchActionButton jump:** 72px (`index.tsx:1137-1141`).
- **TouchActionButton dash:** 62px, condicionado por gates de onboarding
  (`index.tsx:1081-1100`).
- **TouchActionButton slide:** 54px, condicionado por gates (`index.tsx:1109-1128`).

Patrón general del repo: los controles táctiles escriben directamente en
`TouchInputState` (sin `setState`) y el sistema de input los muestrea cada
tick (AGENTS.md §6).

### 4.3 Keyboard Controls

| Tecla | Acción |
|-------|--------|
| A / ← | Mover izquierda |
| D / → | Mover derecha |
| Space / W / ↑ | Saltar |
| K / ShiftLeft | Dash |
| S / ↓ | Slide |
| Escape / P | Pausar (modal) |
| P (con modal de pausa abierto) | Cerrar pausa (`index.tsx:661`) |
| R | Restart (configurado en `PlatformerGame`: `restartKey: "KeyR"`, `pauseKey: "KeyP"`) |

### 4.4 Gamepad

Fuera de alcance v1 como control de gameplay. Lo implementado hoy es
navegación de UI de onboarding/pausa en Web (§2.2); se mantiene como está y
no se documenta como control oficial de lanzamiento.

---

## 5. Configuration

### 5.1 PlatformerConfigSchema

Validada por Zod (`PlatformerConfigSchema.ts`): composición de los schemas
compartidos de gameplay-kit (pantalla, tile grid, movimiento, salto) +
override `PLAYER_ACCEL` 1600 + bloques de stomp y onboarding con valores por
defecto desde `assets/data/platformer-stomp.json` y
`assets/data/platformer-onboarding.json` (tablas en §2.3).
`DEFAULT_PLATFORMER_CONFIG = PlatformerConfigSchema.parse({})`.

### 5.2 Level Data

JSON en `src/games/platformer/levels/`: `level-01.json` … `level-04.json`,
`level-onboarding.json`, `locomotion-campaign.json`. Cada uno contiene
`name`, `templates` (SegmentTemplate[]) y `grammar` (string[]); la secuencia
se genera con `SegmentGenerator.generatePlan(templates, grammar, levelSeed)`.

### 5.3 Theme Configuration

- `classic`: tema por defecto del registro de temas.
- `sumi-e`: tema de tinta con tokens semánticos propios.

---

## 6. Dependencies

### 6.1 Paquetes

| Paquete | Uso |
|---------|-----|
| `@arcadekernel/core` | BaseGame (vía PlatformerArcadeGame), ECS, physics, camera2D, TTL, animation, juice, audio, temas |
| `@arcadekernel/gameplay-kit` | PowerUpSystem/Registry, blueprints de enemigos/entorno, sistemas comunes de plataformas, schemas de config compartidos |
| `@arcadekernel/react-native` | Hooks de pantalla y servicios de juego (pantalla en `src/app/platformer`) |

### 6.2 Sistemas registrados (`PlatformerGame.onRegisterSystems`)

| Fase | Sistema | Origen |
|------|---------|--------|
| Input | `PlatformerInputSystem` | propio (re-exporta el compartido) |
| Input | `PlatformerDashSystem` | propio |
| Simulation | `MovingPlatformSystem`, `PlatformCarrySystem` | comunes (includeMovingPlatforms) |
| Simulation | `PlatformerSlideSystem`, `PlatformerMovementSystem`, `PlatformerGravitySystem`, `PlatformerCoyoteSystem`, `PlatformerJumpSystem` | comunes |
| Simulation | `EnemySensorSystem`, `StateMachineSystem`, `CheckpointSystem`, `DeathSystem`, `RespawnSystem` | comunes |
| Simulation | `PhysicsIntegrateSystem` (priority -10) | comunes |
| Simulation | `PlatformerWallJumpSystem`, `PlatformerStompSystem`, `PlatformerDamageSystem` | propios |
| Simulation | `OnboardingSegmentSystem`, `OnboardingHintSystem` | propios |
| Simulation | `TTLSystem` | core |
| Simulation | `PlatformerGoalSystem` | propio |
| Collision | `CollisionSystem2D`, `TileCollisionSystem`, `CollectibleSystem`, `HitDetectionSystem` | comunes |
| Collision | `PowerUpSystem` | gameplay-kit |
| Transform | `HierarchySystem` | comunes |
| Presentation | `Camera2DSystem`, `TilemapRenderSystem` | comunes |
| Presentation | `AnimationSystem` | core |

Además: hit-stop vía `registerSharedJuiceSystems(world, { hitStop: true, kineticFlow: false })`.

### 6.3 Tests

9 archivos en `src/games/platformer/__tests__/`:

| Archivo de test | Cobertura |
|-----------------|-----------|
| `PlatformerGame.test.ts` | Inicialización, registro de sistemas |
| `PlatformerLevels02To04.test.ts` | Niveles 02-04 |
| `PlatformerStompSystem.test.ts` | Mecánica de stomp |
| `PlatformerThemeArchitecture.test.ts` | Arquitectura de temas |
| `PlatformerLifecycle.test.ts` | Ciclo de vida del juego |
| `PlatformerOnboarding.test.ts` | Sistema de onboarding |
| `PlatformerLocomotionAndCamera.test.ts` | Locomoción y cámara |
| `LocomotionCampaign.test.ts` | Campaña de locomoción |
| `PlatformerProgressionContract.test.ts` | Contrato de progresión |

---

## 7. Edge Cases & Degenerate Strategies

| Caso | Comportamiento | Evidencia |
|------|----------------|-----------|
| Jugador cae fuera del nivel | Respawn (sistemas comunes Death/Respawn + checkpoints); en onboarding, respawn en el punto del segmento actual | `RespawnSystem` (común), `OnboardingRespawnPoint` (`PlatformerGame.ts:560`) |
| Onboarding: jugador atascado | Hint tras cumplir delay/intentos; sin penalización de vidas (vidas infinitas) | §3.4 |
| Skip durante onboarding | Modal de confirmación con pausa; si se confirma, `skipOnboarding()` carga el nivel siguiente y emite `onboarding:skipped` | `PlatformerGame.ts:624-651` |
| Re-simulación (rollback) | SFX y juice se suprimen cuando `world.isReSimulating` | `PlatformerGame.ts:203,209,263` |
| Reduced motion activado | La pantalla combina `themeReduceMotion \|\| systemReduceMotion` para tokens de UI; el efecto sobre juice/VFX in-game no está verificado | `index.tsx:86` — pendiente §11 |
| Alto contraste activado | Tokens de onboarding/HUD resueltos con `highContrast` | `index.tsx:74,159-160` |
| Gamepad desconectado | Se limpia el índice y se detiene el polling de UI; teclado/touch siguen disponibles | `index.tsx:572-576` |
| Último nivel completado | `level:completed` → `game:over` con victoria (una sola vez: guarda `gameOver`) | `PlatformerGame.ts:216-226` |

---

## 8. Technical Requirements

### 8.1 Determinism & Pause

- Generación de niveles sembrada (§1.2): misma semilla ⇒ mismo `LevelPlan`.
- Pausa: `BaseGame.pause()` fija el recurso `IsPaused` sin detener el loop, y
  `PlatformerGame` configura `pauseKey: "KeyP"` / `restartKey: "KeyR"`. La
  pantalla abre el modal de pausa con Escape/P y llama a `togglePause()`
  (vía `setSimulationPaused`, `index.tsx:290-306`); los sistemas propios
  (`Dash`, `Goal`) retornan temprano si `IsPaused`. La pausa en runtime
  (que la simulación se detiene de verdad en dispositivo) sigue siendo un
  criterio de aceptación por verificar (§10), no un hecho afirmado.
- Sin red: no se registra transporte alguno en esta pantalla/juego.

### 8.2 Rendering

`initializeRenderer` registra SharedVFX y las formas `tilemap`, `player`,
`goal`, `fragment`, `node`, `sentinel`, `hopper`, `charger`
(`PlatformerGame.ts:464-474`), con drawers en
`rendering/PlatformerCanvasVisuals.ts` y `src/games/shared/rendering/PlatformerSharedVisuals.ts`.
La paridad Canvas/Skia de este juego no está verificada en este documento.

### 8.3 Audio

`WebAudioPlayer` + precarga del manifest de audio compartido
(`preloadSharedAudioManifest`, `PlatformerGame.ts:594-598`). SFX por eventos:
`onboarding_fanfare`, `score`, `game_over`, `jump` (dash).

### 8.4 Configuration

Zod (§5.1); el JSON de tuning de stomp/onboarding es la fuente de los
valores por defecto y los rangos de los schemas mandan sobre cualquier tabla
de este GDD si discrepan.

---

## 9. UI/UX

### 9.1 Menus

| Pantalla | Contenido verificado |
|----------|----------------------|
| Título | Selector de level set (campaign, onboarding, classic, level-02…04, locomotion), selector de tema (classic, sumi-e), score récord |
| Pausa | Modal con «Reanudar» / «Salir al menú»; anunciado a lector de pantalla |
| Skip (onboarding) | Modal de confirmación; al confirmar, `skipOnboarding()` |
| Game Over | Score final y resultado (victoria/derrota) |

### 9.2 Touch Controls (Mobile)

Drag zone horizontal + botones jump (72px), dash (62px) y slide (54px),
con etiquetas de accesibilidad y gating por onboarding (§4.2).

---

## 10. Acceptance Criteria (Release)

Pendientes de verificación en runtime/playtest; ninguno se marca cumplido
sin evidencia.

### Funcional

- [ ] El juego arranca en su pantalla de título sin selector de juegos
- [ ] Onboarding completa los 10 segmentos (§2.4) sin crash
- [ ] Campaign completa los 4 niveles sin crash
- [ ] Controles de teclado y touch funcionan en todas las plataformas declaradas
- [ ] Game over (derrota y victoria) y reinicio funcionan
- [ ] Pausa y reanudación detienen y restauran la simulación en runtime
- [ ] Alto contraste y reduced motion verificados en dispositivo
- [ ] Sin infraestructura de red para iniciar o jugar
- [ ] `pnpm run release:validate` en verde para el target `platformer`

### Experiencial

- [ ] Sesiones de playtest completadas (cantidad y duración: decisión del PO, §11)
- [ ] Sin bloqueos críticos de onboarding o de controles sin resolver
- [ ] Paridad visual Canvas/Skia documentada
- [ ] Pausa verificada en pruebas reales (no solo en código)

### Trazabilidad a tests existentes

| Criterio | Test |
|----------|------|
| Registro de sistemas e inicialización | `PlatformerGame.test.ts`, `PlatformerLifecycle.test.ts` |
| Stomp y daño | `PlatformerStompSystem.test.ts` |
| Onboarding (segmentos, hints, skip) | `PlatformerOnboarding.test.ts` |
| Niveles 02-04 | `PlatformerLevels02To04.test.ts` |
| Progresión campaign / meta | `PlatformerProgressionContract.test.ts` |
| Temas | `PlatformerThemeArchitecture.test.ts` |
| Locomoción y cámara (fuera de alcance v1, sistema existente) | `PlatformerLocomotionAndCamera.test.ts`, `LocomotionCampaign.test.ts` |

---

## 11. Decisiones pendientes de aprobación del PO

Nada de esta sección está decidido por este documento; requiere aprobación
expresa del PO antes del release.

1. **Duración de sesión objetivo** por modo (onboarding/campaign/play
   session): sin evidencia en el código; no se fijan cifras.
2. **Gamepad:** ¿se mantiene solo como navegación de UI de onboarding en Web,
   o pasa a ser control oficial v1? Hoy no traslada verbos de gameplay.
3. **Selectores fuera de alcance en la pantalla:** `level-02…04` y
   `locomotion` son alcanzables desde la UI actual pese a estar fuera de
   alcance v1. ¿Se ocultan en el build de release?
4. **Slide y brake en onboarding:** ningún gate de onboarding incluye
   `slide` (bloqueado) y `brake` no tiene enlace directo en pantalla.
   ¿Es intencional para v1?
5. **Power-ups redundantes:** el jugador spawnea con dash, wall jump y
   doble salto ya desbloqueados; `double_jump`/`dash_unlock` no cambian
   nada y `wall_jump_unlock` no tiene trigger. ¿Se retiran, se rediseñan o
   se aceptan como están?
6. **Dash en aire:** el hint lo presenta como aéreo; el sistema no exige
   suelo en lo verificado. Confirmar la regla de diseño deseada.
7. **Métricas de game feel:** latencia de input, tiempos de transición y
   duración de celebraciones objetivo, y cómo se miden.
8. **Paridad Canvas/Skia** y dispositivos/plataformas a verificar
   (el manifest declara web/android/ios como `NOT VERIFIED`).
9. **Pausa en runtime:** verificar en dispositivo que `IsPaused` detiene la
   simulación y que reanudar no duplica timers.
10. **Reduced motion:** alcance exacto (¿solo UI?) y verificación.
11. **Contenido suficiente para release:** ¿4 niveles de campaign bastan?
12. **Assets de identidad:** iconos declarados en el manifest
    (`iconsExist: false`, bloqueador B002) y política de assets
    (`assetPolicy.status: UNKNOWN`, B003) pendientes de auditoría.
13. **Playtests:** número, duración y criterios de aceptación experencial.

---

## 12. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Alcance v1 ≠ UI actual (selectores fuera de alcance visibles) | Alta | Medio | Decisión del PO (§11.3); retirar selectores del build de release si se confirma el alcance |
| Pausa afirmada por código pero no verificada en runtime | Media | Alto | Criterio de aceptación explícito (§10) con prueba en dispositivo |
| Power-ups sin efecto (estado del jugador ya desbloqueado) | Alta | Bajo | Decisión del PO (§11.5) |
| `brake` declarado sin enlace (input muerto) | Media | Bajo | Decisión del PO (§11.4) |
| Deriva GDD ↔ JSON de tuning | Media | Medio | §2.3 cita la fuente; si discrepan, mandan los JSON/schemas |
| Sin assets de identidad en disco | Alta | Medio | Bloqueadores B002/B003 ya registrados en el manifest de release |

---

## Appendix A: Version History

| Version | Date | Change |
|---------|------|--------|
| v1.0.0 (DRAFT) | 2026-12-12 | Primera versión alineada con la implementación: 10 segmentos reales de onboarding, campaign de 4 niveles, números canónicos desde schemas/JSON, sistemas registrados reales y sección de decisiones pendientes del PO. Pendiente de revisión y aprobación del PO. |

## Appendix B: Key Files

| File | Role |
|------|------|
| `src/games/platformer/PlatformerGame.ts` | Juego principal: registro de sistemas, blueprints, progresión, estado/HUD |
| `src/games/platformer/levels/LevelCatalog.ts` | Sets de niveles y resolución de secuencia |
| `src/games/platformer/levels/*.json` | Datos de nivel (templates + grammar) |
| `src/games/platformer/systems/OnboardingSegmentSystem.ts` | Segmentos, gates y metadata de onboarding |
| `src/games/platformer/systems/OnboardingHintSystem.ts` | Hints al atascarse |
| `src/games/platformer/systems/PlatformerDashSystem.ts` | Dash |
| `src/games/platformer/systems/PlatformerWallJumpSystem.ts` | Wall jump |
| `src/games/platformer/systems/PlatformerStompSystem.ts` | Stomp y scoring |
| `src/games/platformer/systems/PlatformerDamageSystem.ts` | Daño al jugador |
| `src/games/platformer/systems/PlatformerGoalSystem.ts` | Meta y avance de nivel |
| `src/games/platformer/systems/PlatformerInputSystem.ts` | Re-exporta el sistema de input compartido |
| `src/games/platformer/types/PlatformerConfigSchema.ts` | Schema Zod y defaults de configuración |
| `assets/data/platformer-stomp.json` | Tuning de stomp (fuente de defaults) |
| `assets/data/platformer-onboarding.json` | Tuning de onboarding (fuente de defaults) |
| `src/games/platformer/mods/registry.ts` | Temas classic / sumi-e |
| `src/app/platformer/index.tsx` | Pantalla: título, HUD, controles, pausa, skip, gamepad de UI |
| `src/games/shared/PlatformerArcadeGame.ts` | Base de categoría para juegos de plataformas |

---

*Este GDD describe la implementación actual de Platformer. Si el código y
este documento discrepan, el código manda y el GDD debe actualizarse. Estado:
DRAFT — pendiente de revisión y aprobación del PO.*
