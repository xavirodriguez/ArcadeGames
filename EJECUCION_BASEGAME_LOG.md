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
