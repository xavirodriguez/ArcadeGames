# ST-014A: Harden temporal-budget tests against runner load (derived from ST-014)

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** TODO
> **Type:** tech-debt
> **Priority:** P3
> **Estimate:** _a re-estimar con los datos de ST-014 (ver informe)_
> **Assignee:** qa-lead
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-14
> **Derived from:** ST-014 (spike de medición — esta historia NO se ejecuta bajo ST-014)

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | Estabilidad de la suite completa — flakes de presupuesto temporal (§B.5); diagnóstico ST-014 |
| **ADR Refs** | ADR-001 (ECS Architecture); presupuestos existentes en cada test |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, estrategia de verificación) |
| **Epic** | EP-001 |
| **Evidence** | `production/qa/evidence/ST-014/report.md` (líneas base, correlación con carga, pasos de reproducción) |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Cada presupuesto temporal endurecido usa un estimador robusto (mediana/best-of-N lotes o percentil), alineado con los patrones ya probados en `core/src/tests/stress.test.ts`, `PlatformerStompSystem` y `VerticalShmupPerfSoak` | Diff del test + justificación con la línea base de ST-014 |
| AC-02 | Ningún umbral se relaja sin datos: cualquier cambio de presupuesto cita mediana/p95 de ST-014 y su margen resultante | Tabla antes/después en la evidencia de esta historia |
| AC-03 | La métrica medida se imprime/loguea siempre (observabilidad en PASS), no solo en FAIL | Salida de Jest en la evidencia |
| AC-04 | Estabilidad demostrada: las suites endurecidas pasan N ejecuciones consecutivas bajo carga inducida conocida (harness de ST-014) sin falsos fallos, y siguen fallando ante una degradación real inducida (negative check) | Registros del harness reutilizado |
| AC-05 | La detección de regresión real no se debilita: una degradación sintética (p. ej. ×3 en el coste medido) sigue siendo detectada | Negative check documentado |

---

## Technical Specification

### Diagnóstico de partida (ST-014, resumen)

_PENDIENTE DE CIFRAS FINALES DEL INFORME ST-014. No implementar ninguna opción sin este resumen cerrado._

### Opciones a decidir con el informe en la mano (no precocinar)

1. **Endurecer el estimador** de `packages/core/tests/stress.test.ts` (clase A: media única de 60 frames → mediana de lotes, con warmup, patrón ya usado en `core/src/tests/stress.test.ts`).
2. **Endurecer el ratio** de `OnboardingSoakStress`: baseline/post con mediana de lotes (y ventana mayor que 60 muestras), y/o presupuesto absoluto alineado con los de `PlatformerOnboarding` (seg <0.05 ms, hint <0.1 ms, best-of-5) además del ratio anti-degradación.
3. **Aislamiento en el runner**: serializar las suites sensibles o marcarlas para que no compartan corrida con trabajo concurrente (si ST-014 muestra que ni el estimador endurecido basta bajo contención extrema).
4. **Holgura justificada**: subir umbrales solo hasta el margen que fije la línea base medida (p95 × factor), nunca «para que pase».

### Fuera de alcance

- Optimizar el motor para «pasar» presupuestos.
- Tocar esta historia desde ST-014 (separación fase 1 / fase 2).

---

## Test Evidence Path
`production/qa/evidence/ST-014A/` (antes/después, harness reutilizado, negative check)

---

## Definition of Done

- [ ] AC-01…AC-05 verificados
- [ ] Regresión real sigue detectándose (negative check en verde-rojo-verde documentado)

## Out of Scope / Dependencies

- Depende de ST-014 cerrado. Independiente de ST-010…ST-013.

## Notes

> Regla heredada de ST-014: prohibido bajar umbrales para ocultar regresiones. Si un endurecimiento deja de detectar una degradación real, la cura es peor que el flake.
