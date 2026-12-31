# 04 — Game Loop, timestep fijo y determinismo 🟡

## 1. Por qué timestep fijo

Si actualizas con `dt` variable (tiempo real entre frames), un equipo lento simula menos pasos que uno rápido → divergencia. Timestep fijo (1/60 s) garantiza que todos ejecuten **los mismos pasos**.

## 2. GameLoop

```ts
const loop = new GameLoop({ fixedStep: 1/60 });
loop.onTick((dt) => world.update(dt));
loop.start();
```
Archivo: `packages/core/src/loop/GameLoop.ts`.

## 3. Acumulador (accumulator pattern)

```
accumulator += realDelta;
while (accumulator >= FIXED_STEP) {
  simulate(FIXED_STEP);
  accumulator -= FIXED_STEP;
}
render(interpolation);
```
Si el equipo va lento, se acumulan pasos pendientes (spiral of death → cap de pasos).

## 4. Determinismo: las reglas

1. **RNG aislado**: `world.gameplayRandom` (semilla) para gameplay; `world.renderRandom` para VFX.
2. **Sin `Math.random()`** en sistemas.
3. **Sin dependencia del tiempo real** (`Date.now()`) en simulación.
4. **Sin floats no deterministas** (evitar `Math.sin` cross-platform si es crítico; usar tablas).
5. **Orden de iteración estable** (no iterar sobre Sets/Maps sin orden).

## 5. FrameScheduler

Orquesta simulación vs render en distintas plataformas (web vs RN).
Archivo: `packages/core/src/loop/FrameScheduler.ts`.

## 6. Verificación de determinismo

ArcadeKernel calcula hash del snapshot cada tick y lo compara:
```ts
hashWorldSnapshot(snapshot)
```
Archivo: `packages/core/src/snapshots/SnapshotHash.ts`. Útil para detectar divergencia en tests.

## 7. Replays

Un replay = semilla + stream de inputs. Se reproduce re-ejecutando la simulación. Ver `packages/core/src/replay/`.

## Ejercicio 04

1. Lee `GameLoop.ts` y `FrameScheduler.ts`.
2. Busca `gameplayRandom` en el core; identifica dónde se instancia.
3. Experimento mental: si un sistema usa `Math.random()`, ¿qué rompe?

## Siguiente

→ `05-basegame-y-ciclo-de-vida.md`
