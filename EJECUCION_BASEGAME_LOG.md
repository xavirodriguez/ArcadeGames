# Registro de Ejecución - BaseGame Restart Physics

Fecha: Sun Dec 13 2026
Rama: fix/basegame-restart-physics (desde master)
Repositorio: xavirodriguez/ArcadeGames (ArcadeKernel)

## PASO 0 - Línea base (estado inicial)

### Comandos ejecutados y resultados

**1. `pnpm run typecheck:core`** — VERDE (sin errores)

**2. Tests de BaseGame lifecycle** (`packages/core/src/__tests__/BaseGame.lifecycle.test.ts`)
- 13 passed, 13 total — VERDE

**3. Tests de física, rollback y determinismo**
- CombatRollbackResimulation: 7 passed — VERDE
- rollback: 3 passed — VERDE
- SnapshotHashRng: 3 passed — VERDE
- AsteroidsRollbackDeterminism: 2 passed — VERDE

**4. `pnpm run check:agent-guardrails`** — VERDE (todos los sub-checks pasaron)

### Archivos localizados (grep)
- `BaseGame.ts`: packages/core/src/runtime/BaseGame.ts
- `EventBus`: packages/core/src/events/EventBus.ts
- `PhysicsUtils.ts`: packages/core/src/physics/utils/PhysicsUtils.ts
- `PhysicsSolveSystem.ts`: packages/core/src/physics/dynamics/PhysicsSolveSystem.ts
- `JointSolverSystem.ts`: packages/core/src/physics/dynamics/JointSolverSystem.ts
- `BaseGame.lifecycle.test.ts`: packages/core/src/__tests__/BaseGame.lifecycle.test.ts
- `etc/asteroides.api.md`: etc/asteroides.api.md

### Hallazgos fuera de alcance (PASO 0)
- Ninguno aún

### Desviaciones (PASO 0)
- Ninguna

---

## PASO 1 - Tests de caracterización de init() y destroy()

**Archivo creado:** packages/core/src/__tests__/BaseGame.characterization.test.ts

### Comandos ejecutados

**1. `pnpm --filter @arcadekernel/core exec jest --runInBand packages/core/src/__tests__/BaseGame.characterization.test.ts`**
- 14 passed, 14 total — VERDE

```
PASS src/__tests__/BaseGame.characterization.test.ts (11.96 s)
  BaseGame init/destroy characterization
    init() hook ordering and lifecycle
      ✓ init ejecuta hooks en orden register, preload, entities y termina en RUNNING (11 ms)
      ✓ con headless se salta preload y termina en RUNNING (3 ms)
    init() hook failures
      ✓ fallo en registro: fase 'registration', no ejecuta hooks siguientes, lifecycle ERROR, rechaza con error original (15 ms)
      ✓ fallo en preload: fase 'initialization' (3 ms)
      ✓ fallo en entities: fase 'initialization' (1 ms)
    destroy() during in-flight hooks
      ✓ destroy() durante onRegisterSystems: lifecycle DESTROYED, loop.start no se llama (2 ms)
      ✓ destroy() durante onPreloadAssets: lifecycle DESTROYED, loop.start no se llama (1 ms)
      ✓ destroy() durante onInitializeEntities: lifecycle DESTROYED, loop.start no se llama (2 ms)
    init() timeout (fake timers)
      ✓ init rechaza con 'Game initialization timed out', lifecycle ERROR, sin reporte al errorReporter (101 ms)
      ✓ (comportamiento actual, ver hallazgo) tras timeout, initPromise sigue ejecutando hooks y lifecycle queda en ERROR (8 ms)
    destroy() shutdown error handling
      ✓ fallo en clearSystems: fase 'shutdown', no impide eventBus.clear ni dispose (6 ms)
      ✓ fallo en input.dispose no impide audio.dispose (1 ms)
      ✓ audio.dispose tiene prioridad sobre releaseAll (3 ms)
      ✓ releaseAll solo se llama si no hay dispose (13 ms)
```

**2. `pnpm run typecheck:core`** — VERDE

**3. `pnpm run check:ratchet`** — VERDE

### Hallazgos PASO 1
- En Node.js/Jest, `window` es undefined, así que `isHeadless` es `true` por defecto. Los tests que necesitan preload usan `headless: false`.
- El timeout de init() no se reporta al errorReporter (comportamiento actual, anotado en test "(comportamiento actual, ver hallazgo)").
- Tras el timeout, los hooks siguen ejecutándose en segundo plano y lifecycle queda en ERROR (comportamiento actual, anotado).

### Desviaciones PASO 1
- Ninguna

---

## PASO 2 - Bug de PlaySFX tras restart()

**Commit:** fix(core): re-register PlaySFX listener after BaseGame.restart

### a) Test de regresión (RED)

**Archivo:** packages/core/src/__tests__/BaseGame.PlaySFXRestart.test.ts

Salida ROJA:
```
Expected number of calls: 2
Received number of calls: 1
```
Hipótesis confirmada: tras restart() el listener de PlaySFX del constructor se pierde porque destroy() limpia el EventBus y no se vuelve a registrar.

### b) Fix implementado
- Añadido campo privado `boundPlaySfxListener?: () => void` en BaseGame.
- Removido listener de PlaySFX del constructor.
- Añadido listener de PlaySFX en `registerEventBusListeners()` siguiendo el mismo patrón de `boundStateChangedListener`/`boundGameOverListener` (desuscribir previo antes de registrar).
- El constructor ya llama a `registerEventBusListeners()`, así que el primer init() registra exactamente un listener.

### c) Verde
- Test nuevo: PASS
- Paso 1 (caracterización): 14 passed — VERDE
- Lifecycle existentes: 13 passed — VERDE
- `pnpm run typecheck:core`: VERDE
- `pnpm run check:agent-guardrails`: VERDE (todos los sub-checks)

### d) Hallazgo (sin arreglar)
PlatformerGame, EchoRunnerGame y FroggerGame registran `eventBus.on` en `onRegisterSystems()`, NO en el constructor. Como `restart()` vuelve a ejecutar `init()` → `onRegisterSystems()`, sus listeners se re-registran correctamente. Ninguno comparte el bug de PlaySFX de BaseGame.

### Archivos modificados
- packages/core/src/runtime/BaseGame.ts (movió listener PlaySFX al registerEventBusListeners)
- packages/core/src/__tests__/BaseGame.PlaySFXRestart.test.ts (nuevo test de regresión)

---

## PASO 3 - restart() no debe disponer audio ni input

**ESTADO: DETENIDO (GATE previo no pasa)**

### GATE previo (lectura) — Resultado: NO PASA

Se buscaron todas las sobreescrituras de `destroy()` en subclases de `BaseGame`:

1. **AsteroidsGame** (`src/games/asteroids/AsteroidsGame.ts:582-587`):
   ```ts
   public override destroy(): void {
     super.destroy();
     this.bulletPool?.clear();
     this.particlePool?.clear();
     this.asteroidPool?.clear();
   }
   ```

2. **HitAndRunGame** (`src/games/hitandrun/HitAndRunGame.ts:284-292`):
   ```ts
   public override destroy(): void {
     super.destroy();
     const session = this.presentationSession;
     this.presentationSession = undefined;
     if (session) {
       this.world.deleteResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE);
       session.dispose();
     }
   }
   ```

### Razón del fallo del GATE

`teardownSimulation()` (el método que sustituiría a `destroy()` en `restart()`) cubre: `loop.stop`, `unregisterResizeListener`, `schedule.clearSystems` (reporte "shutdown"), `eventBus.clear`. NO cubre:
- Limpieza de pools de objetos en AsteroidsGame (`bulletPool.clear()`, `particlePool.clear()`, `asteroidPool.clear()`). Estos pools se inicializan perezosamente (`if (!this.bulletPool)`) y nunca se re-crean, así que saltar su `clear()` durante un restart dejaría referencias a entidades del mundo antiguo en los pools.
- Disposición de `presentationSession` en HitAndRunGame, que está vinculada al mundo antiguo.

Ambos son limpiezas que importan durante un restart y no están cubiertas por `teardownSimulation()`.

### Decisión
Per las reglas de parada: **DETENER el Paso 3, documentar en el log y no implementar.** No se procede con la implementación de `teardownSimulation()` ni el cambio de `restart()`.

### Hallazgo reportado (sin arreglar)
Quien lleva el ArcadeKernel de GAME_OVER a PLAYING tras un restart, y consumidores que cacheen `game.world` o `getWorld()` antes de restart — pendiente de documentar si el paso se retoma en el futuro.

---

## PASO 4 - Refactor mecánico de diagnóstico en BaseGame

**Commit:** refactor(core): extract diagnostic context and phase helpers in BaseGame

### Cambios implementados
- `getDiagnosticContext()` privado que devuelve `{gameId, sessionId, gitCommit, deploymentId, environment}` (forma inferida, compatible con `GameLoopErrorContext` y `GameErrorContext`).
- Usado en `schedule.setErrorReporter`, constructor de `GameLoop`, y `reportLifecycleError` (que añade `engineVersion` y `phase`).
- `isDestroyed()` privado. Eliminados los cinco casts `(this.lifecycleState as GameLifecycleState)`.
- `runPhase(phase, fn)`: reporta con `reportLifecycleError` y relanza el error ORIGINAL. `init()` usa "registration" solo para `onRegisterSystems` y "initialization" para preload y entities.
- `safely(phase, fn)`: captura, reporta y NO relanza. Aplicado a los tres try/catch de dispose/clearSystems en `destroy()`.
- Timeout e initPromise sin cambios de comportamiento.

### Verificación
- Paso 1 (caracterización): 14 passed — VERDE
- Paso 2 (PlaySFX restart): 1 passed — VERDE
- Lifecycle existentes: 13 passed — VERDE
- `pnpm run typecheck:core`: VERDE
- `pnpm run check:agent-guardrails`: VERDE
- `pnpm run docs:extract` + `pnpm run docs:check`: VERDE (API report sin cambios, métodos privados)

---

## PASO 5 - PhysicsUtils: tipado y delegación

**Commit:** refactor(core): type PhysicsUtils impulse helpers and extract applyImpulseToVelocity

### Cambios implementados
a) Tipado: `hasVelocity` → `VelocityComponent | undefined | null`, `hasTransform` → `TransformComponent | undefined | null`, `velA`/`velB` en `applyBodyPairImpulse` → `VelocityComponent | undefined | null`. Sin cambios en llamadores.
b) Añadido `applyImpulseToVelocity(v, invMass, invInertia, rx, ry, fx, fy, scale)` con aritmética idéntica, SIN early return por `invMass === 0`. `applyBodyImpulse` delega en ella.
c) Test: 10 tests (comparación bit a bit con Object.is, -0, invMass 0, invInertia 0, escala -1/+1, v undefined/null, estático sin velocidad).
d) 7 `import("../../ecs/...")` inline sustituidos por `import type` arriba. `JointSolverSystem.applySpringDampingImpulse` tipado (`unknown` → `VelocityComponent | undefined | null`).
e) Verde: física (13 tests), rollback (3), determinismo (2), typecheck, guardrails, docs:extract + docs:check. API report actualizado (método público estático nuevo + tipos estrechados).

### f) Hallazgo (sin arreglar)
PhysicsSolveSystem.ts:117-118:
```ts
let cx = (transA.worldX ?? transA.x) + (transB.worldX ?? transB.x) * 0.5;
let cy = (transA.worldY ?? transA.y) + (transB.worldY ?? transB.y) * 0.5;
```
Por precedencia de operadores, `*` se evalúa antes que `+`, así que se calcula `A + B*0.5` en lugar del punto medio `(A+B)*0.5`. Es un bug real: el punto de contacto no es el verdadero punto medio. Se activa cuando `col.contactPoints` está vacío (`cpCount === 0`), porque entonces se usa este fallback en lugar del promedio de contact points. Afecta `rxA`, `ryA`, `rxB`, `ryB` y por tanto la resolución de impulso (velocidad angular). Propuesta de test: crear dos cuerpos con Transform y Velocity, colisionar sin contact points, y verificar que cx/cy es el promedio aritmético verdadero.

---

## CI FINAL

`pnpm run ci`: VERDE completo (build:core, build:gameplay-kit, check:agent-guardrails, docs:check, typecheck:app, bench:asteroids:smoke).

## RESUMEN DE COMMITS

1. `4cc2df964` fix(core): re-register PlaySFX listener after BaseGame.restart
2. `b2c01f873` refactor(core): extract diagnostic context and phase helpers in BaseGame
3. `a1635c75a` refactor(core): type PhysicsUtils impulse helpers and extract applyImpulseToVelocity

## PASO DETENIDO

Paso 3 (restart() no debe disponer audio ni input): DETENIDO por GATE previo. Las sobreescrituras de `destroy()` en AsteroidsGame (limpia pools) y HitAndRunGame (disposa presentationSession) hacen limpieza que importa durante restart y no está cubierta por `teardownSimulation()`. Cambiar restart() a llamar a `teardownSimulation()` en lugar de `destroy()` saltaría esa limpieza de subclase.

## DESVIACIONES
- Ninguna dentro del alcance implementado.

## ARCHIVO DE LOG
EJECUCION_BASEGAME_LOG.md mantenido en raíz (no commiteado).

---

## PASO A - Verificaciones previas (sin cambios de código)

**Fecha:** Sun Dec 13 2026
**Rama:** `fix/basegame-restart-physics` (up to date con `origin/fix/basegame-restart-physics`)
**Alcance:** solo lectura + este registro. Sin cambios de código. Sin commit en este paso (ver nota final).

### A.1 - `git log --oneline` desde master + árbol limpio

`git log master..HEAD --oneline` (4 commits):

```
57748c4b3 fixes
a1635c75a refactor(core): type PhysicsUtils impulse helpers and extract applyImpulseToVelocity
b2c01f873 refactor(core): extract diagnostic context and phase helpers in BaseGame
4cc2df964 fix(core): re-register PlaySFX listener after BaseGame.restart
```

Hashes completos (orden cronológico, `git log master..HEAD --reverse`):

```
4cc2df964049742b16bc16ed7305a1755e0db46e fix(core): re-register PlaySFX listener after BaseGame.restart
b2c01f873d69b785258df8d7867634781d52a971 refactor(core): extract diagnostic context and phase helpers in BaseGame
a1635c75a636938f3afc663b9f928870c774ea40 refactor(core): type PhysicsUtils impulse helpers and extract applyImpulseToVelocity
57748c4b3844aec78ccd933c82960e941e5a33a8 fixes
```

- Árbol al inicio de PASO A: **limpio** (`git status`: "nothing to commit, working tree clean"; sin diff staged ni unstaged).
- **Hallazgo fuera de alcance:** el HEAD `57748c4b3 fixes` no corresponde a ninguno de los pasos 1/2/4/5. Añade este mismo `EJECUCION_BASEGAME_LOG.md` (por eso la nota "no commiteado" de la sección anterior quedó desactualizada) y 20 archivos ajenos de vertical-shmup (EntityFactory, VerticalShmupGame, ScoringSystem, ShmupBossSystem, Bomb/ScoringV2/tests, etc.). No se toca en PASO A; queda registrado para el informe del PASO B.

### A.2 - Suite COMPLETA de Jest vs línea base del paso 0

Script usado (el de `package.json`; `pnpm run ci` NO ejecuta tests unitarios):

```
pnpm run test:ci
# = NODE_OPTIONS="--max-old-space-size=4096" pnpm exec jest --runInBand
```

Resultado: **EXIT 0 — VERDE**

```
Test Suites: 557 passed, 557 total
Tests:       6 todo, 3213 passed, 3219 total
Snapshots:   5 passed, 5 total
Time:        504.249 s, estimated 596 s
Ran all test suites in 24 projects.
```

Comparación con la línea base del PASO 0 (esta sección solo registró subconjuntos, no un conteo completo; por tanto no hay delta numérico de suite completa contra el paso 0, pero sí cobertura total de aquellos subconjuntos):

- Hallados `PASS` en esta corrida completa: `BaseGame.lifecycle.test.ts`, `CombatRollbackResimulation.test.ts`, `rollback.test.ts`, `SnapshotHashRng.test.ts`, `AsteroidsRollbackDeterminism.test.ts` (los subconjuntos del paso 0), además de `BaseGame.characterization.test.ts` (paso 1), `BaseGame.PlaySFXRestart.test.ts` (paso 2) y `PhysicsUtilsImpulse.test.ts` (paso 5).
- `grep -c "^FAIL"` sobre la salida completa: **0**.
- **Sin fallos nuevos.** No procede detenerse por este punto.

### A.3 - Diff de `JointSolverSystem.ts` (commits anteriores): ¿solo tipado?

El fichero solo aparece en `a1635c75a` (paso 5). En `4cc2df964`, `b2c01f873` y `57748c4b3` no se modifica. Diff completo `master..HEAD`:

```diff
-import { CoreComponentRegistry } from "../../ecs/CoreComponents";
+import { CoreComponentRegistry, VelocityComponent } from "../../ecs/CoreComponents";
@@
-    velA: unknown,
+    velA: VelocityComponent | undefined | null,
@@
-    velB: unknown,
+    velB: VelocityComponent | undefined | null,
```

Veredicto: **SOLO TIPADO — cero cambios en tiempo de ejecución.**

- `VelocityComponent` es `export interface VelocityComponent extends Component` (`packages/core/src/ecs/CoreComponents.ts:80`): una interfaz, sin existencia en runtime.
- Los únicos cambios son el import del tipo y la anotación de `velA`/`velB` en el método privado `applySpringDampingImpulse`. El cuerpo del método no cambia ni una línea.
- Comprobación ejecutable adicional: transpilación con esbuild (ESM) de la versión de `master` y de `HEAD` de este fichero → salida **byte a byte idéntica** (`ESBUILD_OUTPUT_IDENTICAL`).
- No hay cambio de runtime: no procede detenerse por este punto.

### A.4 - `@arcadekernel/core`: ¿publicado / consumido fuera del monorepo? Cambio de API pública

Evidencia revisada en `packages/core/package.json` y configuración de publicación:

- `name: @arcadekernel/core`, `version: 1.0.0`, `type: module`.
- **NO declara `"private": true`**, a diferencia de `@arcadekernel/gameplay-kit`, `@arcadekernel/network`, `@arcadekernel/react-native`, `@arcadekernel/renderer-canvas` y `@arcadekernel/renderer-skia`, que sí lo declaran (esos no se pueden publicar en npm).
- `exports` apunta a artefactos construidos (`./dist/index.d.ts`, `./dist/index.js`, `./dist/index.cjs`), con `build` vía tsup.
- `PhysicsUtils` se re-exporta desde la entrada pública (`packages/core/src/index.ts:128`) y el API report (`etc/asteroides.api.md`, generado con api-extractor) lo marca `// @public`.
- Sin `.npmrc` y sin workflow de publicación npm en `.github/workflows/` (`ci.yml`, `docs.yml`, `e2e.yml`, `ecs-sentinel.yml`, `preview-update.yml`, `restore-*.yml`): ninguno ejecuta `npm publish` / `pnpm publish`.
- `npm view @arcadekernel/core version name dist-tags` → **404 Not Found** en el registro público a fecha de esta comprobación: hoy por hoy el paquete no está publicado en npm público y sus únicos consumidores en el repo son los workspaces del monorepo.

**Anotación requerida (registrada por tanto):** aun sin publicación efectiva hoy, `@arcadekernel/core` tiene forma publicable (sin `private`, exports a `dist`, superficie `@public` en el API report), así que **estrechar los parámetros `unknown` de `PhysicsUtils` en `a1635c75a` fue un cambio de API pública** a efectos de contrato: `applyBodyImpulse.hasVelocity`, `applyBodyPairImpulse.velA/velB` pasaron de `unknown` a `VelocityComponent | undefined | null` y `applyPositionCorrection.hasTransform` a `TransformComponent | undefined | null`. En runtime el comportamiento para los llamadores del monorepo no cambia (suite completa verde en A.2); el efecto es de tipos: un consumidor TS externo que pasara valores arbitrarios truthy (p. ej. `true` u objetos ajenos) dejaría de compilar. Tratar como cambio breaking de tipos si el paquete se publica.

### Hallazgos fuera de alcance (PASO A)

1. Commit `57748c4b3 fixes` ajeno a los pasos 1/2/4/5 (ver A.1): incluye vertical-shmup y este log. No atribuible a esta serie de pasos.
2. **Cambios concurrentes ajenos durante la suite:** al terminar A.2 aparecieron modificaciones sin commitear en 5 ficheros (`docs/architecture/ADR-011-shmup-bullet-budget.md`, `docs/architecture/ADR-012-shmup-replay-ghost.md`, `production/stories/ST-094A-vertical-shmup-bullet-budget.md`, `production/stories/ST-098A-vertical-shmup-practice-ghost.md`, `production/vertical-slice-scope.md`; mtimes 17:05, durante los ~504 s de Jest). Son ediciones semánticas (ADR-011/012 a Accepted) que no he hecho yo ni ha generado Jest. **No se han tocado, descartado ni commiteado.** El árbol estaba limpio al inicio de PASO A.
3. La línea base del PASO 0 no registró conteos de suite completa, solo subconjuntos (ver A.2).

### Desviaciones (PASO A)

- Ninguna en código (sin cambios de código, como pide el paso). Este registro se deja **sin commitear** deliberadamente: PASO A es de verificación y un commit solo-log arrastraría además el riesgo de mezclar los 5 ficheros ajenos del hallazgo 2. Si se quiere trazabilidad por commit, commitear únicamente `EJECUCION_BASEGAME_LOG.md` en un commit aparte.

### GATE PASO A: PASA

- [x] A.1 commits listados; árbol limpio al inicio.
- [x] A.2 suite completa verde (557/557 suites, 3213 passed, 0 FAIL); sin fallos nuevos vs subconjuntos del paso 0.
- [x] A.3 `JointSolverSystem.ts`: solo tipado, runtime idéntico (diff + esbuild byte-idéntico).
- [x] A.4 anotado en este log el estrechamiento de `PhysicsUtils` como cambio de API pública (con el matiz de no-publicación efectiva hoy).

Listo para PASO B cuando se solicite.

---

## PASO B - restart() no dispone audio/input: hook onTeardown

**Commit:** `fix(core): BaseGame.restart keeps injected audio and input alive; add onTeardown hook`

### B.1 - Lectura de overrides de destroy() (GATE)

Grep de `override destroy` / `destroy(): void` en `src/`, `packages/`, `server/` (juegos, tests, mocks). Solo hay **dos** overrides en subclases de `BaseGame` en todo el repo; el resto son la declaración en `IGame`, `NullBaseGame` (no subclase), clases ajenas (`SceneManager`, `GamePresentationShell`, `NetworkMetrics`), mocks planos en tests (p. ej. `mockDestroy` en `CampaignScreenLifecycle.test.ts`, objetos que no extienden `BaseGame`) y llamadas `game.destroy()` en tests.

1. **AsteroidsGame** (`src/games/asteroids/AsteroidsGame.ts:582`):
   - Qué limpia: `bulletPool?.clear()`, `particlePool?.clear()`, `asteroidPool?.clear()` (campos propios, creados perezosamente una sola vez en `onRegisterSystems` y registrados como recursos del mundo).
   - Orden: **DESPUÉS** de `super.destroy()` (primera línea).
   - Dependencia de World/eventBus/schedule aún vivos: **ninguna**. `PrefabPool.clear()` → `ComponentSetPool.clear()` solo vacía estructuras internas (`pool = []`, `activeEntities.clear()`, `releasedEntities.clear()`); no toca World, EventBus, Schedule ni audio/input.
   - Idempotente: sí (`clear()` sobre pool vacío es no-op; `?.` cubre pools aún no creados).

2. **HitAndRunGame** (`src/games/hitandrun/HitAndRunGame.ts:284`):
   - Qué limpia: guarda `presentationSession`, lo pone a `undefined`, borra el recurso `HIT_RUN_PRESENTATION_SESSION_RESOURCE` del mundo y llama `session.dispose()`.
   - Orden: **DESPUÉS** de `super.destroy()` (primera línea).
   - Dependencia: solo necesita que `this.world` siga siendo el mundo saliente (cierto tanto en `destroy()` como en `restart()` antes del swap — el swap ocurre tras la llamada a `destroy()`). No depende de schedule/eventBus/audio/input vivos: hoy se ejecuta precisamente después de que `super.destroy()` los limpiara/disponiera. `session.dispose()` delega en el tema legacy (pone campos a null; el registry marca `disposed=true` con guarda).
   - Idempotente: sí, por partida doble — pone la referencia a `undefined` antes de disponer y el registry garantiza un único `theme.dispose()` (test existente `HitRunPresentationSession.test.ts`: "disposes only its own legacy renderer theme and is idempotent").

**GATE: PASA.** Ambos overrides coinciden en orden (limpieza de subclase tras el teardown de `super`) y ninguno se contradice ni depende de que el loop/schedule/eventBus sigan activos. Decisión de colocación: `onTeardown()` se invoca al **final** de `teardownSimulation()` (tras `loop.stop`, `unregisterResizeListener`, `schedule.clearSystems` con reporte "shutdown" y `eventBus.clear`), que es el punto que preserva el orden observable actual. Matices registrados: (a) la enumeración de diseño situaba la llamada tras marcar DESTROYED; se mueve al final por el gate de orden — además, si `onTeardown()` lanzara, el teardown core ya se habría completado, igual que hoy (donde `super.destroy()` ya había terminado cuando la subclase limpiaba); (b) en `destroy()`, la limpieza de subclase ahora corre antes del dispose de input/audio (hoy corría después), pero ninguno de los dos overrides depende del audio/input (verificado arriba), así que el cambio no es observable para ellos; (c) los errores de `onTeardown()` se propagan sin envolver en `safely`, preservando la propagación actual de errores de limpieza de subclase.

### B.2 - Tests de caracterización de subclases (antes de tocarlas, con código actual)

Archivos nuevos:

- `src/games/asteroids/__tests__/AsteroidsRestartPools.test.ts` — espía `clear()` en las tres pools obtenidas vía recursos del mundo (`BulletPool`/`ParticlePool`/`AsteroidPool`); tras `restart()` exige exactamente 1 llamada en cada una y que las instancias reutilizadas tras restart sean las mismas (no se recrean: `if (!this.bulletPool)`).
- `src/games/hitandrun/__tests__/HitRunRestartTeardown.test.ts` — captura la `presentationSession` de `getPresentationSession()`; tras `restart()` exige `disposed === true` en la anterior y una sesión nueva distinta y activa.

Salidas con el código previo al refactor (ambas VERDES):

```
PASS src/games/asteroids/__tests__/AsteroidsRestartPools.test.ts
  ✓ tras restart(), los tres pools reciben clear() una vez y se reutilizan las mismas instancias
Test Suites: 1 passed, 1 total — Tests: 1 passed, 1 total

PASS src/games/hitandrun/__tests__/HitRunRestartTeardown.test.ts
  ✓ tras restart(), la presentationSession anterior queda disposed y se crea una nueva activa
Test Suites: 1 passed, 1 total — Tests: 1 passed, 1 total
```

Nota: ambos ficheros más el test rojo de B.3 fueron barridos por un commit externo concurrente (`11eab8264 fixes`, ver hallazgos) antes de terminar el paso; su contenido es el aquí creado.

### B.3 - Test ROJO de BaseGame (audio/input espías)

Archivo nuevo: `packages/core/src/__tests__/BaseGame.RestartTeardown.test.ts` (tipado estricto, sin `any`/`as unknown as`/`!`).

- Doble de audio `CachingAudioDouble implements IAudioPlayer`: su `dispose()`/`releaseAll()` vacían una caché de SFX como `WebAudioPlayer.dispose()` (`sfxCache.clear()`); `playSFX` solo "suena" (registra en `playedSfx`) si el id sigue en caché.
- Doble de input `SpyInputDouble implements IInputSystem<...>` con contador de `dispose()`.
- Juego `RestartTeardownGame` con contador `teardownCalls` incrementado en `onTeardown()` (en fase roja sin keyword `override` para que el fallo sea conductual y no de compilación; en verde se añadió `override`).

Salida ROJA (antes de implementar):

```
FAIL packages/core/src/__tests__/BaseGame.RestartTeardown.test.ts
  ✕ restart() does not dispose injected audio or input
      Expected: 0  Received: 1        (audio.disposeCalls tras restart)
  ✕ an SFX loaded before restart() still plays after restart()
      Expected: true  Received: false (hasLoaded("laser") tras restart)
  ✕ PlaySFX events keep routing to the injected audio after restart()
      Expected Array ["hit", "hit"]  Received ["hit"]
  ✕ onTeardown runs exactly once on restart() and exactly once on destroy()
      Expected: 1  Received: 0        (teardownCalls tras restart)
  ✓ destroy() disposes injected audio and input exactly once each
Tests: 4 failed, 1 passed, 5 total
```

### B.4 - Implementación

`packages/core/src/runtime/BaseGame.ts`:

- Nuevo `protected onTeardown(): void {}` (no-op): hook de subclase para liberar estado propio de la simulación (pools, sesiones de presentación). Documentación TSDoc con `@remarks`: una llamada por teardown, idempotente, sin disponer audio/input inyectados, con `this.world` aún siendo el saliente.
- Nuevo `protected teardownSimulation()`: marca `DESTROYED` (aborta un `init()` en vuelo vía `isDestroyed()`), `loop.stop`, `unregisterResizeListener`, `schedule.clearSystems` dentro de `safely("shutdown", ...)`, `eventBus.clear()`, y por último `onTeardown()`. No dispone input ni audio.
- `destroy()` = `teardownSimulation()` + dispose de `unifiedInput` y después audio, con la semántica actual intacta (`dispose` antes que `releaseAll`, todo vía `safely`, los errores no interrumpen).
- `restart()` llama a `teardownSimulation()` en lugar de `destroy()`; se elimina el `eventBus.clear()` duplicado posterior (los tests lo permiten: PlaySFX, lifecycle y caracterización siguen verdes). El resto de `restart()` no cambia (swap de mundo, `registerInternalResources()`, `registerEventBusListeners()`, `init()`).

Migración de subclases (sin llamar a `super.destroy()`):

- `AsteroidsGame.destroy()` → `protected override onTeardown()` conservando los tres `?.clear()`.
- `HitAndRunGame.destroy()` → `protected override onTeardown()` conservando el cuerpo exacto (referencia a `undefined`, `deleteResource`, `session.dispose()`).

### B.5 - Verificación (verde)

Dirigidas:

```
PASS BaseGame.RestartTeardown.test.ts        (5 tests: lo de B.3, ahora verde)
PASS BaseGame.PlaySFXRestart.test.ts         (paso 2)
PASS BaseGame.characterization.test.ts       (paso 1: 14 tests)
PASS BaseGame.lifecycle.test.ts              (13 tests)
→ 4 suites, 33 tests passed

PASS AsteroidsRestartPools.test.ts           (caracterización B.2 con código nuevo)
PASS HitRunRestartTeardown.test.ts           (caracterización B.2 con código nuevo)
```

Otros checks:

- `pnpm run typecheck:core` — VERDE.
- `pnpm run typecheck:app` — VERDE.
- `pnpm run docs:extract` — VERDE. Diff del API report (`etc/asteroides.api.md`) coherente y mínimo: exactamente dos líneas nuevas en `BaseGame`, `protected onTeardown(): void;` y `protected teardownSimulation(): void;`. Los overrides migrados no figuran en el report (las clases de juego no están en el entry point del extractor), así que no hay desapariciones que registrar. (Primera regeneración mostró un marcador `(undocumented)` espurio en `destroy()` porque su doc-comment había quedado sobre `teardownSimulation()`; se recolocó el comentario sobre `destroy()` y se regeneró: el diff final ya no lo contiene.)
- `pnpm run docs:check` — VERDE (7/7 tests de scripts + consistencia de documentación).
- `pnpm run check:agent-guardrails` — VERDE (todos los sub-checks: boundaries de core/gameplay-kit/network, input contract, gameplayfreeze ownership, ratchet de typecasts, duplicación, color literals, game patterns, story lint).

Suite completa (`pnpm run test:ci`) — dos intentos, con flakes de rendimiento ajenos documentados:

- **Intento 1:** 557→560 suites (3 nuevas), 559 passed / 1 failed, 3219 tests passed. Único fallo: `OnboardingSoakStress.test.ts` (aserción de degradación de rendimiento: `postHint 0.081` vs umbral `0.0486`). Re-ejecutado aislado: **PASS 7/7**. El test solo llama a `destroy()` al final, tras las mediciones.
- **Intento 2:** 559 passed / 1 failed (suite distinta). Único fallo: `packages/core/tests/stress.test.ts` (`52.73ms/frame` vs presupuesto `<50` con 1000 entidades). Re-ejecutado aislado: **PASS a 9.38ms/frame**. Ese test no importa `BaseGame` (solo `World`/`MovementSystem`/`CollisionSystem2D`).
- Causa: carga de máquina extrema durante ambas corridas (`loadavg` 24–38, con trabajo concurrente de otro agente/usuario sobre el repo). En ambos intentos los 3219 tests funcionales pasaron; ningún fallo funcional relacionable con el paso. La corrida completa pre-cambio del PASO A ya fue 557/557 verde.

Conclusión B.5: verde en todo lo atribuible al paso (dirigidas, caracterizaciones, pasos 1 y 2, typechecks, guardrails, docs); la suite completa queda con flakes de presupuesto temporal ambientales, reproducidos solo bajo carga y falsados en aislado. Se documenta para que conste; no se toca ningún test de rendimiento.

### B.7 - Solo reporte (sin cambios)

1. **¿Quién lleva el ArcadeKernel de GAME_OVER a PLAYING tras restart?** Nadie dentro de `BaseGame.restart()`: ni antes ni después de este paso hay transición del kernel al reiniciar (el kernel conserva `GAME_OVER`). La tabla de `ArcadeKernel` sí permite `GAME_OVER → PLAYING`, y los únicos productores de transiciones a `PLAYING` en el repo son `BaseGame.resume()` (desde `PAUSED`) y `ArcadeOrchestrator.notifyPlaying()` (desde `loading`, señal del host de la minipartida). Los llamadores de `restart()` en pantallas (`src/app/**/index.tsx`, `useGame.restart()` en `packages/react-native/src/hooks/useGame.ts:224`) no transicionan el kernel. Si una pantalla reinicia desde GAME_OVER esperando PLAYING, debe hacerlo el host/orquestador explícitamente — comportamiento preexistente, fuera de alcance.
2. **Consumidores que cachean `game.world`/`getWorld()` antes de restart:** el swap de instancia de mundo en restart es preexistente (`this.world = new World(...)`). Patrones actuales: la mayoría de pantallas pasan `world={game.getWorld()}` evaluado en cada render (se refresca al re-renderizar); capturas transitorias por llamada/handler (p. ej. `src/app/hitandrun/index.tsx:96,474`, `src/hooks/outrun/useOutrunHaptics.ts:164` vía `gameRef.current.getWorld()`) son seguras porque se resuelven en el momento de uso; el patrón correcto para suscripciones longevas es el getter perezoso de `subscribeRenderFrames(getWorld: () => TWorld)` (`src/games/shared/rendering/subscribeRenderFrames.ts`). Puntos de atención si se tocan en el futuro: hooks que reciben el mundo como valor en el render (`useMissionHud({ world: game.getWorld() })`, `src/app/asteroids/index.tsx:329`) dependen de que haya re-render tras el restart para ver el mundo nuevo. Sin cambios en este paso. — **ST-012 (2026-12-13):** auditado y migrado; clasificación A/B/C y migraciones acotadas a la clase C en `production/qa/evidence/ST-012/audit-report.md`.
3. **`useGame` sigue disponiendo su audio al desmontar (esperado):** el cleanup del efecto en `packages/react-native/src/hooks/useGame.ts:192-197` llama `gameInstance.destroy()` al desmontar (y también si el montaje se aborta), lo que con el nuevo `destroy()` libera input y audio una vez. Es el comportamiento deseado para un desmontaje real y no se ha tocado; `restart()` ya no pasa por ahí.

### Hallazgos fuera de alcance (PASO B)

1. **Commit externo concurrente `11eab8264 fixes`** (Xavi, 2026-12-13 17:35, ya en origin): barrió el log del PASO A, los 5 docs de ADR/stories y los tres ficheros de test creados en B.2/B.3 en su estado previo a la implementación. Por eso el commit de este paso solo añade el cambio de keyword `override` sobre `BaseGame.RestartTeardown.test.ts` además de la implementación. No se ha hecho amend ni reescritura.
2. **Trabajo concurrente sin commitear** durante el paso (pantallas/UI: `src/app/arkanoid/index.tsx`, `src/games/arkanoid/presentation/ArkanoidHud.tsx`, varios componentes UI y `src/styles/Glow.ts`, entre otros). No se ha tocado ni incluido en el commit de este paso; el commit se limita a los 6 ficheros del paso. Esa actividad explica en parte la carga de máquina (los flakes de B.5).
3. Los flakes de presupuesto de tiempo de la suite completa (B.5): `OnboardingSoakStress` y `stress.test.ts` bajo carga extrema; ambos verdes en aislado.
4. No se toca `NullBaseGame.destroy()` (no es subclase de `BaseGame`; implementa `IGame` con no-op) ni los mocks de tests, por no ser overrides de subclase.

### Desviaciones (PASO B)

- Colocación de `onTeardown()` al final de `teardownSimulation()` en lugar de inmediatamente tras marcar `DESTROYED` (decisión del gate B.1 para preservar el orden observable; documentada arriba).
- Suite completa sin corrida 100% verde por flakes ambientales de rendimiento (documentado en B.5); todo lo demás verde.

### GATE PASO B: PASA (con la salvedad de flakes ambientales de B.5)

- [x] B.1 overrides leídos; gate de orden superado con colocación justificada.
- [x] B.2 caracterizaciones verdes antes y después.
- [x] B.3 rojo conductual capturado y verde tras el fix.
- [x] B.4 `teardownSimulation`/`onTeardown`/`destroy`/`restart` + migración de subclases; `eventBus.clear()` duplicado eliminado.
- [x] B.5 dirigidas, pasos 1-2, typecheck core/app, guardrails, `docs:extract` (diff = 2 métodos protected) y `docs:check` verdes; suite completa con flakes ajenos documentados.
- [x] B.7 reporte sin cambios (kernel, caché de world, `useGame`).

---

## PASO C - Cierre de la tarea BaseGame restart lifecycle (2026-12-13, esta sesión)

Alcance nuevo de este paso: (1) reaplicar el error reporter del `Schedule` al nuevo `World` en `restart()`; (2) idempotencia explícita de `destroy()` con liberación en `finally`; (3) guard de reentrada en `restart()`; (4) propiedad única del audio entre `useGame` y `BaseGame` (`packages/react-native/src/hooks/useGameAudioOwnership.ts`); (5) regresiones de ciclos repetidos, fallos e idempotencia y de subclases. La separación `teardownSimulation()`/`onTeardown()` y sus resultados pertenecen a los pasos anteriores de este log (heredados, no re-ejecutados como "nuevos" salvo las suites dirigidas indicadas abajo).

Nota de entorno: durante la sesión hubo commits externos concurrentes en el mismo árbol (`04b5e2350 fixes`, `9e5e79c21 fix(core): finalize BaseGame disposal...`) que barrieron la implementación y parte de los tests de este paso, y la rama activa pasó a `fix/physics-solve-midpoint` por trabajo paralelo. El cambio preexistente de `src/games/arkanoid/presentation/ArkanoidHud.tsx` no se ha tocado desde esta sesión y no forma parte del diff de trabajo de este paso (figura en commits externos, no en los ficheros modificados por el paso C que quedan en el árbol). No se han hecho operaciones git destructivas sobre ficheros ajenos.

### Comandos ejecutados en este paso (nuevos)

Etiquetas: `[EJECUTADO]` = ejecutado ahora, con resultado. `[LECTURA]` = conclusión por inspección. `[NO VERIFICABLE]` = no comprobable en este entorno.

1. `[EJECUTADO]` `pnpm --filter @arcadekernel/core exec jest --runInBand src/__tests__/BaseGame.RestartTeardown.test.ts` — PASS 14/14 (ciclos init→restart×3→destroy, reporter del Schedule tras 2 restarts, fallo de init, destroy tras fallo, destroy repetido, restart tras destroy, restart concurrente, onTeardown que lanza en destroy y en restart).
2. `[EJECUTADO]` Prueba de regresión negativa del reporter: retirando temporalmente la línea `setErrorReporter` de `restart()`, el test "new World schedule reports errors with gameId/sessionId context after two restarts" FALLA (0 reportes del Schedule); restaurada la línea, PASS. Evidencia de que el test es una regresión real y no una comprobación vacía.
3. `[EJECUTADO]` `pnpm exec jest --runInBand packages/react-native/src/hooks/__tests__/useGame.test.ts src/games/asteroids/__tests__/AsteroidsRestartPools.test.ts src/games/hitandrun/__tests__/HitRunRestartTeardown.test.ts` — useGame PASS (suite de propiedad única añadida), Asteroids pools PASS (incl. nuevo test de ciclos+destroy idempotente), HitRun PASS 3/3 tras ajustar un spy imposible (la `presentationSession` está congelada: `dispose` es de solo lectura; se aserta comportamiento observable).
4. `[EJECUTADO]` `pnpm --filter @arcadekernel/core exec jest --runInBand` sobre `BaseGame.lifecycle`, `BaseGame.characterization`, `BaseGame.PlaySFXRestart`, `BaseGame.RestartTeardown` — PASS 42/42 tests, 4 suites.
5. `[EJECUTADO]` `pnpm exec jest --runInBand` sobre input/audio/contrato: `UnifiedInputSystem.test`, `WebAudioPlayer.test`, `ExpoAudioPlayer.test`, `AsteroidsGame.contract.test` — PASS 35/35 (aviso "Jest did not exit" preexistente en alguna suite, sin fallos).
6. `[EJECUTADO]` `pnpm exec jest --runInBand src/games/hitandrun/__tests__/HitAndRun.test.ts packages/core/tests/UnifiedLifecycle.test.ts packages/core/tests/BaseGameHash.test.ts packages/core/src/tests/BaseGameLifecycle.test.ts` — PASS 42/42.
7. `[EJECUTADO]` `pnpm run typecheck:core` — VERDE. `pnpm --filter @arcadekernel/react-native typecheck` — VERDE. `pnpm run typecheck:app` — VERDE.
8. `[EJECUTADO]` `pnpm run build:core` — VERDE (ESM/CJS/DTS). `pnpm --filter=@arcadekernel/gameplay-kit build` — VERDE.
9. `[EJECUTADO]` `pnpm run docs:check` — VERDE (7/7 scripts + consistencia). `[LECTURA]` Sin cambio de firmas públicas en core en este paso (campos nuevos privados; solo comentarios), por lo que `etc/asteroides.api.md` no requiere actualización; las dos líneas `onTeardown`/`teardownSimulation` ya venían del paso anterior.
10. `[EJECUTADO]` `pnpm run check:agent-guardrails` — FALLA solo en `check:color-literals` por ficheros ajenos a este paso (`src/components/DraftOverlayUI.tsx`, `src/games/tower-defense/presentation/TowerDefenseHud.tsx`, de commits externos concurrentes). Los sub-checks previos (boundaries core/gameplay-kit/network, input contract, gameplayfreeze ownership, ratchet de typecasts, duplicación) pasaron dentro de la misma corrida; `pnpm run story:lint` re-ejecutado aparte — VERDE (0 errores). Ningún fichero de este paso contiene literales de color `[LECTURA: grep = 0 en los 5 ficheros del paso]`. No se ha modificado ningún baseline ni assertion para enmascarar este fallo ajeno.
11. `[EJECUTADO]` `pnpm run bench:asteroids:smoke` — PASS 6/6.

### No ejecutado / limitaciones

- `[NO VERIFICABLE]` `pnpm run ci` como comando único y `pnpm run test:ci` (suite completa) no se ejecutaron en este paso por la concurrencia en el árbol (rama cambiada a mitad de sesión por trabajo paralelo de física, con `PhysicsSolveSystem.ts` modificado sin commitear): sus componentes sí se ejecutaron por separado (builds de core y gameplay-kit, guardrails con el fallo ajeno de color documentado en el punto 10, docs:check, typecheck:app, bench smoke). Los resultados de la suite completa constan en el PASO B de este mismo log.
- `[NO VERIFICABLE]` El comportamiento de `useGame` con un renderer React real (mount/unmount) — no hay infra de renderizado de hooks en el repo (`renderHook` no se usa en ningún test `[LECTURA: grep sin resultados]`). La propiedad del audio se prueba en la lógica pura extraída (`useGameAudioOwnership`), no en el hook montado.
- `[NO VERIFICABLE]` Audio nativo real (Expo/Web) en dispositivo/navegador: los tests usan dobles fieles a los contratos `dispose`→cachés vacías/AppState (ver `INVESTIGACION_BASEGAME.md` §1). La reproducción en navegador/periférico queda fuera de este entorno.

### Limitación registrada para tarea posterior

`eventBus.clear()` en `teardownSimulation()` elimina también los listeners **externos** suscritos al bus del juego durante un restart; solo se re-registran los 3 internos. Consumidores afectados identificados y análisis completo en `INVESTIGACION_BASEGAME.md` §5. Por instrucción expresa **no** se ha cambiado la semántica global del `EventBus` en este paso.

### Criterio de cierre (del encargo)

Demostrado por los tests ejecutados arriba: ciclos `init → restart → restart → restart → destroy` con input y audio operativos tras cada ciclo, limpieza de subclase (pools de Asteroids y presentation session de Hit & Run) exactamente una vez por teardown, sin listeners duplicados (`PlaySFX` exactamente-una-vez tras 3 restarts) y con `destroy()` terminal e idempotente.
