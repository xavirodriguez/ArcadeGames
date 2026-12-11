# Game Design Document: Micro Racers

> **Game ID:** `racing`
> **Version:** 1.0.0 (DRAFT)
> **Status:** DRAFT — pendiente de revisión y aprobación del PO
> **Last Updated:** 2026-12-11
> **Owner:** game-designer
> **Approved By:** —
> **Supersedes:** —
> **Notas:** Documento redactado en Fase 0 del roadmap de release readiness.
> Describe el estado real de la implementación actual en `src/games/racing`.
> El nombre visible del producto es "Micro Racers"; el ID técnico es `racing`.
> No declarar APPROVED sin aprobación expresa del PO.

---

## 1. Game Overview

### 1.1 Core Concept

**Carreras de autos miniatura en pistas temáticas** — El jugador controla un auto
en pistas de carreras vista cenital, compitiendo contra oponentes IA. El objetivo es
completar 3 vueltas en el menor tiempo posible, pasando por checkpoints en orden.
Incluye sistema de boost (nitro), derrape, y superficies con diferente agarre.

El juego soporta modo single-player (vs IA) y multiplayer (head-to-head, 2 jugadores).
Cada pista tiene un tema visual único (mesa de desayuno, billar, jardín, etc.).

**Loop principal:** Acelerar → Tomar curvas → Derrapar → Boost → Completar vueltas → Mejorar tiempo.

### 1.2 Genre & Pillars

| Pillar | Descripción |
|--------|-------------|
| **Arcade Racing** | Controles simples (acelerar, girar, boost) con física de derrape satisfactoria. |
| **Determinismo** | Seed-driven gameplay RNG, fixed timestep. Reproducible. |
| **Juice y feedback** | Partículas de derrape, screen shake, countdown con audio, speedometer HUD. |
| **Pistas temáticas** | 6 pistas con ambientación única (mesa, jardín, espacio, billar, laberinto, pista rápida). |
| **Multiplayer head-to-head** | Modo 2 jugadores con scoring por vueltas. |

### 1.3 Target Platforms

- **Primary:** Mobile (iOS/Android) — touch controls (joystick + botones gas/boost)
- **Secondary:** Web (Expo Web) — keyboard
- **Tertiary:** Desktop native — gamepad preferred
- **Multiplayer:** Sí (head-to-head, 2 jugadores, rollback netcode)

### 1.4 Session Length

| Mode | Length |
|------|--------|
| **Single race** | 2–4 min (3 vueltas) |
| **Head-to-head** | 3–5 min |
| **Play session** | 3–5 carreras (10–20 min) |

### 1.5 Estado real de implementación

- **Código:** `src/games/racing` — 17 archivos de test.
- **Pistas:** 6 (breakfast_table, billiard_table, space_demo, garden_circuit, desk_labyrinth, space_speedway).
- **Modos:** Single-player (vs IA), multiplayer (head-to-head, 2 jugadores).
- **Controles:** Teclado (WASD/flechas, Space boost, R restart), touch (joystick, gas, boost).
- **Física:** Aceleración, velocidad máxima, grip, derrape, boost, frenado, drag rodante.
- **IA:** Oponentes con personalidad configurable (easy/normal/hard).
- **Networking:** `INetworkGame` implementado con `NetworkController`.

### 1.6 Prioridad de producto (PO — 2026-12-11)

**Single-player contra IA como núcleo de lanzamiento.** Multiplayer como posible segunda etapa.

- **In scope (release):** Single-player vs IA en las 6 pistas. IA configurable (easy/normal/hard). Countdown, checkpoints, 3 vueltas, game over con tiempo final.
- **Out of scope (release):** Modo head-to-head (multiplayer). Se documenta como segunda etapa. Si el PO considera que el multiplayer es imprescindible para la propuesta comercial, debe decidirlo antes de Fase 1.
- **Rationale:** El single-player vs IA es la experiencia core implementada y playtestable. El multiplayer requiere infraestructura de red (Colyseus) y QA adicional que no está en el alcance actual de release.

---

## 2. Player Experience

### 2.1 Core Loop

```
┌─── SINGLE RACE ────────────────────────────────────────────────────┐
│  COUNTDOWN (3s) → RACE → CHECKPOINTS EN ORDEN → 3 VUELTAS → FINISH │
│      ↑                                    ↓                        │
│      └────── DERRAPE + BOOST → MEJOR TIEMPO ←── REINTENTAR ───────┘│
└────────────────────────────────────────────────────────────────────┘
┌─── HEAD-TO-HEAD ───────────────────────────────────────────────────┐
│  COUNTDOWN → RACE → PRIMERO EN COMPLETAR 3 VUELTAS GANA           │
│      ↑                                    ↓                        │
│      └────── SCORING POR VUELTAS ←── P1 vs P2 ────────────────────┘│
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Player Verbs

| Verb | Touch | Keyboard | Gamepad | Cooldown | Notes |
|------|-------|----------|---------|----------|-------|
| **Steer** | Joystick X | A/D or ←/→ | Left Stick X | None | Dirección del auto |
| **Accelerate** | Hold gas btn | W or ↑ | Right Trigger | None | Aceleración constante |
| **Brake** | — | S or ↓ | Left Trigger | None | Desaceleración fuerte |
| **Boost (Nitro)** | Tap boost btn | Space | Right Bumper | 1.25s de boost | Multiplicador ×1.35 de velocidad máxima |
| **Drift** | — | — | — | — | Automático al girar a alta velocidad |

### 2.3 Canonical Numbers (`config/racing.json` — SOURCE OF TRUTH)

| Parameter | Value | Note |
|-----------|-------|------|
| World size | 1600×1000 px | Espacio de juego |
| Total laps | 3 | Vueltas por carrera |
| Countdown | 3s | Cuenta regresiva antes de empezar |
| Car acceleration | 360 | Aceleración |
| Car max speed | 420 px/s | Velocidad máxima |
| Car grip | 9 | Agarre en pista |
| Car drift | 0.45 | Factor de derrape |
| Car turn rate | 3.4 | Velocidad de giro |
| Boost multiplier | 1.35 | Multiplicador de velocidad en boost |
| Boost duration | 1.25s | Duración del boost |
| Brake deceleration | 520 | Desaceleración al frenar |
| Rolling drag | 0.9 | Fricción rodante |
| Checkpoint size | 170×90 px | Zona de checkpoint |
| Car radius | 16 px | Radio de colisión del auto |
| Wall thickness | 24 px | Grosor de paredes |
| Grass grip | 16 | Agarre en hierba (menor = más lento) |

### 2.4 Tracks (6 pistas)

| ID | Nombre | Tema |
|----|--------|------|
| `breakfast_table` | Breakfast Table Dash | Mesa de desayuno |
| `billiard_table` | Billiard Table Championship | Mesa de billar |
| `space_demo` | Cosmic Nebula Grand Prix | Espacio / nebulosa |
| `garden_circuit` | Garden Circuit | Jardín |
| `desk_labyrinth` | Desk Labyrinth | Laberinto de escritorio |
| `space_speedway` | Space Speedway | Pista espacial rápida |

### 2.5 HUD

| Elemento | Posición | Notas |
|----------|----------|-------|
| Posición (POS) | Top center | P1, P2, etc. |
| Vuelta (LAP) | Top center | `currentLap / totalLaps` |
| Tiempo (TIME) | Top center | Tiempo de carrera actual |
| Mejor vuelta (BEST) | Top center | Mejor tiempo de vuelta |
| Score strip (P1 vs P2) | Top center | Pips de scoring en head-to-head |
| Speedometer (SPD) | Top center | Velocidad actual + barra de progreso |
| Countdown | Center screen | 3, 2, 1, GO! |
| Game over overlay | Full screen | Tiempo final, mejor vuelta, botón retry |

### 2.6 Game Feel Targets

| Métrica | Target | Implementación |
|---------|--------|----------------|
| Input latency | ≤ 32ms | Fixed timestep |
| Countdown audio | Beep en cada número | `game.audio.playSFX("beep")` |
| Finish audio | Select sound | `game.audio.playSFX("select")` |
| Particle trails | Derrape visual | `RacingParticleSystem` |
| Speedometer | Actualización en tiempo real | `computeRacingSpeedMetrics` |

---

## 3. Game Systems

### 3.1 Vehicle Physics (CarPhysics)

- **Aceleración:** Fuerza constante cuando se acelera. Limitada por velocidad máxima.
- **Giro:** Velocidad de giro proporcional a la velocidad actual. Mayor velocidad = giro más amplio.
- **Derrape:** Factor de derrape reduce agarre lateral a alta velocidad. El auto desliza en curvas.
- **Boost:** Multiplicador temporal de velocidad máxima (×1.35) durante 1.25s.
- **Frenado:** Desaceleración fuerte al frenar.
- **Drag rodante:** Fricción constante que desacelera el auto cuando no se acelera.
- **Superficies:** Pista (grip 9) vs hierba (grip 16, más lento). El auto pierde velocidad en hierba.

### 3.2 Track System

- **Checkpoints:** Zonas rectangulares en orden. El jugador debe pasar por todos en secuencia para completar una vuelta.
- **Paredes:** Colisiones con paredes del circuito. Reducen velocidad al chocar.
- **Lap counting:** `LapSystem` detecta cuando el jugador completa todos los checkpoints y cuenta la vuelta.
- **Track data:** Definido en JSON (`breakfast_table.json`, etc.) con geometría de paredes, checkpoints y superficies.

### 3.3 AI System (VehicleAISystem)

- **Oponentes IA:** Autos controlados por IA con personalidad configurable.
- **Personalidades:** `easy`, `normal`, `hard` — afectan velocidad, agresividad y precisión.
- **Pathfinding:** Sigue la línea ideal del circuito (waypoints de checkpoints).
- **Dificultad:** Seleccionable desde la pantalla de inicio (actualmente hardcoded a `normal` en el código).

### 3.4 Race State System (RaceStateSystem)

- **Fases:** `countdown` → `racing` → `finished`.
- **Countdown:** 3 segundos con beeps de audio.
- **Race timer:** Tiempo total de carrera desde el inicio.
- **Best lap:** Mejor tiempo de vuelta registrado.
- **Game over:** Al completar 3 vueltas, se muestra overlay con tiempo final y botón retry.

### 3.5 Head-to-Head System (HeadToHeadStateSystem)

- **Scoring:** Cada vuelta completada otorga un punto al jugador.
- **Target score:** Configurable (default 4).
- **P1 vs P2:** Scoring visual con pips de color (cyan para P1, rojo para P2).
- **Multiplayer:** Usa `NetworkController` con rollback netcode.

### 3.6 Collision System (VehicleCollisionSystem)

- **Car-to-car:** Colisiones entre autos (jugador y IA). Resuelve penetración y aplica rebote.
- **Car-to-wall:** Colisiones con paredes del circuito. Reduce velocidad.

### 3.7 Camera (Camera2DSystem)

- **Seguimiento:** Cámara que sigue al auto del jugador.
- **Zoom:** Ajustado al tamaño de la pista.

### 3.8 Surface System (RacingSurfaceSystem)

- **Detección:** Determina si el auto está en pista o en hierba.
- **Efecto:** Reduce velocidad y agarre en hierba.

### 3.9 Particle System (RacingParticleSystem)

- **Trail de derrape:** Partículas visuales cuando el auto derrapa.
- **Dust:** Partículas de polvo en hierba.

### 3.10 Events System (RacingEventsSystem)

- **Eventos de carrera:** Emite eventos de vuelta completada, checkpoint alcanzado, boost activado, etc.
- **Audio feedback:** Reproduce SFX en eventos clave.

---

## 4. Input & Controls

### 4.1 Input State

```typescript
interface RacingInputState {
  moveX: number;  // Steering (-1 to 1)
  moveY: number;  // Accelerate/brake (-1 to 1)
  boost: boolean;
  brake: boolean;
}
```

### 4.2 Touch Controls

- **TouchVirtualJoystick:** Joystick flotante para dirección (X axis). Solo eje horizontal.
- **TouchHoldButton (gas):** Botón continuo de aceleración. 60px.
- **TouchActionButton (boost):** Botón de nitro. 56px, haptic heavy.

### 4.3 Keyboard Controls

| Tecla | Acción |
|-------|--------|
| W / ↑ | Acelerar |
| S / ↓ | Frenar |
| A / ← | Girar izquierda |
| D / → | Girar derecha |
| Space | Boost (nitro) |
| R | Reiniciar carrera |
| Escape | (No implementado en código actual — revisar) |

### 4.4 Gamepad Controls

- Left Stick X: dirección
- Right Trigger: acelerar
- Left Trigger: frenar
- Right Bumper: boost

---

## 5. Configuration

### 5.1 RacingConfigSchema

Configuración validada por Zod. Incluye parámetros de física del auto, pistas, IA y multiplayer.

### 5.2 Track Data

Pistas definidas en JSON en `src/games/racing/config/tracks/`. Cada pista contiene:
- Geometría de paredes (polígonos)
- Posiciones de checkpoints (rectángulos)
- Superficies (pista vs hierba)
- Posición de spawn del jugador y IA
- Metadata (nombre, tema)

### 5.3 AI Configuration

- Personalidad: `easy`, `normal`, `hard`
- Afecta: velocidad máxima, precisión de trazada, agresividad

---

## 6. Dependencies

### 6.1 Paquetes

| Paquete | Uso |
|---------|-----|
| `@tiny-aster/core` | BaseGame, ECS, physics, vehicle steering, camera2D, collision, particles, juice, theme, networking |
| `@tiny-aster/gameplay-kit` | (No usado directamente en racing actual) |
| `@tiny-aster/network` | Rollback netcode, prediction buffer, input serialization |
| `@tiny-aster/react-native` | GameServicesProvider, audio |

### 6.2 Sistemas registrados (onRegisterSystems)

1. RacingInputSystem (Input)
2. VehicleSteeringSystem (Simulation)
3. MovementSystem (Simulation)
4. HierarchySystem (Transform)
5. CollisionSystem2D (Collision)
6. SpatialPartitioningSystem (Collision)
7. RacingSurfaceSystem (Simulation)
8. RacingWallSystem (Collision)
9. VehicleCollisionSystem (Collision)
10. LapSystem (GameRules)
11. RaceStateSystem (GameRules)
12. RacingEventsSystem (GameRules)
13. HeadToHeadStateSystem (GameRules)
14. VehicleAISystem (Simulation)
15. Camera2DSystem (Transform)
16. RenderUpdateSystem (Presentation)
17. ScreenShakeSystem (Presentation)
18. FeedbackSystem (Presentation)
19. JuiceSystem (Presentation)
20. TrailSystem (Presentation)
21. ParticleSystem (Presentation)
22. AnimationSystem (Presentation)
23. RemoteInterpolationSystem (Network)
24. LocalPredictionSystem (Network)
25. NetworkManager (Network)

### 6.3 Tests

| Archivo de test | Cobertura |
|-----------------|-----------|
| `RacingGame.test.ts` | Inicialización, registro de sistemas |
| `RacingThemeArchitecture.test.ts` | Arquitectura de temas |
| `RacingCameraCentering.test.ts` | Centrado de cámara |
| `raceProgress.test.ts` | Utilidades de progreso de carrera |
| `VehicleCollisionSystem.test.ts` | Colisiones entre vehículos |
| `TrackRibbonGeometry.test.ts` | Geometría de la pista |
| `RacingHudMetrics.test.ts` | Métricas del HUD |
| `CarSlipHelper.test.ts` | Ayudante de derrape |
| `RacingSkin.test.ts` | Sistema de skins |
| `RacingPalette.test.ts` | Paleta de colores |
| `HeadToHeadStateSystem.test.ts` | Sistema head-to-head |
| `LapSystem.test.ts` | Sistema de vueltas |
| `VehicleAISystem.test.ts` | IA de vehículos |
| `RacingParticleSystem.test.ts` | Sistema de partículas |
| `RacingSurfaceSystem.test.ts` | Sistema de superficies |
| `TrackSpecSchema.test.ts` | Schema de pistas |
| `CarPhysics.test.ts` | Física del auto |

---

## 7. Edge Cases & Degenerate Strategies

| Caso | Comportamiento |
|------|----------------|
| Auto sale de la pista (hierba) | Pierde velocidad, agarre reducido |
| Auto choca con pared | Reduce velocidad, rebote |
| Auto choca con otro auto | Resuelve penetración, aplica rebote |
| Jugador no completa checkpoints en orden | No cuenta vuelta |
| Boost activado en hierba | Boost se aplica pero velocidad base es menor |
| Multiplayer desync | Rollback netcode resincroniza |
| IA atascada en pared | Sistema de colisión la saca |
| Countdown interrumpido | No aplicable — countdown es determinista |

---

## 8. Acceptance Criteria (Release)

### Funcional
- [ ] El juego arranca directamente en su pantalla de título sin selector
- [ ] Single-player completa 3 vueltas sin crash
- [ ] Head-to-head completa 3 vueltas sin crash
- [ ] Controles (teclado, touch) funcionan en todas las plataformas
- [ ] Game over y reinicio funcionan correctamente
- [ ] Countdown y audio funcionan
- [ ] Todas las 6 pistas cargan sin crash
- [ ] IA funciona en todas las dificultades

### Experiencial
- [ ] 5 sesiones de playtest de 15 min completadas
- [ ] Sin bloqueos críticos de control o comprensión sin resolver
- [ ] Paridad visual Canvas/Skia documentada

---

## 9. Tuning Knobs

| Knob | Categoría | Rango | Default | Rationale |
|------|-----------|-------|---------|-----------|
| Car acceleration | Curve | 200–500 | 360 | Aceleración del auto |
| Car max speed | Curve | 300–600 | 420 | Velocidad máxima |
| Car grip | Curve | 5–15 | 9 | Agarre en pista |
| Car drift | Feel | 0.2–0.7 | 0.45 | Factor de derrape |
| Car turn rate | Feel | 2.0–5.0 | 3.4 | Velocidad de giro |
| Boost multiplier | Feel | 1.1–1.6 | 1.35 | Multiplicador de boost |
| Boost duration | Gate | 0.5–2.0s | 1.25s | Duración del boost |
| Total laps | Gate | 1–5 | 3 | Vueltas por carrera |
| Countdown seconds | Gate | 2–5s | 3s | Cuenta regresiva |
| Grass grip | Curve | 10–25 | 16 | Agarre en hierba |

---

## 10. Open Questions / DRAFT Notes

- ¿Se necesita gamepad para Micro Racers? El código soporta gamepad en la entrada pero no hay evidencia de tests de gamepad.
- ¿La dificultad de IA debe ser seleccionable desde la UI? Actualmente está hardcoded a `normal`.
- ¿El modo multiplayer (head-to-head) debe ser parte del release o es experimental?
- ¿Se necesita selector de pista en la UI de release o se fija una pista por defecto?
- Iconos y assets de identidad pendientes de auditoría (B002, B003).
- El `name` del manifiesto se corrigió de "Racing" a "Micro Racers" en Fase 0.

---

> **Estado:** DRAFT — pendiente de revisión del PO. No declarar APPROVED sin aprobación expresa.