# RRI-00A — Cierre: mapa acotado de ruta de stall e inventario (BORRADOR)

- **Fecha:** 2026-12-19
- **Rama:** `feat/viewport001` · **HEAD original del registro:** `d2b2611b` · **HEAD actual:** `afb911e3` (5 commits externos llegaron durante la sesión; ver §6) · **Árbol:** limpio en `afb911e3`, con cambios locales pendientes de este cierre (ver §6)
- **Autoridad:** `AGENTS.md` + `docs/agents/OPERATING_CONTRACT.md` (canónicos, no modificados en este paso)
- **Alcance de este documento:** cierre de RRI-00A (inventario/mapa acotado) y propuesta de puerta hacia RRI-00B. No introduce cambios de runtime ni nuevas herramientas.
- **Convención de estados:** `PASS` / `FAIL` / `BLOCKED` / `NOT_MEASURED`. La ausencia de evidencia nunca se registra como éxito. Un retry exitoso tras un stall no cuenta como ejecución limpia.

---

## 1. Ficha inicial del incidente

| Campo | Valor | Estado |
| --- | --- | --- |
| Síntoma | Stall/congelación observada en sesión de juego (categoría "viewport/stall" según registro previo) | Descripción heredada del registro previo; sin reproducción capturada |
| Juego / ruta | **Frogger (HIPÓTESIS, no dato del incidente)** | Confirmado por el usuario en esta sesión como objetivo de reproducción; validar en la celda primaria de RRI-00B antes de tratarlo como confirmado |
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
| `packages/core/tests/loop.test.ts` | PASS (44/44 en sesión previa, otro árbol) | **BLOCKED** — re-ejecutada en esta sesión: 0 tests, fallo de compilación |
| `packages/core/tests/UnifiedLifecycle.test.ts` | PASS (ídem) | **BLOCKED** — ídem |
| `packages/core/src/diagnostics/__tests__/GameErrorReporter.test.ts` | PASS (ídem) | **BLOCKED** — ídem |
| `packages/core/src/__tests__/BaseGame.RestartTeardown.test.ts` | PASS (ídem) | **BLOCKED** — ídem |

**Estado agregado final (tras fixes aprobados): `PASS` para las 4 suites enfocadas y los 2 tests de liveness.** El bloqueo inicial fue `BLOCKED` (NO `FAIL` de aserciones): `Test Suites: 4 failed, 4 total; Tests: 0 total`, resuelto corrigiendo los 2 archivos de abajo. Causa original: el HEAD `afb911e3` no compilaba `packages/core`:
- `packages/core/src/runtime/GamePresentationShell.ts:86-89` — 10× TS1109 + 1× TS1359: `in` usado como identificador (palabra reservada) en el parámetro de `subtractInsets`. Introducido por `86209553 "fixes2"`. Además, líneas 110-115: `const { width, height } = subtractInsets(...); width = width;` asigna a constantes (shadowing de los `let` externos: resultado nunca se propaga).
- `packages/core/src/renderer/shared/__tests__/Viewport.test.ts:376,391` — 4× TS1128: cola truncada del archivo; un test de roundtrip `screenToGame`/`gameToScreen` quedó sin su `it(...)` de apertura tras el cierre del `describe` (línea 363), seguido de un test duplicado y un `});` sin pareja. `gameToScreen` solo se cubre en ese bloque.

`pnpm exec tsc --noEmit -p packages/core/tsconfig.json` confirma que **solo esos 2 archivos** tenían errores. **Resolución (aprobada por el usuario):** `in` → `insets` (incluido `| undefined` para coincidir con el llamador), reparación del shadowing de `width`/`height` (cambio de comportamiento intencional: el canvas ahora recibe las dimensiones restadas), y reconstrucción del test huérfano de roundtrip `gameToScreen` dentro del `describe` (eliminando el duplicado). Tras los fixes (y la corrección adicional de la otra sesión a la expectativa invertida `0.5` → `2`): `TYPECHECK_CORE=PASS`; `Jest core`: **6/6 suites, 76/76 tests PASS**; `Jest games basic-soak`: **2/2 PASS**. El 44/44 previo sigue siendo contexto histórico, no evidencia de este HEAD. `check:agent-guardrails` queda **FAIL** por 3 archivos de la otra sesión (ratchet de typecasts: `CanvasRenderer.test.ts`, `CanvasRendererViewportFit.test.ts`, `FlappyResimGuards.test.ts`); el borrador de liveness de este cierre fue limpiado (3 `as any` eliminados por causa: `TestScheduler` implementa `FrameScheduler` estructuralmente y el scheduler se pasa por argumento).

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

## 6. Limitaciones del árbol (estado actual `afb911e3`)

**Cambio de estado durante la sesión:** el reflog muestra 5 commits externos (`90ca6805 fixes`, `e6432c15 fices`, `69aa389b go`, `86209553 fixes2`, `afb911e3 fix`) ejecutados mientras este análisis corría. El artefacto RRI-00A y los borradores de liveness fueron commiteados por ese proceso externo; por eso `git status` pasó de sucio a limpio. No fueron acciones de este agente.

| Artefacto | Estado | Tratamiento |
| --- | --- | --- |
| `e2e/frogger-baseline.spec.ts` | Modificado al inicio; commiteado externamente en `90ca6805 fixes` | No revertido ni editado por este agente, según instrucción |
| `src/games/flappybird/__tests__/FlappyResimGuards.test.ts` | Apareció como ` M` al inicio; **sin cambio de contenido** (diff vacío; solo metadata del stat-cache, refrescada por git) | Nada que inspeccionar ni decidir; cerrado |
| `packages/core/tests/liveness.test.ts` | Ahora TRACKEADO; corregido en esta sesión (autorización explícita): añadida aserción `duringPause === 0` + sanity `after30 > 0` | Pendiente de ejecución (bloqueada por §2.1) |
| `packages/games/src/asteroids/__tests__/liveness/basic-soak.test.ts` | Ahora TRACKEADO; reescrito en esta sesión (autorización explícita) con APIs verificadas: `new AsteroidsGame({headless:true, gameOptions:{seed:12345}})` + `init()` + `world.update(1/60)` + `world.tick` + `destroy()`; se eliminaron `setupGame` (inexistente), recurso `simTimeSec` (inexistente) y aserción vacía `>= 0` | Pendiente de ejecución (bloqueada por §2.1) |
| `packages/core/src/runtime/GamePresentationShell.ts` | Defecto en HEAD (`in` reservado + shadowing de `width`/`height`) | Requiere aprobación para corregir (código producto) |
| `packages/core/src/renderer/shared/__tests__/Viewport.test.ts` | Cola truncada/duplicada en HEAD | Requiere aprobación para corregir (test fuera del alcance original) |
| Concurrencia adicional | — | Durante la verificación llegó otro commit externo (`9585abe9 fixes2`) y aparecieron cambios en vuelo en `Viewport.ts`, `CanvasRenderer.ts` y `SkiaRenderer.ts` (trabajo de viewport001 de otra sesión). Un fallo de `screenToGame` observado en una pasada desapareció en la siguiente tras esos cambios → no se persiguió como causa. Commitear SOLO los archivos propios de este cierre; nunca `git add -A` |
| Consecuencia general | — | Ninguna celda de RRI-00B puede ejecutarse hasta que los 2 archivos de §2.1 estén corregidos y el árbol deje de cambiar; cada celda debe anotar el SHA exacto |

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

0. **BLOQUEANTE:** corregir los 2 archivos con errores de compilación en HEAD (`GamePresentationShell.ts`, `Viewport.test.ts`) — requiere aprobación por ser código producto/test fuera del alcance inicial.
1. Re-ejecutar las 4 suites enfocadas (§2.1) sobre árbol limpio → estado real PASS/FAIL.
2. Ejecutar los 2 borradores de liveness corregidos (ámbito `packages/core` y `packages/games`) y anotar SHA por celda.
3. Juego/ruta:usuario confirmó **Frogger** en esta sesión; tratar como HIPÓTESIS hasta la celda primaria (§1).

---

## 9. Verificación ejecutada / no ejecutada en esta sesión

| Comando | Estado | Motivo |
| --- | --- | --- |
| `git status` / `git log` / `git reflog` | PASS | Árbol, HEAD y commits externos confirmados |
| Lectura `GameLoop.ts`, `FrameScheduler.ts`, `BaseGame.ts` (1–400), `World.ts` (update/tick) | PASS | Base del inventario §3 y de las aserciones de liveness |
| `pnpm exec jest --config packages/core/jest.config.cjs --runInBand <4 suites>` | **PASS** | 4/4 suites, tras los fixes aprobados |
| `pnpm exec tsc --noEmit -p packages/core/tsconfig.json` | **PASS** | Sin errores tras los fixes |
| Jest core completo (4 suites + liveness + Viewport) | **PASS** | 6/6 suites, 76/76 tests |
| Jest games `basic-soak.test.ts` | **PASS** | 2/2 tests: progreso de `world.tick` en todo el soak y en cada intervalo de 60 pasos |
| `pnpm run check:agent-guardrails` | **FAIL (ajeno)** | 3 archivos de otra sesión exceden el ratchet de typecasts; ningún archivo de este cierre aparece |
| `pnpm run ci` | NOT_RUN | Árbol con cambios concurrentes de viewport001; no ejecutar hasta estabilizar |
| `pnpm run docs:check` | **PASS** | 10/10 checks de consistencia documental |

---

## 10. RRI-00B — piloto acotado web/Canvas (resultados)

- **Ejecución:** `pnpm run test:e2e:diagnostics e2e/tmp-rri00b-liveness.spec.ts` (spec temporal sin trackear, excluida del descubrimiento normal).
- **Matriz ejecutada:** celda A `/frogger?seed=12345` (afectado, CanvasRenderer) y celda B `/pong?seed=12345` (control, CanvasRenderer). **Nativa/Skia: `NOT_MEASURED`/`BLOQUEADO`** — `components/CanvasRenderer.tsx` carga Skia de forma opcional y documenta *"native canvas absent until wired"*; no hay tooling nativo en `package.json`.
- **Estados de infraestructura (ninguno cuenta como celda ejecutada):** 1º intento `BLOCKED` (bundle Expo ~80 s > `webServer.timeout` 120 s, 0 celdas); 2º intento `BLOCKED` (merge de PR #1295 durante la corrida → `ERR_ABORTED` por Fast Refresh; `/pong` no tiene canvas hasta elegir modo en `StartScreen`). Ningún retry posterior a un stall: no hubo medición en esos intentos.

| Celda | Señal medida | Intentos | Clasificación |
| --- | --- | --- | --- |
| A: `/frogger` (afectado) | `__froggerDebug.getState().timeRemaining` (cuenta regresiva) | 3/3 limpios: progreso 5.43 / 4.90 / 5.10 en 5 s, 0 intervalos planos, 0 muestras pausadas | **`descartada`** |
| B: `/pong` (control) | contador `requestAnimationFrame` (progreso de simulación: **`NOT_MEASURED`**) | 3/3 limpios: 237 / 261 / 252 frames en 5 s, 0 intervalos planos | **`descartada`** (rAF únicamente) |

- **Falso positivo detectado y corregido:** el primer clasificador trató el descenso de `timeRemaining` como `progress <= 0` → "stall". Con las muestras crudas se verificó que es una cuenta regresiva (34.3 → 28.9 en 5 s, sin intervalos planos). La celda se reclasificó con esos datos; **nunca se reportó `confirmada`**. Lección: validar la polaridad de la señal antes de clasificar; un descenso en un temporizador es progreso.
- **Agregado del piloto: `descartada`** para web/Canvas en las dos rutas probadas. Esto **NO** resuelve el incidente: la matriz completa (nativa/Skia, otras condiciones disparadoras) sigue sin ejecutar y la causa raíz permanece `unknown`.
- **Regla aplicada:** sin causa raíz confirmada, no se promueve instrumentación temporal a contrato ni se aplican fixes genéricos.
- **Siguiente decisión (pendiente):** ampliar solo a condiciones disparadoras concretas (resize/viewport, restart, background/foreground) o escalar a technical-director para instrumentación mínima; repetir el mismo piloto no aportaría señal nueva.
