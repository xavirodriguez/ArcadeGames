# M5 LOD Soak Evidence — AC-09R (No frameskip; LOD bajo carga)

**Proyecto:** ArcadeKernel / Vertical Shmup v1.0 slice  
**AC:** AC-09R — No frameskip; LOD bajo carga  
**Métrica / Milestone:** M5 (Perf + soak)  
**Fecha:** 2026-12-14  
**Build commit:** `2116eb93761b8a4c00ff33779292fcd20307a315`  
**Evidencia de test:** `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts`  
**Estado:** ✅ PASS (headless proxy — dispositivo real pendiente)

---

## 1. Método

Soak de carga sostenida sobre la escena de pico de **512 balas enemigas** (tope ADR-011), conducción a paso fijo `1/60` s durante **36.000 ticks** (10 min equivalente). Se verifica:

- **No frameskip:** cada tick se ejecuta completo a paso fijo; el simulador avanza un tick por `game.update(1/60)` sin saltos ni saltos de frame simulados.
- **LOD bajo carga / sin degradación:** se compara p95 de `ms/tick` del primer cuarto de la corrida contra el último cuarto; una corrida sin fugas no debe mostrar tendencia al alza.

Mismo procedimiento y números que M5-perf.md (AC-01), ya que ambas métricas se miden en la misma corrida headless.

---

## 2. Resultado

| Ítem | Valor |
|------|-------|
| Ticks totales | 36.000 |
| Balas pico | 512 (tope enemigo ADR-011) |
| p95 ms/tick | 5.656 ms |
| p95 primer cuarto | 6.109 ms |
| p95 último cuarto | 5.526 ms |
| Tendencia al alza | ✅ Ausente (último < primero) |
| Frameskip detectado | ❌ Ninguno (paso fijo 1/60 s por tick) |
| Resultado | **PASS** |

Conclusión: el simulador avanza a paso fijo sin frameskip y el costo por tick no crece a lo largo del soak (5.526 ms en el último cuarto frente a 6.109 ms en el primero), lo cual indica LOD estable bajo carga y sin fugas evidentes en esta corrida headless.

---

## 3. Limitación (documentada con honestidad)

Este evidencia es un **proxy headless**.

- El profiling real en **iPhone 12 / Pixel 5** (thermal throttling, GPU de Skia, comportamiento de LOD en dispositivo, frameskip real de la pipeline de renderizado nativo) **no está disponible** en esta sesión.
- No se sustituye la evidencia de dispositivo por esta prueba; queda marcado como `pending-device`.
- El headless confirma que la *simulación* no degrada ni salta frames a paso fijo, que es la condición necesaria (aunque no suficiente por sí sola) para el cumplimiento en dispositivo.

---

## 4. Archivos relacionados

- `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts` — prueba de soak (verde).
- `production/qa/evidence/M5-perf.md` — AC-01 (perf/soak, misma corrida).
- `production/qa/evidence/M5-renderer-parity.md` — AC-08 (paridad de renderizadores).
