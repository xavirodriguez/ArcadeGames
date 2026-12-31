# Retrospectiva de propuestas de ingeniería — ArcadeGames

**Fecha:** 2026-12-31  
**Repositorio:** [xavirodriguez/ArcadeGames](https://github.com/xavirodriguez/ArcadeGames)  
**Rama revisada:** `master`  
**HEAD revisado:** [`4521930bc03731b8baaf53cee7090335c7b95527`](https://github.com/xavirodriguez/ArcadeGames/commit/4521930bc03731b8baaf53cee7090335c7b95527)  
**Ventana retrospectiva principal:** 2026-11-21 a 2026-12-31, incorporando iniciativas anteriores que seguían activas.  
**Método:** contraste de conversaciones recuperables, PRs/estados de merge, issues abiertos, commits recientes, archivos de implementación, ADRs y ledgers. No se ejecutaron tests ni workflows durante esta retrospectiva.

## 1. Resumen ejecutivo

La revisión muestra cuatro patrones:

1. **Varias propuestas sí se convirtieron en cambios sustanciales de ingeniería.** Destacan los contratos de ejecución/snapshot de Core (#1301–#1306), la consolidación del pipeline de sprites (#1312/#1314), la arquitectura regional y la mejora visual de OutRun (#1321/#1323), la wiki de arquitectura (#1335), la frontera de localización (#1339) y la nueva superficie procedural 2D (#1341).
2. **Algunos roadmaps se quedaron en documentación o fueron cerrados sin merge.** El caso más claro es el Engineering Mastery Roadmap: PR #1296 está cerrada con `merged=false`, y `docs/agents/ENGINEERING_MASTERY_ROADMAP.md` no existe en el HEAD revisado. No debe contarse como entregado.
3. **La deuda transversal más importante sigue siendo la integración real y verificable.** El inventario VFX/Visual Lab ha avanzado mucho, pero no equivale a que todos los efectos estén conectados a eventos de gameplay. El roadmap Game Feel v2 conserva Gate 0 sin aprobar y la auditoría de audio sigue parcial.
4. **Hay trabajo abierto que no debe duplicarse.** Los issues #1330–#1333, #1236 y #1190 siguen siendo referencias de seguimiento. #1344 está abierta y ya contiene el informe diario del 31/12.

### Corrección de estado especialmente importante

| Iniciativa | Lo que parecía | Estado comprobado |
|---|---|---|
| Engineering Mastery Roadmap / PR #1296 | Roadmap integrado | **Cerrada sin merge**; archivo ausente en master |
| Wiki de arquitectura / PR #1335 | Propuesta documental | **Integrada**; 219 páginas y 11 repo notes declaradas |
| Deep Shared Utility Systems / PR #1334 | Trabajo de wiki | **Cerrada sin merge**, alcance incorrecto; sustituida por #1335 |
| HUD F6 | Parte de una hoja de ruta | **Pendiente**; los 14 juegos restantes no tienen inventario/cambio de fieldMode demostrado |
| RRI-00 | Investigación del stall | **Parcial**; piloto web/Canvas ejecutado, incidente original sin causa raíz |
| VFX 2.0 | Catálogo de efectos | **Gran parte implementada**, pero el wiring universal de gameplay y el contrato global de Game Feel siguen incompletos |

## 2. Inventario por iniciativa

## 2.1 Core, ECS, determinismo y contratos de ejecución

**Estado global: mayoritariamente implementado; quedan contratos de rollback y deuda de integración por cerrar.**

| Propuesta / recomendación | Evidencia actual | Estado | Lectura |
|---|---|---|---|
| Separar entrypoint de simulación y dependencias de plataforma | PR [#1301](https://github.com/xavirodriguez/ArcadeGames/pull/1301): subpath `@tiny-aster/core/simulation`, exports explícitos y smoke test de dependencias | Implementado | Se creó la frontera de simulación sin romper el entrypoint general. |
| Hacer imports de simulación browser-safe | PR [#1304](https://github.com/xavirodriguez/ArcadeGames/pull/1304): Query/GameLoop y guard de grafo transitivo | Implementado | Se cubrieron accesos a `process` y dependencias no permitidas. |
| Endurecer snapshot restore y CommandBuffer | PR [#1302](https://github.com/xavirodriguez/ArcadeGames/pull/1302) | Implementado | Validación previa, coherencia de metadatos y limpieza de comandos ante fallo. |
| Formalizar contexto de ejecución manual, ticks y RNG | PR [#1306](https://github.com/xavirodriguez/ArcadeGames/pull/1306) | Implementado | `runInUpdateContext`, `runManualUpdate`, flush diferido y separación de RNG de gameplay/presentación. |
| Recuperar tipado de viewport config en builders | PR [#1328](https://github.com/xavirodriguez/ArcadeGames/pull/1328) | Implementado | Sustituyó la PR #1327, que quedó supersedida. |
| Restaurar determinismo del rollback de combate | Issue [#1190](https://github.com/xavirodriguez/ArcadeGames/issues/1190), más corrección y pruebas documentadas en `juice-consolidation-ledger.md` el 12/12 | Implementación/test corregidos; issue sigue abierto | El ledger documenta hash canónico y Case 8; la issue no está cerrada. Confirmar si falta cierre administrativo o aceptación adicional. |
| Reforzar determinismo multi-seed/multi-renderer y pruebas property-based | Recomendado en la evolución de FRACTURE/ArcadeKernel y roadmap de ingeniería | Parcial / pendiente | Hay tests deterministas específicos y guards, pero no se ha demostrado una matriz general completa de seeds × juegos × renderers. |

**Conclusión:** el núcleo recibió trabajo real y relevante. No recomendaría reabrir una iniciativa genérica de “mejorar determinismo”. El siguiente paso debe partir de los gaps concretos de rollback, serialización, identidad de eventos y consumidores de producción.

## 2.2 Fiabilidad, bloqueos y runtime liveness

**Estado: investigación parcial; no se ha demostrado que el incidente original esté resuelto.**

### Lo que sí se hizo

- [PR #1295](https://github.com/xavirodriguez/ArcadeGames/pull/1295) integrada el 19/12, dentro del ciclo de estabilización.
- Se añadió `docs/audit/2026-12-19-rri-00a-viewport-stall-inventory.md`, que inventaría loop, scheduler, lifecycle, renderer, diagnósticos y límites asíncronos.
- Se añadieron pruebas:
  - `packages/core/tests/liveness.test.ts`
  - `packages/games/src/asteroids/__tests__/liveness/basic-soak.test.ts`
- El documento RRI registra PASS histórico para 6 suites core / 76 tests y 2 pruebas de soak de Asteroids.
- Se creó `e2e/tmp-rri00b-liveness.spec.ts`, un piloto temporal web/Canvas:
  - Frogger: 3/3 ejecuciones limpias con señal de progreso de simulación.
  - Pong: 3/3 ejecuciones limpias de rAF, pero **progreso de simulación NOT_MEASURED**.
- El inventario reconoce que el watchdog en el mismo hilo JS no detecta un bloqueo del propio hilo.

### Lo que sigue pendiente

- No se ha identificado la causa raíz del stall original.
- La matriz nativa/Skia no se ejecutó.
- No se ha probado la combinación de lifecycle foreground/background, restart, resize y renderer bajo las condiciones del incidente.
- El spec E2E es temporal y está excluido del descubrimiento normal.
- No hay evidencia de un protocolo completo de fault injection, soak multi-plataforma o telemetría de progreso presentada por el renderer.

### Error de estado detectado

La PR [#1296](https://github.com/xavirodriguez/ArcadeGames/pull/1296) se creó como draft, pero GitHub informa `state=closed`, `merged=false`. El archivo que decía añadir, `docs/agents/ENGINEERING_MASTERY_ROADMAP.md`, no está presente en `master`. Tampoco aparece el enlace en el `AGENTS.md` actual.

Por tanto:
- La propuesta de roadmap de aprendizaje no está integrada.
- No contar Sentry, OpenTelemetry/Grafana, Stryker ni el paquete de diagnósticos propuesto como adoptados.
- La política de preferir Jest/Playwright y profiling existente antes de añadir herramientas sí es coherente con el Operating Contract, pero no demuestra que el roadmap haya aterrizado.

**Prioridad pendiente:** continuar desde RRI-00B/RRI-00C con la condición de no añadir instrumentación genérica hasta obtener una reproducción o una decisión explícita basada en evidencia.

## 2.3 Game Feel, Juice, VFX y audio

**Estado: VFX muy avanzado; Game Feel transversal y audio siguen parciales.**

### VFX

El ledger `docs/agents/vfx-evolution-ledger.md` registra una evolución sustancial:

| Unidad | Estado documentado al 08/12 | Evidencia |
|---|---|---|
| U1 — Blend mode y adapters | Implementado | `DrawAdapter.ts`, adapters Canvas/Skia y tests |
| U2 — Política de blend por perfil | Implementado | `VFXEffectIR.ts`: arcade-neon aditivo y sumi-e source-over |
| U3 — Anticipation/residual | Implementado | `vfx-timeline.ts` y tests |
| U4–U5 — Nuevas fases en drawers | Implementado | drawers modulares y golden de 79 efectos |
| U6 — Telegraph opcional | Implementado | `JuiceOrchestrator.ts`, tests |
| U7–U9 — Trails | Implementado | `TrailComponent`, `TrailSystem`, `TrailDrawer`, Canvas/Skia, Asteroids |
| U10 — Visual Lab 2.0 | Implementado | simulación ECS, presupuesto y post-process |

PRs relevantes:
- [#1177](https://github.com/xavirodriguez/ArcadeGames/pull/1177): blend mode.
- [#1188](https://github.com/xavirodriguez/ArcadeGames/pull/1188): primera tanda de diez efectos.
- [#1221](https://github.com/xavirodriguez/ArcadeGames/pull/1221): veinte efectos adicionales, presets y smoke coverage.
- [#1335](https://github.com/xavirodriguez/ArcadeGames/pull/1335): wiki y mapa de dominios.

La evidencia de catálogo distingue 79 drawers registrados y expuestos en Visual Lab de 59 casos en la golden histórica. Los 20 efectos añadidos tienen smoke coverage; no se debe interpretar el número 79 como 79 pixel-goldens.

### Juice / hit-stop

Trabajo integrado:
- Freeze canónico en `GameplayFreeze` y scheduler.
- Política `JuiceHitStopPolicy` para prioridad/owner/cooldown.
- Snapshot/hash AoS/SoA y replay.
- Shake con unidades públicas en ms y almacenamiento ECS en segundos.
- Retirada del canal huérfano `HitRunScreenShake`.
- Migración de Pong y Arkanoid.
- Reconciliación posterior de Asteroids headless y hashes.

Pendiente:
- [Issue #1330](https://github.com/xavirodriguez/ArcadeGames/issues/1330) sigue abierto para inventariar todos los productores de `GameplayFreeze`, composición de `HitStopSystem`, actualizar ledger, migrar violaciones confirmadas y añadir integración.
- La auditoría histórica de Juice mantiene F7 pendiente y F8 aplazada.
- No se debe asumir que la migración de Space Invaders registrada en el ledger VFX elimina la necesidad de cerrar #1330: el issue pide una revalidación exhaustiva de todos los escritores y composiciones.
- Hit & Run tiene freeze core, pero su integración con el arbitraje canónico debe distinguirse de una integración real con `HitStopSystem`.

### Game Feel v2 y PresentationGateway

`docs/roadmaps/game-feel-architecture-v2.md` sigue indicando **Fase 0 documental en curso y Gate 0 no aprobado**.

Quedan sin cierre demostrado:
- Identidad determinista de ocurrencia/evento para deduplicación.
- Auditoría completa de rollback/predicción en rutas de producción.
- Inventario transversal de audio.
- Consumidor de audio independiente integrado con PresentationGateway.
- Piloto vertical completo con VFX, audio, shake y Canvas/Skia.

No confundir el VFX Visual Lab con la finalización de Game Feel v2.

### Audio y música

La recomendación de auditar ownership, pausa, hit-stop, replay, BGM/SFX y rutas legacy sigue pendiente en términos transversales. El ledger reconoce que `IAudioPlayer` no especifica toda la política temporal y que el inventario de productores/consumidores está incompleto.

No hay evidencia suficiente para marcar como entregado:
- Un consumidor de audio común protegido por PresentationGateway.
- Una política global comprobada para sonidos ya iniciados durante pausa/hit-stop.
- Supresión completa de SFX en rollback para todas las rutas directas.
- Un mapa exhaustivo de BGM, SFX y aliases inyectados.

## 2.4 Animación y movimiento

**Estado: A1–A3 y B2–B3 integrados; B4 y D no demostrados como completados.**

| Propuesta | PR / evidencia | Estado |
|---|---|---|
| A1 — Lifecycle de clips no-loop | [#1229](https://github.com/xavirodriguez/ArcadeGames/pull/1229) | Implementado |
| A2 — Locomoción y facing del Samurai | [#1231](https://github.com/xavirodriguez/ArcadeGames/pull/1231) | Implementado |
| A3 — Hurt/stagger y recuperación | [#1243](https://github.com/xavirodriguez/ArcadeGames/pull/1243) | Implementado |
| B2 — Canales de escala base vs Juice | [#1245](https://github.com/xavirodriguez/ArcadeGames/pull/1245), seguimiento [#1247](https://github.com/xavirodriguez/ArcadeGames/pull/1247) y [#1248](https://github.com/xavirodriguez/ArcadeGames/pull/1248) | Implementado |
| B3 — Smoothstep compartido | [#1246](https://github.com/xavirodriguez/ArcadeGames/pull/1246) | Implementado |
| B4 — Integración Game Feel | Ledger de animación | Diferido / pendiente |
| D — Integración Visual Lab | Ledger de animación | Pendiente |

La recomendación de no crear un segundo runtime de animación se ha respetado: el trabajo usa componentes/canales existentes y mantiene separación entre gameplay, playback, presentación, Juice y VFX.

## 2.5 HUD, UX, accesibilidad y controles

**Estado: las fases iniciales están implementadas; el rollout global F6 y el backlog de accesibilidad siguen pendientes.**

Evidencia integrada:
- [#1258](https://github.com/xavirodriguez/ArcadeGames/pull/1258): F0, geometría, test IDs y baseline E2E.
- [#1259](https://github.com/xavirodriguez/ArcadeGames/pull/1259): spawn/respawn desde world dimensions.
- [#1260](https://github.com/xavirodriguez/ArcadeGames/pull/1260): BackButton y header en flujo.
- [#1261](https://github.com/xavirodriguez/ArcadeGames/pull/1261): HudAlertRail, alertas y migración piloto.
- [#1272](https://github.com/xavirodriguez/ArcadeGames/pull/1272): contrato viewport/cámara/coordenadas para tres juegos.
- [#1322](https://github.com/xavirodriguez/ArcadeGames/pull/1322): corrección de layout de menú móvil de Asteroids.
- [#1326](https://github.com/xavirodriguez/ArcadeGames/pull/1326): viewport/campaña y overlays de Asteroids.

El documento `design/ux/hud.md` conserva como pendiente F6:
- Inventario de los 16 juegos.
- Asignación por juego de `fieldMode` y políticas `extend/bleed`.
- Tokens tipográficos y guard de z-index literal.
- Migración de los 14 juegos restantes.

Backlog de Iteración 2:
- Cola avanzada de prioridad en HudAlertRail.
- Atenuación temporal.
- Tema de alto contraste con objetivo 7:1.
- Navegación gamepad en HUD y menús.
- Catálogo de patrones de interacción.

La paridad nativa Skia y la navegación completa por gamepad no deben marcarse como verificadas únicamente por E2E web.

## 2.6 Renderizado, viewport y Canvas/Skia

**Estado: viewport/cámara y superficie 2D compartida integrados; quedan garantías de paridad y lifecycle.**

- [PR #1272](https://github.com/xavirodriguez/ArcadeGames/pull/1272) implementa la proyección única, safe-area aplicada una vez, dimensiones de viewport explícitas y pruebas de cámara/inversa.
- [PR #1341](https://github.com/xavirodriguez/ArcadeGames/pull/1341) integra `@arcadekernel/renderer-2d`, `Canvas2DSurface`, `SkiaSurface` y `VisualFXController`.
- [ADR-027](https://github.com/xavirodriguez/ArcadeGames/blob/master/docs/architecture/ADR-027-procedural-2d-render-surface.md) formaliza el contrato.

Queda una oportunidad nueva, documentada en la PR [#1344](https://github.com/xavirodriguez/ArcadeGames/pull/1344): probar la restauración completa de estado en `save()/restore()` entre Canvas y Skia. La implementación Skia mantiene Paints mutables compartidos y su stack explícito registra alpha/blend, por lo que faltan pruebas específicas de fill/stroke/shader/path effect.

También siguen abiertas:
- [#1331](https://github.com/xavirodriguez/ArcadeGames/issues/1331): ordenación/lifecycle de RenderPlan.
- [#1332](https://github.com/xavirodriguez/ArcadeGames/issues/1332): baselines de rendimiento.
- [#1333](https://github.com/xavirodriguez/ArcadeGames/issues/1333): evaluación de viewport culling, dependiente de #1331/#1332.

No duplicar estos tres issues con tickets paralelos.

## 2.7 Sprites, arte y recursos

**Estado: pipeline de manifests/loader y draw-path cache-only integrados; arte de gameplay de Asteroids y validación nativa pendientes.**

- [PR #1312](https://github.com/xavirodriguez/ArcadeGames/pull/1312): caracterización T0 y loader tipado compartido con instancias independientes Canvas/Skia, deduplicación, retry e invalidación por generaciones.
- [PR #1314](https://github.com/xavirodriguez/ArcadeGames/pull/1314): manifests declarativos, migración de 18 sheets manuales, preload explícito y draw cache-only.
- Se documentan 76 sheets del catálogo compartido más 3 sheets de Hit & Run mantenidas en su atlas: 79 validadas.
- La carga diferida en el draw path fue retirada; los consumidores son responsables de preload y fallback procedural.

Pendiente:
- T4 de arte de gameplay de Asteroids: ship, variantes de asteroides, UFO y explosiones requieren assets aprobados.
- Validación visual en dispositivo/emulador nativo Skia.
- La validación Jest con fake runtime no demuestra comportamiento GPU nativo.

## 2.8 OutRun: conducción, regiones y presentación

**Estado: mejora visual/regional integrada parcialmente en runtime; no equivale a completar todo el roadmap de conducción.**

- [PR #1256](https://github.com/xavirodriguez/ArcadeGames/pull/1256): cámara sigue al coche con look-ahead por velocidad.
- [PR #1321](https://github.com/xavirodriguez/ArcadeGames/pull/1321): contrato regional y tipos.
- [PR #1323](https://github.com/xavirodriguez/ArcadeGames/pull/1323): implementación de registry/resolver, paisaje, panorama/cache, mejoras de roadside y paridad de helpers Canvas/Skia; incluye tests de registry, resolver, panorama, cache y render parity.

No se debe afirmar que la ruta regional está completamente desplegada en todo el contenido o que todos los perfiles tienen arte final solo porque existen 10 IDs y un resolver. El contrato de migración conserva compatibilidad con decor/scenario legacy.

Las propuestas de conducción más profunda —drift progresivo, transferencia de peso, conservación de energía, grip por superficie, mastery y near-miss— deben mantenerse separadas de esta entrega visual. No hay evidencia en esta revisión de que todas esas mecánicas estén implementadas en ArcadeGames.

## 2.9 Multiplayer y red

**Estado: primer incremento de identidad/input por sesión integrado; auditoría de contratos posterior documenta gaps que no están cerrados por #1214.**

- [PR #1214](https://github.com/xavirodriguez/ArcadeGames/pull/1214) integra input autoritativo de Asteroids, ownership de proyectiles por `sessionId`, identificación de la nave local tras snapshots y corrección del timestep a segundos.
- [PR #1303](https://github.com/xavirodriguez/ArcadeGames/pull/1303) es una auditoría documental de contratos de red, no una implementación de todos sus hallazgos.

Hallazgos que la auditoría dejó documentados:
- Deduplicación de input después de escribir en buffers.
- Diferencia entre `lastAckedVersion` y `replicationSequence`.
- Validación runtime de ACKs incompleta.
- Identidad y cleanup de sesión parcialmente específicos por juego.
- Timestep default de BaseRoom expresado históricamente en una unidad incoherente, aunque salas activas lo sobrescribían en las rutas inspeccionadas.

Los follow-ups U1c–U1f (predicción, destroyedEntities, GameState bootstrap, aislamiento de GameRules) no tienen evidencia suficiente en esta revisión para marcarlos todos como implementados. Se requiere volver a contrastar los call sites actuales antes de abrir nuevas tareas.

## 2.10 CI, tooling y experiencia de desarrollo

**Estado: mejoras parciales integradas; Fast CI + Full Regression sigue abierto.**

Implementado:
- [#1244](https://github.com/xavirodriguez/ArcadeGames/pull/1244): clasificador conservador de targets afectados, dependencias inversas y fallback a regresión completa.
- #1310–#1314: secuencia de estabilización de lockfile, árbol de tipos Zod, entrypoints, sprites y baseline CI.
- #1337–#1343: fixes y estabilización posterior, incluyendo localización y metadatos npm.
- La revisión del 31/12 registró CI principal verde en el run de referencia de ese día.

Pendiente:
- [Issue #1236](https://github.com/xavirodriguez/ArcadeGames/issues/1236): roadmap Fast CI + Full Regression sigue abierto.
- #1244 no modificó los required checks ni activó el modo de observación F2.1; el selector conservador no equivale a que el workflow principal ya sea una CI incremental.
- No hay evidencia de que mutation testing, property testing y soak tests estén integrados como gates obligatorios en todos los PRs.

## 2.11 Documentación, wiki y arquitectura para agentes

**Estado: wiki ampliada e importantes contratos integrados; limpieza documental global y roadmap de aprendizaje no cerrados.**

Implementado:
- [PR #1335](https://github.com/xavirodriguez/ArcadeGames/pull/1335): `.devin/wiki.json` creció de 102 a 219 páginas (+117), con 11 repo notes y jerarquías para lifecycle, renderer/viewport, reliability, network, ECS, animation, audio, tooling y juegos.
- [PR #1339](https://github.com/xavirodriguez/ArcadeGames/pull/1339): ADR-026, ownership app-side de localización, guard ejecutable y ratchet integrado.
- PR #1334 fue cerrada sin merge por apuntar al artefacto equivocado; #1335 resolvió el cambio real de wiki.

Pendiente:
- La propuesta general de inventariar y clasificar todos los Markdown (canonical/active/historical/superseded/duplicate/stale/unverified/test fixture) no tiene evidencia de haberse ejecutado como programa completo.
- PR #1296 no integró el Engineering Mastery Roadmap.
- La wiki define navegación y requisitos de investigación; no significa que las 219 páginas estén todas auditadas contra código, exports, registro, consumidores, teardown y tests.

## 2.12 Diseño de juego, contenido y creatividad

Estas propuestas deben distinguirse de la deuda de arquitectura:

- Vertical Shmup recibió una evolución jugable sustancial en [PR #1220](https://github.com/xavirodriguez/ArcadeGames/pull/1220): boss phases, waves, economía de bombas/graze, anuncios y pruebas de rollback.
- Las propuestas de FRACTURE (director de eventos, eventos emergentes P6, interacciones ambientales, sinergias entre módulos, consecuencias entre sectores y mastery de conducción) pertenecen al repositorio separado `fracture-game`. No deben contabilizarse como implementadas en ArcadeGames por el mero hecho de que el nuevo renderer-2d se haya integrado aquí.
- El piloto FRACTURE es una estrategia de evolución del engine, no un cambio de gameplay ya integrado en este repositorio.

## 3. Estado de issues y PRs que deben guiar el trabajo

### Issues abiertos comprobados

| Issue | Estado | Próxima acción sin duplicar |
|---|---|---|
| [#1330](https://github.com/xavirodriguez/ArcadeGames/issues/1330) GameplayFreeze | Abierto | Completar inventario real de writers/compositions y pruebas de integración |
| [#1331](https://github.com/xavirodriguez/ArcadeGames/issues/1331) RenderPlan ordering/lifecycle | Abierto | Cerrar comparador, buffer y secuencia compartida |
| [#1332](https://github.com/xavirodriguez/ArcadeGames/issues/1332) RenderPlan baselines | Abierto | Medir tras #1331 |
| [#1333](https://github.com/xavirodriguez/ArcadeGames/issues/1333) viewport culling | Abierto | Evaluar tras #1331/#1332 |
| [#1236](https://github.com/xavirodriguez/ArcadeGames/issues/1236) Fast CI + Full Regression | Abierto | Continuar fases del roadmap existente |
| [#1190](https://github.com/xavirodriguez/ArcadeGames/issues/1190) rollback hash | Abierto | Reconciliar estado del issue con el fix y pruebas documentadas |

### PRs relevantes

- [#1344](https://github.com/xavirodriguez/ArcadeGames/pull/1344): PR abierta del informe diario 31/12; no duplicar su análisis de estado Canvas/Skia.
- #1343 integrada: metadatos npm de diez paquetes.
- #1342 integrada: no asumir que el título genérico de la PR describe una deuda pendiente.
- #1341 integrada: renderer-2d.
- #1340 integrada: fixes/estabilización.
- #1339 integrada: localization contract.
- #1335 integrada: wiki.
- #1334 cerrada sin merge; supersedida.
- #1296 cerrada sin merge; no contar como entregada.

## 4. Ranking de deuda real restante

| Prioridad | Área | Qué falta realmente | Beneficio | Coste orientativo | Confianza |
|---|---|---|---|---|---|
| P1 | Runtime reliability | Completar RRI con condiciones disparadoras concretas y matriz nativa/Skia; el stall original sigue sin causa raíz | Muy alto | M | Alta |
| P1 | GameplayFreeze | Cerrar #1330 con inventario de todos los escritores y composiciones, no solo migraciones conocidas | Muy alto | M | Alta |
| P1 | Renderer-2D | Prueba de contrato save/restore completa en Canvas/Skia y corregir divergencia si se reproduce | Alto | S–M | Alta |
| P1 | Game Feel/audio | Completar Gate 0, especialmente auditoría de audio y diseño de identidad de ocurrencia | Muy alto | M–L | Alta |
| P2 | RenderPlan | Resolver #1331 antes de benchmarks/culling | Alto | M | Alta |
| P2 | Fast CI | Continuar #1236; integrar selector solo tras modo observación y fallback demostrados | Alto | M | Alta |
| P2 | Multiplayer | Cerrar gaps de #1303 y U1c–U1f con evidencia actual | Alto | M–L | Media-alta |
| P2 | HUD/accessibility | Inventariar F6 y priorizar contraste/gamepad/native validation | Alto | M–L | Alta |
| P2 | Sprites/art | Aprobar e integrar arte gameplay Asteroids y validar Skia nativo | Alto | M–L | Alta |
| P2 | OutRun | Verificar cobertura real de perfiles regionales, transiciones y arte; separar de nuevas mecánicas de conducción | Medio-alto | M | Media |

## 5. Qué propuestas no conviene volver a abrir

1. **No reconstruir renderer-2d:** ya está integrado por #1341.
2. **No crear otro loader/registry de sprites:** T0–T3 ya consolidaron el pipeline; continuar desde #1312/#1314.
3. **No duplicar viewport/camera unification:** #1272 ya implementa el contrato principal.
4. **No rehacer VFX 2.0 ni el Visual Lab:** U1–U10 están documentadas como implementadas; auditar consumidores y validación pendiente, no reconstruir el catálogo.
5. **No reabrir el doble shake/explosion de Asteroids sin nueva evidencia:** el ledger registra su consolidación.
6. **No repetir la migración de Pong/Arkanoid a hit-stop:** las filas históricas y tests la documentan; el gap transversal actual es #1330.
7. **No crear otra jerarquía wiki para Shared Systems/Physics/VFX/HUD:** #1335 ya amplió la wiki.
8. **No relajar OutRun E2E por el diff pequeño histórico:** primero reproducir en el HEAD actual y localizar los píxeles.
9. **No tratar #1296 como mergeada:** está cerrada sin merge y el archivo está ausente.
10. **No confundir FRACTURE con ArcadeGames:** las propuestas P6/driving mastery son del piloto externo.

## 6. Comparación de propuestas frente a entregas

### Entregas con mayor retorno conseguido

- Contratos de Core y snapshots: #1301–#1306.
- VFX, trails y Visual Lab: U1–U10 en ledger.
- Pipeline de sprites cache-only: #1312/#1314.
- Viewport/cámara: #1272.
- HUD inicial: #1258–#1261.
- OutRun regional/presentación: #1321/#1323.
- Wiki: #1335.
- Localization boundary: #1339.
- Renderer-2d: #1341.

### Propuestas que permanecen abiertas o sin evidencia suficiente

- RRI completo y causa raíz del stall.
- Gate 0 de Game Feel v2 y auditoría transversal de audio.
- Reconciliación completa de GameplayFreeze (#1330).
- RenderPlan ordering/performance/culling (#1331–#1333).
- Fast CI + Full Regression (#1236).
- Multiplayer follow-ups posteriores a U1b.
- HUD F6 y accesibilidad avanzada.
- Asteroids gameplay art y Skia nativo.
- Roadmap de aprendizaje de ingeniería (#1296) y limpieza documental general.

## 7. Qué haría ahora

**Cerrar primero el inventario de deuda real de GameplayFreeze (#1330), sin abrir otro issue ni ampliar el scope.**

Motivo:
- El trabajo de Core, VFX, rollback y hit-stop ya está integrado en varias capas.
- Los ledgers contienen estados históricos y revalidaciones posteriores que pueden contradecirse si se leen sin reconstruir el código actual.
- #1330 ya define el alcance correcto: todos los escritores, todas las composiciones, ledger actualizado, migraciones confirmadas y pruebas de integración.
- Cerrar esa unidad elimina incertidumbre arquitectónica antes de ampliar Game Feel o introducir más efectos.

Después, la siguiente unidad independiente de alto retorno sería el contrato `save/restore` de renderer-2d ya señalado en #1344.

## 8. Limitaciones

- La retrospectiva cubre conversaciones y propuestas recuperables principalmente entre el 21/11 y el 31/12/2026, además de iniciativas anteriores que seguían reflejadas en los ledgers. No debe interpretarse como una transcripción exhaustiva de cada mensaje de todas las semanas.
- Se consultaron PRs, issues, commits y archivos del repositorio. Algunos PRs antiguos tienen descripciones genéricas; se usaron diffs y ledgers cuando estaban disponibles.
- Un PR cerrado no se considera mergeado sin `merged=true` o evidencia de merge.
- Un documento/ledger puede contener filas históricas superadas; se han preferido las secciones explícitas de revalidación más recientes.
- No se ejecutaron tests, typecheck, lint, benchmarks, builds ni CI en esta retrospectiva.
- Los resultados de CI citados son los que registran los artefactos/PRs; no son una nueva validación de HEAD.

