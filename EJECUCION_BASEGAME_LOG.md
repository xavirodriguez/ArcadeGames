# Registro de Ejecución - BaseGame Restart Physics

Fecha: Sun Dec 13 2026
Rama: fix/basegame-restart-physics (desde master)
Repositorio: xavirodriguez/ArcadeGames (TinyAster)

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

**1. `pnpm --filter @tiny-aster/core exec jest --runInBand packages/core/src/__tests__/BaseGame.characterization.test.ts`**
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

### A.4 - `@tiny-aster/core`: ¿publicado / consumido fuera del monorepo? Cambio de API pública

Evidencia revisada en `packages/core/package.json` y configuración de publicación:

- `name: @tiny-aster/core`, `version: 1.0.0`, `type: module`.
- **NO declara `"private": true`**, a diferencia de `@tiny-aster/gameplay-kit`, `@tiny-aster/network`, `@tiny-aster/react-native`, `@tiny-aster/renderer-canvas` y `@tiny-aster/renderer-skia`, que sí lo declaran (esos no se pueden publicar en npm).
- `exports` apunta a artefactos construidos (`./dist/index.d.ts`, `./dist/index.js`, `./dist/index.cjs`), con `build` vía tsup.
- `PhysicsUtils` se re-exporta desde la entrada pública (`packages/core/src/index.ts:128`) y el API report (`etc/asteroides.api.md`, generado con api-extractor) lo marca `// @public`.
- Sin `.npmrc` y sin workflow de publicación npm en `.github/workflows/` (`ci.yml`, `docs.yml`, `e2e.yml`, `ecs-sentinel.yml`, `preview-update.yml`, `restore-*.yml`): ninguno ejecuta `npm publish` / `pnpm publish`.
- `npm view @tiny-aster/core version name dist-tags` → **404 Not Found** en el registro público a fecha de esta comprobación: hoy por hoy el paquete no está publicado en npm público y sus únicos consumidores en el repo son los workspaces del monorepo.

**Anotación requerida (registrada por tanto):** aun sin publicación efectiva hoy, `@tiny-aster/core` tiene forma publicable (sin `private`, exports a `dist`, superficie `@public` en el API report), así que **estrechar los parámetros `unknown` de `PhysicsUtils` en `a1635c75a` fue un cambio de API pública** a efectos de contrato: `applyBodyImpulse.hasVelocity`, `applyBodyPairImpulse.velA/velB` pasaron de `unknown` a `VelocityComponent | undefined | null` y `applyPositionCorrection.hasTransform` a `TransformComponent | undefined | null`. En runtime el comportamiento para los llamadores del monorepo no cambia (suite completa verde en A.2); el efecto es de tipos: un consumidor TS externo que pasara valores arbitrarios truthy (p. ej. `true` u objetos ajenos) dejaría de compilar. Tratar como cambio breaking de tipos si el paquete se publica.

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
