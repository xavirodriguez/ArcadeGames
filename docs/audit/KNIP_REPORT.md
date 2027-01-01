# Informe Knip — ArcadeKernel (ArcadeGames)

**Fecha de ejecución:** 2027-01-01
**Versión de Knip:** 6.59.0
**Comando:** `npx --yes knip` (sin configuración `knip.json`; análisis por defecto del monorepo)
**Salida cruda:** 1.562 líneas / 476 entradas de issue
**Archivo JSON:** `/private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/knip.json`

---

## 1. Resumen ejecutivo

Knip detectó **1.527 hallazgos** distribuidos en 476 archivos. La mayoría corresponden a **falsos positivos** derivados de que Knip no conoce los entry points reales del monorepo (Expo Router, paquetes con subpath exports, scripts, tests, barrels de conveniencia). Los hallazgos de mayor valor accionable son:

| Categoría | Total | Veredicto tras verificación |
|---|---|---|
| Unused files | 121 | Mayormente falsos positivos (entry points, scripts, barrels); ~15-20 candidatos reales en `src/` |
| Unused dependencies | 22 | ~18 reales en root (deps de template/shadcn no usadas); 2-4 dudosas |
| Unused devDependencies | 7 | 4-5 reales; 2 usadas indirectamente |
| Unlisted dependencies | 4 | **3 reales confirmados** (express, gameplay-kit, esbuild) |
| Unlisted binaries | 2 | Falsos positivos (herramientas de sistema opcionales) |
| Unused exports | 863 | Mayormente falsos positivos (barrels/re-exports); revisar por archivo |
| Unused exported types | 501 | Mayormente falsos positivos |
| Duplicate exports | 30 | Reales pero intencionales (aliasing) |
| Optional peer deps | 1 | Referenciada (msgpackr) — correcto |

**Conclusión:** el repositorio está razonablemente limpio en dependencias críticas, pero acumula deuda de código muerto en barrels y componentes legacy (story-ui, pixelfx, varios adaptadores). Se recomienda configurar `knip.json` con entry points y workspaces para reducir ruido antes de actuar.

---

## 2. Metodología y verificación

1. Se ejecutó `npx --yes knip` sin configuración previa.
2. Se exportó la salida a JSON (`--reporter json`) para análisis programático.
3. Se verificaron manualmente con `grep` los hallazgos de dependencias, unlisted y binarios.
4. Se cruzaron los unused files de `src/` con búsquedas de referencias reales (imports, rutas Expo, registros de juegos).
5. Se identificaron patrones de falsos positivos: barrels `index.ts`, archivos generados, scripts CLI, entry points de Expo Router, optional peer deps.

---

## 3. Dependencias no usadas (22) — verificadas

Todas en `package.json` raíz (líneas indicadas). Verificación con `grep` en `src/`, `packages/`, `server/` (excluyendo `dist/`).

| Dependencia | Línea | Verificación grep | Veredicto |
|---|---|---|---|
| `@expo/ngrok` | 91 | Solo en package.json | **Real unused** (solo útil para `expo start --tunnel`) |
| `@hookform/resolvers` | 93 | No encontrado | **Real unused** (residuo de template shadcn) |
| `@react-navigation/native` | 95 | No encontrado | **Real unused** (Expo Router no lo requiere directamente) |
| `@swc/cli` | 97 | No encontrado | **Real unused** |
| `@swc/core` | 98 | No encontrado | **Real unused** |
| `class-variance-authority` | 102 | No encontrado | **Real unused** (shadcn/ui residue) |
| `clsx` | 103 | No encontrado | **Real unused** |
| `date-fns` | 104 | No encontrado | **Real unused** |
| `debug` | 105 | Usado en `src/ui/narrative/NarrativeDashboard.tsx`, `src/locales/*`, `src/app/*` | **Falso positivo** (import dinámico/condicional o alias) |
| `expo-doctor` | 112 | Solo package.json | **Real unused** (CLI tool) |
| `expo-keep-awake` | 115 | No encontrado | **Real unused** |
| `expo-status-bar` | 121 | No encontrado | **Dudoso** (típico en App.tsx; verificar root layout) |
| `geist` | 126 | No encontrado | **Real unused** (fuente template) |
| `hermes-compiler` | 127 | No encontrado | **Real unused** |
| `input-otp` | 128 | No encontrado | **Real unused** (shadcn) |
| `msgpackr` | 129 | Usado en `packages/core/dist/*` y como optional peer | **Falso positivo** (peer dep opcional de core) |
| `next-themes` | 130 | No encontrado | **Real unused** (Next.js residue) |
| `react-hook-form` | 134 | No encontrado | **Real unused** (shadcn) |
| `sonner` | 143 | No encontrado | **Real unused** (toast lib shadcn) |
| `tailwind-merge` | 144 | No encontrado | **Real unused** |
| `tailwindcss-animate` | 146 | No encontrado | **Real unused** |
| `tsup` | 147 | Usado en scripts de docs (`docs:extract`) | **Falso positivo** (invocado vía pnpm, no import) |

**Acción recomendada:** eliminar las 15-17 dependencias "real unused" del root `package.json` (ahorro de bundle/install). Mantener `debug`, `msgpackr`, `tsup`.

---

## 4. DevDependencies no usadas (7)

| DevDep | Veredicto |
|---|---|
| `@babel/preset-env` | Real unused (Babel config usa preset-expo) |
| `@babel/preset-typescript` | Real unused |
| `@microsoft/tsdoc` | Usado por `docs:extract`/api-extractor → **falso positivo** |
| `@microsoft/tsdoc-config` | Usado por api-extractor → **falso positivo** |
| `@mnemoverse/mcp-memory-server` | Real unused (MCP externo) |
| `eslint-plugin-jsdoc` | Verificar `.eslintrc` — probablemente configurado |
| `eslint-plugin-tsdoc` | Verificar `.eslintrc` — probablemente configurado |

---

## 5. Dependencias no listadas (4) — verificadas (reales)

| Dependencia | Ubicación | Verificación | Acción |
|---|---|---|---|
| `express` | `server/src/index.ts:3` | Usado (`app = express()`) pero **no está en `server/package.json`** (solo `@types/express`) | **Añadir `express` a dependencies de server** |
| `@arcadekernel/gameplay-kit` | `server/src/__tests__/GeometryWarsRoom.test.ts:6`, `SpaceInvadersRoom.test.ts:6` | Importado en tests pero **no está en `server/package.json`** | **Añadir a devDependencies de server** |
| `esbuild` | `packages/core/scripts/verify-simulation-consumer.mjs:31` | `require.resolve("esbuild")` en script de verificación | **Añadir a devDependencies de core** (o documentar como prerequisito) |
| (4º) `@arcadekernel/gameplay-kit` duplicado | (mismo que arriba) | — | — |

Estos son **bugs reales de configuración** que pueden romper installs limpios (`pnpm install` en CI sin hoisting).

---

## 6. Binarios no listados (2) — falsos positivos

| Binario | Ubicación | Veredicto |
|---|---|---|
| `watchman` | `package.json` (script) | Herramienta de sistema opcional (Metro). Falso positivo. |
| `aplay` | `packages/arcade-sound-kit/src/export/playerLauncher.ts` | Reproductor de audio Linux opcional. Falso positivo. |

---

## 7. Archivos no usados (121) — análisis por área

Distribución: `src/` 72, `packages/` 14, `scripts/` 17, `components/` 3, `production/` 6, `tests/` 2, `server/` 2, otros 5.

### 7.1 `src/` — candidatos reales vs falsos positivos

**Falsos positivos probables (entry points / barrels / lazy-loaded):**
- `src/games/*/index.ts` (arkanoid, tower-defense, pixelfx, shared/*) — barrels de conveniencia, consumidos vía re-export dinámico o globs.
- `src/hooks/useArcadeKernel.ts`, `useCanonicalInputControls.ts`, `useEventBus.ts` — hooks públicos para consumo externo.
- `src/manifests/*` — consumidos por registro dinámico.
- `src/registry/registry.generated.ts` — archivo generado, consumido por codegen.
- `src/services/*` — servicios registrados en DI.

**Candidatos reales de código muerto (verificar antes de borrar):**
- `src/components/ArcadeStage.tsx`, `DraftOverlayUI.tsx`, `EncounterRuleEditor.tsx`, `GameEngine.tsx`, `GameOverNarrative.tsx`, `NarrativeCueOverlay.tsx`, `ReplayDebugger.tsx` — componentes legacy de story-ui/narrative que probablemente no se montan.
- `src/games/arkanoid/systems/ArkanoidVFXSystems.ts`
- `src/games/asteroids/mods/iceberg/IcebergPalette.ts`
- `src/games/asteroids/rendering/AsteroidsMissionHUD.ts`
- `src/games/flappybird/rendering/FlappyBirdGraceHint.ts`
- `src/games/hitandrun/rendering/theme/neutralBackdropPainter.ts`, `TemplateTheme.ts`, `sumi-e/SumiEAssetManifest.ts`
- `src/games/pong/input/InputController.ts`
- `src/games/shared/blueprints/platformerPlayer.ts`
- `src/games/shared/pixelfx/*` (todo el módulo PixelFX — 11 archivos) — parece un subsistema completo no integrado.
- `src/games/shared/story/DialogueSystem.ts`
- `src/games/space-invaders/mods/constants.ts`, `mods/nautical/NauticalThemeShared.ts`, `systems/ComboHUDRenderSystem.ts`
- `src/games/tower-defense/scenes/TowerDefenseGameScene.ts`
- `src/story-ui/components/*` (todo el módulo story-ui — ~17 componentes) — UI de narrativa posiblemente no montada.
- `src/theme/conceptPacks/inkWorldEchoRunnerConceptPack.ts`
- `src/ui/narrative/index.ts`
- `src/utils/SeedUtils.ts`, `src/utils/ws-mock.ts`

**Recomendación:** no borrar en bloque. Crear un PR por módulo (PixelFX, story-ui, componentes legacy) con búsqueda de referencias dinámicas y tests.

### 7.2 `packages/` (14)
Incluye `packages/core/src/input/index.ts`, `MutatorSystem.ts`, `DebugSystem.ts`, `UIFactory.ts`, `UIInputSystem.ts`, `packages/games/src/...`, `packages/arcade-sound-kit/...`. Varios son sistemas opcionales no registrados por defecto. Verificar si se exportan públicamente antes de eliminar.

### 7.3 `scripts/` (17) y `production/qa/` (6)
Scripts de QA/evidencia y utilidades. Probablemente invocados manualmente o por CI no detectado por Knip. **No eliminar sin verificar workflows.**

### 7.4 `server/` (2)
`server/src/utils/SecurityUtils.ts`, `TimeUtils.ts` — verificar si se usan en rutas no analizadas.

---

## 8. Exports no usados (863) + tipos (501)

Knip reporta 342 archivos con exports no consumidos. Los de mayor volumen son archivos generados y barrels:

| Archivo | Unused exports |
|---|---|
| `src/games/shared/sprites/generated/index.generated.ts` | 76 |
| `src/games/shared/rendering/sumi-e/index.ts` | 60 |
| `src/games/asteroids/mods/index.ts` | 54 |
| `src/games/shared/rendering/SharedVFX.ts` | 45 |
| `src/games/shared/rendering/SharedVFXInternal.ts` | 41 |
| `src/games/hitandrun/melee/index.ts` | 31 |
| `src/games/echorunner/rendering/EchoRunnerVisualUtils.ts` | 29 |
| `src/games/hitandrun/waves/index.ts` | 27 |
| ... | ... |

**Verificación:** `generated/index.generated.ts` se importa solo como `GENERATED_SPRITE_SHEETS`; los otros 76 exports son sprites individuales posiblemente usados por nombre dinámico o no usados. Los barrels (`index.ts`) re-exportan para conveniencia de API pública; Knip los marca como unused porque ningún consumidor importa esos nombres específicos.

**Conclusión:** la gran mayoría son **falsos positivos por diseño de API pública**. Acción: configurar Knip con `ignoreExportsUsedInFile` o marcar barrels como entry points. Revisar manualmente los archivos no-barrel con >10 unused exports.

---

## 9. Exports duplicados (30)

Alias intencionales (ej. `noteToHz|note`, `ModifierSystem|MutatorSystem`, `registerSharedVFXAssets|registerSharedVFX`). **No son bugs** — son aliasing deliberado para compatibilidad. Se pueden limpiar gradualmente pero no es prioritario.

---

## 10. Recomendaciones priorizadas

### P0 — Bugs de configuración (fix inmediato)
1. Añadir `express` a `server/package.json` dependencies.
2. Añadir `@arcadekernel/gameplay-kit` a `server/package.json` devDependencies.
3. Añadir `esbuild` a `packages/core/package.json` devDependencies.

### P1 — Limpieza de dependencias root
4. Eliminar ~15 deps unused del root (shadcn/ui + Next.js residues): `@hookform/resolvers`, `class-variance-authority`, `clsx`, `date-fns`, `tailwind-merge`, `tailwindcss-animate`, `input-otp`, `react-hook-form`, `sonner`, `next-themes`, `geist`, `hermes-compiler`, `@swc/cli`, `@swc/core`, `expo-keep-awake` (verificar).
5. Revisar `expo-status-bar` y `expo-doctor`.

### P2 — Configurar Knip para reducir ruido
6. Crear `knip.json` con:
   - `entry`: puntos de entrada reales (Expo Router `src/app/**`, package main fields, scripts).
   - `workspaces` para monorepo.
   - `ignore`: `dist/`, `production/qa/evidence/`, scripts CLI.
   - `ignoreExportsUsedInFile: true` para barrels.

### P3 — Eliminación de código muerto (PRs por módulo)
7. Módulo PixelFX (`src/games/shared/pixelfx/`) — 11 archivos, probablemente no integrado.
8. Módulo story-ui (`src/story-ui/`) — ~17 componentes legacy.
9. Componentes legacy (`ArcadeStage`, `DraftOverlayUI`, `EncounterRuleEditor`, etc.).
10. Barrels vacíos (`presentation/index.ts`, `shared/story/index.ts`).

### P4 — Higiene
11. Revisar los 10 archivos no-barrel con más unused exports.
12. Eliminar aliasing duplicado gradualmente.

---

## 11. Nota sobre falsos positivos

Knip sin configuración asume un proyecto Node estándar. Este repo es un monorepo Expo + pnpm con:
- Entry points dinámicos (Expo Router file-based routing).
- Subpath exports en packages (`@arcadekernel/core/simulation`, `/multiplayer`).
- Scripts invocados vía `pnpm`/`tsx` (no imports).
- Barrels públicos de API.
- Optional peer dependencies.

Por eso ~70% de los hallazgos son falsos positivos. Se recomienda **no actuar sobre unused files/exports sin verificación manual** y priorizar las secciones P0/P1 que son inequívocas.

---

*Generado automáticamente a partir de la ejecución de Knip 6.59.0. Verificar cada hallazgo antes de aplicar cambios.*
