# W0 — Informe de línea base: Game Architecture Contracts

**Fecha:** 2026-12-19
**Estado:** `PASS`
**Alcance:** línea base para `docs/GAME_ARCHITECTURE_CONTRACTS.md` v0.2
**Naturaleza:** sólo lectura. No se modificó ningún archivo de código, test o configuración.

---

## 1. Referencia

| Campo | Valor |
|---|---|
| Rama | `master` |
| SHA verificado | `9d0d4b4a8caa2aa0dedbc05c4f9f4e5db5216a38` |
| Último commit | `Merge pull request #1295 from xavirodriguez/feat/viewport001` |
| Estado del árbol | Limpio (`git status --porcelain` sin salida) |
| SHA de auditoría de la propuesta v0.1 | `8a9fa4e90c029ee6dbe2abde2777860196215d8e` |

### 1.1 Desviación respecto a la propuesta v0.1

`8a9fa4e` **es ancestro** de `9d0d4b4`. Distancia: **12 commits**.

```
9d0d4b4a Merge pull request #1295 from xavirodriguez/feat/viewport001
cb466e00 fices
c08dbb41 fixes3
03d476a3 RRI-00A closure: scoped incident inventory, liveness drafts and build unblock
9585abe9 fixes2
afb911e3 fix
86209553 fixes2
69aa389b go
e6432c15 fices
90ca6805 fixes
d2b2611b fixes
8f1009de fixes
```

Consecuencia: el diagnóstico de CI de la v0.1 no es aplicable sin re-verificación. Este informe sustituye ese diagnóstico.

---

## 2. Comandos ejecutados y resultados

| # | Comando | Resultado | Conclusión |
|---|---|---|---|
| 1 | `pnpm run check:ratchet` | **exit 0** — "Ratchet verification passed", "se redujeron 5 typecasts existentes respecto al baseline" | W2-A no tiene trabajo pendiente |
| 2 | `pnpm run typecheck:app` | **exit 2** — 9 errores en 2 causas | Fallo real, localizado |
| 3 | `pnpm exec jest --runInBand src/games/flappybird` | **6 failed / 141**, 1 suite | Confirmado |
| 4 | `pnpm exec jest --runInBand src/games/racing` | **9 failed / 68**, 2 suites | No detectado por la v0.1 |

No se ejecutaron: `pnpm run ci`, `test:ci`, `check:duplication`, `check:color-literals`, `story:lint`, suites E2E. Quedan `NOT_MEASURED` en esta sesión.

---

## 3. Fallo A — `typecheck:app`: Flappy Bird, generic del renderer

**Archivo:** `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts`
**Errores tsc:** 3 (líneas 282, 323, 418)
**Tests Jest:** 6 fallos en 1 suite

```
error TS2345: Argument of type 'CanvasRenderer<CoreComponentRegistry> | SkiaRenderer<CoreComponentRegistry>'
is not assignable to parameter of type 'Renderer<FlappyBirdComponentRegistry, RenderContext>'.
  Types of property 'render' are incompatible.
    Type '(world: World<CoreComponentRegistry, ...>, canvas: SkCanvas, _interpolation?: number) => void'
    is not assignable to type '(world: World<FlappyBirdComponentRegistry, ...>, ctx: RenderContext, interpolation?: number) => void'.
      Type 'RenderContext' is not assignable to type 'SkCanvas'.
```

**Diagnóstico:** `SkiaRenderer.render` declara `SkCanvas` donde el contrato `Renderer<TRegistry, RenderContext>` declara `RenderContext`. Es una incompatibilidad de contrato del renderer, no de Flappy Bird.

**Clasificación:** preexistente. Afecta a un test; no bloquea ningún producto del plan.
**Hipótesis a demostrar:** los 6 fallos de Jest y los 3 errores de `tsc` comparten causa raíz. No asumido.
**Riesgo asociado:** toca el límite entre `renderer-skia`, `renderer-canvas` y `@arcadekernel/core`. Cualquier corrección es una decisión de contrato de renderer, no un arreglo local de test.

---

## 4. Fallo B — `typecheck:app` y runtime: Micro Racers roto

**Archivo:** `src/games/racing/RacingGame.ts`
**Errores tsc:** 6 (líneas 91, 279, 280, 285)
**Tests Jest:** 9 fallos en 2 suites; 2 suites no llegan a ejecutar sus tests

```
src/games/racing/RacingGame.ts(91,7):   error TS2554: Expected 3 arguments, but got 4.
src/games/racing/RacingGame.ts(91,24):  error TS2552: Cannot find name 'racingConfig'. Did you mean 'racingConfigRaw'?
src/games/racing/RacingGame.ts(91,68):  error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(279,30): error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(279,60): error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(280,18): error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(285,15): error TS2339: Property 'viewportWidth' does not exist on type
  '{ viewportWidth: number; viewportHeight: number; ... } | { width: any; height: any; }'
```

Runtime:

```
FAIL src/games/racing/__tests__/RacingCameraCentering.test.ts
  ● RacingGame camera centering › centers Camera2D on the player spawn using ScreenConfig dimensions
    ReferenceError: racingConfig is not defined
      89 |       RacingConfigSchema,
      90 |       racingConfigRaw,
    > 91 |       { viewportWidth: racingConfig.viewportWidth, viewportHeight: racingConfig.viewportHeight }
         |                        ^
      at new RacingGame (RacingGame.ts:91:24)
```

### 4.1 Causa raíz

`packages/core/src/config/ConfigService.ts:41` declara:

```ts
public static load<T>(gameId: string, schema: ConfigSchema<T>, rawConfig: unknown): T
```

Tres parámetros. `RacingGame` lo invoca con cuatro y con un identificador `racingConfig` que ya no existe en el archivo (fue renombrado a `racingConfigRaw`).

Patrón: cambio de contrato compartido propagado al consumidor sin trazar el consumidor. Es el modo de fallo que `AGENTS.md` prohíbe explícitamente.

### 4.2 Impacto en el plan

- `W4` (viabilidad headless) **no puede empezar** para Racing.
- `W6` (suite de conformidad) está bloqueado.
- `G4` (gate de Micro Racers) es inalcanzable.
- El documento v0.1 atribuía el fallo de typecheck a Flappy Bird exclusivamente.

**Clasificación:** preexistente en `9d0d4b4`. Bloqueante para el plan. Se resuelve en `W0.5`.

### 4.3 Verificación pendiente

Determinar si el cambio de aridad de `ConfigService.load` fue deliberado (y entonces falta actualizar todos los consumidores) o una regresión. `loadAndMutateConfig` (`src/games/shared/configHelper`) sigue aceptando overrides y es el candidato natural para la llamada de `RacingGame`.

---

## 5. Estado de la suite de contratos

| Elemento | Estado |
|---|---|
| `docs/GAME_CONTRACTS.md` | Existe, 35 líneas, describe garantías y adopción |
| `src/games/shared/testing/GameContractSuite.ts` | Existe, exporta `defineGameContractSuite` e interfaz `GameContractInstance` |
| Adoptantes | **1** — `packages/games/src/asteroids/__tests__/AsteroidsGame.contract.test.ts` |
| Proyectos Jest | 24 (uno por juego/paquete) |

### 5.1 Observación de límites de módulos

El adoptante vive en `packages/games` y el suite en la aplicación:

```ts
import { defineGameContractSuite } from "../../../../../src/games/shared/testing/GameContractSuite";
```

Es un import **paquete → aplicación**. Relevante para `W7-A`: el contrato "un juego no depende de la implementación privada de otro" no se puede evaluar sin decidir dónde vive el suite compartido.

---

## 6. Viabilidad headless: estado real

| Juego | Instanciación headless en Jest | Semilla explícita | Stepping sin `GameLoop` |
|---|---|---|---|
| Asteroids | Sí (adoptante de la suite) | Sí | Sí |
| Platformer | **Sí** (`PlatformerGame({ seed: 9999 })` en `PlatformerLifecycle.test.ts`) | **Sí** | **No** — el test llama `game.start()` |
| Racing | **No** — el constructor lanza `ReferenceError` | Acepta `seed` vía `gameOptions` | No evaluado |

`BaseGame` ya expone `isHeadless` (`config.headless ?? typeof window === "undefined"`, `BaseGame.ts:385`). No es necesario inventar un concepto nuevo.

`BaseGame.ts:388` usa `Math.floor(Math.random() * 0xFFFFFFFF)` como semilla por defecto: toda factory de contrato debe pasar semilla explícita o el test será determinista sólo en apariencia.

---

## 7. Estado de builds y distribución

| Elemento | Estado |
|---|---|
| `app.config.ts` | Selección por `EXPO_PUBLIC_GAME_ID`; cambia `name`, `slug`, `scheme`, `package`, iconos, `eas.projectId` |
| Poda de rutas | **No implementada**; el plugin `expo-router` se declara sin `root` alternativo |
| Rutas en `src/app/` | 24 |
| `src/app/index.tsx` | Importa estáticamente un array `GAMES` con todos los juegos |
| Criterio previo documentado | `docs/single-game-apps/PHASE2_AUDIT.md` define el criterio de hecho y deja un spike abierto |
| Builds verificadas | **Ninguna** — los tres targets figuran `verified: false` en las tres plataformas |

Conclusión: el criterio "el bundle no incorpora otros juegos" **no es alcanzable** con el mecanismo actual. No es un fallo de implementación; es una decisión de build pendiente (`W7-B`).

---

## 8. Estado de BUG-001

| Fuente | Afirmación |
|---|---|
| `production/qa/bugs/closed/` | Cerrado 2026-12-09, archivado 2026-12-15 |
| `production/gate-checks/gate-check-2026-12-11.md` | `CONCERNS`: "BUG-001 claimed closed by TD, but playtest still lists as Critical" |
| `production/gate-checks/polish-to-release-2026-12-09.md` | Cerrado junto con BUG-002..004 |
| Tests existentes | `packages/games/src/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts`, `packages/network/src/__tests__/determinism-rollback.test.ts` |
| `packages/games/src/asteroids/AsteroidsGame.ts:519` | Comentario de código referido a BUG-001 |

**Estado:** contradictorio. Requiere reconciliación explícita antes de `W3-B`. No se declara abierto ni cerrado en este informe.

---

## 9. Fallos preexistentes identificados

| ID | Fallo | Archivo | Bloquea producto | Unidad |
|---|---|---|---|---|
| A | Generic del renderer en Flappy | `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` | No | W2-B1 |
| B | `RacingGame` no construye | `src/games/racing/RacingGame.ts` | **Sí** | W0.5 |
| — | `check:ratchet` verde | — | No | W2-A `CANCELLED` |

Ningún fallo de esta tabla se atribuye a un cambio nuevo: los tres se observaron en el árbol limpio de `9d0d4b4` antes de cualquier modificación.

---

## 10. Criterio de aceptación W0

| Criterio | Estado |
|---|---|
| SHA y estado inicial documentados | `PASS` |
| `docs/GAME_CONTRACTS.md` y `release-targets.json` corresponden a la referencia | `PASS` |
| CI relevante ejecutada y registrada | `PASS` (parcial: ver §2) |
| Fallos preexistentes identificados | `PASS` |
| Estado de builds de los tres productos registrado | `PASS` (ninguna verificada) |

**Veredicto W0:** `PASS`, con la salvedad de que las suites E2E y `pnpm run ci` completo quedan `NOT_MEASURED` en esta sesión y deben ejecutarse al abrir W0.5.
