# 02 — World, componentes y almacenamiento 🟢

## 1. `World`: el contenedor central

`World` gestiona:
- Entidades y sus componentes.
- Recursos globales (semillas RNG, config).
- Sistemas registrados.
- Event bus.
- Command buffer.

Archivo: `packages/core/src/ecs/World.ts`.

## 2. Almacenamiento de componentes

ArcadeKernel usa almacenamiento tipado por componente. Cada tipo de componente tiene su propio storage (mapa entidad→datos). Esto permite queries rápidas.

Ver `packages/core/src/ecs/storage/`.

## 3. Recursos del World

Datos globales no ligados a una entidad:
```ts
world.setResource("TouchInputState", touchState);
world.getResource("TouchInputState");
```
Ejemplo: semilla RNG, config de pantalla, input state.

## 4. Operaciones básicas

```ts
const e = world.createEntity();
world.add(e, Position, { x: 10, y: 20 });
const p = world.get(e, Position);   // mutar in-place
world.remove(e, Velocity);
world.destroyEntity(e);              // diferido vía command buffer
```

## 5. ComponentCloner

Para snapshots se clonan componentes en profundidad:
```ts
ComponentCloner.clone(pos)
```
Archivo: `packages/core/src/ecs/ComponentCloner.ts`. Crítico para rollback.

## 6. Tags

Componentes sin datos (flags):
```ts
world.add(e, DeadTag);
```
Archivo: `packages/core/src/ecs/TagComponent.ts`.

## 7. Buenas prácticas

- Componentes = datos puros, serializables (sin funciones, sin referencias DOM).
- Mutar componentes in-place en sistemas (no crear objetos nuevos por frame → GC).
- Usar pooling para entidades frecuentes (balas, partículas).

## Ejercicio 02

1. Lee `packages/core/src/ecs/World.ts` (métodos createEntity/add/get/query).
2. Busca usos de `setResource` en `src/games/` para ver qué recursos se comparten.
3. Implementa mentalmente: ¿cómo representarías un "power-up" como componente?

## Siguiente

→ `03-sistemas-y-schedule.md`
