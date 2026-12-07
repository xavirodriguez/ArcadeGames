# Fase F1c — Carril de avisos

## Plan inicial

1. Qué cambia en shell (`GameLayoutShell.tsx`, `HudAlertRail.tsx`): la cabecera pasa a columna en flujo (`pointerEvents="box-none"`) dentro de `<Layer level="HUD_INTERACTIVES">` con fila superior (`topLeft`/`topRight` ancho natural, `center` `flex: 1` + `minWidth: 0`) y `HudAlertRail` debajo con cupo 1/2 y variantes `compact` (`GameHudTop.tsx`, `TowerDefenseHud.tsx`, `HudNotification.tsx`).
2. Qué cambia en Asteroids (`AsteroidsRendererManager.ts:62,99`, `src/app/asteroids/index.tsx`, `HudE2EDebug.ts`): retira `mission_hud` del canvas dejando intacto `SharedMissionHUD.ts`, lleva misión (`resolveMissionHudModel`), combo y sector al carril DOM, suprime textos estáticos de `hud.md`, y `getMissionHudRect` devuelve el rect DOM.
3. Qué cambia en Tower Defense (`src/app/tower-defense/index.tsx`): mueve el toast al carril eliminando `bottom: 90`, `position: "absolute"` y `zIndex: 90`.
4. Por qué: cerrar `F2` (`widget × NAV//03`) en `844×390` y `1288×612@2x`, eliminar overflow horizontal y evitar `zIndex` literales.
5. Verificación: comparar `before/after` con `e2e/shell-geometry.spec.ts` (+ 14 juegos y Frogger), Jest y `pnpm run ci`.

---

## Cambios por commit (`hud/F1c-hud-alert-rail` desde `hud/F1b-hud-in-flow`)

| Commit | Descripción | Archivos principales |
| --- | --- | --- |
| `4ac004be2` | Crea `HudAlertRail` (cupo 1 en `compact`, 2 en `regular`), pasa `shell-header-layer` + `shell-mission-layer` a columna en flujo con detección de estrechez (`resolveHeaderOverflowCompact`), exporta `GameHudLives`/`GameHudScore` y variantes `compact` sin `moduleCode`/etiquetas secundarias | `HudAlertRail.tsx`, `hud/index.ts`, `GameLayoutShell.tsx`, `GameHudTop.tsx`, `HudNotification.tsx`, `TowerDefenseHud.tsx`, `HudAlertRail.test.tsx` |
| `945cc3e88` | Retira el fallback canvas/Skia `mission_hud` de `AsteroidsRendererManager.ts` (deja `SharedMissionHUD.ts` intacto), lleva misión (`useMissionHud` + `HudNotification` efímero `3s`), `HudCombo`, sector y récord contextual al carril, limpia `getMissionHudRect` a solo DOM y mueve el toast de TD a `missionSlot` sin `bottom: 90` ni `zIndex: 90` | `AsteroidsRendererManager.ts`, `src/app/asteroids/index.tsx`, `src/app/tower-defense/index.tsx`, `HudE2EDebug.ts` |
| `0f22f0ae2` | Retira el `test.fail()` de `F2` (`asteroids @ 844×390`), valida cupo del carril (`missionRailCount <= missionRailQuota`), supresión de `LIFE//01 × ODISEA-7` y test de toast TD dentro de `slot-mission` | `e2e/shell-geometry.spec.ts` |
| *(este commit)* | Entrega informe final F1c y capturas `before/after` de pilotos y 14 juegos | `docs/hud-execution/F1c.md`, `docs/hud-execution/F1c/{before,after}/` |

---

## Tabla de criterios de aceptación

| Criterio | Antes (F1b) | Después (F1c) | Estado |
| --- | --- | --- | --- |
| `widget × NAV//03` pasa a `1288×612@2x` y a `844×390` (`F2` cerrado) | `missionRect` canvas `(280.13, 65.87, 384.67, 83.79)` cortaba `SCR//02` y `NAV//03` a `844×390` (`test.fail` activo) | `missionRect` DOM en `slot-mission`: `(16, 52, 828, 105)` a `844×390` y `(16, 52, 1272, 105)` a `1288×612@2x`; `cuts: []` en los 4 viewports sin `test.fail()` | **VERIFICADO** (`task-1413`) |
| `HudAlertRail` respeta cupo `1` en `compact` y `2` en `regular` | No existía carril; `missionSlot` fijo a `top: topSlotHeight + 8` | `missionRailQuota: 1` (`844×390`, `1288×612@2x`), `missionRailQuota: 2` (`1440×900`, `2560×1080`), unit tests `4/4` en `HudAlertRail.test.tsx` | **VERIFICADO** (`task-1413`, `task-1455`) |
| `GameHudTop` / `TowerDefenseHud` compact sin truncar cifras y limpieza `hud.md` | `LIFE//01` (`129.98×95`), `ODISEA-7`, `PILOT LINK`, `SCR//02`, `RECORD` y `NAV//03`/`THREAT` fijos | `hud-lives` (`79.02×36`), `hud-score` (`116.42×36`), `back-button` (`44×44`), `internalModuleRect: null`, `internalKickerRect: null`; TD `compact` en `1` fila (`height: 20` por stat, `scrollWidth` sin cambios hasta F4) | **VERIFICADO** (`task-1413`) |
| `AsteroidsRendererManager.ts:62,99` retira `mission_hud` dejando `SharedMissionHUD.ts` intacto | Registraba `canvasDrawAsteroidsMissionHUD` y `skiaDrawAsteroidsMissionHUD` por defecto | Registro por defecto retirado (refactorizado en `registerBackendAssets<TContext>`); `SharedMissionHUD.ts` sin cambios para `FlappyBirdGame`; `DecoupledVisualMods.test.ts` verde (`3/3`) | **VERIFICADO** (`task-1449`, `task-1455`) |
| Toast de `tower-defense` pasa al carril sin `bottom: 90` ni `zIndex: 90` | `toastContainer` absoluto (`bottom: 90`, `zIndex: 90`, literal `rgba(0,0,0,0.85)`) | `td-rail-toast` en `missionSlot` usando `HUD_SURFACE_TOKENS.notificationBackground`; test E2E verde en 4/4 viewports (`insideRail: true`, `overlaps: []`) | **VERIFICADO** (`task-1413`) |
| Ningún overflow horizontal nuevo ni `zIndex`/colores literales | Asteroids `scrollWidth == innerWidth`; `color-literals: 429` | Asteroids `scrollWidth == innerWidth` en 4/4 viewports; `typecast-ratchet` `-14`, `duplication` `1414 <= 1414` (`0.91%`), `color-literals` `429 <= 456` (`0` aumentos); cero `zIndex` literales nuevos | **VERIFICADO** (`task-1454`) |
| Suite `e2e/shell-geometry.spec.ts` + 14 juegos no piloto + Frogger | F1b: `50 passed, 1 skipped` (`F2` rojo conocido) | `shell-geometry.spec.ts` + barrido 14 juegos: **`54 passed, 1 skipped`** (solo CDP 47/34 omitido en headless shell Chromium 130); `0` solapes en los 14 juegos (`1440×900` y `844×390`); Frogger cabecera `0..66` y banda de juego intactas (`line 149` preexistente de `master`) | **VERIFICADO** (`task-1413`, `task-1348`) |
| CI completo y Jest | Base F1b | `pnpm run ci` exit `0`; Jest (`ui + ControlsUX + asteroids + tower-defense`): `54 suites / 299 tests` OK | **VERIFICADO** (`task-1454`, `task-1455`) |

---

## Comparativa en los otros 14 juegos (`1440×900` y `844×390`, modo solo informe)

| Juego | Solapes `1440×900` (antes → después) | Solapes `844×390` (antes → después) | Diferencia respecto a F1b |
| --- | --- | --- | --- |
| `arkanoid` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes (`missionSlot` vacío) |
| `centipede` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `echorunner` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `flappybird` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes (`SharedMissionHUD` intacto) |
| `frogger` | `0 → 0` | `0 → 0` | Cabecera `top: 0..66`, `canvasRect` y banda idénticos a F1b |
| `galaxian` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `geometrywars` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `hitandrun` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `outrun` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `platformer` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `pong` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `racing` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `space-invaders` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |
| `vertical-shmup` | `0 → 0` | `0 → 0` | Sin cambios visuales ni solapes |

---

## Capturas

- Pilotos `before/` vs `after/`: [docs/hud-execution/F1c/before](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1c/before) y [docs/hud-execution/F1c/after](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1c/after)
- Los 14 juegos (`1440×900` y `844×390`): [before/other/](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1c/before/other) y [after/other/](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1c/after/other)

---

## Riesgos y lo no verificado

- **Perfil `compact` en `1288×612@2x`:** mientras `GameLayoutShell` siga calculando `hudProfile` sobre `fieldRectHeight` (`446 < 480`) y no sobre el alto de ventana (`612 CSS px`), `1288×612@2x` usa `isCompact: true` (`missionRailQuota: 1`). Se corrige en **F2b** junto al modo `overlay`.
- **`tower-defense` (`F1`):** `scrollWidth > innerWidth`, `canvas inside viewport` y `tap on map corners` siguen con sus `test.fail()` de F0; el clic programático anterior sobre `(1245, 75)` en `1288×612@2x` tocaba el botón `DBG` de `DebugOverlay`, por lo que en E2E el test de toast se ejecuta antes que el de taps hasta que **F4** unifique la proyección.
- **Pantallas nativas Skia (iOS/Android) y CDP safe-area (`47/34`):** la ruta nativa Skia no se ejecutó en dispositivo/emulador (**NO VERIFICADA**), y el test CDP `Emulation.setSafeAreaInsetsOverride` quedó omitido por no estar disponible ese método en el headless Chromium local.
- **Temporización de `e2e/frogger-baseline.spec.ts`:** la ejecución de Frogger (`task-1348`) ocurrió antes del reordenamiento en `e2e/shell-geometry.spec.ts` y del ajuste genérico de firma en `AsteroidsRendererManager.ts`; ninguno de esos dos archivos afecta a Frogger.

---

## Qué asume la fase siguiente (F2a)

1. La cabecera del shell ya es una columna en flujo (`shell-header-layer` + `HudAlertRail` en `slot-mission`) con cero `mission_hud` canvas en Asteroids y toast TD en DOM.
2. En `e2e/shell-geometry.spec.ts` solo quedan con `test.fail()` los tres casos `F1` de `tower-defense` (se resuelven tras **F2b** + **F4**).
3. `GameThemeContext` aún conserva `"regular"` por defecto para no alterar otros juegos hasta que **F2b** propague el perfil por alto de ventana.
