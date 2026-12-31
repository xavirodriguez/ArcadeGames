# 06 — Física 2D y colisiones 🟡

## 1. Módulo de física

`packages/core/src/physics/` contiene:
- `shapes/` — Circle, AABB, Polygon, Capsule.
- `collision/` — BroadPhase (Sweep & Prune) + NarrowPhase (SAT).
- `dynamics/` — integración, fuerzas.
- `systems/` — sistemas ECS que aplican física.
- `query/` — raycast, overlap.

## 2. Broad Phase vs Narrow Phase

- **Broad phase**: filtro barato para descartar pares lejanos (Sweep & Prune sobre AABB).
- **Narrow phase**: cálculo exacto (SAT para polígonos convexos).

Archivo: `packages/core/src/physics/collision/`.

## 3. Flujo por frame

1. Integración de movimiento (velocidad → posición).
2. Broad phase genera candidatos.
3. Narrow phase detecta contactos.
4. Resolución (impulso, separación).
5. Eventos de colisión emitidos al EventBus.

## 4. Componentes típicos

- `Transform` (posición, rotación, escala).
- `RigidBody` (velocidad, masa, fuerzas).
- `Collider` (forma, layer, mask).

## 5. Layers y masks

Filtrado por capas: el jugador colisiona con enemigos pero no con sus propias balas. Configurar `layer`/`mask` en el collider.

## 6. Queries espaciales

```ts
physics.queryCircle(center, radius) // entidades en radio
```
Útil para "explosión daña todo en 5m".

## 7. Determinismo en física

- Usar fixed step.
- Evitar divisiones por cero y floats inestables.
- SAT con ejes ordenados determinísticamente.

## Ejercicio 06

1. Lee `packages/core/src/physics/collision/` (broad + narrow).
2. Busca en un juego el uso de colliders y layers.
3. Implementa mentalmente: colisión círculo-círculo.

## Siguiente

→ `07-renderers.md`
