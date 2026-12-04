# Roadmap de implementación — Vertical Shmup v1.0 (Slice Stage 1 + Boss)

> **Status:** IN PROGRESS — M0 con CONCERNS; decisiones 2026-12-04 registradas; deuda CI con fecha 2026-12-09.
> **Owner:** producer
> **Scope:** v1.0 = una run completa de Stage 1 + boss, mecánicas completas, Practice/ghost y ranking local.
> **Baseline:** repo `asteroides` a 2026-12-04; suite del shmup 18 suites / 99 tests verdes.
> **M0:** artefactos y decisiones redactados; firmas y deuda de CI preexistente pendientes.
> **Reemplaza:** roadmap F0–F7 pegado en la conversación (2026-12-04).
> **Regla:** ningún hito avanza sin su gate y su evidencia en `production/qa/gates/`.

---

## 0. Definición de v1.0

v1.0 es un **vertical slice comercializable internamente**, no el juego de 5 stages del GDD:

- Una run de **Stage 1** con 3 secciones, un mid-boss y un boss de 3 fases.
- **Type-A** jugable con power L1–L4, 2 options, focus y bomba.
- **Deathbomb**, vidas, continues, graze, scoring v2 y extends.
- **Practice** de Stage 1/boss con ghost local.
- **HUD** y **ranking local** (top 10) separado de Practice.
- **Touch** en móvil y teclado/gamepad en desktop.
- Determinismo verificable: 10 seeds, replay/ghost reproducible, sin frameskip.
- Perfil de **512 balas a 60 fps** en la matriz de dispositivos objetivo.

Lo que el GDD describe para 5 stages, 3 naves y co-op pasa a **1.x** (ver §9).

---

## 1. Decisiones de alcance

| Área | v1.0 | 1.x | Nota |
|---|---|---|---|
| Stages | Stage 1 + mid-boss + boss | Stages 2–5 + bosses | El GDD se enmienda a v1.1 en M0 |
| Naves | Type-A | Type-B, Type-C | Sin unlocks en v1.0 |
| Power | L1–L4 (8/24/38), carriers autorados 36–40, pérdida/recovery | Ajuste fino por stage | Sin drop aleatorio; persistencia entre secciones: decisión M0 |
| Options | Type-A: 2 | Type-B/C: 2/4 | Formaciones N/NE/… se reservan para Type-C 1.x |
| Co-op | Fuera | Local + red | GDD 3.6 y AC-06 se marcan diferidas |
| Audio | SFX + cues con kit existente | FM/YM2612 completo | Sin soundtrack FM en v1.0 |
| Rankings | Local top 10 | Online + validación de ghosts | Sin anti-cheat online |
| Editor de patrones | Fuera | Fuera de 1.x inmediato | Autoría por JSON |
| Mid-boss | 1 (primer recorte si hay slip) | Variantes por stage | Decisión M0 |
| Continues | Sí, con marca de ranking | Reglas por modo | Se especifica en M0 |
| Localización | en/es para UI | Resto de idiomas | Solo si el canal lo exige |

**Scope lock:** cualquier añadido necesita un recorte equivalente o extensión de calendario aprobada por producer; no se acepta “ya que estamos”.

---

## 2. Capacidad y calendario

**Supuesto de capacidad (ajustar al equipo real):**

- 2 ingenieros (gameplay/engine) full-time.
- 1 diseñador/economía (0.5–1).
- 1 technical artist/art full-time.
- 0.5 UI.
- 1 QA.
- Producer 0.5.

**Calendario nominal:** 9 sprints de 2 semanas (S1–S9), **18–22 semanas** con 20 % de buffer. Los sprints son relativos a este roadmap; no asumen que coincidan con `sprint-001` del repo.

| Escenario | Duración estimada |
|---|---|
| Equipo completo (2 ing + arte + QA) | 18–22 semanas |
| 1 ingeniero + arte/QA | 28–36 semanas |
| Solo agentes, sin QA/playtest humano | No válido: los gates M3/M5/M6 son calendario humano |

Si la implementación la aceleran agentes, el cuello de botella se mueve a revisión, integración, dispositivo y playtest; no se recorta el calendario de gates por velocidad de escritura de código.

**Mapa de sprints (con solapamiento planificado en los bordes):**

| Sprint | Foco principal | Solapamiento |
|---|---|---|
| S1 | M0 contratos | — |
| S2 | M1 determinismo/replay | — |
| S3 | M1 cierre + M2 arranque | M1/M2 |
| S4 | M2 supervivencia/power | — |
| S5 | M2 scoring + M3 stage framework | M2/M3 |
| S6 | M3 Stage 1 + boss | — |
| S7 | M4 Practice/ghost/HUD/ranking | — |
| S8 | M5 beam/perf | — |
| S9 | M6 balance/QA/release | — |

---

## 3. Hitos

### M0 — Contratos, alcance y baseline (Sprint 1)

**Objetivo:** eliminar la ambigüedad documental y numérica antes de tocar sistemas.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M0-01 | Baseline reproducible: `pnpm run test:ci`, `check:agent-guardrails`, suite shmup; guardar commit/dispositivo | producer + QA | 1d | — | Evidencia en `production/qa/gates/M0.md` |
| M0-02 | Verificar en dispositivo el error `RandomService`; actualizar `docs/ia/prd.md` o abrir bug | engine-programmer | 1d | — | Estado cerrado o bug con owner/fecha |
| M0-03 | Scope matrix v1.0/1.x/cut con firma de creative + technical | producer + game-designer | 1d | — | Matriz aprobada |
| M0-04 | GDD v1.1: stages 2–5, Type-B/C, co-op y AC-06 diferidos; stage length, mid-boss, timeout, continues, unlocks | game-designer | 2d | M0-03 | `/design-review` PASS + re-aprobación |
| M0-05 | Scoring v2 en hoja: multiplicadores, reset, graze vs bonuses, extends, P en L4, timeout/capture, stage clear, bonus duplicado | economy-designer | 3d | M0-03 | 3 runs (conservadora/media/experta) + bandas |
| M0-06 | Economía: bombas (sin graze reward), power (carriers 36–40, L4=38), vidas, continues, deathbomb | economy-designer | 3d | M0-05 | Hoja firmada; sin degeneraciones evidentes |
| M0-07 | ADR política bala 513: tope, rechazo/prioridad/reemplazo/reserva | technical-director + engine | 1d | — | ADR Accepted |
| M0-08 | ADR replay/ghost: header, `simVersion`, `contentVersion`, compresión, invalidación, input resuelto | technical-director + engine | 1d | — | ADR Accepted |
| M0-09 | AC mapping v1.0: AC-02/04/06/09 enmendadas; evidencia por AC | producer + QA | 1d | M0-03 | Tabla aprobada |
| M0-10 | Re-basar EP-009 en EP-009A (slice) y EP-009B (contenido 1.x) | producer | 1d | M0-03 | Epics con estimates/owners |
| M0-11 | Definición del slice: 3 secciones, mid-boss, 3 fases de boss, Practice, ghost | game-designer + level-designer | 2d | M0-04 | Documento `design/vertical-slice-v1.md` |
| M0-12 | Test plan M0–M6 + matriz de dispositivos (iPhone 12 / Pixel 5 o equivalentes) | qa-lead | 2d | M0-09 | Plan aprobado |
| M0-13 | Gate CI explícito: `test:ci` + guardrails + perf en dispositivo; rutas de evidencia | producer | 1d | M0-01 | Script/documento de gate |

**Gate M0**

- GDD v1.1 y scope matrix firmados.
- Hoja de scoring y economía con 3 runs; sin contradicciones.
- ADRs de pool/replay aceptados.
- EP-009A/B re-baselados.
- AC mapping aprobado; AC-06 diferida y AC-09 redefinida.
- Baseline de tests/CI/dispositivo registrado; `RandomService` cerrado o bug con owner.
- Decisiones 2026-12-04 registradas: scoring B provisional, bombas sin graze
  reward, power autorado 36–40/L4=38, boss 45 s/fase, replay con input resuelto.
- BUG-002/003/004 corregidos o waiver firmado **antes del 2026-12-09**.

**Evidencia:** `production/qa/gates/M0.md` + enlaces a GDD, ADRs, hojas y epics.

---

### M1 — Determinismo, input y replay (Sprints 2–3)

**Objetivo:** que una run sea reproducible antes de añadir reglas de supervivencia y score.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M1-01 | `spawnId` serializado en `ShmupGameState`; fuente de sub-seeds | gameplay-programmer | 2d | M0-07 | Snapshot incluye el contador |
| M1-02 | Derivación `(stageSeed, spawnId, purpose)`; eliminar draws dependientes del orden de muerte | gameplay-programmer | 3d | M1-01 | Tests de orden de muerte |
| M1-03 | Estado de patrón por enemigo; sin RNG compartido al disparar | gameplay-programmer | 2d | M1-02 | Tests de dos enemigos intercalados |
| M1-04 | Quitar estado mutable de Systems (`bombHeld`, `subscribed`) | engine-programmer | 2d | — | Linter/test de estado de sistema |
| M1-05 | Subscription resim-safe en `ShmupCollisionSystem`; sin closures que capturen `world` viejo | engine-programmer | 2d | M1-04 | Test de resimulación con hit-stop |
| M1-06 | Tope de pool + prewarm + política 513; test 512/513 | engine-programmer | 3d | M0-07 | Sin allocs en caliente; overflow documentado |
| M1-07 | Reset completo al adquirir/liberar: graze, TTL, fase, daño, collision events | gameplay-programmer | 2d | M1-06 | Test de reutilización |
| M1-08 | Integrar `ReplayRecorder`/`ReplayPlayer`; log por tick; header versionado | engine-programmer | 3d | M0-08 | Round-trip sin inputs perdidos |
| M1-09 | Decisión trig: tablas vs `Math`; benchmark; bump de versión si tablas | technical-director + engine | 3d | M0-08 | ADR + golden tests |
| M1-10 | Timers de gameplay a ticks: spawn, cooldown, boss phase, deathbomb, graze decay | gameplay-programmer | 3d | M1-01 | Sin `dt` acumulado en reglas |
| M1-11 | Invariancia de FPS de render: 30/60/120 → mismos hashes | QA + engine | 2d | M1-10 | Test automatizado |
| M1-12 | 10 seeds × 120 s de simulación (o longitud del slice si ya existe); hashes golden en CI | QA + engine | 2d | M1-11 | 10/10 idénticos |
| M1-13 | Guard estático: `Math.random`, `Date.now`, `performance.now` prohibidos en sim | engine-programmer | 1d | — | Check en CI |

**Gate M1**

- 10 seeds × 120 s reproducen el mismo estado/hashes.
- Replay round-trip y ghost preliminar sin inputs omitidos.
- Pool 512/513 determinista; sin allocs en caliente.
- Ningún System con estado de gameplay mutable.
- Render a 30/60/120 fps no altera la simulación.
- `test:ci` + guardrails verdes (incluye Jest, no solo `pnpm run ci`).
- BUG-002/003/004 corregidos o waiver firmado antes del 2026-12-09.
- M1 no empieza antes del 2026-12-10.

**Evidencia:** `production/qa/gates/M1.md` + hashes + comandos + benchmark.

---

### M2 — Supervivencia, power y scoring (Sprints 3–5)

**Objetivo:** implementar las reglas que hacen que el juego sea un shmup de score attack, no un endless.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M2-01 | Modelo de vidas/miss/respawn: 3 vidas, 2 s i-frames, reemplaza `Health = vidas` | gameplay-programmer | 3d | M1 | Tests de muerte/respawn |
| M2-02 | Deathbomb 12 ticks: impacto letal difiere muerte; bomba cancela | gameplay-programmer | 3d | M2-01 | Tests ventana/agotada/sin bombas |
| M2-03 | Sin hit-stop en impacto letal; freeze al activar bomba | gameplay-programmer | 2d | M2-02 | Test de orden de freeze |
| M2-04 | Miss: vida−1, power−1 (suelo L2), bombas `max(b,2)`, cleanup, flags no-miss/no-bomb | gameplay-programmer | 3d | M2-01 | Tests L2/L3/L4 |
| M2-05 | Continues: contador, reset/marca de score, flag de ranking, game over | gameplay-programmer | 2d | M2-04 | Tests de ranking |
| M2-06 | Economía de bombas: tope 3, sin graze reward, +1 boss, gasto y suelo de miss | gameplay-programmer | 2d | M0-06 | Tests de ingreso/gasto |
| M2-07 | Power autorado: P=1/5, umbrales 8/24/38, carriers 36–40, JSON validado | gameplay-programmer | 3d | M0-06 | Esquema inválido falla; suma fuera de 36–40 falla |
| M2-08 | Pérdida/recovery: umbral del nuevo nivel, 2 P grandes al perder nivel, overflow L4→score | gameplay-programmer | 3d | M2-07 | Tests L4→L3 y L2 |
| M2-09a | Type-A: densidad de disparo L1–L4 | gameplay-programmer | 2d | M2-07 | Tests por nivel |
| M2-09b | Type-A: 2 options orbitando/disparando | gameplay-programmer | 2d | M2-09a | Tests de daño/posición |
| M2-09c | Focus: slowdown, hitbox visible, input de dos dedos/Shift | gameplay-programmer | 2d | M2-01 | Test de velocidad/hitbox |
| M2-10 | Graze normal: 1/proyectil, radio 18, +100, streak/decay/multiplicador en ticks | gameplay-programmer | 3d | M1-07 | AC-03 frame-perfect |
| M2-11 | Scoring v2: kills, graze, boss/stage, extends, reset, timeout vs capture, stats | gameplay-programmer | 3d | M0-05 | AC-05 unit tests |
| M2-12 | Anti-farm: balas lentas, invuln de respawn, graze repetido; cap | QA + gameplay | 2d | M2-10/11 | Bot no explota score |
| M2-13 | Modelo de datos del HUD (sin render): score, hi-score, vidas, bombas, power, mult, boss HP | gameplay-programmer | 2d | M2-11 | Contrato de HUD |
| M2-14 | Telemetría local: primera muerte, stage max, bombas/stage, deathbomb, power al inicio, grazes, score, captures/timeouts, continues | gameplay-programmer | 2d | M2-11 | Eventos documentados |

**Gate M2**

- Todos los multiplicadores y reglas con test unitario/integración.
- Deathbomb se percibe útil en playtest #1; morir conserva coste.
- Economía dentro de bandas de la hoja M0; sin espiral de muerte ni farming.
- 10 seeds siguen siendo deterministas tras las nuevas reglas.

**Evidencia:** `production/qa/gates/M2.md` + resultados de playtest + simulación de economía.

---

### M3 — Stage framework + Stage 1 (Sprints 5–6)

**Objetivo:** convertir el endless en un stage autorado con inicio, mid-boss, boss y clear.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M3-01 | Esquema de stage: id, duración, secciones, wave table, boss, bioma, audio | gameplay-programmer | 2d | M1 | JSON validado |
| M3-02 | Runtime de stage: start, transiciones, clear, timeout, resultado CAPTURED/TIMEOUT | gameplay-programmer | 3d | M3-01 | Tests de transición |
| M3-03 | Esquema de formaciones + loader + carriers autorados 36–40 + validación | gameplay-programmer | 2d | M3-01 | JSON inválido o suma fuera de rango falla |
| M3-04 | Stage 1: 3 secciones, waves, carriers, mid-boss, boss | level-designer | 3d | M3-02/03 | Wave table revisada |
| M3-05 | Mid-boss: HP, 2 patrones, transición | gameplay-programmer | 3d | M3-04 | Completado en playtest |
| M3-06a | Boss Stage 1: 3 fases, 45 s/fase, global 135 s, HP y datos de patrón (viento/spiral) | gameplay-programmer | 2d | M3-04 | Fases estables y deterministas; timeout correcto |
| M3-06b | Boss Stage 1: ataque lightning (o beam si M0 lo decide) | gameplay-programmer | 2d | M3-06a | Telegraph y daño justos |
| M3-07 | Fondo del bioma: parallax, scroll, tokens, variantes | technical-artist | 3d | M3-01 | Ambas renderers |
| M3-08a | Arte del stage: nave, enemigos, balas, VFX | technical-artist | 3d | M3-07 | Manifiesto actualizado |
| M3-08b | Arte del mid-boss y boss | technical-artist | 2d | M3-08a | Manifiesto actualizado |
| M3-09 | UI de flujo: intro, warning, resultados | ui-programmer | 2d | M3-02 | Safe areas móvil |
| M3-10 | Audio pass: graze, bomba, warning, clear; kit existente | sound-designer | 2d | M3-02 | Cues con cooldown |
| M3-11 | Balance del stage: densidad, HP, tiempos; bot + diseñador | game-designer + QA | 3d | M3-05/M3-06b | Primera muerte y duración en banda |

**Gate M3**

- Stage 1 jugable de inicio a clear, con mid-boss y boss.
- Sin bugs de flujo, recursos ni transiciones.
- Perfil base en dispositivo; sin regresión de determinismo.
- AC-08: paridad de balas Canvas/Skia en el stage.

**Evidencia:** `production/qa/gates/M3.md` + vídeo de playtest + captura de perfil.

---

### M4 — Practice, ghost, HUD, ranking y touch (Sprint 7)

**Objetivo:** que el slice sea practicable, medible y jugable en móvil.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M4-01 | HUD: score, hi-score, vidas, bombas, power, graze mult, boss HP | ui-programmer | 3d | M2-13 | Legible en móvil |
| M4-02 | Touch: drag, focus, bomba, pausa; arbitraje/dead zones | gameplay-programmer | 3d | M2-09c | Tasa de bombas accidentales baja |
| M4-03 | Practice: stage/boss, vidas infinitas, sin ranking principal; sub-modos | gameplay-programmer | 2d | M3-02 | Aislamiento de ranking |
| M4-04 | Ghost/replay: grabar input resuelto, cargar, reproducir, desync, versión, storage | engine-programmer | 3d | M1-08 | AC-07 round-trip |
| M4-05 | Ranking local top 10, por nave, marcas de continue, nombre, persistencia | gameplay-programmer | 3d | M2-05 | Datos correctos tras restart |
| M4-06 | Pausa/retry/quit; settings (auto-fire, háptica, reduced motion) | ui-programmer | 2d | M4-01 | Sin romper replay |
| M4-07 | Accesibilidad: colorblind, contraste, hitbox, háptica toggle | ui-programmer + QA | 2d | M4-01 | Checklist aprobada |
| M4-08 | Externalizar strings UI; en/es | ui-programmer | 2d | M4-01 | Sin hardcodes |

**Gate M4**

- AC-07: guardar, cargar y reproducir ghost con resultado consistente.
- Practice no publica al ranking principal.
- Touch jugable con una mano; sin bombas accidentales sistemáticas.
- Ranking local persiste y respeta continues.

**Evidencia:** `production/qa/gates/M4.md` + test de ghost + informe de touch.

---

### M5 — Beam, boss polish y performance (Sprint 8)

**Objetivo:** cerrar el peligro de rayo del boss de Stage 1 y validar el techo técnico.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M5-01 | Beam: Telegraph 60f → Active → Fade; entidad fuera del pool de balas | gameplay-programmer | 3d | M1 | Estados estables |
| M5-02 | Colisión cápsula: centro, extremos, tangencia, rotación, fuera; hitbox 70 % | gameplay-programmer | 2d | M5-01 | Tests geométricos |
| M5-03 | Beam graze (solo si entra en scope; por defecto fuera) | gameplay-programmer | 2d | M5-02 | Cap por beam/ventana |
| M5-04 | Visual/audio del beam en ambas renderers; recorte al playfield | technical-artist + sound | 3d | M5-01 | Paridad visual |
| M5-05 | Integración del lightning del boss; telegraph fija posición/ángulo | gameplay-programmer | 2d | M5-01 | Sin hits injustos |
| M5-06a | Perfil 512 balas en matriz de dispositivos; presupuesto por frame | QA + engine | 2d | M3 | Captura reproducible |
| M5-06b | Optimización: pool, partículas, VFX, LOD; sin allocs en caliente | engine-programmer + tech art | 3d | M5-06a | 60 fps sostenidos |
| M5-07 | Política AC-09: sin frameskip; LOD visual; degradación determinista documentada | technical-director | 2d | M5-06a | AC-09R aprobada |
| M5-08 | Paridad Canvas/Skia a 512 balas; diff visual | QA + tech art | 2d | M5-06b | AC-08 |

**Gate M5**

- AC-01: 512 balas a 60 fps en dispositivos objetivo, sostenido 10 min.
- AC-08: paridad de balas entre renderers.
- Beam geométricamente estable y justo; boss completable.
- Sin regresión de hashes/replay.

**Evidencia:** `production/qa/gates/M5.md` + perfil + diff + soak.

---

### M6 — Balance, QA y release candidate (Sprint 9)

**Objetivo:** convertir el slice en una v1.0 firmable.

| ID | Tarea | Owner | Est. | Deps | Aceptación |
|---|---|---|---:|---|---|
| M6-01 | Playtest #2: power/carriers, recovery, espiral de muerte | game-designer + QA | 2d | M3/M4 | Métricas en banda |
| M6-02 | Playtest #3: graze/score, anti-farm, extends | game-designer + QA | 2d | M2/M4 | Score no explotable |
| M6-03 | Deathbomb feel #2 en móvil; ajustar ventana si hace falta | game-designer + QA | 2d | M2 | Tasa de éxito percibida |
| M6-04 | Determinismo full Stage 1: 10 seeds, replay, ghost, ambos renderers | QA + engine | 2d | M1–M5 | 10/10 + round-trip |
| M6-05 | Regresión: todos los AC, bugs P0/P1, suite completa | QA | 3d | M5 | `test:ci` verde |
| M6-06 | Soak 30 min: memoria, thermal, audio, inputs | QA | 2d | M5 | Sin leaks/crashes |
| M6-07 | Build de release: versión, iconos, metadata, privacidad | release-manager | 2d | M6-05 | Build reproducible |
| M6-08 | Release checklist + go/no-go | producer + QA | 1d | M6-07 | Firmado |
| M6-09 | Retrospectiva y backlog 1.x | producer | 1d | M6-08 | Documentado |

**Gate M6**

- Todos los AC de v1.0 verificados con evidencia.
- `test:ci` + `check:agent-guardrails` verdes.
- Sin P0/P1 abiertos; P2 con owner y fecha.
- Perfil y soak en dispositivos objetivo.
- Release checklist firmada; scope lock respetado.

**Evidencia:** `production/qa/gates/M6.md` + `production/release/release-checklist-vshmup-v1.0.md`.

---

## 4. Orden de dependencias

```
M0 → M1 → M2 → M3 → M4 → M5 → M6
              ↘ M5 (beam) puede empezar en paralelo a M3 si el boss lo requiere
Arte/UI: empiezan en M3; HUD/UI en M4; QA test plans desde M0.
```

**Cambio clave respecto al roadmap anterior:** F6 se divide en:

- **F6a Beam como peligro** — necesario solo si el boss de Stage 1 usa lightning. En este roadmap cae en M5 y puede adelantarse a M3.
- **F6b Beam graze/scoring** — fuera de v1.0 por defecto. No bloquea F4/M2.

Así se rompe la contradicción `F1 → F6 → F4` que hacía obligatorio el beam antes del scoring.

---

## 5. Mapa de AC de v1.0

| AC | Interpretación v1.0 | Hito | Evidencia |
|---|---|---|---|
| AC-01 | 512 balas a 60 fps en dispositivos objetivo | M5/M6 | Perfil + soak |
| AC-02 | M1: 10 seeds × 120 s; M6: 10 seeds × full Stage 1 | M1/M6 | Hashes golden + replay |
| AC-03 | Graze frame-perfect | M2 | Test automatizado |
| AC-04 | Boss de Stage 1 completable no-miss por diseñador | M6 | Playtest firmado |
| AC-05 | Scoring v2 coincide con la hoja | M2 | Unit tests |
| AC-06 | Co-op diferido a 1.x | — | GDD v1.1 + scope matrix |
| AC-07 | Practice guarda, carga y reproduce ghost | M4 | Round-trip test |
| AC-08 | Paridad de balas Canvas/Skia | M3/M5 | Diff visual |
| AC-09 | Reemplazada por AC-09R: sin frameskip + LOD + 60 sostenido | M5 | ADR + perfil |
| AC-10 | CI + guardrails + tests | Todos | `production/qa/gates/M*.md` |

---

## 6. Risk register

| Riesgo | P | I | Owner | Mitigación |
|---|---|---|---|---|
| Scope creep (stages 2–5, naves, co-op) | Alta | Crítica | producer | Scope lock, change control, gate M0 |
| Deriva de determinismo | Media | Crítica | technical-director | Sin estado mutable en Systems, seeds por spawn, replay versionado, 10 seeds en CI |
| Perf/thermal móvil a 512 | Alta | Alta | engine + tech art | Presupuesto por frame, LOD, pool prewarm, soak 10 min |
| Deathbomb injusto por latencia | Media | Alta | game-designer + QA | Playtest en M2, ventana configurable, medición de latencia |
| Economía degenerada (bombas/power/score) | Media | Alta | economy-designer | Hoja M0, simulación, bot anti-farm, playtests |
| Ghost/replay roto por cambio de contenido | Media | Media | engine | `simVersion`/`contentVersion`, invalidación explícita |
| Dependencia de arte/UI | Media | Alta | art/UI leads | Empezar en M3, placeholders, lista de recortes |
| Documentación desactualizada | Alta | Media | producer | GDD v1.1, change control, una sola fuente de verdad |
| CI “verde” sin tests | Media | Alta | producer + QA | Gate incluye `test:ci`, no solo `pnpm run ci` |
| Mid-boss se come el buffer | Media | Media | producer | Primer recorte del slice si M3 se desvía |

---

## 7. Change control

1. Cualquier feature nueva entra con: owner, estimación, dependencia, AC y evidencia.
2. Si añade alcance, se recorta algo equivalente o se extiende el calendario; no se absorbe en el buffer.
3. Los cambios de GDD requieren `/design-review`, bump de versión y re-aprobación de creative + technical.
4. Los cambios de determinismo/replay requieren ADR y bump de `simVersion`/`contentVersion`.
5. Los bugs P0 bloquean gate; P1 se arreglan o se aceptan con owner y fecha; P2 no bloquean.

---

## 8. Decisiones abiertas para M0

| Decisión | Owner | Default propuesto | Plazo |
|---|---|---|---|
| Duración de Stage 1 | game-designer | 3 secciones, ~4 min | M0 |
| Mid-boss en v1.0 | game-designer | 1, primer recorte si hay slip | M0 |
| HP/fases del boss | game-designer | 3 fases, 900–1.200 HP totales | M0 |
| Persistencia de power | game-designer | Persiste entre secciones; no se resetea al clear | M0 |
| Economía de bombas | economy-designer | Tope 3, graze cada 40, +1 por boss | M0 |
| Beam graze | game-designer | Fuera de v1.0 salvo que el boss lo exija | M0 |
| Practice | game-designer | “Arcade rules” + “Training” con vidas infinitas | M0 |
| Ghost | technical-director | Replay completo con overlay y chequeo de desync | M0 |
| Bandas de score/extends | economy-designer | Sheet M0 con 3 runs | M0 |
| AC-09 | technical-director | AC-09R: sin frameskip + LOD | M0 |
| Terminología co-op | technical-director | Server-authoritative, no rollback P2P | M0 |
| Localización | producer | en/es para UI | M0 |

---

## 9. Post-v1.0 (1.x)

- Stages 2–5 + bosses, con un gate por stage.
- Type-B y Type-C, unlocks y stage select.
- Co-op local y red (server-authoritative; no prometer rollback P2P).
- Rankings online y validación de ghosts en servidor.
- FM/YM2612 completo y soundtrack.
- Editor/visualizador de patrones.
- Arrange mode, tate mode, ship editor.
- Más de 30 fases de boss y contenido adicional.

---

## 10. Regla de ejecución para agentes

- Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md` y los documentos aplicables antes de tocar código.
- Un ítem de este roadmap = una rama/commit lógico; no mezclar sistemas.
- Inspeccionar → planificar → implementar → tests → `pnpm run test:ci` + `pnpm run check:agent-guardrails`.
- No cambiar tests para ocultar fallos, no bajar thresholds, no silenciar warnings sin causa raíz.
- Cada gate termina con evidencia: comandos, tests, archivos modificados, riesgos pendientes y capturas/perfiles cuando aplique.
- No se empieza M3 hasta que M2 esté verde; no se empieza contenido 1.x hasta que M6 esté firmado.

---

*Este roadmap sustituye el plan F0–F7 anterior. La regla es simple: primero se demuestra que Stage 1 es reproducible, justo y divertido; después se escala el contenido.*
