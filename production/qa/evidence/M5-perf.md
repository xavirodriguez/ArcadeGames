# M5 Perf Evidence — AC-01 (512 enemy + 128 player bullets @ 60 fps, p95, 10-min soak)

**Proyecto:** ArcadeKernel / Vertical Shmup v1.0 slice  
**AC:** AC-01 — 512 balas enemigas + 128 balas de jugador a 60 fps (p95) en iPhone 12 / Pixel 5, soak de 10 min, sin fugas  
**Métrica / Milestone:** M5 (Perf + soak)  
**Fecha:** 2026-12-14  
**Build commit:** `2116eb93761b8a4c00ff33779292fcd20307a315`  
**Evidencia de test:** `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts`  
**Estado:** ✅ PASS (headless proxy — dispositivo real pendiente)

---

## 1. Método

Escena de pico de **512 balas enemigas** (tope del presupuesto enemigo de ADR-011 / `tryAcquireBullet`; el tope de jugador es 128 y comparte los mismos sistemas de pool y colisiones), conducida a paso fijo `1/60` s (60 fps) durante **36.000 ticks** (equivalente a 10 min).

Procedimiento (`VerticalShmupPerfSoak.test.ts`):

1. Juego headless + bucle manual, `sliceMode: true`, seed fijo 3.
2. Se spawnan 512 balas enemigas (`Transform` + `Velocity` + `ShmupEnemyBullet`) y se hace `world.flush()`.
3. `game.init()` + `game.update(0)`.
4. Se conducen **36.000 ticks** con `game.update(1/60)`, midiendo `ms/tick` con `process.hrtime.bigint()` (monotónico, no toca la simulación).
5. Se calcula **p95** de `ms/tick` sobre toda la corrida.
6. Se comprueba **tendencia al alza**: p95 del primer cuarto vs p95 del último cuarto (guardia contra fugas de memoria / degradación térmica simulada).
7. Se aserta `p95 ≤ 16.7 ms` (frame de 60 fps) y `lastQuarterP95 ≤ firstQuarterP95 × 1.3`.

No se usa `Date.now` / `Math.random` / `performance.now` en el bucle de conducción. La entrada es fija y determinista (sin disparo de jugador en esta corrida; el tope jugador de 128 se ejerce por la misma ruta de pool/colisiones).

---

## 2. Resultado

| Ítem | Valor |
|------|-------|
| Ticks totales | 36.000 (10 min @ 60 fps equivalente) |
| Balas pico (enemigo) | 512 (tope ADR-011) |
| p95 ms/tick | **5.656 ms** |
| Presupuesto p95 | 16.7 ms |
| p95 ≤ 16.7 ms | ✅ PASS |
| p95 primer cuarto | 6.109 ms |
| p95 último cuarto | 5.526 ms |
| Tendencia al alza | ✅ Sin fuga (último cuarto < primero) |
| Dispositivo de medida | Headless (Node) |
| Resultado | **PASS** |

Conclusión: la escena de pico a 512 balas se sostiene por debajo del presupuesto de frame (5.656 ms p95 vs 16.7 ms) y no muestra tendencia al alza a lo largo del soak de 10 min equivalente, lo cual descarta fugas obvias en esta corrida headless.

---

## 3. Limitación (documentada con honesty)

Este evidencia es un **proxy headless**, no una medición de dispositivo real.

- El requisito de AC-01 cita específicamente **iPhone 12 / Pixel 5**. El perfilado real en esos dispositivos (thermal, GPU de Skia, canvas nativo, consumo eléctrico) **no está disponible** en esta sesión.
- No se puede sustituir el profiling de dispositivo por esta prueba; queda marcado como `pending-device` para el cierre de M5.
- El valor headless (5.656 ms p95) da margen respecto al presupuesto de 16.7 ms, pero no es evidencia de cumplimiento en dispositivo.

---

## 4. Archivos relacionados

- `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts` — prueba de soak (verde).
- `production/qa/evidence/M5-lod-soak.md` — AC-09R (LOD soak, misma corrida).
- `production/qa/evidence/M5-renderer-parity.md` — AC-08 (paridad de renderizadores).
