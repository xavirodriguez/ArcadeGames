# ADR-011 — Barrel público intencionado y subpath interno de `@arcadekernel/core`

**Date:** 2026-12-17
**Status:** Accepted (Fase 1, Wave 2 — P1)

## Context

El barrel `packages/core/src/index.ts` se construyó con `export *` por módulo.
Eso publica accidentalmente símbolos marcados `@internal`, y API Extractor lo
reporta:

| Símbolo | Origen | Aviso |
| --- | --- | --- |
| `ComponentCloner` | `export * from "./ecs/ComponentCloner"` | `ae-internal-missing-underscore` |
| `ComponentStorage`, `MapStorage`, `SparseSetStorage` | `export * from "./ecs/storage"` | símbolos `@internal` en la API |
| `createBuilderInstance` | `export * from "./ecs/EntityBuilder"` | `ae-internal-missing-underscore` |
| `bindWindowResizeListener`, `unbindWindowResizeListener` | `export * from "./runtime/GamePresentationShell"` | `ae-internal-missing-underscore` |
| `EntityBounds` | `export * from "./physics/collision/BroadPhase"` | `ae-internal-missing-underscore` + `ae-incompatible-release-tags` (referenciado por `BroadPhaseScratch.boundsPool`, que es `@public`) |
| `InternalWorldAccess` | retorno de `World.getSerializationView()` | `ae-forgotten-export` |

Además, `GamePresentationShell.ts` tiene el JSDoc de `calculateScreenConfig`
colocado encima de `bindWindowResizeListener` (dos bloques consecutivos), lo que
deja a `calculateScreenConfig` sin release tag y a `bindWindowResizeListener` con
`@public` y `@internal` a la vez.

Verificado por grep: ninguno de esos símbolos se consume fuera de
`packages/core/src`; `createBuilderInstance` es el único consumido por otro
paquete del monorepo (`@arcadekernel/gameplay-kit`,
`ArcadeEntityBuilder.ts`, 3 usos). Los renderers no consumen `RenderCommand` ni
estos tipos.

## Decision

1. **Barrel = API pública intencionada.** `packages/core/src/index.ts` solo
   reexporta símbolos `@public`. Se eliminan los `export *` de módulos internos
   (`./ecs/ComponentCloner`, `./ecs/storage`) y se sustituyen los `export *`
   mixtos (`./ecs/EntityBuilder`, `./runtime/GamePresentationShell`) por exports
   explícitos de los símbolos públicos.
2. **Subpath interno explícito.** `createBuilderInstance` (necesario para
   `gameplay-kit`) pasa a `@arcadekernel/core/internal`, respaldado por
   `packages/core/src/internal.ts`, una entrada adicional de tsup y una entrada
   `"./internal"` en el mapa `exports` de `packages/core/package.json`. La
   dependencia interna queda visible y auditables los consumidores.
3. **`EntityBounds` se hace público.** Es el tipo de elemento de
   `BroadPhaseScratch.boundsPool`, que ya es `@public`; ocultarlo produce un
   contrato incoherente. Se documenta como tipo público del broadphase.
4. **Serialización interna.** `World.getSerializationView()` se marca
   `@internal`; `InternalWorldAccess` permanece interno y no se exporta. Ningún
   consumidor externo lo usa (verificado por grep); el acceso sigue disponible
   dentro de `core` por import relativo.
5. **JSDoc correcto.** El bloque de `calculateScreenConfig` se mueve a su
   función; los helpers de resize conservan `@internal` y salen del barrel.
6. **Guard ejecutable.** `scripts/check-core-barrel.ts` (con test propio) falla
   si el barrel vuelve a exportar módulos/símbolos internos o si
   `src/internal.ts` crece fuera de su allowlist. Se añade a
   `check:agent-guardrails`.
7. **Sin supresiones.** No se añaden `@public` artificiales, ni
   `ae-*` suppressions, ni casts para silenciar.

## Consequences

- Positivo: API pública pequeña y verificable; los avisos de API Extractor por
  fuga de internos desaparecen; el consumo interno entre paquetes es explícito;
  un futuro cambio de firma interna no rompe la API pública por accidente.
- Negativo: cualquier consumidor externo que usara un símbolo `@internal`
  (ninguno en el repo) deja de compilar; añadir un nuevo interno compartido
  requiere tocar `src/internal.ts`, tsup y el mapa `exports`.
- Riesgo: el bundle `dist/internal.*` debe generarse y resolverse igual en
  Metro/Node; se valida con `build:core` y el build de `gameplay-kit`.

## Implementation notes (ratified 2026-12-17)

- **`stripInternal: true`** se activa en `packages/core/tsconfig.json`. Marcar
  `World.getSerializationView()` como `@internal` no bastaba: API Extractor lee
  el `.d.ts` emitido e incluye los miembros `@internal`, manteniendo el aviso
  `ae-forgotten-export`. Con `stripInternal`, el método y `InternalWorldAccess`
  desaparecen del `.d.ts` público sin suppressions ni casts. Efecto colateral
  deseado: ningún `@internal` vuelve a filtrarse al `.d.ts`.
- **`createBuilderInstance` pierde el tag TSDoc `@internal`.** Con
  `stripInternal`, conservarlo eliminaba su declaración del
  `dist/internal.d.ts` y rompía el build del subpath. Sigue siendo interno de
  facto: no está en el barrel, solo se exporta desde `src/internal.ts`, el
  guard lo vigila y su JSDoc lo declara fuera de la API pública.
- **`server/tsconfig.json` añade `@arcadekernel/core/*`** para que el typecheck
  del servidor resuelva `@arcadekernel/core/internal` a través de
  `gameplay-kit`; el path específico `@arcadekernel/core/games/asteroids` sigue
  ganando por ser más largo.
- **`README.md` documenta `check:core-barrel`** porque `docs:check` exige que
  todo script `check:*` figure en los quality gates.

## Alternatives Considered

- **Mantener `export *` y añadir `@public` a todo:** rechazado — convierte
  detalles internos en contrato público.
- **Duplicar `createBuilderInstance` en `gameplay-kit`:** rechazado — duplica
  lógica de construcción de entidades y crea divergencia.
- **Importar `@arcadekernel/core/dist/...`:** rechazado — ruta no contractual y
  frágil ante el bundler.
- **Hacer `BroadPhaseScratch` interno:** rechazado — `CollisionSystem2D` lo usa
  como scratch público; ocultarlo rompe la API real.

## Acceptance Criteria

- El barrel no exporta `ComponentCloner`, `ComponentStorage`, `MapStorage`,
  `SparseSetStorage`, `createBuilderInstance`, `bindWindowResizeListener`,
  `unbindWindowResizeListener` ni `InternalWorldAccess`.
- `createBuilderInstance` se importa desde `@arcadekernel/core/internal` y
  `gameplay-kit` compila y construye.
- API Extractor no emite `ae-internal-missing-underscore`,
  `ae-forgotten-export` ni `ae-incompatible-release-tags` para estos símbolos.
- `scripts/check-core-barrel.ts` y su test pasan y están en
  `check:agent-guardrails`.
- `check:agent-guardrails`, `typecheck:core`, typechecks de RN/server,
  `build:core`, build de `gameplay-kit`, Jest afectado y `docs:build` pasan;
  `pnpm run ci` falla solo por los errores preexistentes de `typecheck:app`.
