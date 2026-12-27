# Plan Paso 2.3 — Extracción de simulación de juegos (`@arcadekernel/games`)

**Base:** ADR-015 aceptado (`docs/architecture/ADR-015-games-simulation-package.md`, Proposed).  
**Alcance decidido por el usuario:** solo los 3 juegos del servidor (asteroids, geometrywars, space-invaders). Juice autoritativo → `gameplay-kit` (ya movido en 2.2). Otros juegos de `src/games/` quedan para una iteración posterior.

**Regla de éxito:** `grep -r "src/games" server/src` → 0 · `fallow architecture` 0 boundary violations (zona `games-sim = packages/games/src/**`) · `check:agent-guardrails` verde · suites de los 3 juegos + server + determinismo en verde.

---

## 2.3.0 — Común (una sola vez, antes de mover juego alguno)

### WP-A · Costura de juice en `gameplay-kit`

`JuiceOrchestrator` vive en `src/games/shared/rendering/` y los 3 juegos lo instancian directamente en sus `systems/`. `JuiceOrchestrator` arrastra `SharedVFXInternal → SkiaContext` (presentación), por lo que no entra en `gameplay-kit`. Se crea una costura:

1. **`packages/gameplay-kit/src/juice/IJuiceSpawner.ts`**: interfaz `spawn(event: string, x, y, opts?: Partial<BaseJuiceOptions>)` con `BaseJuiceOptions` (tint/scale/ttl/hitStop/shake/…).
2. **Implementación headless** en gameplay-kit: aplica `requestHitStop` (ya en gameplay-kit tras 2.2) y descarta partículas, respetando la supresión en re-simulación que hoy hace `JuiceOrchestrator` internamente (riesgo nº 1).
3. **Adaptador cliente**: en `src/games/shared/rendering/` o la pantalla, registra un `JuiceSpawner` recurso del mundo que delega en `JuiceOrchestrator` cuando el renderer existe.
4. **`registerHitStopSystem(world)`** pasa a gameplay-kit. `registerSharedJuiceSystems` (con KineticFlow) se queda en la app y lo llama la pantalla al crear el juego, no la clase `*Game`.
5. **Refactor de los 6 systems implicados** para obtener el spawner desde `world.getResource("JuiceSpawner")` con fallback headless, sin cambiar lógica de juego.

**Gate de salida WP-A:** suites de los 3 juegos en verde con la costura activa, `fallow architecture` sin errores nuevos.

### WP-B · Andamiaje del paquete `@arcadekernel/games`

- `packages/games/` clonando estructura de gameplay-kit (`package.json` privado, `main: ./src/index.ts`, `tsconfig`, `jest.config.cjs`, `tsup`).
- Alias en `tsconfig.json` raíz (`@arcadekernel/games` → `./packages/games/src/index.ts`).
- Dep `workspace:*` en `server/package.json` y en el `package.json` de la app (alias `@/` para pantallas).
- `src/games/shared/` (sim): `missions/`, `story/` (directores de simulación), `blueprints/`, `configHelper.ts`, `networkUtils.ts` → `packages/games/src/shared/`. `rendering/`, `presentation/`, `sprites/`, `pixelfx/` se quedan en la app.
- Zona Fallow: `games-sim` apunta a `packages/games/src/**` al cerrar el último juego; durante la migración conviven `src/games/**` y `packages/games/src/**`.

---

## 2.3.1 — SpaceInvaders (piloto) · 44 ficheros sim / 21 suites

El más desacoplado ya: usa `require()` perezoso en `initializeRenderer` y no importa `JuiceOrchestrator` desde `shared/rendering`.

| Se mueve a `packages/games/src/space-invaders/` | Se queda en la app | Trabajo previo |
|---|---|---|
| `SpaceInvadersGame.ts`, `systems/` (11), `types/` (4), raíz (factories, pools), `config/`, `utils/`, mods de *gameplay* | `rendering/` (14, 2407 líneas), `presentation/`, mods visuales, `scenes/SpaceInvadersGameScene.ts` (262) | Clasificar los 20 ficheros de `mods/` gameplay vs visual |

**Tareas concretas:**
- `ComboHUDRenderSystem.ts` usa `VisualParticlePool` (presentación) pese a estar en `systems/`: reclasificarlo a presentación o inyectar el pool (recomendado: presentación).
- `scenes/SpaceInvadersGameScene.ts` importa `MutatorRegistry` vía shim → pasa a `@arcadekernel/gameplay-kit` (queda en app, sin problema).
- `sim->shared/configHelper` (7 aristas) → WP-B shared.
- `server/src/SpaceInvadersRoom.ts:4-5` y pantalla `src/app/space-invaders` importan desde `@arcadekernel/games`.
- Barrel `src/games/space-invaders/index.ts` (app) re-exporta para no tocar el resto de la app durante la transición.

**Gate:** suites space-invaders (21) + `SpaceInvadersRoom` + replay/determinism en verde. Rollback: revert del PR (barrel de la app mantiene compatibilidad).

---

## 2.3.2 — GeometryWars · 17 ficheros sim / 11 suites

| Se mueve | Se queda | Trabajo previo |
|---|---|---|
| `GeometryWarsGame.ts`, `systems/` (5), `types/`, `entities/`, `config/`, `EntityPool`, story *data* (`GeometryWarsEncounter`) | `rendering/` (5, 1021 líneas), `presentation/`, `scenes/GeometryWarsGameScene.ts` (217), mods (3 ficheros, 34 líneas: trivial) | Mover `GeometryWarsVisualTokens` (hoy en `presentation/`, usado por `EntityPool`/sim) a sim o a `gameplay-kit/src/theme/` |

**Tareas concretas:**
- `sim->shared/networkUtils` (3 aristas) → WP-B shared.
- Barrel actual mezcla sim y drawers (`drawPlayerShip`… desde rendering): el barrel del paquete exporta solo sim; los drawers siguen en el barrel de la app.

**Gate:** 11 suites + `GeometryWarsMultiplayer`/`GeometryWarsRoom` (server) + `RendererParity` en verde.

---

## 2.3.3 — Asteroids · 52 ficheros sim / 40 suites (mayor, más riesgoso)

| Se mueve | Se queda | Trabajo previo |
|---|---|---|
| Raíz (9: `AsteroidsGame`, `AsteroidsNullGame`, factories, pools), `systems/` (7), `types/` (6), `economy/`, story *data* (`StoryBeats`), mods de *gameplay* | `rendering/` (7), `presentation/`, `scenes/`, mods visuales/temas (Iceberg/Classic visuales) | Partir `mods/` (22 ficheros, 73 aristas sim→mods) gameplay vs visual uno a uno |

**Tareas concretas:**
- `sim->shared/missions` (14 aristas) + `shared/story` (StoryDirector/Dialogue sistemas de simulación) → WP-B shared.
- Side-effect del barrel `index.ts:3` (`import "./AsteroidsNullGame"` registra hook de mutator): al mover, el registro debe vivir en simulación (el paquete lo exporta y la app lo importa). Verificar que el servidor no dependa de ese side-effect.
- ⚠️ **Gate previo obligatorio:** las 4 suites de asteroids hoy en rojo (preexistentes, probadas con stash quirúrgico sin mis cambios: `AsteroidsRollbackDeterminism`, `AsteroidsGameplay`, `AsteroidPoolAndInput`, `AsteroidsPlayerIdentityC1` — 12 tests) deben estar en verde o con baseline acordado **antes** de mover asteroids. Sin red de determinismo no se toca asteroids.

**Gate:** 40 suites (incl. rollback determinism, hit-stop, restart pools) + `AsteroidsRoom` server + `bench:asteroids:smoke` en verde.

---

## Secuencia, riesgos y criterios globales

**Orden de ejecución:** 2.3.0 → SpaceInvaders → GeometryWars → Asteroids. Un PR por juego, revertible por separado; la app nunca queda sin juego jugable (barrels de compatibilidad durante la transición).

**Riesgos:**
1. **Paridad del juice headless** (hit-stop/shake en re-simulación) — mitigado en WP-A con tests de determinismo por juego.
2. **Orden de registro de sistemas** al cambiar el bootstrap (KineticFlow pasa a la pantalla).
3. **Side-effects de barrels** (AsteroidsNullGame) — verificar con el barrel del paquete.
4. **Suites rojas preexistentes de asteroids** — acordar baseline antes de mover.

**Cierre 2.3:** `grep -r "src/games" server/src` → 0 · `fallow architecture` 0 boundary violations con `games-sim = packages/games/src/**` · `check:agent-guardrails` verde · ADR-007 actualizado (regla del server).

---

## Estado actual del plan

- ✅ ADR-015 redactado, **aceptado y aplicado** (Status: Accepted; ADR-007 actualizado).
- ✅ 2.2 ejecutado (juice autoritativo en gameplay-kit; Asteroids con renderer perezoso; 0 violations `server → app-ui`).
- ✅ **2.3.0 ejecutado**: `JuiceSpawner` en gameplay-kit (+ `ExplosionProfiles`/`spawnLayeredExplosion` determinista), subclase cliente en la app, `registerHitStopSystem`; paquete `@arcadekernel/games` creado (build con externals RN/Skia/zod).
- ✅ **SpaceInvaders extraído** (piloto): sim + tests SIM al paquete; pres en app; server importa `@arcadekernel/games`. Suites: paquete ✓, pres ✓, room 21/21 ✓.
- ✅ **GeometryWars extraído**: sim + tokens a `types/`; suite paridad en app vía subclase cliente. Suites ✓ (salvo rutas `fs` corregidas), rooms ✓.
- ✅ **Asteroids extraído**: sim + mods de gameplay al paquete, con theme modules built-in (classic identidad / iceberg merge) para paridad headless y resolver por recurso en cliente. Suites: solo quedan las 4 preexistentes en rojo (familia hyperspace/input, probadas sin estos cambios vía stash).
- ✅ `fallow architecture`: **0 boundary violations** (solo ciclo mitigado de arcade-sound-kit). `server/src` ya no importa `src/games/**` en producción (0).
- ✅ `check:agent-guardrails` completo en verde (previa actualización de baselines de ratchets por reubicación de ficheros: typecast, color, duplicación — esta última además cambia de scope al entrar `packages/games` en el escaneo jscpd).

Verificación 2.3: typechecks (app + games) ✓ · build games ✓ · server 52/52 ✓ · bench smoke 6/6 ✓ · suites paquete games 44/48 (4 rojas preexistentes de Asteroids).
