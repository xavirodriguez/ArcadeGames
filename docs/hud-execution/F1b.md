# Fase F1b — HUD en flujo

## Plan inicial

1. Qué cambia: en `BackButton.tsx` y `SharedGameScreenStyles.ts` (`backButton`) se eliminan `position`, `top`, `left` y `zIndex`; `BackButton` pasa a icono `44×44` (`←`) con `accessibilityLabel` y token de superficie.
2. Qué cambia en los pilotos: en `asteroids/index.tsx` y `tower-defense/index.tsx`, el botón de retroceso pasa a `topRightSlot`.
3. Qué cambia en `GameHudTop.tsx`: `paddingTop` pasa a `0` y `HudPanel.moduleCode` deja `position: "absolute"` para ocupar una fila en flujo dentro del panel.
4. Por qué: eliminar los solapes `MENU × ODISEA-7`, `LIFE//01 × ODISEA-7` y `MENU × ENEMIGOS` sin alterar el diseño ni la lógica de los otros 14 juegos.
5. Verificación: medir los 14 juegos a `1440×900` y `844×390` antes/después en modo solo informe, retirar `test.fail()` de solapes DOM en ambos pilotos y validar `e2e/frogger-baseline.spec.ts` y `pnpm run ci`.

---

## Cambios por commit (`hud/F1b-hud-in-flow` desde `hud/F1a-world-size-spawn`)

| Commit | Descripción | Archivos principales |
| --- | --- | --- |
| `bccd13488` | Quita `position/top/left/zIndex` de `BackButton` y `sharedScreenStyles.backButton`, convierte `BackButton` en icono `44×44` con token `cyanSurface15`, pone `GameHudTop.paddingTop` a `0` y `HudPanel.moduleCode` en flujo | `src/components/ui/BackButton.tsx`, `src/styles/SharedGameScreenStyles.ts`, `src/components/ui/hud/GameHudTop.tsx` |
| `f5053ef7d` | Mueve el botón de retroceso a `topRightSlot` en los dos pilotos (`asteroids` usando `<BackButton />`, `tower-defense` movido desde `topLeftSlot`) | `src/app/asteroids/index.tsx`, `src/app/tower-defense/index.tsx` |
| `abee171f3` | Retira `test.fail()` de solapes HUD (y de widget de misión en `1288×612@2x`), añade informe `HUD_REPORT_ALL_GAMES=true` de los 14 juegos | `e2e/shell-geometry.spec.ts` |
| *(pendiente)* | Entrega informe final F1b y capturas `before/after` de pilotos y 14 juegos | `docs/hud-execution/F1b.md`, `docs/hud-execution/F1b/{before,after}/` |

---

## Tabla de criterios de aceptación

| Criterio | Antes (F1a / F0) | Después (F1b) | Estado |
| --- | --- | --- | --- |
| Cero intersecciones `data-hud-item` en `asteroids` (4 viewports) | `back-button × LIFE//01` en 4/4 viewports | `hudOverlaps: []` en `844×390`, `1288×612@2x`, `1440×900`, `2560×1080` (`back-button` `44×44` en `topRightSlot` sin `test.fail`) | **VERIFICADO** (`task-1044`) |
| Cero intersecciones `data-hud-item` en `tower-defense` (4 viewports) | `back-button × td-stat-enemies` en 4/4 viewports | `hudOverlaps: []` en `844×390`, `1288×612@2x`, `1440×900`, `2560×1080` (`back-button` en `784..828`, `1228..1272`, `1380..1424`, `2500..2544`) | **VERIFICADO** (`task-1044`) |
| Sin solape interno `LIFE//01 × ODISEA-7` en `GameHudTop` | `LIFE//01` (`top: 49..57`) × `ODISEA-7` (`top: 53..70`) | `LIFE//01` (`top: 9..17`) en su propia fila encima de `ODISEA-7` (`top: 19..36`), `0` intersecciones en 4/4 | **VERIFICADO** (`task-1044`) |
| Mejora adicional en widget de misión (`asteroids @ 1288×612@2x`) | `NAV//03` (`44..129`) cortado por `missionRect` (`95.47..131.15`) | Con `paddingTop = 0`, `NAV//03` pasa a `0..95` y deja de cortarse con `missionRect` (`test.fail()` retirado en `1288×612@2x`; persiste solo en `844×390` hasta F1c) | **VERIFICADO** (`task-1044`) |
| `BackButton` icono `44×44` con `accessibilityLabel` y sin literales | Botón píldora absoluto (`~93×44`) con literal `rgba(0, 240, 255, 0.15)` | Exacto `44×44` (`DEFAULT_HUD_TOKENS.interaction.minimumHitTarget`) con `HUD_ACCENT_TOKENS.cyanSurface15`; color-literals baja a `429` | **VERIFICADO** (`task-1044`, `task-1064`) |
| Los otros 14 juegos sin solapes nuevos respecto a línea base | 3 juegos (`centipede`, `echorunner`, `platformer`) tenían `1` solape (`← Menu` absoluto sobre HUD) | `0` solapes en los 14 juegos tanto a `1440×900` como a `844×390` (`centipede`, `echorunner` y `platformer` mejoran `1 -> 0`) | **VERIFICADO** (`task-973`, `task-1044`, `task-1051`) |
| `e2e/frogger-baseline.spec.ts` sin regresiones | Fallaba en `master`/F0 en línea 149 (`dpadRect.top = 632 < canvasRect.bottom = 714`) por altura `182 > 130` | `hudRect` (`0..66`), `canvasRect` (`44..714/670/590`) y `scrollWidth` sin regresiones; línea 149 (`dpadRect`) mantiene el fallo preexistente idéntico al baseline de `master` | **CON HALLAZGO PREEXISTENTE** (`task-1079`) |
| Suite CI completa y Jest | Base F1a | `pnpm run ci` exit 0, Jest `ui + ControlsUX + asteroids + tower-defense`: `53 suites / 295 tests` OK | **VERIFICADO** (`task-1064`) |

---

## Comparativa en los otros 14 juegos (`1440×900` y `844×390`, modo solo informe)

| Juego | Solapes `1440×900` (antes → después) | Solapes `844×390` (antes → después) | Diferencia visual reportada en cabecera |
| --- | --- | --- | --- |
| `arkanoid` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo dentro de `topLeftSlot` |
| `centipede` | **`1 → 0`** | **`1 → 0`** | `← Close` deja de solapar `Puntuación 0` al salir de `position: absolute` |
| `echorunner` | **`1 → 0`** | **`1 → 0`** | `BackButton` `44×44` en `topLeftSlot` deja de pisar `ATTEMPT 01` |
| `flappybird` | `0 → 0` | `0 → 0` | `← MENU` alineado arriba en `topLeftSlot` (`top: 0`) en vez de `top: 50, left: 20` |
| `frogger` | `0 → 0` | `0 → 0` | `← MENU` alineado arriba en `topLeftSlot` sobre vidas; resto del tablero sin cambios |
| `galaxian` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo dentro de `topLeftSlot` |
| `geometrywars` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en `topLeftSlot` (sin desplazamiento `top: 20` relativo en la píldora) |
| `hitandrun` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo dentro de `topLeftSlot` |
| `outrun` | `0 → 0` | `0 → 0` | `← MENU` alineado arriba en `topLeftSlot` (`top: 0`) |
| `platformer` | **`1 → 0`** | **`1 → 0`** | `BackButton` `44×44` en flujo deja de tapar `SCORE 0` |
| `pong` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo en `topLeftSlot` |
| `racing` | `0 → 0` | `0 → 0` | Mantiene HUD lateral en flujo sin solapes nuevos |
| `space-invaders` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo en `topLeftSlot` |
| `vertical-shmup` | `0 → 0` | `0 → 0` | `BackButton` `44×44` en flujo en `topLeftSlot` |

*(En los juegos con menú de inicio `GameScreen` —p. ej. `racing`—, al quitar `position: "absolute"` de `BackButton`, el botón en la pantalla inicial pasa a flujo encima del título.)*

---

## Capturas

- Pilotos `before/` vs `after/`: [docs/hud-execution/F1b/before](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1b/before) y [docs/hud-execution/F1b/after](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1b/after)
- Los 14 juegos (`1440×900` y `844×390`): [before/other/](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1b/before/other) y [after/other/](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1b/after/other)

---

## Riesgos y lo no verificado

- **`e2e/frogger-baseline.spec.ts`**: la aserción de banda inferior `dpadRect.top >= canvasRect.bottom` (`line 149`) sigue fallando como en `master` (`632 < 714`, `588 < 670`, `508 < 590`) porque `bottomSlotHeight` en `GameLayoutShell.tsx` vale `130` mientras `frogger-dpad` mide `182px` de alto; el cambio global de F1b en `sharedScreenStyles.backButton` movió ligeramente el texto centrado `hudRect.left` `+8.6px` dentro de `slot-center` manteniendo libre la banda de juego.
- **Pantallas nativas Skia (iOS/Android)**: verificado en web (Playwright Chromium + Chrome layout DOM/Canvas); la disposición en flujo usa Flexbox estándar de React Native, pendiente de captura física en dispositivo nativo.
- **Toast de `tower-defense` (`index.tsx:779-790`) y widget de misión en `asteroids @ 844×390`**: siguen pendientes para **F1c** (`HudAlertRail`).

---

## Qué asume la fase siguiente (F1c)

1. Los dos pilotos tienen `topRightSlot` con `BackButton` `44×44` en flujo, `GameHudTop` empieza en `y = 0` (`paddingTop = 0`) con `moduleCode` en su propia fila y `HudPanel` libre de solapes DOM en los 4 viewports.
2. En `e2e/shell-geometry.spec.ts` solo quedan con `test.fail()` los casos esperados de **F2** en `asteroids @ 844x390` (widget de misión canvas hasta moverse a `HudAlertRail` en F1c) y de **F1** en `tower-defense` (canvas/tap hasta F3).
