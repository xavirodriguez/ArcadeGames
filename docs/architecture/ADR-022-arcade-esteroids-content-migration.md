# ADR-022: Migración de contenido de arcade-esteroids (ArcadeKernel Studio)

## Status
Accepted

## Date
2026-12-22

## Context

El proyecto hijo `arcade-esteroids` ("ArcadeKernel Studio",
`github.com/xavirodriguez/arcade-esteroids`) nació el 2026-12-22 como un
estudio web (React 19 + Vite + `@google/genai`, plantilla `google-gemini/
aistudio-repository-template`) construido sobre una copia vendorizada del
motor. El repositorio GitHub será **eliminado en pocas semanas**, por lo que
toda su contenido debe migrarse a este monorepo o perderse.

**Fuente de verdad para la migración:** el espejo local canónico
`/Users/javierrodriguez/React-Projects/arcade-esteroids-archive`
(HEAD `ab1164a3589797e63b1309e0edab942dfd4e47ba`, 398 archivos, historia
completa, verificado 2026-12-22). Ninguna fase de migración debe leer de
GitHub ni de copias no verificadas contra ese SHA.

Auditoría del contenido del estudio (inventario completo en memoria del
proyecto, 2026-12-22):

- `vendor/arcadekernel/` (core 272 + gameplay-kit 50 + renderer-canvas 5
  archivos) es una **copia snapshot de `master` sin tests**, creada el mismo
  día. No contiene mejoras al motor; fusionarla de vuelta sería reintroducir
  un fork no testeado.
- De los 18 juegos del estudio, **16 ya existen en el monorepo en versiones
  más completas** (pantallas Expo/RN, touch controls, i18n, hápticos, E2E
  debug API): arkanoid, asteroids, centipede, echorunner, flappybird,
  frogger, galaxian, geometrywars, space-invaders, outrun, platformer, pong,
  racing, vertical-shmup, tower-defense y breakout (≈ arkanoid).
- Valor genuinamente nuevo y único:
  1. **`shogun`** (Senda del Samurái): variante OutRun pseudo-3D de
     persecución a caballo. Capa pura `shogunRules.ts` (pista procedural
     determinista de 960 segmentos, 4 biomas, proyección, física de caballo)
     + tests + `shogunRenderer.ts` (canvas 2D, ~60 KB) + `shogunArtCache.ts`.
  2. **`streets`** (Furia Urbana): beat 'em up 2.5D de 10 pantallas.
     Capa pura `streetsRules.ts` (hitboxes 2.5D, combos, cámara) +
     `streetsStages.ts` (specs declarativas de etapas) + tests +
     `streetsRenderer.ts` (~34 KB).
  3. **`asteroidsLevels.ts`**: sistema de 10 sectores para asteroids
     (5 variantes de asteroide, OVNIs, minas, mini-jefes, desbloqueos de
     habilidades, parallax por nivel) + tests.

Restricciones de gobierno del monorepo aplicables (AGENTS.md, operating
contract): tests en **Jest** (el estudio usa Vitest), ratchet de typecasts
(sin `as any`/`as unknown` nuevos), `check:duplication` (jscpd) dentro del
umbral, `check:agent-guardrails` y `pnpm run ci` verdes por PR, y
determinismo estricto (`world.gameplayRandom`, nunca `Math.random()`).

## Decision

### 1. Alcance aprobado (usuario, 2026-12-22)

Se migra **juegos + contenido**, en este orden estricto:

1. **Capa de reglas pura + tests**: `shogunRules.ts`, `streetsRules.ts`,
   `streetsStages.ts`, `asteroidsLevels.ts` y sus suites de test
   (portadas Vitest → Jest). Todo TypeScript puro y determinista, sin
   dependencias de ECS ni canvas; es la base verificable de todo lo demás.
2. **Controladores ECS**: adaptación de `games/shogun.ts` y `games/streets.ts`
   a los contratos del monorepo (componentes registrados, systems con fase/
   prioridad del `Schedule`, sin estado mutable en instancias de system).
   Se porta solo el subconjunto de `shared.ts` que consumen (componentes
   Fighter/StreetState/Pickup/Prop, partículas), no el archivo entero.
3. **Renderers canvas**: `shogunRenderer.ts` y `streetsRenderer.ts` portados
   a la capa de presentación de la app (patrón de los 16 juegos existentes),
   preservando la ordenación por profundidad y las paletas por etapa/bioma.
4. **Contenido de asteroids**: `asteroidsLevels.ts` integrado como sistema de
   niveles sobre el asteroids existente (variantes, OVNIs, minas, jefes,
   desbloqueos), reutilizando los sistemas core/gameplay-kit ya existentes.
5. **Registro y validación**: registro de juegos, config por defecto,
   smoke tests y verificación de paridad determinista (misma semilla ⇒ mismo
   estado; los snapshots del estudio sirven de oráculo durante la portación).

### 2. Exclusiones explícitas

- **`vendor/arcadekernel/`**: nunca se fusiona de vuelta. Los paquetes
  canónicos `packages/*` son la única fuente de verdad del motor.
- **Los 16 juegos duplicados**: las versiones del monorepo son estrictamente
  superiores en integración; portar las del estudio sería una regresión.
- **`vfxEngine.ts` / `juiceChannel.ts`**: solapamiento fuerte con
  `JuiceSystem`, `HitStopSystem`, `ScreenShakeSystem`, `ParticleSystem` y
  `EventBus` del core. Solo se reconsideran tras un diff punto por punto.
- **`soundSynth.ts`** (recetas WebAudio), **InspectorPanel**,
  **codeGenerator** y **parámetros URL**: tooling de estudio; fuera de
  alcance de esta migración (evaluación independiente posterior).

### 3. Topología: `src/games/` para shogun y streets

`src/games/shogun/` y `src/games/streets/` + pantallas en `src/app/`, según
el patrón ya establecido de los juegos single-player (outrun, hitandrun,
platformer, …).

**Criterio de topología (insumo para W7-A):** `packages/games`
(`@arcadekernel/games`) aloja juegos **cuando existe multiplayer autoritativo**
—sus tres actuales integrantes (asteroids, geometrywars, space-invaders) son
exactamente los que tienen salas Colyseus en `server`—, no por género.
shogun y streets no tienen requisito de servidor; ponerlos en el paquete
prometería reutilización headless que el producto no demanda (YAGNI) y
amplificaría la deuda de la decisión de topología pendiente.

### 4. Render canvas-only en el MVP

Los renderers portados son Canvas 2D puro y se integran vía
`renderer-canvas` en la capa de presentación, sin backend Skia en el MVP.
Es una desviación acotada e intencional del paridad dual (ADR-002) para
estos dos juegos hasta una fase posterior; no establece precedente para
juegos nuevos.

### 5. Estructura objetivo

```
src/games/shogun/
  shogunRules.ts            # port fiel de shogunRules.ts (puro)
  shogunRules.test.ts       # port Vitest → Jest
  types/ShogunTypes.ts      # componentes + registries ECS
  ShogunGame.ts             # extends BaseGame; systems registrados con fase
  systems/…                 # input, física de caballo, tráfico, checkpoints
  rendering/…               # port de shogunRenderer.ts + shogunArtCache.ts
  config/shogun.json        # defaults: maxSpeed, trafficDensity, etc.
src/games/streets/
  streetsRules.ts / streetsRules.test.ts
  streetsStages.ts          # specs declarativas de las 10 pantallas
  StreetsGame.ts + systems/ + rendering/
  config/streets.json       # defaults: damageMult, enemySpeed, stage…
src/games/asteroids/        # existente; se añade el sistema de niveles
  levels/asteroidsLevels.ts # port + test; consumo vía config/service
src/app/shogun/index.tsx
src/app/streets/index.tsx
```

## Alternatives Considered

### Migración total (todo el contenido del estudio)
- **Pros:** ninguna pieza se pierde; el estudio queda "completo" en el monorepo.
- **Cons:** reintroduce el vendor como fork, duplica 16 juegos en versiones
  peores, y arrastra tooling que colisiona con vfx-lab/sound-lab/debug APIs
  existentes; infla la superficie de jscpd/ratchet.
- **Rechazo:** viola el principio de fuente de verdad única del motor y
  mezcla arqueología con producto.

### shogun/streets en `packages/games` (capa de simulación)
- **Pros:** simulación headless testeable sin Expo; consistencia aspiracional.
- **Cons:** neither game tiene servidor ni consumo headless; duplicaría el
  coste de mantenimiento de un paquete compartido para código que solo la
  app consume; contradice el criterio fáctico actual de ADR-015.
- **Rechazo:** YAGNI; el criterio "packages/games ⇔ multiplayer
  autoritativo" queda documentado arriba como insumo para W7-A.

### shogun como modo de outrun / streets como modo de hitandrun
- **Pros:** menos superficie de registro y pantallas.
- **Cons:** no comparten sistemas, renderers ni física; el acoplamiento
  forzaría branches de configuración y tests mixtos; outrun y hitandrun ya
  tienen identidad propia.
- **Rechazo:** acoplamiento artificial sin beneficio técnico.

### Portar `vfxEngine`/`juiceChannel` al core como mejora transversal
- **Pros:** bus de juice tipado podría enriquecer el core.
- **Cons:** solapamiento sustancial con JuiceSystem/HitStop/ScreenShake/
  EventBus; riesgo de dos canales de juice paralelos (conflicto de
  gobernanza ya documentado en este repo).
- **Rechazo (diferido):** requiere diff previo y un ADR propio; fuera de
  alcance.

## Consequences

### Positive
- El contenido único del estudio (2 juegos nuevos + campaña de asteroids) se
  preserva en la única fuente de verdad antes de la eliminación del repo.
- La capa de reglas portada primero deja la migración verificable desde el
  primer commit (tests que deben pasar en Jest desde el día uno).
- El criterio de topología resuelto aquí desbloquea datos fácticos para W7-A.

### Negative
- Dos juegos nuevos sin paridad Skia en el MVP (déficit asumido, fase 2).
- El port Vitest → Jest y la adaptación a los contratos ECS no son
  mecánicos: requieren trabajo de integración por juego.

### Risks
- **Paridad determinista rota en la adaptación** (los controladores del
  estudio mutan estado de formas que el Schedule del monorepo ordena
  distinto). *Mitigación:* oráculo de snapshots + tests de golden con semilla
  fija por juego, rojo → verde antes de tocar el renderer.
- **Duplicación (jscpd) por copiar código de estudio casi literal.**
  *Mitigación:* reutilizar sistemas core/gameplay-kit antes que portar
  helpers; correr `pnpm run check:duplication` en cada PR.
- **Dependencia de `shared.ts` del estudio** (compartido por 18 juegos):
  portar solo el subconjunto consumido por shogun/streets; cualquier
  utilidad genérica se evalúa contra los equivalentes del core antes de
  entrar.
- **El espejo local se pierde o corrompe.** *Mitigación:* el SHA `ab1164a3`
  está fijado en este ADR; verificar `git rev-parse HEAD` del archive antes
  de cada fase.

## Performance Implications
- **CPU:** shogun (960 segmentos, 135 de draw distance) y streets (10
  pantallas, props + partículas) deben medirse contra el presupuesto de
  frame del CanvasRenderer en dispositivo web de gama baja antes de registro
  final; los renderers del estudio no fueron profilados.
- **Memory:** `streetsStages.ts` (~30 KB de specs) y `shogunArtCache.ts`
  (~20 KB) son datos estáticos; impacto despreciable.
- **Network:** n/a (juegos single-player, sin salas).

## Migration Plan
Fases con PR propio cada una, en el orden de la Decisión §1:
(0) verificación del espejo + andamiaje `src/games/shogun` y
`src/games/streets` con reglas y tests portados; (1) controladores ECS con
golden tests de determinismo; (2) renderers canvas; (3) sistema de niveles
de asteroids; (4) registro, pantallas `src/app/`, i18n y smoke tests.
Cada PR: `pnpm run check:agent-guardrails`, suite Jest afectada,
`check:duplication`, y `pnpm run ci` cuando el árbol esté estable.

## Validation Criteria
- Tests de reglas portados y verdes en Jest desde el PR de andamiaje
  (misma semilla ⇒ mismas pistas/combos/hitboxes que el estudio).
- Golden determinism por juego (600+ ticks) en rojo→verde antes del renderer.
- `grep` de que ningún archivo migrado importa de `arcade-esteroids-archive`
  ni de `vendor/` en tiempo de build (el archive es solo fuente de lectura).
- Cero typecasts nuevos en el ratchet; jscpd dentro del umbral.
- shogun y streets jugables en web vía `src/app/` con touch + teclado, y
  niveles del sistema asteroids verificados sector por sector.

## Related Decisions
- ADR-015 (Games Simulation Package): este ADR aporta el criterio fáctico
  "packages/games ⇔ multiplayer autoritativo" como insumo para W7-A
  (topología, `docs/GAME_ARCHITECTURE_CONTRACTS.md`).
- ADR-007 (Module Boundaries): shogun/streets viven en la app; el server no
  los conoce.
- ADR-002 (Dual Renderer): desviación acotada canvas-only para el MVP de
  estos dos juegos.
- ADR-001 (ECS determinism) y ADR-004 (fixed timestep): la capa portada debe
  seguir cumpliéndolos.
- Nota de gobernanza: coexisten dos numeraciones ADR
  (`docs/architecture/ADR-0XX` y `docs/specs/adr-0XX`, colisión conocida);
  este ADR pertenece a la serie `docs/architecture/`.

## Closure Note (2026-12-24 — EP-010)

- **Estado de migración:** 9/9 stories (`ST-030`–`ST-038`) completadas. `shogun` (Senda del Samurái) y `streets` (Furia Urbana) están registrados en `src/app/` y localizados (`es`/`en`), y el sistema de 10 sectores (`ST-037`) está integrado en `@arcadekernel/games` bajo `options.sectorId >= 1` sin alterar el modo clásico ni romper determinismo de rollback.
- **Estado de ACs (EP-010):** `AC-01`–`AC-06` verificadas (`pnpm run check:agent-guardrails` exit 0); `AC-07` (perfilado Playwright `tmp-ep010-perf.spec.ts` a `1×` y `4×` CPU throttle) medido en `production/qa/evidence/EP-010/frame-budget-ac07.md` (0 errores consola/página; bajo `4×` throttle supera `16.67ms`/`33.33ms`: `shogun` p50 `66.7ms`, `streets` p50 `133.3ms` — pasada de optimización recomendada antes de builds de gama baja).
- **Exclusiones respetadas (§2):** Confirmado cero migración de `vendor/arcadekernel/`, los 16 juegos duplicados, `vfxEngine.ts`/`juiceChannel.ts`, `soundSynth.ts`, `InspectorPanel`, `codeGenerator` ni parámetros URL generales.
- **Desviaciones MVP canvas-only (§4) y plan Skia:** Ambos juegos utilizan exclusivamente `@arcadekernel/renderer-canvas` (`ShogunRenderer`, `StreetsRenderer`) sin backend Skia en este MVP. La paridad dual (ADR-002) queda diferida a una fase dedicada de renderizado nativo (`SkiaRenderer` + `SkiaShapeDrawers`, replicando los contratos `ShogunHudStrings` / `StreetsHudStrings` y manteniendo la separación simulación/presentación).
- **Desviaciones menores registradas:** (1) `?seed=` se lee directamente de `window.location.search` en `src/app/shogun/index.tsx:27` y `src/app/streets/index.tsx:26` en lugar del patrón `__outrunDebug` (ST-038 AC-07); (2) ambos juegos no se añaden a builds por-target hasta resolver la poda de rutas W7-B/W7-C (ST-038 §Restricciones).
- **Alcance posterior separado:** La campaña de 20 escenarios de asteroids (`src/games/asteroids/campaign20/`) se rige por [ADR-023](ADR-023-campaign20-simulation-port.md), fuera de EP-010.
- **Trazabilidad y consumo del espejo:** Verificado cero imports de tiempo de compilación hacia `arcade-esteroids-archive` ni `vendor/`. El espejo local `/Users/javierrodriguez/React-Projects/arcade-esteroids-archive` @ `ab1164a3589797e63b1309e0edab942dfd4e47ba` queda marcado como **consumido** para el alcance de EP-010.