# 03 — Sistemas, fases y orden de ejecución 🟢

## 1. Qué es un System

```ts
class MovementSystem extends System<MyComponents, MyEvents> {
  update(world: World, dt: number) {
    for (const e of world.query(Position, Velocity)) {
      const p = world.get(e, Position);
      const v = world.get(e, Velocity);
      p.x += v.vx * dt;
      p.y += v.vy * dt;
    }
  }
}
```

Reglas:
- **No guardar estado mutable** en el sistema (rompe rollback).
- Solo mutar componentes dentro de `update`.
- Acceder a recursos vía `world.getResource`.

## 2. Fases (SystemPhase)

Orden fijo por frame:
1. `Input` — leer entrada, convertir a componentes de input.
2. `Simulation` — física, movimiento, IA.
3. `Transform` — jerarquías, cámaras.
4. `Collision` — detección y resolución.
5. `GameRules` — puntuación, game over, spawns.
6. `Presentation` — partículas, juice, instrucciones de render.

Archivo: `packages/core/src/ecs/System.ts` (enum `SystemPhase`).

## 3. Registro de sistemas

```ts
world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation, priority: 0 });
```
`priority` ordena dentro de la fase (menor = primero).

## 4. Schedule

El `Schedule` orquesta qué sistemas corren y en qué orden. Puede ser custom:
```ts
const schedule = new Schedule();
game = new MyGame({ schedule });
```
Archivo: `packages/core/src/ecs/Schedule.ts`.

## 5. Grupos y tags

Los sistemas pueden filtrarse por grupo (ej. "pausable"). Útil para pausar física pero no UI.

## 6. Sistemas compartidos del core

No reinventes la rueda:
- `TTLSystem` — destruye entidades tras tiempo.
- `JuiceSystem` — screen shake, hit-stop.
- `Particle system` — efectos visuales.
- `MovementSystem`, `CollisionSystem2D`.

Ver `packages/core/src/systems/` y `packages/gameplay-kit/`.

## Ejercicio 03

1. Abre un juego, ej. `src/games/asteroids/AsteroidsGame.ts`, y lista sistemas + fase + prioridad.
2. Pregunta: ¿por qué el movimiento va en `Simulation` y la colisión en `Collision` y no al revés?
3. Dibuja el pipeline de un frame.

## Siguiente

→ `04-gameloop-y-determinismo.md`
