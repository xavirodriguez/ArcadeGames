# Fase 1 — Config de Fallow + boundaries de arquitectura

**Fecha:** 15 Dec 2026  
**Archivo creado:** `.fallowrc.jsonc`  
**Estado:** Fase 1 completa (Paso 2.1 ejecutado). Frente 1 resuelto. Frente 2 acotado (Paso 2.1); Paso 2.2 y 2.3 pendientes.

---

## 1. Config creado (`.fallowrc.jsonc`)

Secciones configuradas:

| Sección | Contenido |
|---------|-----------|
| `publicPackages` | 8 paquetes `@arcadekernel/*` para que sus exports públicos no marquen como unused |
| `ignorePatterns` | `node_modules`, `dist`, `compiled-js`, `temp`, `etc`, sprites generados, `*.generated.*`, tests (`*.test.*`), `__mocks__`, `e2e` |
| `boundaries.zones` | 11 zonas: core, gameplay-kit, network, network-colyseus, renderer-canvas, renderer-skia, react-native, arcade-sound-kit, server, games-sim, app-ui |
| `boundaries.rules` | 12 reglas de dependencia entre zonas |
| `rules` | unused-* en `warn`, cycles/boundary/complexity en `error` |

---

## 2. Resultado de `fallow architecture` — tras Fase 1 (Paso 2.1)

```
✗ 1 circular dependency
```

### Circular dependency (1) — ya conocido, no requiere acción

```
packages/arcade-sound-kit/src/core/render.ts
    → music/renderMusic.ts → render.ts
```

Ya analizado y mitigado intencionalmente en `render.ts:43` mediante `import()` dinámico. Comentario documentado en el código. No es un bug funcional.

### Boundary violations — 0 (resueltas)

Tras el Paso 2.1 (crear zona `games-sim` y permitir `server → games-sim`), las 5 boundary violations del servidor desaparecieron. El servidor ahora puede importar la simulación de juegos (`src/games/**`) sin violar la arquitectura.

---

## 3. Frente 1 — `react-native → network-colyseus` ✅ RESUELTO

### Cambios realizados

| Archivo | Cambio |
|---------|--------|
| `src/hooks/useMultiplayer.ts` | **Creado** — copia del hook desde `packages/react-native/src/hooks/useMultiplayer.ts`, ahora en zona `app`. Añadido `localTickRef` al return (consumido por `pong/index.tsx`). |
| `packages/react-native/src/hooks/useMultiplayer.ts` | **Eliminado** — ya no vive en el paquete puente. |
| `packages/react-native/src/index.ts` | Quitado `export * from "./hooks/useMultiplayer"`. |
| `packages/react-native/package.json` | Quitada dependencia `@arcadekernel/network-colyseus` (ya no se usa en el paquete). |
| `src/hooks/useMultiplayerGame.ts` | Import cambiado de `@arcadekernel/react-native` → `./useMultiplayer`. |
| `src/app/pong/index.tsx` | Import cambiado de `@arcadekernel/react-native` → `@/hooks/useMultiplayer`. |
| `src/app/flappybird/index.tsx` | Import cambiado de `@arcadekernel/react-native` → `@/hooks/useMultiplayer`. |
| `.fallowrc.jsonc` | Añadido `network-colyseus` al `allow` de la zona `app` (ahora `app-ui`, severidad `warn`). |

### Verificación

- `fallow architecture`: la violación `react-native → network-colyseus` desapareció.
- `pnpm --filter=@arcadekernel/react-native typecheck`: ✅ PASS
- `pnpm run typecheck:app`: ✅ PASS
- `pnpm exec jest --runInBand src/games/geometrywars`: ✅ 11 suites / 31 tests pass
- `pnpm run check:core-boundaries`: ✅ PASS
- `pnpm run check:network-boundaries`: ✅ PASS
- `pnpm run check:gameplay-kit-boundaries`: ✅ PASS

---

## 4. Frente 2 — `server → app` ✅ ACOTADO (Paso 2.1)

### Cambio realizado

**`.fallowrc.jsonc`**: Se partió la zona `app` (`src/**`) en dos zonas:

| Zona | Patterns | Descripción |
|------|----------|-------------|
| `games-sim` | `src/games/**` | Capa de simulación pura de los juegos (clases `*Game`, systems, types). Importable por el servidor. |
| `app-ui` | `src/app/**`, `src/components/**`, `src/hooks/**`, `src/context/**`, `src/services/**`, `src/story-ui/**`, `src/ui/**`, `src/locales/**`, `src/theme/**`, `src/styles/**`, `src/utils/**`, `src/registry/**`, `src/manifests/**` | Capa de UI y ensamblado de la app Expo. No debe ser importada por el servidor. |

### Reglas actualizadas

| Regla | Allow | Severidad | Significado |
|-------|-------|-----------|-------------|
| `server →` | `core`, `network`, `network-colyseus`, `games-sim` | `error` | Server puede importar simulación de juegos, no UI |
| `games-sim →` | `core`, `gameplay-kit`, `app-ui` | `warn` | Simulación de juegos depende de core/gameplay-kit; dependencia de app-ui es deuda temporal (Paso 2.2) |
| `app-ui →` | `core`, `gameplay-kit`, `network`, `network-colyseus`, `react-native`, `renderer-canvas`, `renderer-skia`, `arcade-sound-kit`, `games-sim`, `app-ui` | `warn` | La app-ui ensambla todo |

### Resultado

- Las 5 boundary violations `server → app` desaparecieron (ahora son `server → games-sim`, permitido).
- Quedan 171 boundary violations `games-sim → app-ui` como **warnings** (no bloquean CI). Son deuda visible para el Paso 2.2: las clases `*Game` y sistemas de los juegos importan de `src/utils/`, `src/theme/`, `src/components/ui/`, etc. (capa de UI/presentación).

---

## 5. Paso 2.2 — Desacoplar presentación de los 3 juegos del server ✅ EJECUTADO

Decisiones del usuario: alcance = solo asteroids/geometrywars/space-invaders; juice autoritativo → `gameplay-kit`; 2.3 con ADR previo (ADR-015, Proposed).

### WP-2.2.0 Infra → `@arcadekernel/gameplay-kit` (con `git mv` + shims en rutas antiguas)
| Módulo | Nuevo hogar | Shim |
|--------|-------------|------|
| `HitStopSystem` | `packages/gameplay-kit/src/juice/HitStopSystem.ts` | `src/games/shared/rendering/HitStopSystem.ts` re-exporta |
| `MutatorRegistry` | `packages/gameplay-kit/src/mutators/MutatorRegistry.ts` | `src/utils/MutatorRegistry.ts` re-exporta |
| `colors`, `GameplayColorMap`, `VisualTheme` | `packages/gameplay-kit/src/theme/` | shims en `src/theme/` |
| `gameAccents` | `packages/gameplay-kit/src/theme/gameAccents.ts` (adaptado: `DEFAULT_ECHO_PALETTE` inlineado como datos puros + `hexToRgba` local, sin arrastrar Skia) | shim en `src/theme/gameAccents.ts` |

Exports añadidos al barrel de gameplay-kit. Actualizados a `@arcadekernel/gameplay-kit` los imports de sim en los 3 juegos + `JuiceOrchestrator`/`registerSharedJuiceSystems`. `JuiceOrchestrator` completo **no** se movió (arrastra VFX/Skia; es presentación) y `KineticFlowSystem` tampoco (`SharedVFXInternal → SkiaContext`): quedan en la app, intra-zona.

Checker actualizado a la nueva ruta canónica: `scripts/check-gameplayfreeze-ownership.ts` (allowlist → `packages/gameplay-kit/src/juice/HitStopSystem.ts`). Baseline de literales de color actualizado (412, misma clave reubicada `src/utils/MutatorRegistry.ts:333` → `packages/gameplay-kit/src/mutators/MutatorRegistry.ts:333`).

### WP-2.2.3 Asteroids: registro de renderer perezoso
Nuevo `src/games/asteroids/rendering/registerAsteroidsRendererEffects.ts` (presentación) con el cuerpo que vivía en `AsteroidsGame.initializeRenderer`. La clase ahora carga perezosamente (`require` en `initializeRenderer`/`setVisualMod`, mismo patrón que GeometryWars/SpaceInvaders) y ya no importa estáticamente `SharedVFX` ni `AsteroidsRendererManager`.

### Cierre 2.2 (verificado)
- 0 imports a `app-ui` (theme/utils/components/hooks) desde la simulación de producción de los 3 juegos (grep).
- 0 imports estáticos de `rendering/` en `AsteroidsGame.ts`.
- Zona Fallow `games-pres` añadida (rendering/presentation de juegos); `fallow guard` clasifica correctamente (`AsteroidsGame.ts` → games-sim, `AsteroidsCanvasVisuals.ts` → games-pres). `server` solo puede importar `games-sim` (error al resto).
- `fallow architecture`: **0 boundary violations** (solo el ciclo mitigado de arcade-sound-kit).

### Verificación ejecutada
- `pnpm --filter=@arcadekernel/gameplay-kit build` ✅ · `pnpm run typecheck:app` ✅
- Suites HitStop/Juice: 54/54 ✅ · Server: 10 suites / 52 tests ✅ · Bench asteroids smoke: 6/6 ✅
- Asteroids+GeometryWars+SpaceInvaders: 68 suites OK, 354 tests OK. **4 suites de asteroids en rojo (12 tests) PREEXISTENTES**: probado con stash quirúrgico (fallan igual sin estos cambios; el árbol ya traía WIP en `SharedVFX.ts`, temas/renderers de asteroids).
- `check:agent-guardrails`: todo verde excepto `check:duplication` (+14 líneas, **preexistente**: idéntico +14 con mis cambios stasheados fuera).

### Paso 2.3 (alto riesgo, epic aparte): Extraer capa de simulación
Ver **ADR-015** (`docs/architecture/ADR-015-games-simulation-package.md`, estado Proposed): paquete `@arcadekernel/games`, un juego por PR, piloto space-invaders. Requiere aceptación del ADR antes de iniciar.

---

## 6. Estado de `dead-code` con config

```
⚠ 194 files
```

194 archivos no alcanzables desde ningún entry point (baseline de referencia). No se actuó sobre ellos aún.

---

## Resumen Fase 1

| Métrica | Antes (sin config) | Tras Frente 1 | Tras Paso 2.1 |
|---------|-------------------|---------------|---------------|
| Entry points | 791 | 120 | 120 |
| Unused files | 111 | 194 | 194 |
| Circular deps | 1 | 1 (mitigado) | 1 (mitigado) |
| Boundary violations | — (no se medía) | 6 (server + react-native) | 0 errors, 171 warn (games-sim → app-ui) |
| Config file | no había | `.fallowrc.jsonc` | `.fallowrc.jsonc` (zonas refinadas) |

El único ciclo restante (`arcade-sound-kit`) está intencionalmente mitigado con `import()` dinámico y no requiere acción. Tras el Paso 2.2, la simulación de los 3 juegos del server ya no importa `app-ui` (0 aristas en producción); las warnings `games-sim → app-ui/games-pres` restantes corresponden a juegos fuera de alcance y a la presentación, y se cierran con el Paso 2.3 (ADR-015).
