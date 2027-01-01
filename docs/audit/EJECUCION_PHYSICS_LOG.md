# EJECUCIÓN — fix/physics-solve-midpoint

## Contexto

- **Rama:** `fix/physics-solve-midpoint`, creada desde `fix/basegame-restart-physics`.
- **Commit previo en la rama base:** `9e5e79c21` — `fix(core): finalize BaseGame disposal exactly once across restart failures` (2 archivos: `BaseGame.ts` y `BaseGame.RestartTeardown.test.ts`; verificado antes del commit con 14/14 tests verdes en ese archivo).
- **Nota de working tree:** al crear la rama apareció una modificación ajena a esta tarea en `packages/react-native/src/hooks/__tests__/useGame.test.ts`. No se ha tocado ni se incluirá en ninguno de los commits de esta tarea (los `git add` serán siempre por ruta explícita).
- **Objetivo:** en `packages/core/src/physics/dynamics/PhysicsSolveSystem.ts:117-118`, el fallback del centro de contacto se calcula como `A + B * 0.5` en lugar del punto medio `(A + B) * 0.5`, por precedencia de operadores.
- **Reglas:** TypeScript estricto, sin push, sin amend, máximo 2 intentos fallidos por paso.

---

## PASO 1 — Análisis de la rama (cuándo se alcanza y cómo se usa `cx/cy`)

### Código implicado

```ts
// PhysicsSolveSystem.ts:117-118
let cx = (transA.worldX ?? transA.x) + (transB.worldX ?? transB.x) * 0.5;
let cy = (transA.worldY ?? transA.y) + (transB.worldY ?? transB.y) * 0.5;
const cpCount = col.contactPoints ? col.contactPoints.length : 0;
if (cpCount > 0) {
  // cx/cy se sobrescriben con el promedio de contactPoints (L120-128)
}
```

### Cuándo llega una colisión con `contactPoints` vacío

Solo cuando `CollisionEvents.collisions[]` contiene una entrada con `contactPoints: []` (o ausente). En producción eso ocurre únicamente en el **barrido CCD por raycast** de `CollisionSystem2D.update` (`packages/core/src/physics/collision/CollisionSystems.ts:490,506`), que notifica vía `notifyCollision` (L583-608) con `normalX: 0, normalY: 0, depth: 0, contactPoints: []`.

Las manifolds de `NarrowPhase` que sí colisionan siempre empujan ≥1 contact point:

- círculo–círculo: `NarrowPhase.ts:256`
- círculo–caja: `NarrowPhase.ts:309`
- polígono–círculo: `NarrowPhase.ts:137`
- polígono–polígono: `satUtils.ts:126`

Fuera de producción, los tests inyectan entradas con `contactPoints: []` manualmente (p. ej. `CombatRollbackResimulation.test.ts`, `CombatSystem.test.ts`).

### Cómo se usa `cx/cy` después

Los brazos de palanca se calculan en `PhysicsSolveSystem.ts:136-139`:

```ts
const rxA = cpCount > 0 ? cx - posAx : 0;
const ryA = cpCount > 0 ? cy - posAy : 0;
const rxB = cpCount > 0 ? cx - posBx : 0;
const ryB = cpCount > 0 ? cy - posBy : 0;
```

Es decir:

- Si `cpCount > 0`: `cx/cy` (ya sobrescritos por el promedio real de contact points) definen los brazos `rxA/ryA/rxB/ryB`, que alimentan velocidad relativa en el punto, masa efectiva y torque vía `PhysicsUtils.applyBodyImpulse`.
- Si `cpCount === 0`: los brazos se fuerzan a **0** — el impulso se aplica en los centros y **no hay torque**. El valor de `cx/cy` calculado en L117-118 nunca se consume.

Además, en el único productor real con `contactPoints` vacío (CCD), la normal es `(0,0)` y `depth === 0`, así que no hay separación posicional y `j = -(1+e)·velAlongNormal/effectiveInvMass = 0`: el impulso es nulo de todos modos.

### Conclusión del paso 1

El cálculo de L117-118 es **código muerto en la práctica**: con puntos de contacto se sobrescribe; sin ellos, los brazos son 0 por el ternario de L136-139. Por tanto:

- No es alcanzable un **test ROJO** (efecto observable) del bug sin cambiar visibilidad de `cx/cy` o tocar L136-139.
- Corregir solo los paréntesis (Opción A, aprobada) es un **no-op comportamental**: no debe cambiar ningún hash, golden ni snapshot. Se deja constancia explícita en este log y se añade un test de caracterización que fija el comportamiento actual.
- Corrección respecto a `EJECUCION_BASEGAME_LOG.md:211`: allí se afirmó que el bug "afecta rxA, ryA, rxB, ryB"; no es así por el ternario de L136-139.

---

## PASO 2 — Línea base (determinismo)

Ejecutada **antes** de cualquier cambio en `PhysicsSolveSystem`, en la rama `fix/physics-solve-midpoint` (HEAD `9e5e79c21`).

### Core (18 suites)

Comando:
`pnpm exec jest --config packages/core/jest.config.cjs --runInBand <18 archivos>`

Archivos: `CombatRollbackResimulation`, `rollback`, `RollbackSimulation`, `DeterminismRollbackChecklist`, `Replay`, `ReplaySystem`, `DeterministicReplay`, `golden`, `LocomotionDeterminismReplay`, `CampaignReplay.integration`, `ReplayForkAtIntegration`, `PhysicsJointsAndImpulse`, `PhysicsCharacterization`, `PhysicsContactMaterials`, `CollisionSystems`, `CollisionPipeline.integration`, `SnapshotHashRng` (`src/snapshots/__tests__`), `GoldenDeterminism` (`src/replay/__tests__`).

Resultado: **18 suites passed, 57 tests passed, 6 todo, 1 snapshot passed** (79.9 s). Sin fallos (solo un `console.warn` preexistente de deprecación de `UnifiedInputSystem` en `Replay.test.ts`).

### Juegos (3 suites, raíz)

Comando:
`pnpm exec jest --runInBand src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts src/games/space-invaders/__tests__/SpaceInvadersReplayIntegration.test.ts src/games/shared/netcode/__tests__/UpdateFromServerGoldenMaster.test.ts`

Resultado: **3 suites passed, 6 tests passed, 3 snapshots passed** (18.9 s).

**Línea base: VERDE completa.** Ningún hash ni golden cambiados todavía (ningún código tocado).

---

## PASO 3 — Commit 1 (test de caracterización)

**Test ROJO: no alcanzable.** Como se demostró en el paso 1, el valor erróneo de `cx/cy` en L117-118 nunca se consume: con `cpCount > 0` se sobrescribe (L120-128) y con `cpCount === 0` los brazos `rxA/ryA/rxB/ryB` se fuerzan a 0 (L136-139). No existe efecto observable (ni torque ni velocidad lineal) que distinga `(A+B)*0.5` de `A + B*0.5` sin cambiar visibilidad o tocar L136-139. Se deja constancia explícita según lo acordado; **no** se marca `xfail` porque no hay fallo que marcar.

En su lugar, commit 1 añade un **test de caracterización** en `packages/core/tests/PhysicsJointsAndImpulse.test.ts` (`characterizes empty contactPoints: impulse acts at centers with no torque`): A en (10,10) con vx=60, B en (30,30) parado, masas 1, fricción 0, colisión inyectada con `normalX: 1, depth: 0, contactPoints: []`. Los centros están desalineados en diagonal, así que **si** el fallback de punto medio se usara como palanca habría torque; el test fija el contrato actual: impulso en los centros (30/30) y `angularVelocity === 0` en ambos cuerpos. Pasa antes y debe pasar después del fix (no-op comportamental).

Salida (antes del fix):

```
PASS packages/core/tests/PhysicsJointsAndImpulse.test.ts
  ✓ characterizes empty contactPoints: impulse acts at centers with no torque (52 ms)
Tests: 8 skipped, 1 passed, 9 total
```

**Commit 1:** `test(core): characterize empty-contactPoints fallback in PhysicsSolveSystem` (hash en el resumen final).

## PASO 4 — Commit 2 (fix)

**Commit 1:** `11b078b41`

### Cambio

Paréntesis en `PhysicsSolveSystem.ts:117-118` para calcular el punto medio verdadero:

```ts
let cx = ((transA.worldX ?? transA.x) + (transB.worldX ?? transB.x)) * 0.5;
let cy = ((transA.worldY ?? transA.y) + (transB.worldY ?? transB.y)) * 0.5;
```

Sin cambio de firmas públicas: el API report no debe cambiar (ver paso 6).

### Verificación tras el fix

- Test de caracterización: **verde** (`characterizes empty contactPoints`, 1 passed).
- Línea base core (mismas 18 suites del paso 2): **18 suites passed, 58 tests passed** (57 + el nuevo de caracterización), **6 todo, 1 snapshot passed**. Idénticos hashes/goldens a la línea base.
- Línea base juegos (mismas 3 suites): **3 suites passed, 6 tests passed, 3 snapshots passed**.

**Ningún hash, golden ni snapshot ha cambiado** (confirmado también por `git diff --name-only`: sin archivos `.snap` ni goldens). Como anticipaba el paso 1, el fix es un no-op comportamental hoy porque el fallback no se consume. No se ha actualizado ningún golden.

**Commit 2:** `fix(core): compute true midpoint in PhysicsSolveSystem fallback` (hash en el resumen final del informe).

---

## PASO 5 — Hashes/goldens afectados

**Ninguno.** No se actualiza nada; no se requiere aprobación adicional por esta vía.

## PASO 6 — API report y guardrails

- `check:agent-guardrails` (intento 1): **FALLA en `check:color-literals`**, causa ajena a esta tarea y preexistente en la rama: nuevas ubicaciones de literales de color en `src/components/DraftOverlayUI.tsx:114,120` y `src/games/tower-defense/presentation/TowerDefenseHud.tsx:222` (ninguno de los dos archivos está modificado por esta tarea ni en el working tree). Los subchecks previos pasaron: boundaries (core/gameplay-kit/network), input-contract, gameplayfreeze-ownership, ratchet y duplication. `check:game-patterns` y `story:lint` no llegaron a ejecutarse por el corte en color-literals.
- API report: sin cambio de firmas en este fix; se verifica con `docs:check` por separado (ver informe final).
