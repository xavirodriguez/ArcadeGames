# Fase F1a — Spawn y respawn desde las dimensiones del mundo

## Plan inicial

1. Qué cambia: añadir el helper único `getWorldSize(world)` (`WorldUtils.ts`) leyendo `GameConfig.worldWidth/worldHeight` (`800×600` por defecto).
2. Qué cambia: sustituir la lectura de `ScreenConfig` por `getWorldSize` en `AsteroidsGame.ts:348`, `AsteroidCollisionSystem.ts:318` y `GeometryWarsGameStateSystem.ts:94`, y consolidar `?? 800`/`?? 600` repetidos en `EntityFactory.ts`, `EntityPool.ts` y `AsteroidInputSystem.ts`.
3. Por qué: evitar que la nave/jugador nazca o respawnee fuera del mundo cuando el viewport DOM (`ScreenConfig`, p. ej. `2560×1080`) difiere del mundo físico (`800×600`).
4. Qué cambia en tests: añadir unit tests con `ScreenConfig 1920×1080` y mundo `800×600` (`WorldSize.test.ts`, `AsteroidsWorldSpawn.test.ts`, `GeometryWarsRespawn.test.ts`) y quitar el `test.fail()` de F3 en `e2e/shell-geometry.spec.ts`.
5. Resto de lectores de `ScreenConfig`: renderizado, cámaras, culling, debug y setters de escena quedan sin tocar y listados en este informe.

---

## Cambios por commit (`hud/F1a-world-size-spawn` desde `hud/F0-shell-geometry-hooks`)

| Commit | Descripción | Archivos principales |
| --- | --- | --- |
| `7391d48c3` | Añade `getWorldSize(world)` y `WorldUtils.getWorldSize` con defecto `800×600` + unit tests | `packages/core/src/ecs/WorldUtils.ts`, `packages/core/tests/WorldSize.test.ts` |
| `5541f57e6` | Migra spawn/respawn de Asteroids y respawn de Geometry Wars de `ScreenConfig` a `getWorldSize` | `AsteroidsGame.ts`, `AsteroidCollisionSystem.ts`, `GeometryWarsGameStateSystem.ts` |
| `473c3aa82` | Consolida las lecturas inline de `worldWidth ?? 800` / `worldHeight ?? 600` en Asteroids | `EntityFactory.ts`, `EntityPool.ts`, `AsteroidInputSystem.ts` |
| `8c7b7ed5e` | Tests de aislamiento `ScreenConfig 1920×1080` vs mundo `800×600` para spawn y respawn | `AsteroidsWorldSpawn.test.ts`, `GeometryWarsRespawn.test.ts` |
| `e8d171eaf` | Quita el `test.fail()` de F3 y exige `(worldWidth/2, worldHeight/2)` en `e2e/shell-geometry.spec.ts` | `e2e/shell-geometry.spec.ts` |
| `91aa17900` | Documenta el motivo del respawn en coordenadas de mundo (preserva alineación `check:color-literals`) | `GeometryWarsGameStateSystem.ts` |
| `6ddf5bfee` | Alinea el test de respawn de Geometry Wars con `DeadComponent` (`{ type: "Dead" }`) | `GeometryWarsRespawn.test.ts` |
| *(pendiente)* | Entrega informe final F1a y capturas `before/after` | `docs/hud-execution/F1a.md`, `docs/hud-execution/F1a/{before,after}/*.png` |

---

## Auditoría completa de lectores de `ScreenConfig`

| Archivo | Uso de `ScreenConfig` | ¿Mismo bug de spawn? | Decisión en F1a |
| --- | --- | --- | --- |
| `src/games/asteroids/AsteroidsGame.ts:348` | Posición inicial de la nave (`createShip`) | **Sí (F3)** | Migrado a `getWorldSize(this.world)` |
| `src/games/asteroids/systems/AsteroidCollisionSystem.ts:318` | Teletransporte de respawn al perder vida | **Sí (F3)** | Migrado a `getWorldSize(world)` |
| `src/games/geometrywars/systems/GeometryWarsGameStateSystem.ts:94` | Teletransporte de respawn tras muerte (sobreescrito por resize listener en `BaseGame`) | **Sí** | Migrado a `getWorldSize(world)` |
| `src/games/asteroids/mods/iceberg/IcebergBackground.ts:134,171` | Fondos visuales Skia (`ocean`/`aurora`) | No (render) | Sin cambios |
| `src/games/shared/rendering/SharedVFXInternal.ts:306` | Starfield de fondo y `drawScreenBorderGlow` (pendiente F4) | No (render) | Sin cambios |
| `src/games/shared/rendering/PlatformerSharedVisualUtils.ts:430` | `resolveEchoBackgroundContext` | No (render) | Sin cambios |
| `src/games/geometrywars/rendering/GeometryWarsCanvasVisuals.ts:375` | Rejilla deformable Canvas | No (render) | Sin cambios |
| `src/games/geometrywars/rendering/GeometryWarsSkiaVisuals.ts:344` | Rejilla deformable Skia | No (render) | Sin cambios |
| `src/games/flappybird/rendering/FlappyBirdRenderUtils.ts:373` | `resolveFlappyBackgroundSetup` | No (render) | Sin cambios |
| `src/debug/HudE2EDebug.ts` | Diagnóstico E2E solo lectura | No (debug) | Sin cambios |
| `packages/core/src/rendering/Camera2D.ts:35`, `RendererUtils.ts:90` | Cálculos de viewport/cámara | No (cámara/render) | Sin cambios |
| `packages/core/src/systems/SpatialCullingSystem.ts:46` | Recorte espacial por viewport | No (culling) | Sin cambios |
| `packages/core/src/runtime/BaseGame.ts:692`, `GamePresentationShell.ts:125` | Escritores del tamaño actual del canvas | No (infraestructura) | Sin cambios |
| `packages/renderer-{canvas,skia}/src/*Renderer.ts` | Escalado y letterbox de viewport | No (renderers) | Sin cambios |
| Escenas (`ShmupGameScene`, `GalaxianGame*`, `GeometryWarsGameScene`, `SpaceInvadersGameScene`) | Inicializan `ScreenConfig` al arrancar escena | No (setters) | Sin cambios |

---

## Tabla de criterios de aceptación

| Criterio | Antes (F0) | Después (F1a) | Estado |
| --- | --- | --- | --- |
| Helper único `getWorldSize(world)` sin duplicar `?? 800` | Múltiples `worldWidth ?? 800` en Asteroids + lecturas de `ScreenConfig` | `getWorldSize(world)` único en `@arcadekernel/core` reutilizado en `AsteroidsGame`, `AsteroidCollisionSystem`, `GeometryWarsGameStateSystem`, `EntityFactory`, `EntityPool`, `AsteroidInputSystem` | **VERIFICADO** |
| Posición de nacimiento en Asteroids a `844×390` | `(422, 195)` | `(400, 300)` (`inBounds: true`, `task-860`) | **VERIFICADO** |
| Posición de nacimiento en Asteroids a `1288×612@2x` | `(644, 219)` | `(400, 300)` (`inBounds: true`, `task-860`) | **VERIFICADO** |
| Posición de nacimiento en Asteroids a `1440×900` | `(720, 450)` | `(400, 300)` (`inBounds: true`, `task-860`) | **VERIFICADO** |
| Posición de nacimiento en Asteroids a `2560×1080` | `(0, 540)` (`inBounds: false`, `test.fail` F3) | `(400, 300)` (`inBounds: true`, sin `test.fail`, `task-860`) | **VERIFICADO** |
| Unit tests con `ScreenConfig 1920×1080` y mundo `800×600` | Sin cobertura específica | `WorldSize.test.ts` (4 tests), `AsteroidsWorldSpawn.test.ts` (2 tests), `GeometryWarsRespawn.test.ts` (1 test) en verde | **VERIFICADO** (`task-766`, `task-891`) |
| Suite CI completa, duplicación y Jest regresiones | Base F0 | `pnpm run ci` exit 0 (`duplication` 1414 líneas = 0.91%, `ratchet` sin aumentos, `color-literals` 431 OK), `asteroids + geometrywars` 46 suites / 223 tests OK | **VERIFICADO** (`task-891`) |

---

## Capturas

- Línea base `before/`: [docs/hud-execution/F1a/before](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1a/before)
- Post-F1a `after/`: [docs/hud-execution/F1a/after](file:///Users/javierrodriguez/React-Projects/asteroides/docs/hud-execution/F1a/after)
- En `after/asteroids-2560x1080.png`, la nave aparece en el centro exacto del playfield (`400, 300`) en lugar de cortada en el borde izquierdo `(0, 540)` de `before/asteroids-2560x1080.png`, manteniendo intacto el HUD.

---

## Riesgos y lo no verificado

- **Respawn de Geometry Wars en navegador real (E2E)**: el arreglo de `GeometryWarsGameStateSystem.ts:94` está verificado por unit test determinista con `ScreenConfig 1920×1080` y `GameConfig 800×600` (`GeometryWarsRespawn.test.ts`), pero no existe todavía un spec E2E de Playwright para Geometry Wars que provoque muerte+respawn tras resize real.
- **`AsteroidsInputSystem` fallback de instancia**: conserva `config.worldWidth ?? fallbackSize.width` solo cuando `this.config` sobreescribe en tests sin `GameConfig` en `World`; si no hay `GameConfig`, `fallbackSize` proviene de `getWorldSize(world)`.

---

## Qué asume la fase siguiente (F1b)

1. Los spawns/respawns de Asteroids y Geometry Wars son ya independientes de `ScreenConfig`, por lo que cambiar alturas de cabecera (`topRightSlot`, eliminar `position: absolute` en `BackButton`, reorganizar `HudPanel.moduleCode`) no alterará las coordenadas de nacimiento del jugador.
2. En `e2e/shell-geometry.spec.ts` permanecen anotados únicamente los fallos esperados de `F1` (`tower-defense` canvas/tap/solape) y `F2` (solapes HUD y widget de misión en `asteroids`).
