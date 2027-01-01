# ST-014: Investigate performance test instability

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE (2026-12-14 — diagnóstico cerrado en `production/qa/evidence/ST-014/report.md`; corrección derivada a ST-014A)
> **Type:** spike
> **Priority:** P3
> **Estimate:** 2 days (fase de medición; la corrección se re-estima con datos)
> **Assignee:** qa-lead
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-13

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | Estabilidad de la suite completa — flakes documentados en PASO B §B.5 (`docs/audit/EJECUCION_BASEGAME_LOG.md`) |
| **ADR Refs** | ADR-001 (ECS Architecture); presupuestos de rendimiento existentes en cada test |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, estrategia de verificación) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Fase de medición completada **sin tocar presupuestos**: recopilación de varias ejecuciones (CI y/o local controlado) de las suites sensibles con duración, dispersión y tasa de fallo por suite | Informe de medición enlazado desde el PR |
| AC-02 | Correlación analizada con carga/paralelismo del runner, orden de ejecución y recursos compartidos; causas confirmadas o descartadas con datos, no con intuición | Sección de análisis del informe |
| AC-03 | Línea base estadística establecida para cada suite sensible (p. ej. mediana y dispersión de ms/frame o de tiempos por segmento) | Tabla de línea base en el informe |
| AC-04 | Diagnóstico reproducible: se conoce qué condiciones disparan el flake y cuáles no | Pasos de reproducción escritos en el informe |
| AC-05 | Fase de corrección posterior (historia derivada si crece): presupuestos revisados solo con datos suficientes; prohibido bajar umbrales para ocultar regresiones | Esta historia se cierra con el diagnóstico; la corrección abre historia propia enlazada |

---

## Technical Specification

### Síntomas observados (PASO B §B.5)

Suite completa `pnpm run test:ci` en máquina con `loadavg` 24–38 (trabajo concurrente):

- Intento 1: único fallo `OnboardingSoakStress.test.ts` (degradación de rendimiento: 0.081 vs umbral 0.0486). Aislado: **PASS 7/7**.
- Intento 2: único fallo distinto, `packages/core/tests/stress.test.ts` (52.73 ms/frame vs presupuesto <50 ms con 1000 entidades — test que ni siquiera usa `BaseGame`). Aislado poco después: **PASS a 9.38 ms/frame**.
- En ambos intentos, los 3219 tests funcionales pasaron. La corrida pre-cambio del PASO A fue 557/557 verde.

Hipótesis inicial (a confirmar con datos): contención de CPU del entorno, no regresiones de producto.

### Fase 1 — Medición (esta historia)

- Suites objetivo: `OnboardingSoakStress.test.ts`, `packages/core/tests/stress.test.ts` y cualquier otro test con presupuesto temporal que aparezca en CI.
- Registrar: resultado, duración total, métrica exacta del presupuesto, sesgo (aislado vs suite completa vs CI), carga del runner y paralelismo del job.
- Repetir en condiciones controladas (aislado, tras calentamiento, con/sin carga inducida conocida) para aislar la variable.

### Fase 2 — Corrección (historia derivada)

Opciones según el diagnóstico: aislar presupuestos del ruido (más holgura justificada por datos), medir con percentiles en vez de una sola corrida, serializar suites sensibles, o aceptar presupuesto mayor con baseline publicada. Ninguna sin la fase 1.

### Fuera de alcance

- Optimizar el motor para "pasar" los presupuestos actuales sin diagnóstico.
- Tocar umbrales en esta historia.

---

## Test Evidence Path
`production/qa/evidence/ST-014/` (informe de medición + datos en bruto)

---

## Definition of Done

- [x] AC-01…AC-05 verificados (diagnóstico cerrado; corrección derivada a ST-014A) — evidencia y mapa AC en `production/qa/evidence/ST-014/report.md` §8
- [x] Ningún presupuesto temporal modificado por esta historia (sin cambios en tests ni configs de Jest)

## Out of Scope / Dependencies

- Independiente de ST-010…ST-013. No bloquea la corrección principal de lifecycle ni su verificación funcional.

## Notes

> Regla de la historia: primero medir, después decidir. Bajar un umbral para que CI deje de fallar sin saber por qué convertiría estos tests en decoración.

**Cierre (2026-12-14):** diagnóstico en `production/qa/evidence/ST-014/report.md`. Veredictos: H1 (contención sostenida) confirmada para `stress.test` (0 %→60 %→100 % de fallo idle→load8→load16); H3 (ventana de muestreo de ~0,12 ms dominada por cualquier stall) confirmada para el soak (5 % de falso fallo en idle en el probe nulo de 200 pares); H2 descartada como primaria; H4 contribuyente menor. Hallazgo extra: guarda de tendencia de `VerticalShmupPerfSoak` falló 1/3 en idle. Ejecución completa idle: PASS 578/578. Corrección derivada: **ST-014A**.
