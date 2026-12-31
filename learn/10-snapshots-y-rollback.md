# 10 — Snapshots, hashing y rollback netcode 🔴

## 1. WorldSnapshot

Representación serializable del estado completo del mundo:
```ts
const snap = world.createSnapshot(); // AoS o SoA
```
Archivo: `packages/core/src/snapshots/WorldSnapshot.ts`.

## 2. AoS vs SoA

- **AoS** (Array of Structures): array de objetos. Fácil de leer.
- **SoA** (Structure of Arrays): arrays por campo. Compacto para red.

## 3. Hashing (FNV-1a)

```ts
hashWorldSnapshot(snap) // → number
```
Usado para verificar que dos simulaciones son idénticas. Archivo: `packages/core/src/snapshots/SnapshotHash.ts`.

## 4. Rollback

Flujo del cliente:
1. Predice input localmente (aplica de inmediato).
2. Recibe snapshot del servidor (autoritativo).
3. Compara hash; si difiere, rebobina al tick del servidor y re-simula con inputs corregidos.

Requiere: determinismo perfecto + input ring buffer.

## 5. InputRingBuffer / PredictionBuffer

- `InputRingBuffer`: lookup O(1) de input por tick.
- `PredictionBuffer`: snapshots históricos para reconciliación.

Archivos: `packages/network/src/`.

## 6. ComponentCloner

Clonar componentes en profundidad para guardar snapshot. Crítico: si un componente tiene referencias mutables, el clon debe ser profundo.

## Ejercicio 10

1. Lee `WorldSnapshot.ts` y `SnapshotHash.ts`.
2. Busca `createSnapshot`/`restoreSnapshot` en el core.
3. Pregunta: ¿qué pasaría si un sistema guarda estado en una propiedad de instancia?

## Siguiente

→ `11-networking-y-multiplayer.md`
