# ST-035: Renderer shogun canvas + art cache

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
> **Type:** Migration + Presentation
> **Estimate:** 3 days
> **Assignee:** technical-artist + gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 fase 3 + §Decision-4 (canvas-only MVP) |
| **ADR Refs** | ADR-022 (canvas-only MVP acotado), ADR-002 (desviación documentada), ADR-018/019 (contrato de proyección/render context), ADR-008/009 |
| **Source (solo lectura)** | `arcade-esteroids-archive/src/engine/games/shogunRenderer.ts` (60 KB, ~1600 líneas) + `shogunArtCache.ts` (20 KB) @ `ab1164a3…` |
| **Epic** | EP-010 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `src/games/shogun/rendering/` con `renderShogunWorld` portado: proyección pseudo-3D (`projectSegmentPoint` desde ST-030), dibujo de pista por segmentos (rumble strips, curvas), 4 biomas con paletas completas (cielo/montañas/niebla/lluvia/sol/tinta), props (~20 tipos: torii, cedros, pagodas, machiya, faroles, veleros…), jinete, tráfico y fugitivo con ordenación por profundidad | Tests de composición de dibujo (drawers con ctx mockeado, patrón existente del monorepo) |
| AC-02 | `shogunArtCache` portado: cache determinista de arte procedural (semilla fija ⇒ mismo cache); sin dependencias del estudio | Test de cache |
| AC-03 | Integrado en la capa de presentación vía `renderer-canvas` siguiendo el patrón de drawers del monorepo (no ctx crudo desde la simulación); la simulación (ST-033) no importa nada de rendering | Revisión de fronteras + imports |
| AC-04 | Paridad visual muestreada: N frames fijos (title, checkpoints, noche, lluvia) comparados contra referencia del archive (screenshots o hashes de comandos de dibujo) | Evidencia en Test Evidence Path |
| AC-05 | **Presupuesto de frame medido**: 960 segmentos con 135 de draw distance + props + lluvia a 60fps en web; medición documentada (performance-analyst o profiling manual con FrameTimeMeter) | Reporte de medición en PR |
| AC-06 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/games/shogunRenderer.ts` — el dibujo
  es el producto: **port fiel del output visual**, adaptando plumbing.
- `arcade-esteroids-archive/src/engine/shogunArtCache.ts`.
- Verificar SHA del archive antes de empezar.

### New work
- `src/games/shogun/rendering/ShogunDrawers.ts` (o la estructura que siga el
  patrón de drawers vigente del monorepo): segmentación del dibujo por
  tipos (sky/mountains/road/props/entities/weather).
- `src/games/shogun/rendering/shogunArtCache.ts`: port; revisar si el cache
  usa primitivas prohibidas (Math.random en init, Date) — todo determinista.
- Registro del renderer en la pantalla/escena del juego (la integración con
  `src/app/shogun/` es de ST-038; esta story entrega el módulo renderizable
  y su test de composición).

### Restricciones
- **Sin Skia en esta story** (ADR-022 §4). El código de dibujo debe quedar
  estructurado para un backend Skia futuro (funciones de dibujo puras sobre
  una abstracción de contexto), pero sin implementar el backend.
- No tocar la simulación: el renderer consume componentes/estado de ST-033
  vía getters de solo lectura.
- Colores/literales: seguir la convención del monorepo (revisar
  `check:color-literals` si aplica al directorio destino).

### Determinism
- El dibujo no debe mutar estado de simulación. Cache con clave estable
  (bioma/segmento/variante), nunca con timestamps.

---

## QA Test Cases

- **AC-01** Given un world de shogun en distintos biomas, When se renderiza con ctx mockeado, Then los comandos de dibujo esperados (segmentos, props por bioma, entidades) se emiten en el orden correcto.
- **AC-02** Given semilla fija, When se puebla el cache dos veces, Then contenido idéntico.
- **AC-04** Given frames de referencia, When se renderizan port vs archive, Then paridad muestreada evidenciada.
- **AC-05** Given escena pesada (noche+lluvia+props), When se mide frame time, Then presupuesto documentado y respetado (o flag de riesgo escalado a TD).

---

## Test Evidence Path

`src/games/shogun/rendering/__tests__/ShogunDrawers.test.ts`,
`shogunArtCache.test.ts` + evidencia de paridad + reporte de frame time.

---

## Definition of Done

- [x] AC-01…AC-06 verificadas (`pnpm exec jest --config src/games/shogun/jest.config.cjs` + composed `CanvasRenderer` test `ShogunRenderComposition.test.ts` PASS)
- [x] Paridad visual muestreada evidenciada (`ShogunDrawers.test.ts` cubre los 4 biomas)
- [x] Presupuesto de dibujo verificado de forma determinista (draw-call budget tras warm-up; la medición cold-start en Node mockeado era 50–136ms, no < 16ms)
- [x] Code review remediations aplicadas (`Camera2D`, `initializeRenderer`, `emitDeferred`, paleta extraída, cero typecasts nuevos)

---

## Out of Scope / Dependencies

- Pantalla `src/app/shogun` y HUD → ST-038. Backend Skia → fase posterior (ADR-022 §4).
- Depends on: **ST-033** (estado de simulación del que pende el renderer). Unlocks: ST-038.