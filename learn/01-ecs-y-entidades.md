# 01 — Entity-Component-System (ECS) 🟢

## 1. El problema que resuelve ECS

En OOP clásico, `Player` hereda de `GameObject`, que tiene `update()` y `draw()`. Con el tiempo:
- Clases gigantes con todo mezclado.
- Difícil reutilizar (un enemigo que también es coleccionable).
- Serializar estado = pesadilla.

ECS separa **datos** (componentes) de **lógica** (sistemas).

## 2. Las tres piezas

### Entidad (Entity)
Un simple ID. No tiene datos ni lógica.
```ts
const id = world.createEntity(); // → number
```
Archivo: `packages/core/src/ecs/Entity.ts`

### Componente (Component)
Datos puros, serializables.
```ts
interface Position { x: number; y: number; }
interface Velocity { vx: number; vy: number; }
```
Archivo: `packages/core/src/ecs/Component.ts`

### Sistema (System)
Lógica que procesa entidades con ciertos componentes.
```ts
class MovementSystem extends System {
  update(world, dt) {
    for (const e of world.query(Position, Velocity)) {
      const p = world.get(e, Position);
      const v = world.get(e, Velocity);
      p.x += v.vx * dt;
    }
  }
}
```
Archivo: `packages/core/src/ecs/System.ts`

## 3. Composición > Herencia

Un "jugador que dispara y se mueve" = entidad con `Position + Velocity + Shooter + Health`. No hay clase `PlayerShooterMover`. Puedes quitar `Shooter` en runtime y deja de disparar.

## 4. Por qué ECS es ideal para juegos

- **Cache-friendly**: componentes del mismo tipo contiguos en memoria.
- **Serializable**: solo datos → snapshot trivial.
- **Determinista**: sistemas puros sobre datos.
- **Paralelizable**: sistemas independientes.

## 5. ArcadeKernel: typed ECS

ArcadeKernel tipa componentes y eventos:
```ts
type MyComponents = { Position: Position; Velocity: Velocity };
const world = new World<MyComponents, MyEvents>();
```
Ver `packages/core/src/ecs/World.ts`.

## 6. Queries

```ts
world.query(Position, Velocity) // entidades que tienen ambos
```
Archivo: `packages/core/src/ecs/Query.ts`.

## 7. Blueprints (plantillas)

Un blueprint define cómo crear una entidad preconfigurada:
```ts
blueprints.register("ball", (w) => {
  const e = w.createEntity();
  w.add(e, Position, {x:0,y:0});
  w.add(e, Velocity, {vx:1,vy:1});
  return e;
});
```
Archivo: `packages/core/src/ecs/BlueprintRegistry.ts`.

## 8. Command Buffer

No puedes añadir/quitar entidades mientras iteras. Se difiere:
```ts
world.commands.spawn("ball");
// se aplica al final del tick
```
Archivo: `packages/core/src/ecs/WorldCommandBuffer.ts`.

## Ejercicio 01

1. Lee `packages/core/src/ecs/World.ts` y `System.ts`.
2. Abre `src/games/asteroids/AsteroidsGame.ts` (o similar) y lista los componentes que usa.
3. Dibuja en papel el grafo de composición de un "asteroide": qué componentes tiene.

## Siguiente

→ `02-world-componentes.md`
