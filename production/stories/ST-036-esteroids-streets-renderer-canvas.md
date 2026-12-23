# ST-036: Renderer streets canvas

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
> **Type:** Migration + Presentation
> **Estimate:** 2.5 days
> **Assignee:** technical-artist + gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 fase 3 + §Decision-4 (canvas-only MVP) |
| **ADR Refs** | ADR-022 (§4 canvas-only), ADR-002 (desviación documentada), ADR-018/019, ADR-008/009 |
| **Source (solo lectura)** | `arcade-esteroids-archive/src/engine/games/streetsRenderer.ts` (34 KB) @ `ab1164a3…` |
| **Epic** | EP-010 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `src/games/streets/rendering/` con los 6 dibujantes del original portados con paridad funcional: `drawStreetBackground` (backdrops por estilo: ciudad/puente/bar/dojo/ascensor/ático), `drawStreetProp`, `drawStreetPickup`, `drawFighter` (poses de combate), `drawStreetHud`, `renderStreetWorld` (ordenación por profundidad `sortEntitiesByDepth` + paletas por etapa) | Tests de composición con ctx mockeado (patrón monorepo) |
| AC-02 | Paletas de las 10 etapas (ST-031) aplicadas fielmente: neones, carteles (`StageSignSpec`), props rompibles y sus estados | Test por etapa (muestreado: 1, 5, 10) |
| AC-03 | Integrado vía `renderer-canvas` con drawers del monorepo; simulación (ST-034) sin imports de rendering | Revisión de fronteras |
| AC-04 | Paridad visual muestreada: frames fijos (una etapa por backdrop distinto + fight con props/pickups) vs referencia del archive | Evidencia en Test Evidence Path |
| AC-05 | Presupuesto de frame medido: escena completa (10+ entidades, props, partículas de hits) a 60fps web | Reporte de medición |
| AC-06 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/games/streetsRenderer.ts`.
- Verificar SHA del archive antes de empezar.

### New work
- `src/games/streets/rendering/StreetDrawers.ts`: port de los 6 dibujantes,
  organizados como drawers del monorepo (funciones puras de dibujo sobre
  contexto; sin estado).
- HUD del estudio (`drawStreetHud`): **no portar como overlay de juego** —
  el HUD de producción lo hace la pantalla (ST-038) con los componentes UI
  del monorepo. Portar solo lo estrictamente needed (vida del jugador,
  combo meter, timer) como referencia visual para ST-038, o descartar si el
  HUD del monorepo cubre el caso. Decisión registrada en el PR.

### Restricciones
- Sin Skia (ADR-022 §4); estructura preparada para backend futuro.
- El renderer consume estado de ST-034 de solo lectura; sin mutación.
- Convención de color/literals del monorepo aplicable al directorio.

---

## QA Test Cases

- **AC-01** Given worlds de distintas etapas, When renderizan con ctx mockeado, Then comandos esperados (backdrop, props, fighters ordenados por profundidad, pickups) en el orden correcto.
- **AC-02** Given etapas 1/5/10, When renderizan, Then paletas y signs del spec se aplican.
- **AC-04** Given frames de referencia, When port vs archive, Then paridad muestreada evidenciada.
- **AC-05** Given escena pesada, When se mide, Then presupuesto documentado.

---

## Test Evidence Path

`src/games/streets/rendering/__tests__/StreetDrawers.test.ts` + evidencia de
paridad + reporte de frame time.

---

## Definition of Done

- [x] AC-01…AC-06 verificadas (`pnpm exec jest --config src/games/streets/jest.config.cjs` + composed `CanvasRenderer` test `StreetsRenderComposition.test.ts` PASS)
- [x] Decisión sobre drawStreetHud registrada (`drawStreetHud` cableado como `streets_hud` `Render` entity con `ignoreCamera: true` e i18n `StreetsHudStrings`; HUD de barra superior en `src/app/streets/index.tsx`)
- [x] Code review remediations aplicadas (`Camera2D`, `registerWorldEffect`, `emitDeferred`, paleta extraída, cero typecasts nuevos)

---

## Out of Scope / Dependencies

- HUD/pantalla de producción → ST-038. Backend Skia → fase posterior.
- Depends on: **ST-034** (estado de simulación). Unlocks: ST-038.
- Paralelizable con ST-035 si hay dos devs.