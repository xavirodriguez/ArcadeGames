# Epic: EP-010 — Migración de contenido arcade-esteroids (ArcadeKernel Studio)

> **Status:** COMPLETE (9/9 stories Complete; AC-07 profiled with low-end optimization follow-up logged)
> **Priority:** P1 (rescate con caducidad: el repo GitHub se elimina en pocas semanas; el espejo local es la fuente de verdad)
> **Estimated:** ~19 dev-days
> **Sprint Target:** sprint-007-esteroids-migration (propuesto)
> **Owner:** lead-programmer + gameplay-programmer + technical-artist
> **Governing ADR:** ADR-022
> **Created:** 2026-12-22

---

## Scope

Rescatar e integrar el contenido único del proyecto hijo `arcade-esteroids`
(ArcadeKernel Studio) antes de la eliminación del repositorio GitHub.

**Fuente de verdad (verificada 2026-12-22):**
`/Users/javierrodriguez/React-Projects/arcade-esteroids-archive`
@ `ab1164a3589797e63b1309e0edab942dfd4e47ba` (398 archivos, historia completa).
Verificar `git rev-parse HEAD` del archive antes de cada fase. **Prohibido**
importar en build algo del archive o de `vendor/` — es solo fuente de lectura.

| Entregable | Origen (archive) | Destino | Dependencies |
|------------|------------------|---------|--------------|
| Reglas shogun + tests | `src/engine/shogunRules.ts` (+test) | `src/games/shogun/` | — |
| Reglas + stages streets + tests | `src/engine/streetsRules.ts`, `streetsStages.ts` (+test) | `src/games/streets/` | — |
| Niveles asteroids + tests | `src/engine/asteroidsLevels.ts` (+test) | `src/games/asteroids/levels/` | EP-005 (asteroids existe) |
| `ShogunGame` ECS + golden determinism | `src/engine/games/shogun.ts` (subset de `shared.ts`) | `src/games/shogun/` | ST-030 |
| `StreetsGame` ECS + golden determinism | `src/engine/games/streets.ts` (subset de `shared.ts`) | `src/games/streets/` | ST-031 |
| Renderer shogun (canvas) + art cache | `games/shogunRenderer.ts`, `shogunArtCache.ts` | `src/games/shogun/rendering/` | ST-033 |
| Renderer streets (canvas) | `games/streetsRenderer.ts` | `src/games/streets/rendering/` | ST-034 |
| Sistema de niveles asteroids | lógica de `games/asteroids.ts` (variantes/OVNI/minas/jefes/desbloqueos) | `src/games/asteroids/` | ST-032 |
| Registro, pantallas, i18n, touch, smoke | — | `src/app/shogun/`, `src/app/streets/`, registry | todas |

### Exclusiones (ADR-022 §2)

`vendor/arcadekernel/` (nunca merge), 16 juegos duplicados del estudio,
`vfxEngine.ts`/`juiceChannel.ts`, `soundSynth.ts`, InspectorPanel,
codeGenerator, parámetros URL. Todo fuera de este epic.

---

## Governing ADRs

| ADR | Compliance |
|-----|------------|
| **ADR-022** | Alcance, topología (`src/games/`), canvas-only MVP, exclusiones, orden de fases |
| **ADR-001** | Reglas y controladores portados deben ser deterministas (`world.gameplayRandom`, nunca `Math.random`) |
| **ADR-004** | Timers en ticks, fixed timestep 1/60 |
| **ADR-007** | Shogun/streets viven en la app; server no los conoce |
| **ADR-002** | Desviación acotada: MVP canvas-only para estos dos juegos (Skia diferido) |
| **ADR-008/009** | Sin typecasts nuevos (ratchet); jscpd dentro del umbral |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Paridad determinista rota al adaptar controladores al `Schedule` | High | Critical | Golden tests por juego (10 seeds × 600 ticks) rojo→verde antes del renderer; snapshots del estudio como oráculo |
| Duplicación jscpd por port casi-literal | High | Medium | Reutilizar sistemas core/gameplay-kit antes que portar helpers; `check:duplication` en cada PR |
| `shared.ts` del estudio acopla 18 juegos | Medium | High | Portar solo el subconjunto consumido por shogun/streets |
| Renderers no profilados (960 segmentos shogun; streets con props+partículas) | Medium | Medium | Medición contra presupuesto de frame antes del registro final |
| Tests del estudio en Vitest con supuestos distintos | Low | Low | Conversión mecánica Vitest→Jest; assertions idénticas, sin reescribir expectativas |

---

## Stories

| Story ID | Título | Estimate | Fase | Status |
|----------|--------|----------|------|--------|
| ST-030 | Port reglas shogun + tests (Jest) | 1.5d | 0 | Complete |
| ST-031 | Port reglas + stages streets + tests (Jest) | 1.5d | 0 | Complete |
| ST-032 | Port asteroidsLevels + tests (Jest) | 1d | 0 | Complete |
| ST-033 | `ShogunGame` ECS + golden determinism | 3d | 1 | Complete |
| ST-034 | `StreetsGame` ECS + golden determinism | 3d | 1 | Complete |
| ST-035 | Renderer shogun canvas + art cache | 3d | 2 | Complete |
| ST-036 | Renderer streets canvas | 2.5d | 2 | Complete |
| ST-037 | Sistema de niveles en asteroids existente | 2.5d | 3 | Complete |
| ST-038 | Registro, pantallas src/app, i18n, touch, smoke tests | 2d | 4 | Complete |

> Las 9 stories están escritas. ST-033/034 son **adaptaciones arquitectónicas**
> (la fuente es closure-factory, no BaseGame/systems): golden determinism
> rojo→verde es la puerta obligatoria. ST-037 toca simulación con rollback
> netcode: revisión de superficie de red obligatoria en code review.

---

## Acceptance Criteria (epic level)

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Reglas portadas: mismas semillas ⇒ mismas pistas/combos/hitboxes que el estudio | Tests portados verdes desde ST-030/031/032 |
| AC-02 | Golden determinism por juego: 10 seeds × 600 ticks, hash idéntico en ejecución repetida | ST-033/034 |
| AC-03 | shogun y streets jugables en web (touch + teclado) vía `src/app/` | Playtest manual + smoke |
| AC-04 | Sistema de niveles asteroids verificado sector por sector (10 sectores) | ST-037 tests + QA |
| AC-05 | Cero imports de build al archive o `vendor/` | `grep` + guard en CI si procede |
| AC-06 | Guardrails verdes en cada PR | `check:agent-guardrails`, ratchet, `check:duplication` |
| AC-07 | Presupuesto de frame medido en shogun y streets (web, gama baja) | Medido vía `tmp-ep010-perf.spec.ts` en `production/qa/evidence/EP-010/frame-budget-ac07.md` (supera 16.7/33.3ms bajo throttle 4× — follow-up registrado en ADR-022) |

---

## Definition of Done (Epic Level)

- [x] 9 stories DONE; AC-01…AC-07 verificadas (`AC-07` medido con follow-up de optimización en gama baja)
- [x] shogun y streets registrados en el catálogo con config por defecto y sus params del estudio (`maxSpeed`, `trafficDensity`, … / `damageMult`, `enemySpeed`, `stage`, …)
- [x] i18n (es/en) y touch controls siguiendo el patrón de pantallas existentes (gate `useShowTouchControls`)
- [x] README por juego en `src/games/shogun/` y `src/games/streets/`
- [x] Nota de cierre en ADR-022 registrando desviaciones del MVP canvas-only y plan de fase Skia
- [x] El archive local puede marcarse como consumido (SHA fijado en ADR-022 preserva trazabilidad)

---

## Notes

> **Caducidad:** cada semana sin avanzar reduce el margen; el espejo local
> protege del borrado de GitHub, pero el trabajo debe ejecutarse mientras el
> contexto del estudio (DeepWiki, conversación con el autor) siga disponible.
>
> **Orden innegociable:** reglas+tests primero (verificables desde el día 1),
> golden determinism antes de renderers (el renderer enmascara divergencias
> de simulación).
>
> **Criterio de topología aportado (insumo W7-A):** `packages/games` ⇔
> multiplayer autoritativo. shogun/streets son single-player ⇒ `src/games/`.