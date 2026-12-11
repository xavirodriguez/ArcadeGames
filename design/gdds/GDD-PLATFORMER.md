# Game Design Document: Platformer

> **Game ID:** `platformer`
> **Version:** 1.0.0 (DRAFT)
> **Status:** DRAFT — pendiente de revisión y aprobación del PO
> **Last Updated:** 2026-12-11
> **Owner:** game-designer
> **Approved By:** —
> **Supersedes:** —
> **Notas:** Documento redactado en Fase 0 del roadmap de release readiness.
> Describe el estado real de la implementación actual en `src/games/platformer`.
> No declarar APPROVED sin aprobación expresa del PO.

---

## 1. Game Overview

### 1.1 Core Concept

**Plataformas 2D con onboarding progresivo** — El jugador controla un personaje que
se desplaza por niveles segmentados, aprendiendo mecánicas de movimiento (correr, saltar,
dash, slide, wall jump, stomp) a través de un tutorial guiado que se desbloquea
progresivamente. Cada segmento del onboarding introduce una mecánica aislada antes de
combinarlas.

El juego ofrece un modo campaña con 4 niveles secuenciales y un modo locomoción con
campaña dedicada. El personaje se desplaza por plataformas, recolecta objetos y
alcanza la meta de cada nivel.

**Loop principal:** Mover → Saltar → Evitar obstáculos → Alcanzar meta → Siguiente nivel.

### 1.2 Genre & Pillars

| Pillar | Descripción |
|--------|-------------|
| **Onboarding por segmentos** | Cada mecánica se introduce aislada antes de combinarse. El tutorial es parte del juego, no un menú externo. |
| **Accesibilidad** | Soporte para alto contraste, reducción de movimiento, anuncios de lector de pantalla (Web), gamepad, teclado y touch. |
| **Determinismo** | Seed-driven gameplay RNG, fixed timestep. |
| **Juice y feedback** | VFX de stomp, enemy defeat, bounce, confetti de segmento, ink splashes. |
| **Temas visuales** | 2 temas (classic, sumi-e) seleccionables desde la pantalla de inicio. |

### 1.3 Target Platforms

- **Primary:** Mobile (iOS/Android) — touch controls (drag zone + action buttons)
- **Secondary:** Web (Expo Web) — keyboard/gamepad
- **Tertiary:** Desktop native — gamepad preferred
- **Multiplayer:** No

### 1.4 Session Length

| Mode | Length |
|------|--------|
| **Onboarding (tutorial)** | 5–10 min (10 segmentos, 10 mecánicas) |
| **Campaign (4 levels)** | 10–20 min |
| **Locomotion campaign** | 10–15 min |
| **Play session** | 15–30 min |

### 1.5 Estado real de implementación

- **Código:** `src/games/platformer` — 9 archivos de test, onboarding con 10 segmentos.
- **Niveles:** 5 sets (classic, campaign, onboarding, locomotion, level-01 a level-04).
- **Temas:** 2 (classic, sumi-e).
- **Controles:** Teclado, gamepad, touch (drag zone + botones jump/dash/slide).
- **Accesibilidad:** alto contraste, reduced motion, screen reader announcements (Web), gamepad navigation de modales.
- **Multiplayer:** No implementado.

### 1.6 Prioridad de producto (PO — 2026-12-11)

**Campaña y onboarding como experiencia principal.** No ampliar el producto con modos experimentales.

- **In scope (release):** Onboarding (10 segmentos), Campaign (4 niveles secuenciales), classic (alias de level-01).
- **Out of scope (release):** Modo locomotion, niveles individuales seleccionables (level-01 a level-04), cualquier modo experimental.
- **Rationale:** El onboarding y la campaña son la experiencia core validada. Los modos experimentales no han sido playtested ni tienen GDD aprobado. Incluirlos en el release diluiría el alcance y la QA.

---

## 2. Player Experience

### 2.1 Core Loop

```
┌─── ONBOARDING (por segmento) ──────────────────────────────────────┐
│  SEGMENTO N → MECÁNICA INTRODUCIDA → HINT VISUAL + AUDIO          │
│      ↑                                    ↓                        │
│      └────── MECÁNICA DOMINADA → CELEBRACIÓN → SIGUIENTE SEGMENTO ┘│
└────────────────────────────────────────────────────────────────────┘
┌─── CAMPAIGN (por nivel) ──────────────────────────────────────────┐
│  INICIO NIVEL → RECOLECTAR OBJETOS → EVITAR OBSTÁCULOS → META   │
│      ↑                                    ↓                        │
│      └────── VIDA PERDIDA → REINTENTO ←── GAME OVER (sin vidas) ┘│
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Player Verbs

| Verb | Touch | Keyboard | Gamepad | Cooldown | Notes |
|------|-------|----------|---------|----------|-------|
| **Move Left/Right** | Drag zone X | A/D or ←/→ | Left Stick X or D-pad | None | `moveLeft` / `moveRight` |
| **Jump** | Tap jump btn | Space or W or ↑ | A / Cross | None (grounded) | Salto variable por tiempo de pulsación |
| **Dash** | Tap dash btn | K or Shift | Right Bumper | Cooldown interno | Burst de velocidad horizontal |
| **Slide** | Hold slide btn | S or ↓ | B / Circle | None | Deslizamiento bajo obstáculos |
| **Wall Jump** | — | — | — | — | Detectado automáticamente al saltar cerca de pared |
| **Stomp** | — | — | — | — | Caída rápida que daña enemigos al aterrizar |

### 2.3 Level Sets (LevelCatalog)

| Set | Contenido | Notas |
|-----|-----------|-------|
| `onboarding` | 1 nivel con 10 segmentos | Tutorial guiado; se puede saltar |
| `campaign` | 4 niveles secuenciales | Modo principal |
| `classic` | Alias de level-01 | Modo clásico |
| `locomotion` | Campaña de locomoción dedicada | Movimiento avanzado |
| `level-01` … `level-04` | Niveles individuales | Seleccionables desde menú |

### 2.4 Onboarding Segments (10 mecánicas)

| # | Segmento | Mecánica introducida | Input requerido |
|---|----------|----------------------|-----------------|
| 1 | first_steps | Movimiento básico | moveLeft, moveRight |
| 2 | jump | Salto | jump |
| 3 | dash | Dash | dash |
| 4 | slide | Slide | slide |
| 5 | wall_jump | Wall jump | jump (cerca de pared) |
| 6 | stomp | Stomp | jump (en aire, caída rápida) |
| 7 | combo | Combinación de mecánicas | Todas |
| 8 | timing | Timing de salto | jump (timing) |
| 9 | precision | Precisión de movimiento | moveLeft, moveRight (preciso) |
| 10 | mastery | Dominio completo | Todas |

### 2.5 HUD

| Elemento | Posición | Notas |
|----------|----------|-------|
| Nivel actual / Total | Top center | `gameState.level / gameState.totalLevels` |
| Score | Top center | Puntuación acumulada |
| Vidas | Top center | Corazones (❤️) |
| Intentos | Top center | Contador de intentos |
| Onboarding progress badge | Top left | Solo en onboarding |
| Onboarding skip button | Top right | Solo cuando skip está permitido |
| Onboarding hint overlay | Mission slot | Hints visuales + audio |
| Controls reminder | Hints slot | Recordatorio de controles activos |

### 2.6 Game Feel Targets

| Métrica | Target | Implementación |
|---------|--------|----------------|
| Input latency | ≤ 32ms | Fixed timestep |
| Onboarding hint | ≤ 1s después de introducir mecánica | `OnboardingHintSystem` |
| Segment transition | 300ms | `OnboardingSegmentTransition` |
| Celebration VFX | 800ms | `OnboardingCelebration` |

---

## 3. Game Systems

### 3.1 Movement System

- **Horizontal:** Aceleración y desaceleración con fricción. `moveLeft`/`moveRight` aplican fuerza.
- **Vertical:** Gravedad constante. Salto con altura variable (mantener pulsado = más alto).
- **Dash:** Burst de velocidad horizontal con cooldown interno. No se puede dash en aire (configurable).
- **Slide:** Reduce hitbox vertical, permite pasar bajo obstáculos. Velocidad horizontal aumentada.
- **Wall Jump:** Al saltar cerca de una pared, el personaje rebota en dirección opuesta con impulso.
- **Stomp:** Caída rápida en aire que daña enemigos al aterrizar. VFX de ink splash.

### 3.2 Onboarding System

- **Segment System:** Divide el tutorial en segmentos secuenciales. Cada segmento tiene bounds espaciales, input gates (qué mecánicas están permitidas) y un objetivo.
- **Hint System:** Muestra hints visuales y audio cuando el jugador no progresa. Hints se deduplican por ID.
- **Skip System:** Permite saltar el onboarding completo. Requiere confirmación modal. Si es replay, vuelve al menú.
- **Pause System:** Pausa la simulación. Modal con opciones "Reanudar" / "Salir al menú". Navegable por gamepad y teclado.
- **Celebration:** Confetti VFX cuando se completa un segmento.
- **Screen Reader:** Anuncios de progreso, hints y modales para lectores de pantalla (Web).

### 3.3 Goal System

- **PlatformerGoalSystem:** Detecta cuando el jugador alcanza la meta (zona de goal). Emite evento de completado.
- **Level progression:** Al completar un nivel, avanza al siguiente en la secuencia. Al completar todos, muestra game over con victoria.

### 3.4 Damage & Health

- **PlatformerDamageSystem:** Detecta colisiones jugador-enemigo. Aplica daño. Si vidas = 0, game over.
- **StompSystem:** Si el jugador cae sobre un enemigo (stomp), el enemigo muere y el jugador rebota. Si el jugador toca un enemigo lateralmente, recibe daño.

### 3.5 Power-ups & Collectibles

- **PowerUpSystem (gameplay-kit):** Power-ups recolectables que otorgan habilidades temporales.
- **Collectible triggers:** Triggers de recolección de objetos (monedas, fragmentos).
- **registerPlatformerEnemyBlueprints:** Enemigos con IA (sentinel, hopper, charger).
- **registerPlatformerEnvironmentBlueprints:** Plataformas, spikes, checkpoints.

### 3.6 Camera

- **Camera2DSystem:** Cámara que sigue al jugador con scroll horizontal/vertical.
- **syncLevelWorldDimensions:** Sincroniza las dimensiones del mundo con el nivel actual.

### 3.7 Themes

| Tema | Descripción |
|------|-------------|
| `classic` | Estilo neon clásico |
| `sumi-e` | Estilo tinta sumi-e (japonés), con fuentes temáticas |

---

## 4. Input & Controls

### 4.1 Input State

```typescript
interface PlatformerInput {
  moveLeft: boolean;
  moveRight: boolean;
  jump: boolean;
  dash?: boolean;
  slide?: boolean;
  brake?: boolean;
}
```

### 4.2 Touch Controls

- **TouchDragZone:** Área de drag que mapea touch a movimiento horizontal (paddle).
- **TouchActionButton (jump):** 72px, haptic medium.
- **TouchActionButton (dash):** 62px, haptic medium, condicionado por onboarding gates.
- **TouchActionButton (slide):** 54px, haptic light, condicionado por onboarding gates.

### 4.3 Keyboard Controls

| Tecla | Acción |
|-------|--------|
| A / ← | Mover izquierda |
| D / → | Mover derecha |
| Space / W / ↑ | Saltar |
| K / Shift | Dash |
| S / ↓ | Slide |
| Escape / P | Pausar |

### 4.4 Gamepad Controls

- Left Stick / D-pad: movimiento
- A / Cross: saltar
- Right Bumper: dash
- B / Circle: slide
- Start: pausar
- Select: skip (durante onboarding)

---

## 5. Configuration

### 5.1 PlatformerConfigSchema

Configuración validada por Zod. Incluye parámetros de movimiento, gravedad, salto, dash, slide, stomp, onboarding y niveles.

### 5.2 Level Data

Niveles definidos en JSON (`level-01.json` a `level-04.json`, `level-onboarding.json`, `locomotion-campaign.json`). Cada nivel contiene templates de segmentos y gramática de generación.

### 5.3 Theme Configuration

- `classic`: paleta neon estándar.
- `sumi-e`: paleta de tinta, fuentes sumi-e, efectos de tinta.

---

## 6. Dependencies

### 6.1 Paquetes

| Paquete | Uso |
|---------|-----|
| `@tiny-aster/core` | BaseGame, ECS, physics, camera, camera2D, TTL, particles, juice, theme |
| `@tiny-aster/gameplay-kit` | PowerUpSystem, PowerUpRegistry, enemy blueprints, environment blueprints, common platformer systems |
| `@tiny-aster/react-native` | GameServicesProvider, audio |

### 6.2 Sistemas registrados (onRegisterSystems)

1. PlatformerInputSystem (Input)
2. MovementSystem (Simulation)
3. HierarchySystem (Transform)
4. CollisionSystem2D (Collision)
5. PlatformerStompSystem (GameRules)
6. PlatformerDamageSystem (GameRules)
7. PlatformerDashSystem (Simulation)
8. PlatformerWallJumpSystem (Simulation)
9. PlatformerGoalSystem (GameRules)
10. OnboardingSegmentSystem (GameRules)
11. OnboardingHintSystem (Presentation)
12. PowerUpSystem (GameRules)
13. TTLSystem (GameRules)
14. Camera2DSystem (Transform)
15. JuiceSystem (Presentation)
16. ScreenShakeSystem (Presentation)
17. ParticleSystem (Presentation)
18. AnimationSystem (Presentation)

### 6.3 Tests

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

| Caso | Comportamiento |
|------|----------------|
| Jugador cae fuera del nivel | Respawn en último checkpoint o inicio del nivel |
| Enemigo atascado en geometría | Sistema de colisión resuelve penetración |
| Onboarding skip durante segmento activo | Modal de confirmación; si se confirma, salta todo el onboarding |
| Gamepad desconectado durante onboarding | Polling de gamepad se pausa; se puede usar teclado/touch |
| Reduced motion activado | Desactiva animaciones de celebración y transiciones |
| Alto contraste activado | Ajusta colores de HUD y paneles |

---

## 8. Acceptance Criteria (Release)

### Funcional
- [ ] El juego arranca directamente en su pantalla de título sin selector
- [ ] Onboarding completa los 10 segmentos sin crash
- [ ] Campaign completa los 4 niveles sin crash
- [ ] Controles (teclado, gamepad, touch) funcionan en todas las plataformas
- [ ] Game over y reinicio funcionan correctamente
- [ ] Pausa y reanudación funcionan
- [ ] Alto contraste y reduced motion funcionan

### Experiencial
- [ ] 5 sesiones de playtest de 15 min completadas
- [ ] Sin bloqueos críticos de onboarding o control sin resolver
- [ ] Paridad visual Canvas/Skia documentada

---

## 9. Tuning Knobs

| Knob | Categoría | Rango | Default | Rationale |
|------|-----------|-------|---------|-----------|
| Gravedad | Curve | 400–1200 | 800 | Afecta peso del personaje |
| Velocidad de movimiento | Feel | 120–300 | 200 | Velocidad base horizontal |
| Fuerza de salto | Feel | 250–500 | 350 | Altura de salto |
| Dash cooldown | Gate | 0.3–1.0s | 0.5s | Frecuencia de dash |
| Stomp speed | Feel | 400–800 | 600 | Velocidad de caída en stomp |
| Onboarding hint delay | Gate | 3–8s | 5s | Tiempo antes de mostrar hint |

---

## 10. Open Questions / DRAFT Notes

- ¿Los 4 niveles de campaign son suficientes para release o se necesitan más?
- **DESCOPED (PO 2026-12-11):** Modo locomotion y niveles individuales (level-01 a level-04) quedan fuera del release. Solo onboarding + campaign + classic.
- Iconos y assets de identidad pendientes de auditoría (B002, B003).

---

> **Estado:** DRAFT — pendiente de revisión del PO. No declarar APPROVED sin aprobación expresa.