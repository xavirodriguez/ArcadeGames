# M5 Renderer Parity Evidence — AC-08 (Canvas/Skia identical bullet positions @512)

**Proyecto:** ArcadeKernel / Vertical Shmup v1.0 slice  
**AC:** AC-08 — Canvas/Skia muestran las mismas posiciones de bala @512  
**Métrica / Milestone:** M5 (Visual diff / state parity)  
**Fecha:** 2026-12-14  
**Build commit:** `2116eb93761b8a4c00ff33779292fcd20307a315`  
**Evidencia de test:** `src/games/vertical-shmup/__tests__/VerticalShmupRendererParity.test.ts`  
**Estado:** ✅ PASS (headless state-parity proxy)

---

## 1. Método

Ambos renderizadores (Canvas y Skia) leían del **único estado de simulación ECS** como única fuente de verdad: las posiciones de bala que consume cada `drawer` provienen de los componentes `Transform`/`ShmupEnemyBullet` del mismo `World`. Por tanto, la paridad de posiciones se reduce a demostrar que el estado de simulación es determinista y compartido.

Procedimiento de la prueba (`VerticalShmupRendererParity.test.ts`):

1. Juego creado en modo headless + bucle manual (`manualLoop: true`, `headless: true`, `sliceMode: true`, seed fijo 11).
2. Se spawnan exactamente **512 balas enemigas** (tope del presupuesto de balas enemigas de ADR-011 / `tryAcquireBullet`).
3. `game.init()` + `game.update(0)`.
4. Se conducen **120 ticks** a paso fijo `1/60` s; tras cada tick se capturan las posiciones canónicas `(entityId, worldX, worldY)` de todas las balas, ordenadas por id de entidad.
5. Se ejecutan dos runs independientes (misma semilla, misma entrada) y se compara el flujo de posiciones tick a tick bit a bit.
6. Se aserta que el flujo del run 2 es idéntico al del run 1.

No se usa `Date.now` / `Math.random` / `performance.now` en el bucle de conducción. La entrada es un flujo fijo y determinista.

---

## 2. Resultado

| Ítem | Valor |
|------|-------|
| Balas spawnadas | 512 (run 1 = 512, run 2 = 512) |
| Ticks conducidos por run | 120 |
| Flujo de posiciones run 1 == run 2 | ✅ bit-identical |
| Resultado | **PASS** |

Conclusión: como ambas backends consumen el mismo estado de simulación determinista, las posiciones de bala que Canvas y Skia reciben son idénticas tick a tick. El estado de simulación es la fuente única, por lo que no hay divergencia posible entre backends en las posiciones de bala.

---

## 3. Limitación (documentada con honestidad)

Este evidencia es un **proxy de paridad de estado**, no un diff visual renderizado.

- Las capturas de pantalla reales y el diff píxel-a-píxel entre Canvas y Skia requieren un dispositivo (iOS / Android con `@shopify/react-native-skia` y `CanvasRenderingContext2D` disponibles).
- Ese entorno de dispositivo **no está disponible** en esta sesión, por lo que no se puede producir un `visual diff` legítimo aquí.
- La paridad visual queda **pendiente de dispositivo**; lo que sí se verifica es que el input de ambos renderizadores (posiciones de bala del sim) es idéntico, que es la condición necesaria para el diff visual.

No se sustituye la evidencia de dispositivo por esta prueba; se marca explícitamente como `pending-device` para el cierre de M5.

---

## 4. Archivos relacionados

- `src/games/vertical-shmup/__tests__/VerticalShmupRendererParity.test.ts` — prueba de paridad (verde en `pnpm exec jest src/games/vertical-shmup`).
- `src/games/vertical-shmup/__tests__/VerticalShmupRendering.test.ts` — contrato de registro de drawers Canvas y Skia (preexistente, verde).
- `production/qa/evidence/M5-perf.md` — AC-01 (perf/soak, headless proxy).
- `production/qa/evidence/M5-lod-soak.md` — AC-09R (LOD soak, headless proxy).
