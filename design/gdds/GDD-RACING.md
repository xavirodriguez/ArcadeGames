# Game Design Document: Micro Racers

> **Game ID:** `racing`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-11
> **Owner:** game-designer
> **Approved By:** product-owner
> **Supersedes:** —
> **Notas:** Documento aprobado en Fase 0 del roadmap de release readiness.
> Describe el estado real de la implementación actual en `src/games/racing`.
> El nombre visible del producto es "Micro Racers"; el ID técnico es `racing`.
> Alcance v1: single-player vs IA únicamente. Multiplayer head-to-head fuera de alcance.

---

## 1. Game Overview

### 1.1 Core Concept

**Carreras de autos miniatura en pistas temáticas** — El jugador controla un auto
en pistas de carreras vista cenital, compitiendo contra oponentes IA. El objetivo es
completar 3 vueltas en el menor tiempo posible, pasando por checkpoints en orden.
Incluye sistema de boost (nitro), derrape, y superficies con diferente agarre.

**Modalidad de lanzamiento (v1):** Single-player contra IA únicamente.
El modo multiplayer head-to-head existe en el código pero queda **fuera de alcance** para v1.
No se requiere infraestructura de red (Colyseus) para iniciar o jugar una carrera.
Cada pista tiene un tema visual único (mesa de desayuno, billar, jardín, etc.).

**Loop principal:** Acelerar → Tomar curvas → Derrapar → Boost → Completar 3 vueltas → Mejorar tiempo.

### 1.2 Genre & Pillars

| Pillar | Descripción |
|--------|-------------|
| **Arcade Racing** | Controles simples (acelerar, girar, boost) con física de derrape satisfactoria. |
| **Determinismo** | Seed-driven gameplay RNG, fixed timestep. Reproducible. |
| **Juice y feedback** | Partículas de derrape, screen shake, countdown con audio, speedometer HUD. |
| **Pistas temáticas** | 6 pistas con ambientación única (mesa, jardín, espacio, billar, laberinto, pista rápida). |
| **Single-player vs IA** | Modalidad de lanzamiento v1. Oponentes IA con dificultad fija `normal`. |

### Prioridad de producto (PO — 2026-12-11)

**Single-player contra IA como única modalidad de lanzamiento.**

| Alcance | Contenido |
|---------|-----------|
| **IN SCOPE (v1)** | Single-player vs IA en las 6 pistas. Dificultad fija `normal`. 3 vueltas por carrera. Countdown, checkpoints, tiempo total y mejor vuelta. Pausa y reanudación. Controles teclado y touch. |
| **OUT OF SCOPE (v1)** | Multiplayer head-to-head (2 jugadores). Scoring de 4 puntos por vuelta. Selector de dificultad de IA. Gamepad. Infraestructura Colyseus. |

**Rationale:** El single-player vs IA es la experiencia core implementada y playtestable. El multiplayer requiere infraestructura de red y QA adicional que no está en el alcance actual de release. Los sistemas multiplayer existentes se mantienen sin ampliar y no se eliminan.

### 1.3 Target Platforms

- **Primary:** Mobile (iOS/Android) — touch controls (joystick + botones gas/boost)
- **Secondary:** Web (Expo Web) — keyboard
- **Tertiary:** Desktop native — keyboard y touch; gamepad fuera de alcance v1
- **Multiplayer:** No (v1). `usesNetwork: false`. El modo head-to-head existe en código pero no se activa en v1.

### 1.4 Session Length

| Mode | Length |
|------|--------|
| **Single race** | 2–4 min (3 vueltas) |
| **Play session** | 3–5 carreras (10–20 min) |

### 1.5 Estado real de implementación

- **Código:** `src/games/racing` — 17 archivos de test.
- **Pistas:** 6 (breakfast_table, billiard_table, space_demo, garden_circuit, desk_labyrinth, space_speedway).
- **Modos de lanzamiento v1:** Single-player vs IA únicamente.
- **Modo multiplayer:** Implementado en código (HeadToHeadStateSystem, NetworkController) pero **fuera de alcance v1**. No se expone en UI ni se requiere para arrancar.
- **Controles oficiales v1:** Teclado (WASD/flechas, Space boost, R restart) y touch (joystick, gas, boost). Gamepad fuera de alcance v1.
- **Física:** Aceleración, velocidad máxima, grip, derrape, boost, frenado, drag rodante.
- **IA:** Oponentes con personalidad `easy`/`normal`/`hard`. Para v1 la dificultad está **fija a `normal`**. No hay selector de dificultad en UI.
- **Networking:** `INetworkGame` implementado con `NetworkController`, pero `usesNetwork: false` para v1. El runtime single-player no depende de Colyseus para iniciar o jugar.
- **Pausa / Reanudación:** Requisito de release v1. Pendiente de auditoría en BaseGame y RacingScreen para verificar que la simulación se detiene realmente.

### 1.6 Alcance de producto v1 (IN SCOPE / OUT OF SCOPE)

| Categoría | IN SCOPE (v1) | OUT OF SCOPE (v1) |
|-----------|---------------|-------------------|
| **Modalidad** | Single-player vs IA | Multiplayer head-to-head (2 jugadores) |
| **Objetivo de carrera** | Completar 3 vueltas en el menor tiempo | Scoring de 4 puntos por vuelta |
| **Dificultad IA** | `normal` (fija) | Selector de dificultad (`easy`/`normal`/`hard`) |
| **Controles** | Teclado, touch | Gamepad |
| **Red / Colyseus** | `usesNetwork: false`. No se requiere infraestructura de red. | Colyseus, rollback netcode, RemoteInterpolationSystem, LocalPredictionSystem |
| **Pausa / Reanudación** | Requisito de release. Verificar que simulación se detiene. | — |
| **Pistas** | 6 pistas disponibles | — |
| **Boost** | Incluido (×1.35, 1.25s) | — |
| **Best lap + tiempo total** | Incluido | — |

---

## 2. Player Experience

### 2.1 Core Loop

```
┌─── SINGLE RACE ────────────────────────────────────────────────────┐
│  COUNTDOWN (3s) → RACE → CHECKPOINTS EN ORDEN → 3 VUELTAS → FINISH │
│      ↑                                    ↓                        │
│      └────── DERRAPE + BOOST → MEJOR TIEMPO ←── REINTENTAR ───────┘│
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Player Verbs

| Verb | Touch | Keyboard | Cooldown | Notes |
|------|-------|----------|----------|-------|
| **Steer** | Joystick X | A/D or ←/→ | None | Dirección del auto |
| **Accelerate** | Hold gas btn | W or ↑ | None | Aceleración constante |
| **Brake** | — | S or ↓ | None | Desaceleración fuerte |
| **Boost (Nitro)** | Tap boost btn | Space | 1.25s de boost | Multiplicador ×1.35 de velocidad máxima |
| **Drift** | — | — | — | Automático al girar a alta velocidad |

**Gamepad:** Fuera de alcance v1. No se documenta como control oficial.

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
| Posición (POS) | Top center | Posición actual del jugador |
| Vuelta (LAP) | Top center | `currentLap / totalLaps` |
| Tiempo (TIME) | Top center | Tiempo de carrera actual |
| Mejor vuelta (BEST) | Top center | Mejor tiempo de vuelta |
| Score strip (P1 vs P2) | Top center | Pips de scoring en head-to-head — OUT OF SCOPE v1 |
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

- **Oponentes IA:** Autos controlados por IA con personalidad `easy`/`normal`/`hard` disponibles en código.
- **Dificultad v1:** Fija a `normal`. No hay selector de dificultad en UI.
- **Pathfinding:** Sigue la línea ideal del circuito (waypoints de checkpoints).
- **Comportamiento:** Afecta velocidad máxima, precisión de trazada y agresividad.

### 3.4 Race State System (RaceStateSystem)

- **Fases:** `countdown` → `racing` → `finished`.
- **Countdown:** 3 segundos con beeps de audio.
- **Race timer:** Tiempo total de carrera desde el inicio.
- **Best lap:** Mejor tiempo de vuelta registrado.
- **Game over:** Al completar 3 vueltas, se muestra overlay con tiempo final y botón retry.

### 3.5 Head-to-Head System (HeadToHeadStateSystem) — OUT OF SCOPE v1

- **Estado:** Implementado en código pero **fuera de alcance v1**.
- **Scoring:** Cada vuelta completada otorga un punto al jugador. Target score: 4 puntos.
- **P1 vs P2:** Scoring visual con pips de color (cyan para P1, rojo para P2).
- **Multiplayer:** Usa `NetworkController` con rollback netcode. No se activa en v1.
- **Restricción:** No eliminar sistemas multiplayer existentes. No ampliar en v1.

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
| Escape | Pausa / Reanudación (requisito de release v1 — pendiente de auditoría en BaseGame y RacingScreen) |

### 4.4 Gamepad Controls — OUT OF SCOPE v1

- Left Stick X: dirección
- Right Trigger: acelerar
- Left Trigger: frenar
- Right Bumper: boost

**Gamepad:** Fuera de alcance v1. No se documenta como control oficial de lanzamiento.

---

## 5. Configuration

### 5.1 RacingConfigSchema

Configuración validada por Zod. Incluye parámetros de física del auto, pistas, IA y red (usada solo por multiplayer, fuera de scope v1).

### 5.2 Track Data

Pistas definidas en JSON en `src/games/racing/config/tracks/`. Cada pista contiene:
- Geometría de paredes (polígonos)
- Posiciones de checkpoints (rectángulos)
- Superficies (pista vs hierba)
- Posición de spawn del jugador y IA
- Metadata (nombre, tema)

### 5.3 AI Configuration

- Personalidad disponible en código: `easy`, `normal`, `hard`.
- **Dificultad v1:** Fija a `normal`. No hay selector de dificultad en UI.
- Afecta: velocidad máxima, precisión de trazada y agresividad.

---

## 6. Dependencies

### 6.1 Paquetes

| Paquete | Uso |
|---------|-----|
| `@arcadekernel/core` | BaseGame, ECS, physics, vehicle steering, camera2D, collision, particles, juice, theme |
| `@arcadekernel/gameplay-kit` | (No usado directamente en racing actual) |
| `@arcadekernel/network` | Rollback netcode, prediction buffer, input serialization. Usado solo por multiplayer (fuera de scope v1). |
| `@arcadekernel/react-native` | GameServicesProvider, audio |

### 6.2 Sistemas registrados (onRegisterSystems)

1. RacingInputSystem (Input)
2. VehicleSteeringSystem (Simulation)
3. PhysicsIntegrateSystem (Simulation)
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
23. RemoteInterpolationSystem (Network) — OUT OF SCOPE v1
24. LocalPredictionSystem (Network) — OUT OF SCOPE v1
25. NetworkManager (Network) — OUT OF SCOPE v1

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
| IA atascada en pared | Sistema de colisión la saca |
| Countdown interrumpido | No aplicable — countdown es determinista |
| Pausa durante carrera | La simulación debe detenerse. Reanudación restaura el estado. (Requiere verificación en BaseGame y RacingScreen) |

---

## 8. Acceptance Criteria (Release)

### Funcional
- [ ] El juego arranca directamente en su pantalla de título sin selector
- [ ] Single-player completa 3 vueltas sin crash
- [ ] Controles (teclado, touch) funcionan en todas las plataformas
- [ ] Game over y reinicio funcionan correctamente
- [ ] Countdown y audio funcionan
- [ ] Todas las 6 pistas cargan sin crash
- [ ] IA funciona en dificultad `normal`
- [ ] Pausa y reanudación detienen y restauran la simulación correctamente
- [ ] No se requiere infraestructura de red (Colyseus) para iniciar o jugar

### Experiencial
- [ ] 5 sesiones de playtest de 15 min completadas
- [ ] Sin bloqueos críticos de control o comprensión sin resolver
- [ ] Paridad visual Canvas/Skia documentada
- [ ] Pausa y reanudación verificados en pruebas reales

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

## 10. Open Questions / Notes

- **Resuelto (PO 2026-12-11):** Gamepad fuera de alcance v1. Solo teclado y touch como controles oficiales.
- **Resuelto (PO 2026-12-11):** Dificultad IA fija a `normal`. No se implementa selector de dificultad.
- **Resuelto (PO 2026-12-11):** Multiplayer head-to-head y scoring de 4 puntos fuera de alcance v1. Sistemas existentes se mantienen sin ampliar.
- **Resuelto (PO 2026-12-11):** `usesNetwork: false` para v1. Single-player no depende de infraestructura de red.
- **Pendiente:** Auditoría de BaseGame y RacingScreen para verificar que pausa y reanudación detienen la simulación realmente. No marcar como PASS sin pruebas.
- Iconos y assets de identidad pendientes de auditoría (B002, B003).
- El `name` del manifiesto se corrigió de "Racing" a "Micro Racers" en Fase 0.

---

> **Estado:** APPROVED — aprobado por PO en Fase 0 del roadmap de release readiness.