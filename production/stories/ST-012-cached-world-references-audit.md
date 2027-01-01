# ST-012: Audit and migrate cached World references

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE (2026-12-13 — auditoría + migración clase C; evidencia en `production/qa/evidence/ST-012/audit-report.md`)
> **Type:** tech-debt
> **Priority:** P2
> **Estimate:** 3 days (auditoría + migración de lo identificado; re-estimar tras la auditoría)
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-13

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | Integridad del `World` tras restart — hallazgo B.7 (`docs/audit/EJECUCION_BASEGAME_LOG.md`); patrón getter en `docs/agents/OPERATING_CONTRACT.md` (fila Hit & Run) |
| **ADR Refs** | ADR-001 (ECS Architecture) |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, ciclo de vida de `World`) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Informe de auditoría que clasifica cada consumidor de `getWorld()`/`world` en: transitorio por llamada (seguro), prop evaluada en render (seguro si hay re-render), o captura longeva (problema) | Documento de auditoría enlazado desde el PR |
| AC-02 | Los consumidores problemáticos identificados se migran al patrón getter (`subscribeRenderFrames(getWorld: () => game.getWorld())` o equivalente) | Diff acotado a los consumidores del informe |
| AC-03 | Cada consumidor migrado tiene una prueba de que tras `restart()` lee/modifica el `World` nuevo y no el anterior | Tests por consumidor (integración o componente) |
| AC-04 | Los consumidores no migrados quedan listados con su justificación (seguros por transitorios o por re-render) | Sección en el informe de auditoría |
| AC-05 | Sin migración global indiscriminada: el diff no toca consumidores seguros | Revisión del PR contra AC-01 |

---

## Technical Specification

### Problema

`BaseGame.restart()` sustituye la instancia de `World` (`this.world = new World(...)`). Cualquier consumidor que capture la referencia anterior —efectos, suscripciones, memos, estado de hooks— sigue operando sobre el mundo saliente (posiblemente destruido). El patrón correcto ya existe: funciones getter perezosas, como `subscribeRenderFrames(getWorld)` en `src/games/shared/rendering/subscribeRenderFrames.ts`.

### Candidatos conocidos a auditar (no exhaustivo; la auditoría manda)

- Props `world={game.getWorld()}` en pantallas de `src/app/**` (evaluadas en render; verificar que exista re-render tras restart en cada pantalla).
- Hooks que reciben el mundo como valor: `useMissionHud({ world })` (`src/app/asteroids/index.tsx:329`, `src/hooks/useMissionHud.ts`).
- Capturas en handlers/transitorios (p. ej. `src/app/hitandrun/index.tsx`, `src/hooks/outrun/useOutrunHaptics.ts` vía ref): presumiblemente seguros, confirmar.
- Renderers que se suscriben al `World` recibido por props una sola vez.

### Trabajo

1. Auditoría con la clasificación de AC-01 (incluir `game.world` directo además de `getWorld()`).
2. Migración solo de los clasificados como problema, al patrón getter existente.
3. Tests de restart por consumidor migrado (AC-03).

### Relacionado, fuera de alcance

- Los listeners **externos** del `EventBus` del juego se pierden en restart por `eventBus.clear()` (no se re-suscriben solos): limitación registrada en `docs/audit/INVESTIGACION_BASEGAME.md` §5. Es un problema de identidad del bus, no del `World`; se enlaza como referencia y se decidirá si merece historia propia. No mezclar en esta migración salvo que la auditoría demuestre que comparten consumidor y corrección.

---

## Test Evidence Path
`production/qa/evidence/ST-012/` (informe de auditoría + tests por consumidor)

---

## Definition of Done

- [x] AC-01…AC-05 verificados (informe §8 en `production/qa/evidence/ST-012/audit-report.md`)
- [x] Informe de auditoría merged; migraciones limitadas a lo clasificado como problema
- [x] Suites afectadas y `check:agent-guardrails` en verde (`test:games:ci` 353/2057, `ci` completo)

## Out of Scope / Dependencies

- Independiente de ST-011 (kernel) y ST-013 (WebAudio). No bloquea la corrección principal.
- No incluye cambio de semántica del `EventBus` (ver §5 de `docs/audit/INVESTIGACION_BASEGAME.md`).

## Notes

> Regla de la historia: primero auditar, después migrar. Una migración global sin clasificación convertiría esta historia en una refactorización del motor, que es justo lo que se quiere evitar.
