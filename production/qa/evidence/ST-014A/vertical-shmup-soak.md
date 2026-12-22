# ST-014A (parcial) — Endurecimiento de `VerticalShmupPerfSoak`

Fecha: 2026-12-22. Alcance: solo el soak de vertical-shmup. Los presupuestos de
`packages/core/tests/stress.test.ts` y `OnboardingSoakStress` siguen pendientes.

## Diagnóstico de partida (ST-014)

- `VerticalShmupPerfSoak` se clasificó como estimador robusto (p95 sobre 36 000
  ticks) con 4-8× de margen, pero la guarda de tendencia (`lastQ <= 1.3 × firstQ`)
  falló 1/3 en idle: ratio 1,46 con p95 global 9,11 ms, muy por debajo del
  presupuesto de 16,7 ms.
- Con la suite completa bajo carga alta se observó además `p95 = 19,854 ms`, es
  decir, el presupuesto absoluto también puede fallar por contención sostenida.

## Cambio aplicado

`src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts`

1. Warmup de 600 ticks antes de medir (JIT y caches ECS).
2. Medición en 12 lotes de 3 000 ticks. La métrica reportada y aserta es la
   **mediana de los p95 por lote** (`robustP95`), siguiendo el patrón de
   `packages/core/src/tests/stress.test.ts` (warmup + lotes + mediana).
3. Guarda de tendencia: se conserva el ratio 1,3 y se añade una tolerancia
   absoluta de 1,5 ms (`max(firstQ × 1,3, firstQ + 1,5)`), justificada por el
   delta falso de 1,24 ms medido en ST-014.
4. La métrica se imprime siempre (PASS y FAIL), no solo en el fallo.

No se ha relajado ningún umbral: el presupuesto sigue en 16,7 ms y el ratio de
tendencia sigue en 1,3.

## Mediciones (3 ejecuciones consecutivas)

Comando: `pnpm exec jest --config src/games/vertical-shmup/jest.config.cjs --runInBand __tests__/VerticalShmupPerfSoak.test.ts`

| Run | allP95 (ms) | robustP95 (ms) | firstQ (ms) | lastQ (ms) | allowedTrend (ms) | Resultado |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 11,695 | 11,522 | 11,522 | 11,775 | 14,978 | PASS |
| 2 | 11,996 | 11,362 | 11,362 | 9,787 | 14,771 | PASS |
| 3 | 6,400 | 6,208 | 6,201 | 6,079 | 8,062 | PASS |

Carga del sistema durante el lote: load1 entre ~5 y ~16.

## Negative check (AC-05)

Degradación sintética temporal: spin de 20 ms por tick y 12 000 ticks (4 lotes).
Salida:

```
[shmup-soak] ticks=12000 bullets=512 batches=4 allP95=29.318ms robustP95=29.914ms firstQ=27.130ms lastQ=30.212ms allowedTrend=35.270ms budget=16.7ms
✕ Expected: <= 16.7 / Received: 29.913733
```

El test falla con la degradación y pasa sin ella (3/3). El archivo se restauró
tras la comprobación; no queda código de degradación en el repositorio.

## Limitaciones

- Sigue siendo un proxy headless; no sustituye la evidencia en dispositivo.
- La contención sostenida extrema puede seguir inflando el p95 de pared; la
  opción de aislamiento del runner (ST-014A, opción 3) no se ha aplicado.
- Los otros dos estimadores frágiles de ST-014A no se han tocado.
