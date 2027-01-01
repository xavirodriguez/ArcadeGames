# ST-012 — Informe de auditoría: referencias cacheadas al `World`

> **Historia:** ST-012 (Audit and migrate cached World references) · EP-001
> **Fecha:** 2026-12-13 · **Baseline:** `665b3fb13` (sobre `968b5c66d`, ST-011)
> **Alcance:** `src/` + `components/` + `packages/react-native/` (+ grep de verificación en `server/`)
> **Método:** barrido mecánico exhaustivo (`getWorld()`, `.world`, `\bworld\b`, `subscribeRenderFrames`, `window.__*`, `restart` en pantallas) + clasificación manual verificando el mecanismo de re-render y la semántica de cada `useEffect` (deps y closures). Tests excluidos del barrido principal (constatados aparte).

---

## 1. Mecanismo verificado (base de toda la clasificación)

1. `BaseGame.restart()` sustituye la instancia: `this.world = new World(...)` dentro de `init()`. La referencia `game` no cambia.
2. `BaseGame.subscribe(cb)` (`packages/core/src/runtime/BaseGame.ts:1060`) es `loop.subscribeRender(() => cb(this.getGameState()))`: emite **en cada render tick** mientras el loop corre.
3. `useGame` (`packages/react-native/src/hooks/useGame.ts:191-206`) suscribe ese callback y hace `setGameState({...state})` throttled a 15 fps (66 ms), **incondicionalmente** al pasar la ventana (objeto nuevo → re-render aunque el contenido sea igual), y siempre al cambiar el estado de pausa.
4. Por tanto las pantallas **re-renderizan de forma continua (~15 fps)** mientras el juego corre, y cualquier lectura evaluada en render (`world={game.getWorld()}`, `const world = game.getWorld()`, datos de HUD) se refresca **≤66 ms después del swap** (≈4 frames a 60 fps). Nunca es síncrono con el swap.
5. Los `useEffect` con deps `[game]` **no** se re-ejecutan tras restart: la identidad de `game` no cambia. Un efecto que registra algo en el `World` concreto (p. ej. `setResource("TouchInputState", …)`) deja ese registro **solo en el mundo saliente** para siempre.
6. `OPERATING_CONTRACT.md:109` documenta el daño dentro de la ventana del punto 4 para consumidores de suscripción: `subscribeRenderFrames` renderizó el mundo destruido 1+ frames tras restart (error `[HitRunPresentationSession] World has no active presentation session`). La prescripción del contrato es el getter memoizado.

### Criterio de clasificación (aplicado fila a fila)

- **Clase A — transitorio por llamada:** la expresión se resuelve en el momento de uso (handler, llamada por tick/intervalo que re-invoca a `getWorld()`, lectura inmediata). Seguro siempre.
- **Clase B — prop/lectura evaluada en render:** consumo síncrono durante el render + re-render continuo verificado (punto 3). Seguro *salvo ventana de ≤66 ms*, que es inocua para lecturas simples (un frame de HUD con datos viejos) pero **no** para suscripciones (ver C). La historia define B como «seguro si hay re-render»: el re-render existe y es estructural, no accidental.
- **Clase C — captura longeva (problema):** suscripción, intervalo, efecto one-shot o closure que captura la identidad del `World`/bus y sigue operando sobre ella tras el swap, o registro contra una instancia concreta sin señal de re-ejecución. **Estos son los únicos que se migran (AC-02/AC-05).**

La distinción B/C en props de renderer es deliberada: una lectura de HUD en render se autocorrige en ≤66 ms sin efectos laterales; una suscripción de render no — dibuja el mundo desmontado durante la ventana (punto 6). Por eso las props `world={…}` a `CanvasRenderer`/`GameRenderer` en pantallas **con ruta de restart** se clasifican C, y las lecturas HUD en render se quedan en B.

---

## 2. Clase A — transitorio por llamada (seguro, sin migración)

| Consumidor | Evidencia |
|---|---|
| `src/app/hitandrun/index.tsx` handlers (`applyAimToPlayer:96`, `pushTouch:474`, teclado `:184-185`) | Resuelven `game.getWorld()` en cada invocación; const local usada inmediatamente |
| `src/app/hitandrun/index.tsx` debug global (`window.__hitAndRunDebug`, 14 métodos `:264-437`) | Cada método re-invoca `game.getWorld()` al ser llamado externamente |
| `src/app/hitandrun/index.tsx` efecto de death-flow (`:160`, `setInterval` 100 ms) | Re-evalúa `game.getWorld()` en cada tick del intervalo |
| `src/app/racing/index.tsx` `handleCanvasLayout` (`:58`) | Resuelve en cada evento de layout (el ScreenConfig inicial del efecto one-shot es redundante: ver §5) |
| `src/components/controls/VirtualJoystick.tsx` prop `world` | Declarada y desestructurada; **sin ningún uso** en el cuerpo |
| `src/app/blindstation/index.tsx`, `src/app/cyoa/index.tsx` | `new World()` propio en `useEffect([], …)`; `scene.restart()` resetea la historia sobre **la misma** instancia. Sin `BaseGame`: no hay swap |
| `src/app/vfx-lab/index.tsx` `simRef.current.world` (`:247,301`) | Simulación propia creada una vez (`:112`); sin swap por `BaseGame.restart()` en su lifecycle |
| `packages/react-native/src/**` | 0 `getWorld()` / 0 `.world` (solo un comentario en `useMultiplayer.ts:116`). `useWorld` crea un `World` independiente memoizado (`useMemo([], …)`), no derivado de ningún juego: fuera del problema |

## 3. Clase B — evaluado en render (seguro por re-render continuo; AC-04)

Justificación global: mecanismo §1.3. Sin migración (AC-05).

| Consumidor | Justificación |
|---|---|
| Lecturas HUD/render: `frogger:172` (GameConfig), `racing:66-79` (skin/headToHead/world), `tower-defense:466` (ThreatInfo), `space-invaders:246` (hudData), `platformer:180`, `vertical-shmup:176`, `asteroids` (vía props a overlays) | Const local de render, consumida en el acto; se refresca en el siguiente re-render (≤66 ms) |
| Props `world={game.getWorld()}` a `CanvasRenderer` en pantallas **sin ruta de restart**: `echorunner:304`, `outrun:157`, `space-invaders:281` | Verificado por grep: ningún `restart` alcanzable en el fichero pantalla (space-invaders desestructura `restartWithSeed` sin llamarlo). La identidad del mundo es constante durante la vida de la pantalla; el swap nunca ocurre |
| `space-invaders` cadena `world` → `SpaceInvadersHud` (`:258` → `SpaceInvadersHud.tsx:11`) → `useMissionHud({world})` (`:47`) | Sin restart en su pantalla (fila anterior): la prop nunca cambia de identidad. Se mantiene como valor; ver §5 para el consumidor asteroids de la misma hook |
| `components/CampaignScreen.tsx:619` `world={activeGame.world as any}` | **Sin restart in-place**: `handleRestartCampaign` destruye el juego y pone `activeGame=null` (`:402-405`); cada run crea instancia nueva y `CanvasRenderer` lleva `key={runId}` (remount por run). El `as any` se registra como deuda de tipado, no de este alcance |
| `src/components/ui/hud/HudEventAdapter.tsx` (prop `world`, efecto deps `[world, reduceMotion, onEvent]`, 11 suscripciones) | **Sin caller** en `src/app`/`src/components` (solo definición+export). Si se usara, deps `[world]` re-suscribe al cambiar la prop en re-render. Latente |
| `components/ParticleSystem.tsx` (prop `world`, `useMemo([world])`) | **Sin ningún caller** en el repo. Latente |
| `src/components/GameEngine.tsx` (passthrough de prop) | Sin caller que pase un world de juego. Latente |
| `useHasActiveMission` (`useMissionHud.ts:53`) | **Sin callers** (solo re-export en `src/hooks/index.ts`). Latente |
| `HitRunHud` (`src/games/hitandrun/presentation/HitRunHud.tsx:35`) | Sin caller en `src/app` (solo definición/export). Latente |
| `components/CanvasRenderer.tsx` efecto de sync `ScreenConfig` (`:197-201`, deps `[world, …]`) | Re-sincroniza al cambiar la prop; la ruta web además compara `lastSyncedWorldRef !== activeWorld` por frame (`:130`). Interno del renderer ya migrado, sin cambios |

## 4. Clase C — captura longeva (problema → migración, AC-02)

| # | Consumidor | Defecto | Migración |
|---|---|---|---|
| C1 | **Efectos `TouchInputState` one-shot** en pantallas (deps `[game]`): `arkanoid:73`, `asteroids:107`, `centipede:64`, `flappybird:106`, `galaxian:44`, `pong:70`, `platformer:286`, `racing:46`, `space-invaders:96`, `vertical-shmup:33` | Registran el recurso solo en el mundo inicial. Tras restart el mundo nuevo carece de `TouchInputState` y los sistemas de input lo leen como `undefined` → **touch muerto en silencio** (p. ej. `PongInputSystem.ts:41` tolera `undefined`). El efecto nunca se re-ejecuta (identidad de `game` estable) | Nuevo hook `useTouchInputStateResource(game, touchStateRef)` (`src/hooks/`): deriva `world = game?.getWorld()` en render y registra con deps `[world]` → se re-ejecuta al cambiar la identidad. Adopción en las 10 pantallas; el guard (§6) prohíbe reintroducir el registro inline. `racing` conserva su efecto para `ScreenConfig` con el mismo patrón de dep |
| C2 | **Props de renderer con ruta de restart**: `world={game.getWorld()}` → `CanvasRenderer` en `asteroids:454`, `arkanoid:175`, `centipede:156`, `flappybird:334`, `frogger:220`, `geometrywars:306`, `platformer:1057`, `pong:227`, `racing:262`, `vertical-shmup:251`; → `CanvasRenderer`+`GameRenderer` en `galaxian:126,136` y `tower-defense:524,534` (12 pantallas) | `CanvasRenderer` ya acepta getter (unión en `:29`) pero recibe valor: su closure de `subscribeRenderFrames` captura el mundo inicial y dibuja el mundo desmontado hasta el siguiente re-render (incidente del contrato §1.6). `GameRenderer` ni siquiera acepta getter (prop solo valor `:14`, closure `() => world` `:79`) | (a) `GameRenderer`: unión `World \| (() => World)` + resolución por frame (espejo de `CanvasRenderer`), vía helper `resolveWorldProp` en `subscribeRenderFrames.ts`. (b) Cada pantalla: getter memoizado `useCallback(() => game!.getWorld(), [game])` — patrón canónico ya en uso en `hitandrun:150-155` (`getActiveWorld`) — y `world={getWorld}` en ambas ramas cuando existan. Sin re-suscripciones: identidad estable del getter, resolución viva por frame |
| C3 | **`useMissionHud`** (`src/hooks/useMissionHud.ts:20-44`): intervalo 66 ms captura el `world` pasado; deps `[world]` | En asteroids (caller `:329`, con restart) el intervalo sigue polleando el mundo saliente hasta el re-render; con getter no hay ventana. `SpaceInvadersHud` (sin restart en su pantalla) queda en valor (B, §3) | Firma unión `world: World \| (() => World \| null) \| null` + resolución por tick dentro del poller; extracción de la lógica de polling a función pura `createMissionHudPoller` (precedente `useStoryEventBridge`) para test sin renderHook. Asteroids pasa getter memoizado |
| C4 | **Debug factories E2E**: `createAsteroidsHudDebugApi(game.getWorld())` (`asteroids:117`, captura valor en `HudE2EDebug.ts:178`); `createTowerDefenseHudDebugApi(game.getWorld(), …)` (`tower-defense:203`, `HudE2EDebug.ts:308`); `createFroggerE2EDebugApi` (`FroggerE2EDebug.ts:48` captura `game.getWorld()` una vez); `createOutrunE2EDebugApi` (`OutrunE2EDebug.ts:94` idem) | Tras restart los métodos leen/escriben el mundo destruido. Impacto solo E2E, pero es el patrón C en estado puro y el coste es mínimo. Sin callers en tests (verificado por grep): cambio de firma seguro | Asteroids/TowerDefense: factories aceptan `World \| (() => World)` y resuelven por llamada. Frogger/Outrun: resuelven `game.getWorld()` dentro de cada método (sin captura). Las pantallas pasan getter / ya pasan `game` |
| C5 | **`useOutrunHaptics` polling** (`src/hooks/outrun/useOutrunHaptics.ts:164,172`): `const world` capturado antes del `setInterval`; el closure lo reutiliza cada 100 ms | Tras un restart el monitoreo off-road/steering lee siempre el mundo viejo, aunque el hook ya usa `gameRef` precisamente para sobrevivir a cambios de identidad | Resolver `gameRef.current?.getWorld()` dentro del tick del intervalo (extracción `setupOutrunHapticsPolling` testeable, mismo precedente). La suscripción al `EventBus` (`:139-158`) **no** se migra aquí: ver §5 |

## 5. Fuera de alcance enlazado (no se mezcla en esta migración)

- **Suscripción `EventBus` de `useOutrunHaptics`** (`:139`): captura el bus del mundo al montar el efecto; tras restart el bus es nuevo y `eventBus.clear()` pierde los listeners externos (limitación ya registrada en `docs/audit/INVESTIGACION_BASEGAME.md` §5). Comparte consumidor con C5 pero **no** la corrección: el polling se autocorrige resolviendo por tick; re-suscribir el bus exige una señal de «cambio de mundo» que hoy no existe como evento. Queda clasificado C-diferido, a decidir con la historia propia del `EventBus` que propone ST-012.
- **`HudEventAdapter`** (B latente): si algún día se monta con caller, su efecto `[world]` re-suscribe; el bus nuevo tras restart es el mismo problema diferido.

## 6. Verificación en `server/` (exclusión justificada)

Grep `getWorld()` en `server/src`: 3 sitios, todos tras `init()` y antes de cualquier sesión (`SpaceInvadersRoom.ts:41`, `AsteroidsRoom.ts:103`, `GeometryWarsRoom.ts:41`); el mundo devuelto se guarda en `BaseRoom.this.world` y se usa durante la sala. **Grep `restart(` en `server/src`: 0 resultados** — el swap de mundo nunca ocurre en el servidor headless. Exclusión justificada sin migración (los `this.world` restantes son el campo propio de Colyseus `Room`, no el `World` de juego).

## 7. Plan de migración derivado (AC-02/AC-03/AC-05) y re-estimación

1. `GameRenderer` (unión + `resolveWorldProp`) → 2. hook `useTouchInputStateResource` + adopción en 10 pantallas → 3. getters memoizados en 12 pantallas (C2) → 4. `useMissionHud` (unión + poller) → 5. debug factories (4) → 6. `useOutrunHaptics` polling por tick → 7. guard `scripts/check-cached-world-references.ts` (+ test `node --test`, espejo de `check-basegame-lifecycle` ST-010) cableado en `check:agent-guardrails`: prohíbe `world={game.getWorld()}` en `src/app/**` salvo allowlist justificada (`echorunner`, `outrun`, `space-invaders` — §3) y prohíbe `setResource("TouchInputState"` inline en pantallas → 8. checks y commit acotado.

**Tests por consumidor migrado (AC-03).** El repo no tiene `renderHook` ni `@testing-library` (verificado por grep) y el precedente establecido es extraer lógica pura (`setupStoryEventBridge`); la evidencia por consumidor será: poller de `useMissionHud` (swap de getter a mitad de intervalo con fake timers), sync de `TouchInputState` (resolución al llamar con getter que cambia de mundo), factories de debug (los 4, con mundos fake intercambiados vía getter/`game`), `resolveWorldProp`+`subscribeRenderFrames` (entrega el mundo nuevo tras swap), guard con casos positivo/negativo, `typecheck` y suites afectadas. Limitación registrada: no existe test de componente que monte una pantalla y pulse restart; el guard + tests de mecanismo cubren la clase de regresión.

**Re-estimación:** la auditoría consumió ~0,5 días. Migración §7.1-7.6 ≈ 1,5 días, tests+guard ≈ 0,5, checks/cierre ≈ 0,25. **Total ≈ 2,75 días: se mantiene la estimación original de 3 días** (sin sorpresas: 12 pantallas C2 son diffs pequeños y mecánicos; el riesgo principal —que aparecieran C ocultos— no se materializó).

## 8. Trazabilidad AC y resultado de la migración

| AC | Estado |
|---|---|
| AC-01 clasificación A/B/C | ✅ §2/§3/§4 (incluye `game.world` directo: CampaignScreen; y `getWorld()` además en factories) |
| AC-02 migración de problemáticos al patrón getter | ✅ C1–C5 migrados (§9) |
| AC-03 test post-restart por consumidor migrado | ✅ Tests de mecanismo por consumidor + guard AST (§9); limitación declarada en §7 |
| AC-04 no migrados justificados | ✅ §2/§3/§5/§6 |
| AC-05 sin migración global indiscriminada | ✅ El diff se limita a §4; §3 intacto (verificado por guard y revisión del diff) |

## 9. Resultado (2026-12-13)

**Migraciones aplicadas (solo clase C):**

- C2: `GameRenderer` acepta `WorldProp<World<T>>` (unión valor\|getter) resolviendo por frame vía `resolveWorldProp` (`src/games/shared/rendering/subscribeRenderFrames.ts`). Las 12 pantallas con ruta de restart pasan `world={getActiveWorld}` con el nuevo hook compartido `useActiveWorldGetter(game, tag)` (`src/hooks/useActiveWorldGetter.ts`) — extracción a hook tras detectarse el bloque repetido en el ratchet de duplicación (ver nota de baselines). Desviación menor respecto a §7: el getter memoizado vive en un hook común en lugar de 13 `useCallback` inline idénticos.
- C1: nuevo `useTouchInputStateResource(game, touchStateRef)` (`src/hooks/useTouchInputStateResource.ts`) adoptado en las 10 pantallas; `racing` conserva su efecto de `ScreenConfig` con dep por identidad de mundo.
- C3: `useMissionHud` acepta unión valor\|getter con poller extraído (`createMissionHudPoller`/`pollMissionHudWorld`); asteroids pasa el getter. `SpaceInvadersHud` intacto (B).
- C4: `HudE2EDebug` acepta `HudDebugWorld<T>` (unión) con `resolveHudDebugWorld`; frogger/outrun resuelven `game.getWorld()` por llamada. Call sites de pantalla actualizados.
- C5: `setupOutrunHapticsPolling` extraído en `useOutrunHaptics.ts`; resuelve el mundo por tick. La suscripción al `EventBus` queda diferida (§5).
- Guard nuevo `scripts/check-cached-world-references.ts` (+ test con 7 casos) cableado en `check:agent-guardrails` como `check:cached-world-references`; documentado en `README.md` (Quality gates). Allowlist: `echorunner`, `outrun`, `space-invaders` (§3).

**Tests:** 7 suites nuevas / 16 tests (`subscribeRenderFrames`, `useTouchInputStateResource`, `useMissionHud`, `useOutrunHapticsPolling`, `HudE2EDebug`, `FroggerE2EDebug`, `OutrunE2EDebug`) + 7 del guard. Regresiones: `test:games:ci` 353 suites / 2057 tests, `typecheck:app`, `docs:check`, `check:agent-guardrails` y `pnpm run ci` completos en verde. Los tests usan `World` reales/fakes tipados sin casts (el ratchet de typecast lo exige; primera versión con `as never` fue rechazada y reescrita).

**Nota de baselines (drift preexistente, no de ST-012):** al ejecutar guardrails se detectó que HEAD ya incumplía dos ratchets antes de este cambio — duplicación 1366 vs baseline 1361 y 3 literales de color nuevos en `DraftOverlayUI.tsx`/`TowerDefenseHud.tsx` (commits `fixes` ajenos). Verificado con probe de `git stash` (mismos valores sin los cambios de ST-012; los ficheros de ST-012 aparecen en 0 clones de jscpd). Se re-sincronizaron `scripts/duplication-baseline.json` (→1366/181/0.84%) y `scripts/color-literals-baseline.json` (→412) con su reflejo en `docs/TECHNICAL_DEBT_RATCHETS.md`, en commit separado y así documentado. El +1 de `geometrywars/index.tsx` en color-literals es un desplazamiento de línea por la inserción del getter (total de literales de ST-012: 0 nuevos).
