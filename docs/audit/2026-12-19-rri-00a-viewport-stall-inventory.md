# RRI-00A — Cierre: mapa acotado de ruta de stall e inventario (BORRADOR)

- **Fecha:** 2026-12-19
- **Rama:** `feat/viewport001` · **HEAD:** `d2b2611b` ("fixes") · **Árbol:** SUCIO (ver §6)
- **Autoridad:** `AGENTS.md` + `docs/agents/OPERATING_CONTRACT.md` (canónicos, no modificados en este paso)
- **Alcance de este documento:** cierre de RRI-00A (inventario/mapa acotado) y propuesta de puerta hacia RRI-00B. No introduce cambios de runtime ni nuevas herramientas.
- **Convención de estados:** `PASS` / `FAIL` / `BLOCKED` / `NOT_MEASURED`. La ausencia de evidencia nunca se registra como éxito. Un retry exitoso tras un stall no cuenta como ejecución limpia.

---

## 1. Ficha inicial del incidente

| Campo | Valor | Estado |
| --- | --- | --- |
| Síntoma | Stall/congelación observada en sesión de juego (categoría "viewport/stall" según registro previo) | Descripción heredada del registro previo; sin reproducción capturada |
| Juego / ruta | `unknown` | Sin evidencia en repo o contexto verificable |
| Plataforma (web / nativa) | `unknown` | — |
| SO / dispositivo | `unknown` | — |
| Build / commit del incidente | `unknown` (el incidente antecede a este registro; el árbol actual `d2b2611b` NO es el build del incidente) | — |
| Renderer (Canvas / Skia) | `unknown` | Pista histórica 1; NO revalidada como causa (§4.1) |
| Modo del loop | `unknown` (el código admite automático y manual; `BaseGame` elige manual si `isMultiplayer \|\| manualLoop` — verificado en código, no en el incidente) | — |
| Última versión buena | `unknown` | — |
| Frecuencia / patrón | `unknown` | — |
| Logs / reporter del incidente | `unknown` (no se adjuntó salida de `GameErrorReporter` ni watchdog) | — |

**Regla aplicada:** ningún campo `unknown` fue rellenado por inferencia de las pistas históricas.

---

## 2. Consolidación de suites enfocadas

### 2.1 Suites lanzadas en la sesión previa (fin del registro anterior)

| Suite | Resultado reportado en registro previo | Re-verificado en esta sesión |
| --- | --- | --- |
| `packages/core/tests/loop.test.ts` | PASS (parte de 44/44) | **NOT_MEASURED** (no re-ejecutada aquí) |
| `packages/core/tests/UnifiedLifecycle.test.ts` | PASS (parte de 44/44) | **NOT_MEASURED** |
| `packages/core/src/diagnostics/__tests__/GameErrorReporter.test.ts` | PASS (parte de 44/44) | **NOT_MEASURED** |
| `packages/core/src/__tests__/BaseGame.RestartTeardown.test.ts` | PASS (parte de 44/44) | **NOT_MEASURED** |

**Estado agregado:** `NOT_MEASURED` en esta sesión. El 44/44 queda registrado como contexto de sesión previa confirmado por el usuario, **no** como evidencia propia de este cierre. Re-ejecutar es el primer paso barato de RRI-00B.

### 2.2 Qué NO demuestra esa evidencia sobre el stall real

1. **Unidad ≠ integración:** las suites cubren `GameLoop` y lifecycle en aislamiento (scheduler inyectado, sin driver real Reanimated/rAF, sin renderer, sin exposiciones a foreground/background). Un PASS no excluye un stall en la interacción loop↔driver↔renderer.
2. **No hay aserción de liveness con señal de progreso real:** `GameLoop` no expone contadores de ticks completados ni frames presentados (verificado en código, §3.1). "El test terminó sin timeout" no prueba que la simulación avanzó en el entorno del incidente.
3. **El watchdog no puede detectar el stall si el hilo JS está bloqueado:** el watchdog es un `setInterval` en el mismo event loop (verificado, `GameLoop.ts:218`). Si la causa es un bloqueo del hilo, ni watchdog ni reporter llegan a dispararse → ausencia de alerta NO descarta bloqueo.
4. **Diagnostics no distingue scheduled/submitted/completed:** los errores se reportan con fase `update`|`render` únicamente (verificado, `GameLoop.ts:255,286`); no hay telemetría de encolado vs. ejecución vs. completado de trabajo asíncrono.

---

## 3. Mapa acotado de ruta e inventario de acciones

Estado de evidencia por ítem: **VERIFICADO** = leído en `d2b2611b` en esta sesión; **PARCIAL** = leído parcialmente; **PREVIO** = afirmación de sesión anterior no re-verificada; **NO_LEÍDO** = pendiente (queda inventariado, no asumido).

### 3.1 Loop y scheduling

| Elemento | Evidencia | Hallazgo | Acción |
| --- | --- | --- | --- |
| `packages/core/src/loop/GameLoop.ts` | VERIFICADO (360 líneas) | Watchdog solo en modo manual (`manual:true`), `setInterval` de 1 s en el mismo hilo JS; `tick()` atrapa errores, reporta con `sessionId`/fase `update`\|`render`, detiene el loop y re-lanza; guard de stop a mitad de tick (`while (this.isRunning && …)`); sin métricas de progreso real; `__ACTIVE_GAME_LOOPS__` solo en modo test | **Extender** (RRI-00B: contadores de liveness internos sin cambiar contrato; ver §8) |
| `packages/core/src/loop/FrameScheduler.ts` | VERIFICADO (60 líneas) | `browserFrameScheduler` con fallback rAF→`setTimeout(16)`; la app puede inyectar otro scheduler; el modo real del incidente es `unknown` | **Reutilizar** |
| Modo manual/driver externo | VERIFICADO en `BaseGame.ts:376` (parcial de BaseGame) | `manual: isMultiplayer \|\| manualLoop` en construcción del loop | **Reutilizar** (parametrizar la matriz RRI-00B por modo) |
| Watchdog existente | VERIFICADO | Detecta driver sin ticks; NO detecta simulación estancada, ni render colgado, ni bloqueo de hilo | **Extender** (solo con evidencia de reproducción; prohibido promover instrumentación sin causa raíz) |

### 3.2 Autoridades de lifecycle

| Elemento | Evidencia | Hallazgo | Acción |
| --- | --- | --- | --- |
| `BaseGame` (estados) | VERIFICADO (líneas 1–400 de 1210) | `GameLifecycleState` = UNINITIALIZED/READY/RUNNING/PAUSED/STOPPED/DESTROYED/ERROR; guard de reentrada `isRestarting`; separación `destroyFinalized` vs estado DESTROYED (un restart fallido puede dejar DESTROYED con providers sin liberar) | **Reutilizar** |
| `BaseGame` (restart/dispose/pausa) | PARCIAL (resto del archivo NO_LEÍDO en esta sesión) | Registro previo indica dura validada por suites; pendiente lectura de `restart()`/`destroy()`/pausa | **Reutilizar + completar lectura en RRI-00B** |
| `ArcadeKernel` | NO_LEÍDO (115 líneas) | Estado: `unknown`; registro previo lo lista como autoridad de transiciones | **Inventariar en RRI-00B (lectura primero)** |
| Máquinas de estado duplicadas | VERIFICADO en lo leído | No se detectó duplicación en la porción leída (BaseGame delega en kernel; kernel NO_LEÍDO → conclusión parcial) | **Excluir del incidente** salvo hallazgo en lectura completa |

### 3.3 Simulación y límites asíncronos

| Elemento | Evidencia | Hallazgo | Acción |
| --- | --- | --- | --- |
| `Schedule` | NO_LEÍDO (267 líneas) | Registro previo: omite fases Input/Transform/Collision/GameRules bajo `GameplayFreeze`; el freeze es descontado en Schedule | **Extender** (inventariar en RRI-00B; NO asumir) |
| `WorldCommandBuffer` | NO_LEÍDO (266 líneas) | Diseño canónico (AGENTS.md): aplaza mutaciones estructurales al cierre de tick | **Extender** (inventariar; verificar categoría de cola) |
| `EventBus` | PARCIAL (visto consumo, no implementación) | `runDeterministicStep` llama `world.update(dt)` + `eventBus.flushDeferred()` tras el update (`BaseGame.ts:203-206`); `eventBus.emit` está instrumentado para push ilimitado en `_debugEventLog` (`BaseGame.ts:394-400`) — crecimiento potencial sin tope observado en lo leído | **Extender** (inventariar; evaluar tope de `_debugEventLog` SOLO con evidencia de fuga) |
| Callbacks/colas con `sessionId`/`generation` | PARCIAL | `GameLoop` reporta `sessionId` en errores (VERIFICADO); `BaseGame.sessionId` = `session_<Date.now()>_<rand>` por instancia (VERIFICADO, línea 361); NO se halló concepto `generation` en lo leído | **Extender** (clasificar colas: pre-sesión / global / por-sesión en RRI-00B) |

### 3.4 Presentación / plataforma

| Elemento | Evidencia | Hallazgo | Acción |
| --- | --- | --- | --- |
| Adaptadores Canvas/Skia | NO_LEÍDO en esta sesión (paquetes existen: `renderer-canvas`, `renderer-skia` — VERIFICADO en `packages/`) | Qué backend usa la ruta del incidente: `unknown` | **Extender** (la matriz RRI-00B incluye ambos backends; ver §8) |
| Suscripciones / foreground-background | NO_LEÍDO | Registro previo: ADR-002 (presentación sustituible) y ADR-003 (PresentationGateway guardia de admisión) relevantes | **Extender** (releer ADRs en RRI-00B antes de reproducir) |
| `RenderCommand` | Contrato cerrado documentado (OPERATING_CONTRACT §131, ADR-010) | Unión discriminada de 4 comandos; guardas en CI | **Reutilizar** |

### 3.5 Diagnósticos / CI / ownership

| Elemento | Evidencia | Hallazgo | Acción |
| --- | --- | --- | --- |
| `packages/core/src/diagnostics/` | LISTADO verificado (CompositeGameErrorReporter, ConsoleGameErrorReporter, GameError, GameErrorReporter, normalizeError); internos NO_LEÍDOS | Reporter con `sessionId`/`generation` según registro previo; fases limitadas a update/render (VERIFICADO vía GameLoop) | **Extender** (fases scheduled/submitted/completed SOLO tras reproducción) |
| Guardrails de lifecycle | VERIFICADO en `package.json` | Existen `check:basegame-lifecycle` y `check:cached-world-references` dentro de `check:agent-guardrails` | **Reutilizar** (red de detección ya existente) |
| Playwright / e2e | LISTADO verificado (`e2e/`: frogger-baseline modificado, baselines, tmp-diag, etc.) | `e2e/frogger-baseline.spec.ts` modificado en árbol (§6); el registro previo menciona `test:e2e:diagnostics` para specs tmp | **Reutilizar** |
| `scripts/asteroids-harness/` | LISTADO verificado (runner, observation, metrics, bots, policies) | Harness headless candidato para celdas de reproducción sin browser | **Reutilizar** |
| CI (ownership) | VERIFICADO (OPERATING_CONTRACT §5) | Core tests vía turbo/CI; Sentinel repite Core en scheduled | **Reutilizar** |

---

## 4. Revalidación de pistas históricas

### 4.1 Pista 1 — "Canvas vs. Skia" en el stall

- **Estado de revalidación:** **NO_REVALIDADA** en esta sesión (no se leyó el wiring de renderer de la app; campo renderer del incidente: `unknown`).
- **Lo que sí es verificable hoy:** ambos backends existen como paquetes independientes con carga aislada exigida por contrato (OPERATING_CONTRACT §3); el contrato obliga a inspeccionar ambos backends ante cambios de contrato de render.
- **Acción:** **Extender** → se convierte en dimensión de la matriz RRI-00B (Canvas/Skia) en vez de asumirse causa. **Excluir del incidente** como causa confirmada hasta reproducción.
- **Justificación:** convertir una pista sin revalidación en causa sería inventar datos (regla 4).

### 4.2 Pista 2 — "Referencias al mundo anterior en reinicios"

- **Estado de revalidación:** **PARCIALMENTE_REVALIDADA** (indirecta, sin ejecución):
  - VERIFICADO que la clase de fallo está documentada como observada en el contrato (`OPERATING_CONTRACT` §7, línea del `[HitRunPresentationSession] World has no active presentation session`): `BaseGame.restart()` dispose del mundo antiguo + swap de `this.world` mientras el renderer todavía renderiza el mundo destruido 1+ frames.
  - VERIFICADO que existen guardas ejecutables: `check:cached-world-references`, `check:basegame-lifecycle` (en `package.json`), y tests de regresión listados en contrato (`HitRunBackdropDepth.test.ts`, `HitAndRun.test.ts`, mid-tick stop en `loop.test.ts`).
  - VERIFICADO en `BaseGame.ts` (porción leída): guard `isRestarting` y semántica `destroyFinalized` consistentes con un restart endurecido.
- **Aplicabilidad al incidente actual:** **indeterminada** — la pista es una clase de fallo real y ya guardada, no evidencia de que sea LA causa de este stall.
- **Acción:** **Reutilizar** (guards como red de detección durante RRI-00B) + **Extender** (los tests de la clase deben ejecutarse en la fase de reproducción). NO se promueve a causa raíz.

---

## 5. Inventario de límites asíncronos (borrador acotado)

Categorías: **PRE-SESIÓN** (existe antes del `sessionId`), **POR-SESIÓN** (limitado por `sessionId`/`generation`), **GLOBAL** (proceso/app completo).

| Límite | Categoría | Evidencia | Acción |
| --- | --- | --- | --- |
| Watchdog `GameLoop` (`setInterval` 1 s) | POR-SESIÓN (vinculado a instancia de loop; mismo hilo) | VERIFICADO (`GameLoop.ts:214-245`) | Inventariado; extensión condicionada a evidencia |
| Reporte de errores (`GameErrorReporter` + contexto `sessionId`) | POR-SESIÓN | VERIFICADO cableado en `GameLoop` y `BaseGame` (líneas 361-378) | Reutilizar |
| `flushDeferred()` de EventBus tras `world.update` | POR-SESIÓN (mundo activo) | VERIFICADO el punto de llamada (`BaseGame.ts:205`); implementación NO_LEÍDA | Inventariar en RRI-00B |
| `_debugEventLog` (push en cada `emit`) | POR-SESIÓN, SIN TOPE observado | VERIFICADO (`BaseGame.ts:394-400`) | Vigilar en soak RRI-00B; corrección solo con evidencia de fuga |
| Command buffer (mutaciones diferidas) | POR-SESIÓN (por mundo) | Diseño canónico; código NO_LEÍDO | Inventariar en RRI-00B |
| `__ACTIVE_GAME_LOOPS__` | GLOBAL (solo modo test) | VERIFICADO (`GameLoop.ts:136-140`) | Excluir del incidente (no corre en producción) |
| Timers/suscripciones de plataforma (foreground/background) | GLOBAL/PLATAFORMA | NO_LEÍDO | Inventariar en RRI-00B |

---

## 6. Limitaciones del árbol (`d2b2611b` sucio)

| Artefacto | Estado | Tratamiento |
| --- | --- | --- |
| `e2e/frogger-baseline.spec.ts` | MODIFICADO (preexistente; NO revertir NI editar, por instrucción) | Excluido de toda evidencia de este cierre |
| `src/games/flappybird/__tests__/FlappyResimGuards.test.ts` | MODIFICADO (detectado en esta sesión, no anunciado en el registro) | No tocado; registrado como limitación adicional |
| `packages/core/tests/liveness.test.ts` | SIN TRACKING (borrador RRI-00B) | No es evidencia RRI-00A; observación de calidad: su caso de pausa NO afirma `duringPause === 0` (solo `afterResume > after30`) → no prueba supresión durante pausa |
| `packages/games/src/asteroids/__tests__/liveness/basic-soak.test.ts` | SIN TRACKING (borrador RRI-00B) | No ejecutado ni leído en esta sesión |
| Consecuencia general | — | Cualquier medición de RRI-00B debe ejecutarse sobre un árbol definido: commitear o stashear estos artefactos ANTES de reproducir, y registrar el SHA exacto de cada celda |

---

## 7. Lo que este cierre NO demuestra

1. NO confirma causa raíz del stall (ninguna reproducción ejecutada en esta sesión).
2. NO re-ejecuta las suites previas (§2.1 → `NOT_MEASURED` aquí).
3. NO valida renderer, plataforma ni modo del loop del incidente (todos `unknown`).
4. NO valida `ArcadeKernel`, `Schedule`, `WorldCommandBuffer`, `EventBus` internos ni el wiring de presentación (NO_LEÍDO/PARCIAL).
5. NO promueve instrumentación temporal a contrato (regla 2 del ciclo cerrado).

---

## 8. Propuesta RRI-00B — protocolo y presupuesto (puerta de decisión)

### 8.1 Matriz mínima de reproducción

Dimensiones: **juego/ruta afectada** (a confirmar por el usuario; si sigue `unknown`, usar la ruta de la pista e2e modificada como celda primaria marcada como hipótesis) × **rol** (afectado / control) × **plataforma** (web / nativa) × **renderer** (Canvas / Skia).

- Mínimo: **2 juegos × 2 plataformas × 2 renderers = 8 celdas**; celdas nativas Skia/Canvas según disponibilidad del entorno (si una combinación no existe en el app, registrar `NOT_APPLICABLE`, no `PASS`).
- Cada celda: 3 intentos, timeout por intento, log de watchdog + reporter activados, SHA del árbol anotado.
- Métrica de liveness por celda: ticks de simulación completados / segundo de pared y frames presentados (contadores; ver 8.4).

### 8.2 Clasificación por celda

- **confirmada:** stall observado con señal de progreso (≥2/3 intentos, mismo patrón).
- **descartada:** 3/3 intentos limpios con métrica de progreso positiva (no basta "no crasheó").
- **indeterminada:** señal parcial (1/3) o métrica no disponible (`NOT_MEASURED`).
- Agregado del incidente: `confirmada` si ≥1 celda afectada confirmada y su control equivalente está limpio; `descartada` si todas las celdas limpias con métrica; `indeterminada` en cualquier otro caso.

### 8.3 Presupuesto y condición de parada

- Presupuesto: **1 ronda = 8 celdas × 3 intentos**, tope de tiempo total definido antes de arrancar (propuesta: ≤ 2 h de reloj, exklusive setup).
- **Parada dura por éxito:** primera celda `confirmada` → congelar reproducción, pasar a análisis de causa raíz (RRI-00C) con la celda mínima.
- **Parada dura por agotamiento:** presupuesto consumido → clasificar según 8.2 y escalar a technical-director la decisión de instrumentación mínima (prohibido instrumentar sin esa puerta).
- **Regla anti-falso-limpio:** cualquier intento que registre un stall con recuperación posterior cuenta como señal, nunca como ejecución limpia.

### 8.4 Instrumentación (condicionada)

Mínima y temporal, SOLO si las métricas de liveness no son observables con el estado actual del código: contadores internos de ticks/frames expuestos para diagnóstico, con scope, dueño y condición de eliminación documentados (OPERATING_CONTRACT §2.6). Sin cambios de contrato.

### 8.5 Pre-requisitos de arranque

1. Re-ejecutar las 4 suites enfocadas (§2.1) sobre árbol limpio → estado real PASS/FAIL.
2. Resolver el árbol sucio (commitear o stashear §6) y anotar SHA por celda.
3. Confirmar con el usuario el juego/ruta afectado (hoy `unknown`).

---

## 9. Verificación ejecutada / no ejecutada en esta sesión

| Comando | Estado | Motivo |
| --- | --- | --- |
| `git status` / `git log` | PASS | Estado de árbol y HEAD confirmados |
| Lectura `GameLoop.ts`, `FrameScheduler.ts`, `BaseGame.ts` (1–400) | PASS | Base del inventario §3 |
| `pnpm run check:agent-guardrails` | NOT_RUN | Cierre ordenado por el usuario; cambio de este paso es documental (`docs/audit/`), sin código producto |
| `pnpm run ci` | NOT_RUN | Ídem; pendiente para la fase de implementación de RRI-00B |
| Suites enfocadas (re-ejecución) | NOT_RUN | Queda como pre-requisito 8.5.1 de RRI-00B |
