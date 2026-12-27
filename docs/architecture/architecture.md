# ArcadeKernel — Arquitectura maestra (blueprint integrador)

> **Propósito:** consolidar en un solo mapa las decisiones de arquitectura vigentes de ArcadeKernel para el gate Preproducción → Producción (`production/gate-checks/gate-check-2026-12-11.md`, bloqueadores 1 y 2).
> **Naturaleza:** documento de consolidación, no de diseño nuevo. Ninguna decisión nueva se introduce aquí; toda afirmación sustantiva cita un ADR o código real (ruta).
> **Artefacto compañero:** [control-manifest.md](./control-manifest.md) — hoja plana de reglas accionables extraída de estas mismas fuentes.
> **Fecha de consolidación:** 2026-12-12 · **Rama verificada:** `fix/3games` (HEAD `cbf21a0a0` al consolidar).

## 1. Propósito, alcance y jerarquía de fuentes

Este documento responde al bloqueador «no existe blueprint integrador» del gate-check (`production/gate-checks/gate-check-2026-12-11.md:36,80`): sitúa cada ADR, cada paquete y cada subsistema en un mapa único, con trazabilidad explícita y con las contradicciones ADR↔código registradas en la §10 en lugar de resueltas en silencio.

**Fuentes y precedencia declarada en el propio repositorio:**

1. `AGENTS.md` (raíz) y `docs/agents/OPERATING_CONTRACT.md` son la única fuente de verdad de instrucciones para agentes; los archivos específicos de herramienta son punteros ([`AGENTS.md:12`](../../AGENTS.md), [`docs/agents/OPERATING_CONTRACT.md:122`](../agents/OPERATING_CONTRACT.md)).
2. Los ADR de `docs/architecture/` (ADR-001…ADR-013) registran decisiones; solo los **Accepted** son decisiones vigentes. Los **Proposed / pendientes de firma** (ADR-011, ADR-012, ADR-013) se describen como tales y no se presentan como obligación en vigor.
3. El código real manda como evidencia: cuando un ADR contradice el código, la discrepancia se registra en la §10 citando ambas evidencias.
4. Documentos de apoyo: `docs/ecs-baseline.md` (métricas ECS), `docs/PROJECT_IDENTITY_AND_NAMING.md` (identidad/nombres).

**Fuera de alcance:** decisiones de diseño de juegos, presupuestos de rendimiento por juego (salvo el del Vertical Shmup recogido en ADR-011, aún Proposed), y cualquier refactor. Esos temas viven en sus GDD/ADR correspondientes.

## 2. Inventario de fuentes (verificado en disco, 2026-12-12)

### 2.1 ADR en `docs/architecture/` — serie que cuenta el gate-check

El gate-check afirma «13 ADRs (ADR-001 a ADR-013)» (`gate-check-2026-12-11.md:37`). **Confirmado en disco para esta serie**, con esta salvedad de estado que el gate-check no distingue:

| ADR | Título declarado | Estado declarado en el archivo |
|---|---|---|
| [ADR-001](./ADR-001-ecs-determinism.md) | ECS Architecture & Determinism | Accepted (2026-12-03) |
| [ADR-002](./ADR-002-dual-renderer.md) | Dual Renderer Architecture (Canvas + Skia) | Accepted |
| [ADR-003](./ADR-003-rollback-netcode.md) | Rollback Netcode with Colyseus | Accepted |
| [ADR-004](./ADR-004-fixed-timestep.md) | Fixed Timestep Game Loop | Accepted |
| [ADR-005](./ADR-005-procedural-sound.md) | Procedural Sound Generation (DSP) | Accepted |
| [ADR-006](./ADR-006-sprite-pipeline.md) | Sprite Pipeline (Aseprite → TypeScript Manifest) | Accepted |
| [ADR-007](./ADR-007-module-boundaries.md) | Module Boundaries & Linting | Accepted |
| [ADR-008](./ADR-008-type-safety-ratchet.md) | Type Safety Ratchet | Accepted |
| [ADR-009](./ADR-009-duplication-ratchet.md) | Code Duplication Ratchet (jscpd) | Accepted |
| [ADR-010](./ADR-010-input-contract.md) | Unified Input Contract (Touch + Keyboard + Gamepad) | Accepted |
| [ADR-011](./ADR-011-shmup-bullet-budget.md) | Vertical Shmup Bullet Budget (512 + 128, Deterministic Rejection) | **Proposed** — pendiente de aprobación de technical-director |
| [ADR-012](./ADR-012-shmup-replay-ghost.md) | Vertical Shmup Replay and Local Ghost Format | **Direction approved** (2026-12-04); firma formal del technical-director pendiente |
| [ADR-013](./ADR-013-seeded-random-xoshiro128.md) | Seeded Random: Xoshiro128** | **Pendiente de firma** (tabla de firmas vacía) |

Solo 10 de 13 están Accepted en su propio texto. ADR-013 además está **implementado en código** pese a la firma pendiente (ver D-02 en §10).

### 2.2 ADR en `docs/specs/` — segunda serie con numeración colisionante (no contada por el gate-check)

Existen **7 archivos `adr-*.md` adicionales** en `docs/specs/` que **reutilizan los números 001–005 con títulos y estados distintos** a la serie de §2.1. Ninguna cita «ADR-002» es inequívoca sin ruta completa:

| Archivo | Título declarado | Estado declarado |
|---|---|---|
| [adr-001-game-feel-architecture.md](../specs/adr-001-game-feel-architecture.md) | Game Feel Architecture & Shared Presentation Contracts | Approved (2026-10-27) |
| [adr-002-presentation-architecture.md](../specs/adr-002-presentation-architecture.md) | Arquitectura de presentación sustituible | Aceptado para la primera implementación; migración en curso (2026-10-29) |
| [adr-002-rollback-safe-gameplay-freeze.md](../specs/adr-002-rollback-safe-gameplay-freeze.md) | Rollback-safe gameplay freeze and Juice hit-stop | Runtime implementation in follow-up branch; CI validation pending (2026-11-05) |
| [adr-003-physics-contact-material-model.md](../specs/adr-003-physics-contact-material-model.md) | Physics contact and surface material model | Accepted for Locomotion v1 B3 |
| [adr-003-presentation-gateway.md](../specs/adr-003-presentation-gateway.md) | PresentationGateway como guardia de admisión | **Propuesto**; identidad de ocurrencia bloqueada hasta validar la extensión de EventBus |
| [adr-004-locomotion-slopes-and-slide-posture.md](../specs/adr-004-locomotion-slopes-and-slide-posture.md) | Tile slope geometry and platformer slide posture | Implemented baseline; pending CI verification |
| [adr-005-moving-platform-support-velocity.md](../specs/adr-005-moving-platform-support-velocity.md) | Moving-platform support velocity and passenger momentum | Implemented baseline; pending CI verification |

**Consecuencia para este gate:** la frase del gate-check «13 ADRs» es exacta solo para `docs/architecture/`; el corpus ADR real asciende a 20 archivos en dos series con colisión de numeración (D-01, §10). Este blueprint cita siempre la **ruta completa** al referirse a la segunda serie.

### 2.3 Otros documentos fuente y estructura real

- [`AGENTS.md`](../../AGENTS.md) — identidad, paquetes, determinismo, input táctil sin `setState` (§6), seguridad (§5).
- [`docs/agents/OPERATING_CONTRACT.md`](../agents/OPERATING_CONTRACT.md) — contrato operativo: verificación de contratos canónicos (§1), causas raíz (§2), fronteras (§3), cambios de contrato compartido (§4), ownership CI (§5), patrones de regresión (§7).
- [`docs/ecs-baseline.md`](../ecs-baseline.md) — métricas MapStorage vs SparseSetStorage y decisión NO-GO para IDs numéricos internos de componentes a la escala actual.
- [`docs/PROJECT_IDENTITY_AND_NAMING.md`](../PROJECT_IDENTITY_AND_NAMING.md) — ArcadeKernel / `ArcadeKernel` / `ArcadeGames` / `asteroides` legacy, reglas de nombres de paquetes, juegos y scripts.
- Paquetes reales en disco: `packages/{core, gameplay-kit, network, network-colyseus, renderer-canvas, renderer-skia, react-native, arcade-sound-kit}` (8), servidor en `server/`, juegos en `src/games/` (16 directorios + `shared/`).
- `docs/architecture/` contiene además documentos no-ADR (`GAME_FEEL_ARCHITECTURE.md`, `ANIMATION_COMPOSITION.md`, `SHARED_PROCEDURAL_MOTION.md`, `locomotion-*.md`, `duplication-consolidation-ledger.md`). No forman parte de la serie ADR-001…013 y no se consolidan aquí como decisiones.

## 3. Vista del monorepo

Monorepo `pnpm`/Turborepo: app Expo/React Native raíz (workspace privado `asteroides`, identificador legacy — no renombrar; [`AGENTS.md:20`](../../AGENTS.md), `docs/PROJECT_IDENTITY_AND_NAMING.md:13-20`), servidor Colyseus headless en `server/` y 8 paquetes en `packages/` ([`AGENTS.md:24`](../../AGENTS.md); ADR-007).

| Paquete / workspace | Nombre npm (verificado en su `package.json`) | Responsabilidad | Dependencias declaradas en manifest |
|---|---|---|---|
| `packages/core` | `@arcadekernel/core` | ECS (`World`, `Schedule`), loop de timestep fijo, física, snapshots/rollback, sistemas compartidos (TTL, Juice, Particles), contratos de audio (`IAudioPlayer`), assets | Ninguna (`dependencies: {}`) |
| `packages/gameplay-kit` | `@arcadekernel/gameplay-kit` | Sistemas reutilizables: combate/daño, loot, power-ups, oleadas (`SpawnDirectorSystem`), blueprints de enemigos, mutadores, IA | `@arcadekernel/core` |
| `packages/network` | `@arcadekernel/network` | Predicción (`RemoteInputPredictor`, `PredictionBuffer`), interpolación remota, `InputRingBuffer`, `InputSerializer` | **Ninguna declarada** — ver D-08 (§10) |
| `packages/network-colyseus` | `@arcadekernel/network-colyseus` | Adaptador de transporte Colyseus cliente | `@arcadekernel/core`, `@colyseus/sdk` |
| `packages/renderer-canvas` | `@arcadekernel/renderer-canvas` | Backend web `CanvasRenderingContext2D` | `@arcadekernel/core` |
| `packages/renderer-skia` | `@arcadekernel/renderer-skia` | Backend nativo `@shopify/react-native-skia` | `@arcadekernel/core`, `@shopify/react-native-skia` |
| `packages/react-native` | `@arcadekernel/react-native` | Hooks/providers React ↔ `World` ECS, audio Expo | `@arcadekernel/core`, `@arcadekernel/network-colyseus` |
| `packages/arcade-sound-kit` | `@arcadekernel/arcade-sound-kit` | DSP procedural determinista (recetas → WAV/PCM), CLI `ask-generate` | `wavefile` |
| Raíz (`asteroides`) | — (privado) | App Expo que ensambla todos los paquetes | — |
| `server/` | `asteroides-server` | Simulación autoritativa Colyseus headless | `@arcadekernel/core`, `@arcadekernel/network`, `@colyseus/*` — **sin** `gameplay-kit` (D-07) |

Grafo de dependencia permitido y su enforcement: ADR-007 (linters de frontera por paquete: `check:core-boundaries`, `check:gameplay-kit-boundaries`, `check:network-boundaries`, `check:input-contract`, verificados como scripts en el `package.json` raíz). `core` no importa React Native, Expo, Colyseus ni Skia ([`AGENTS.md:28`](../../AGENTS.md), ADR-007). El servidor no importa UI/React ([`AGENTS.md:181`](../../AGENTS.md), ADR-003) y existe guarda ejecutable: `server/src/__tests__/ServerHeadlessBoundary.test.ts` (citado en `docs/agents/OPERATING_CONTRACT.md:110`).

**Juegos en `src/games/`** (ID = directorio, estable como API; `docs/PROJECT_IDENTITY_AND_NAMING.md:35-39`): `arkanoid`, `asteroids`, `centipede`, `echorunner`, `flappybird`, `frogger`, `galaxian`, `geometrywars`, `hitandrun`, `outrun`, `platformer`, `pong`, `racing`, `space-invaders`, `tower-defense`, `vertical-shmup`, más `shared/` (infraestructura compartida, no un juego).

## 4. Core ECS y determinismo

Decisión matriz: **ADR-001 Accepted** + **ADR-004 Accepted** (timestep) + **ADR-013 pendiente de firma pero implementado** (PRNG). Este blueprint describe el código real y registra el desfase en D-02/D-03.

### 4.1 ECS y composición

- `World` es el contenedor autoritativo de entidades, storages de componentes, recursos y sistemas; componentes = datos planos serializables; sistemas = lógica sin estado mutable de gameplay en campos de instancia (ADR-001; [`AGENTS.md:121,158-159`](../../AGENTS.md)). Mutar estado de gameplay en campos del sistema rompe rewind de snapshots y rollback (ADR-001 Consecuencias negativas).
- Los juegos se componen registrando sistemas, no heredando árboles de clases: cada juego extiende `BaseGame` **una vez** y registra sistemas en `onRegisterSystems()` (`packages/core/src/runtime/BaseGame.ts:508,899`; `AGENTS.md:110-135`). Clases intermedias por género (p. ej. `PlatformerArcadeGame`) solo comparten setup ([`AGENTS.md:139`](../../AGENTS.md)).
- Orden de ejecución por fases `SystemPhase` — en código es un objeto `as const`, no un enum TS: `{ Input, Simulation, Transform, Collision, GameRules, Presentation }` (`packages/core/src/ecs/System.ts:16-27`). Registro vía `world.addSystem(instance, { phase, priority, group })` ([`AGENTS.md:123`](../../AGENTS.md)).
- Mutaciones estructurales (crear/destruir entidades) diferidas con `WorldCommandBuffer` (`packages/core/src/ecs/WorldCommandBuffer.ts`; ADR-001 vía `World`). Guards AST de determinismo/mutación estructural: ECS Sentinel según la tabla de ownership en `docs/agents/OPERATING_CONTRACT.md:68-69`.

### 4.2 Timestep fijo

Simulación en pasos exactos de `1/60` s con acumulador e interpolación visual por `alpha` para render (ADR-004). Evidencia: `packages/core/src/loop/GameLoop.ts:121` (`this.step = config.step ?? 1 / 60`), acumulador y `alpha` en `:274-288`. `FrameScheduler` integra con el frame de plataforma; en servidor headless el paso es fijo de 60 Hz (ADR-004). `GameplayFreeze` pausa pasos de simulación sin afectar el acumulador (ADR-004); su propiedad de snapshot/rollback se detalla en la serie specs [adr-002-rollback-safe-gameplay-freeze.md](../specs/adr-002-rollback-safe-gameplay-freeze.md).

### 4.3 Aleatoriedad aislada — el punto con más deriva documental

La arquitectura vigente en **código** es: `world.gameplayRandom` y `world.renderRandom` son instancias de `SeededRandom` (**Xoshiro128\*\***), no PCG:

- `packages/core/src/ecs/World.ts:186` (`renderRandom = new SeededRandom()`), `:221,244` (`_gameplayRandom` + getter tipado `SeededRandom`).
- `packages/core/src/random/SeededRandom.ts:2,26` — Xoshiro128** traducido de `xoshiro128starstar.c`.
- Todo factor de gameplay (spawns, daño, drops) va por `gameplayRandom`; solo lo visual (partículas, shake) por `renderRandom` ([`AGENTS.md:53`](../../AGENTS.md); ADR-001 §3 — que nombra el mecanismo incorrectamente como PCG, D-03). Nunca `Math.random()` en gameplay (ADR-001).

Coexiste un segundo generador que **no** es el de `World`:

- `RandomService` (LCG) en `packages/core/src/utils/RandomService.ts:5,15`, con semilla por defecto `Math.random()` (`:19`). Lo usan, entre otros, `SegmentGenerator` creando su propio `new RandomService(seed)` (`packages/core/src/systems/SegmentGenerator.ts:3,108`) y `GridPathfinding` como dependencia inyectable opcional (`packages/core/src/ai/GridPathfinding.ts:1,34-35`). El gate-check ya lo señala como deriva (`gate-check-2026-12-11.md:88`): no pasa por `world.gameplayRandom`. Se registra como D-04, sin decidir aquí su migración: esa decisión es ADR-013, aún sin firma formal.

ADR-013 (pendiente de firma) decide Xoshiro128** sobre Xoshiro256** (u32 nativo sin `BigInt`), seeding con splitmix32, rechazo de estado nulo, y `fork()` con `jump()` de 2⁶⁴ pasos ([ADR-013](./ADR-013-seeded-random-xoshiro128.md)). El código ya aplica su contrato de serialización: snapshots con `rngVersion: 1` (`packages/core/src/snapshots/SnapshotMetadataBuilder.ts:79`) y rechazo explícito de snapshots legacy LCG sin `rngVersion` (`packages/core/src/snapshots/SnapshotInternalAccess.ts:53-57`).

### 4.4 Snapshots, hash y rollback

- Dos formatos: AoS (objetos) y SoA (arrays tipados, optimizado para red) — [`AGENTS.md:98`](../../AGENTS.md), ADR-003. Raíz en `packages/core/src/snapshots/` (`WorldSnapshot.ts`, `SnapshotSerializer*.ts`, `SnapshotHash.ts`).
- Hash de verificación FNV-1a en `hashSoA` (`packages/core/src/snapshots/SnapshotHash.ts:50-60`, `:111` para AoS). El código declara hash de **32 bits** (`:53`); ADR-003 dice «FNV-1a 64-bit» (D-05).
- Solo los **recursos registrados** entran en snapshots: `world.registerSnapshotResource(name)` (`packages/core/src/ecs/World.ts:883`); `GameplayFreeze` y `TimeScale` se registran por defecto (`:163-164,491-492`). Objetos-servicio no registrados, cachés de renderer y estado de presentación quedan fuera (serie specs adr-002-rollback-safe-gameplay-freeze). El estado completo del PRNG entra en el hash (Xoshiro, no solo semilla): `packages/core/src/snapshots/SnapshotHash.ts:13`, `WorldSnapshot.ts:46-48`.
- Métricas y garantías de round-trip AoS/SoA y paridad de hash entre storages: `docs/ecs-baseline.md` (`GoldenDeterminism.test.ts`, `SnapshotRoundTrip.test.ts`).

## 5. Rendering dual Canvas/Skia y paridad

Decisión: **ADR-002 Accepted** (abstracción de renderer, dos backends, lógica de juego 100 % compartida) + serie specs [adr-002-presentation-architecture.md](../specs/adr-002-presentation-architecture.md) (separación simulación/tema/backend; migración en curso) y [adr-001-game-feel-architecture.md](../specs/adr-001-game-feel-architecture.md).

Estado real, distinto de la ruta que cita ADR-002 (D-06):

- No existe `packages/core/src/renderer/IRenderer.ts` ni `beginFrame/drawShape/drawSprite` con esa firma. El contrato real es `interface Renderer` en `packages/core/src/rendering/Renderer.ts:17`: `render(world, ctx, interpolation?)` + `registerShape`/`register*Effect`, con `ShapeDrawer.draw(context, world, entity)`.
- Backends: `CanvasRenderer implements Renderer<…, CanvasRenderingContext2D>` (`packages/renderer-canvas/src/CanvasRenderer.ts`, con `CanvasShapeDrawers`/`CanvasSpriteDrawer`) y `SkiaRenderer` (`packages/renderer-skia/src/`, con `SkiaShapeDrawers`/`SkiaSpriteDrawer`), tal como declara ADR-002 §2-3.
- La paridad no es solo declarado: el contrato operativo exige mantener ambos backends cargables por separado y verificar contratos compartidos en los dos (OPERATING_CONTRACT §3, `docs/agents/OPERATING_CONTRACT.md:32`). Patrones de regresión documentados con guarda ejecutable: drawers en coordenadas **locales** (los backends pre-trasladan; doble traslación = actor invisible, Hit & Run), geometría anclada al mundo solo vía `registerWorldEffect`, drawer siempre objeto con `.draw` leído del componente `Render`, y placeholders magenta tras 30 frames de fallo de sprite (`docs/agents/OPERATING_CONTRACT.md:103-109`).

## 6. Networking: predicción/rollback y servidor autoritativo

Decisión: **ADR-003 Accepted** (predicción cliente + reconciliación servidor vía Colyseus).

- **Cliente** (`@arcadekernel/network` + `@arcadekernel/network-colyseus`, ADR-003): input local → `CompactInputFrame`; predicción inmediata sobre el mismo `World`; al llegar la actualización del servidor, rewind + re-simulación con `InputRingBuffer`/`PredictionBuffer`; verificación por hash; `RemoteInputPredictor` para remotos. Archivos reales: `packages/network/src/{InputRingBuffer,PredictionBuffer,InputSerializer,RemoteInputPredictor,InterpolationSystem}.ts`. El adaptador Colyseus real es `ColyseusTransport` (`packages/network-colyseus/src/ColyseusTransport.ts:6`), no `ColyseusClient.ts`/`ColyseusRoom.ts` como cita ADR-003 (D-06). Capacidad por defecto del anillo: **256** frames (`packages/network/src/InputRingBuffer.ts:29`), no los 120 que afirma ADR-003.
- **Servidor** (`server/`, ADR-003): una `World` por sala, timestep fijo, recibe `CompactInputFrame` (el cliente nunca envía posiciones autoritativas, [`AGENTS.md:180`](../../AGENTS.md)), broadcast de snapshot SoA. No hay `server/src/rooms/GameRoom.ts`: la base real es `BaseRoom` (`server/src/BaseRoom.ts:59`) con salas por juego (`AsteroidsRoom`, `FlappyBirdRoom`, `PongRoom`, `GeometryWarsRoom`, `SpaceInvadersRoom` en `server/src/`), más capa de replicación propia ausente de ADR-003 (`server/src/replication/`: legacy/interest/delta/budget/binary). Se registra el hecho; su decisión ADR es pendiente (§11).
- **Aislamiento:** el servidor importa solo `@arcadekernel/core` y `@arcadekernel/network` en su manifest (`server/package.json`) y no debe importar UI/React/presentation — incluye no importar temas ni `SpriteRegistry` en carga de módulo de juegos headless, con guarda `ServerHeadlessBoundary.test.ts` (OPERATING_CONTRACT §7, `:110`).

## 7. Input: contrato canónico + touch sin `setState`

Decisión: **ADR-010 Accepted** (tres capas). La realidad del contrato canónico está precisada por OPERATING_CONTRACT §1 y difiere del ejemplo simplificado de ADR-010 (D-09):

- **Capa 1 — fuentes crudas:** touch (`react-native-gesture-handler` + reanimated) → `TouchInputState` mutable; teclado y gamepad en paralelo. Principio clave (ADR-010, `AGENTS.md:203-208`): los controles táctiles **nunca llaman `setState`** de React — escritura directa sobre la instancia compartida `TouchInputState` (`packages/core/src/input/TouchInputState.ts:32`, `setMoveAxis:61`, `setButton:71`), registrada como recurso ECS `world.setResource("TouchInputState", …)` y muestreada por cada `*InputSystem` de juego junto a teclado/gamepad.
- **Capa 2 — frame normalizado:** el contrato canónico real es `CanonicalInputState.actions: readonly CanonicalActionName[]` **ordenado, no un `Set`** (`packages/core/src/input/CanonicalInput.ts:86`; ejemplo canónico en `docs/agents/OPERATING_CONTRACT.md:14`). Un error `actions.some is not a function` indica un productor que viola el contrato, no que haya que migrar a `Set`. Para red viaja `CompactInputFrame { t, b, a? }` (tick, bitmask de botones, ejes opcionales) en `packages/core/src/input/InputFrame.ts` — no la interfaz extendida que dibuja ADR-010 §Layer 2.
- **Capa 3 — sistemas de juego** consumen el frame resuelto en fase `Simulation`/`Input` sin ramificar por plataforma (ADR-010). Componentes en `src/components/controls/` (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`, `TouchTapZone`, `useGestureHandlerRootViewCheck`), junto a `ActionButton`/`VirtualJoystick` no citados por ADR-010.
- Enforcement: `scripts/check-input-contract.ts` vía `pnpm run check:input-contract` (ADR-007/ADR-010).

## 8. Audio y sprites

- **Audio — ADR-005 Accepted:** DSP procedural puro, cero deps de runtime (sin Web Audio/Tone.js), recetas declarativas → PCM/WAV determinista, salida build-time con CLI `ask-generate`, reproducción vía contrato `IAudioPlayer`. Evidencia real: contrato en `packages/core/src/audio/IAudioPlayer.ts`; adaptador Expo en `packages/react-native/src/audio/ExpoAudioPlayer.ts`; kit en `packages/arcade-sound-kit/src/` (`cli.ts`, `core/`, `effects/`, `music/`). Las rutas `src/generator/`, `src/recipes/`, `src/cli/ask-generate.ts` que cita ADR-005 no existen, y su RNG es un xorshift propio (`packages/arcade-sound-kit/src/core/random.ts`), no PCG ni el mismo PRNG de gameplay (D-06). El manifiesto del kit declara `wavefile` como única dependencia.
- **Sprites — ADR-006 Accepted:** pipeline Aseprite → manifiesto TypeScript tipado → validación CI (`pnpm run sprites:validate`), fuente única para ambos renderers. Evidencia real: `scripts/sprites/SpritePipeline.ts`, `scripts/sprites/parsers/AsepriteJsonParser.ts`, validador en `src/games/shared/sprites/SpriteManifestValidator.ts`, artefactos generados `*.generated.ts` bajo `src/games/shared/sprites/generated/`. Las rutas `AtlasPacker.ts`/`ManifestGenerator.ts` de ADR-006 no existen con ese nombre (D-06).

## 9. Testing, CI y ratchets (ownership)

- **Fronteras (ADR-007):** checkers por paquete incluidos en `check:agent-guardrails` (core-boundaries, gameplay-kit-boundaries, network-boundaries, input-contract, gameplayfreeze-ownership, ratchet, duplication, color-literals, game-patterns, story:lint) — composición verificada en el `package.json` raíz.
- **Ratchet de tipos (ADR-008 Accepted):** solo endurece; baseline real `scripts/typecast-baseline.json` (leído en `scripts/typecast-ratchet.ts:17`), no `etc/typecast-baseline.json` como afirma ADR-008 (D-10). Comandos: `check:ratchet` / `ratchet:update`.
- **Ratchet de duplicación (ADR-009 Accepted):** jscpd; baseline real `scripts/duplication-baseline.json` (`scripts/duplication-ratchet.ts:14`), no `etc/…` (D-10). `.jscpd.json` real: `threshold: 1.0`, excluye `**/generated/**` y `**/*.generated.ts` (config validada por `scripts/docs-check-metrics.mjs`, OPERATING_CONTRACT §7 `:111`).
- **Ownership CI/PR vs Sentinel (OPERATING_CONTRACT §5, tabla `:61-73`):** sprites y tests de juegos los posee CI en PR (`sprites:ci` sin Jest, `test:games:ci`); tests/builds de paquetes workspace los posee CI vía turbo; ECS Sentinel posee las reglas AST de determinismo/mutación estructural en todo PR y repite la suite Core solo en runs programados/manuales. `pnpm run ci` = build core + gameplay-kit + guardrails + `docs:check` + typecheck app + smoke benchmarks (`package.json` raíz).
- **Definición de hecho (OPERATING_CONTRACT §6):** causa raíz + contrato afectado descritos, test de regresión/guarda ejecutable, consumidores y ambos renderers verificados, checks realmente ejecutados con resultado reportado, ledgers actualizados. Ningún check no ejecutado puede declararse en verde (`AGENTS.md:9-10`).

## 10. Discrepancias conocidas ADR ↔ código

Cada ítem contrapone la afirmación ADR con la evidencia en disco. **Ningún bando se elige en silencio**: resolverlas exige enmienda del ADR o del código con su guardián, fuera del alcance de esta consolidación.

| ID | ADR afirma | Código/evidencia real |
|---|---|---|
| D-01 | El gate cuenta «13 ADRs ADR-001…013» (`gate-check:37`); ADR-007 presupone una serie única | Dos series coexisten: 13 en `docs/architecture/` + 7 en `docs/specs/` reutilizando números 001–005 (`adr-002` y `adr-003` duplicados con temas distintos, §2.2). Toda cita sin ruta es ambigua |
| D-02 | ADR-013: estado «Pendiente de firma», tabla de firmas vacía ([ADR-013](./ADR-013-seeded-random-xoshiro128.md)) | Xoshiro128** ya es el PRNG de `World` (`World.ts:186,221,244`; `SeededRandom.ts:26`) y `rngVersion: 1` se exige al restaurar (`SnapshotInternalAccess.ts:53-57`). Implementación sin firma formal |
| D-03 | ADR-001 §3: `gameplayRandom`/`renderRandom` son «seeded PCG» | Son Xoshiro128** (`SeededRandom.ts:2`). PCG no aparece como PRNG de `World` en `packages/core/src/` |
| D-04 | ADR-001/ADR-013: aleatoriedad de gameplay aislada en `world.gameplayRandom`; `RandomService` LCG a sustituir | `RandomService` (LCG, semilla por defecto `Math.random()`, `RandomService.ts:5,15,19`) sigue vivo y lo instancian `SegmentGenerator.ts:108` (propio, fuera de `World`) y `GridPathfinding.ts:35` (inyectable). Coincide con el bloqueador 9 del gate-check |
| D-05 | ADR-003: `SnapshotHash` = FNV-1a **64-bit** | `SnapshotHash.ts:53,60` declara FNV-1a de **32 bits** sobre `Float64Array`/`Int32Array` |
| D-06 | Rutas/firmas: `core/src/renderer/IRenderer.ts` con `beginFrame/drawShape` (ADR-002); `ColyseusClient.ts`/`ColyseusRoom.ts` y `server/src/rooms/GameRoom.ts` (ADR-003); `arcade-sound-kit/src/{generator,recipes,cli/ask-generate}` (ADR-005); `scripts/sprites/{AtlasPacker,ManifestGenerator}` (ADR-006); `InputRingBuffer` de 120 ticks (ADR-003) | Contrato real `Renderer` en `packages/core/src/rendering/Renderer.ts:17`; `ColyseusTransport.ts`; `BaseRoom.ts` + salas por juego; `src/cli.ts` + `src/core/`; `SpritePipeline.ts`; anillo por defecto 256 (`InputRingBuffer.ts:29`). Los conceptos existen; las rutas/firmas literales del ADR no |
| D-07 | ADR-007 y `AGENTS.md:37`: server consume `core, network, gameplay-kit` | `server/package.json` declara solo `core` + `network`; cero imports de `gameplay-kit` en `server/src/` (verificado por grep). O sobra la afirmación o falta la dependencia |
| D-08 | `AGENTS.md:30`: `@arcadekernel/network` «depends exclusively on `@arcadekernel/core`» | `packages/network/package.json` declara `dependencies: {}` pese a importar tipos de core (`packages/network/src/NetTypes.ts:21` re-exporta desde `@arcadekernel/core`). Dependencia de código sin declarar en manifest — pendiente de verificación de build (tsup/paths) |
| D-09 | ADR-010 dibuja `InputFrame` con `taps/flings/laneShifts` como contrato normalizado único | El contrato canónico real es `CanonicalInputState.actions: readonly …[]` (`CanonicalInput.ts:86`, OPERATING_CONTRACT §1) y `CompactInputFrame {t,b,a?}` (`InputFrame.ts`); los `taps` viven en `TouchInputState`. ADR-010 es una simplificación que no debe tomarse como firma |
| D-10 | ADR-008/ADR-009: baselines en `etc/typecast-baseline.json` / `etc/duplication-baseline.json`; jscpd `threshold: 0` | Baselines reales en `scripts/*.json` (`typecast-ratchet.ts:17`, `duplication-ratchet.ts:14`); `.jscpd.json` real con `threshold: 1.0` y exclusiones de generados. `etc/` solo contiene `asteroides.api.md` y `tsdoc-metadata.json` |
| D-11 | Serie specs: adr-002-presentation «migración en curso», adr-002-freeze «CI validation pending», adr-004/005 locomotion «pending CI verification», adr-003-gateway «Propuesto» con EventBus bloqueante (§2.2) | Estados de las cuatro piezas técnicas de presentación/locomoción/freeze dependen de verificación CI o de una extensión de EventBus aún no validada, según sus propios encabezados. No deben citarse como cerradas sin re-verificar |

## 11. Navegación por ADR: qué decisión vive dónde

| Tema | Decisión vigente (Accepted) | Proposed / pendiente | Código ancla |
|---|---|---|---|
| ECS + determinismo | ADR-001 | ADR-013 (Xoshiro, implementado sin firma, D-02) | `packages/core/src/ecs/World.ts`, `src/random/SeededRandom.ts` |
| Timestep fijo | ADR-004 | — | `packages/core/src/loop/GameLoop.ts` |
| Renderer dual + paridad | ADR-002; specs adr-002-presentation (migración en curso); specs adr-001-game-feel | specs adr-003-presentation-gateway (Propuesto) | `packages/core/src/rendering/Renderer.ts`, `packages/renderer-*/src/` |
| Rollback + Colyseus | ADR-003; specs adr-002-rollback-safe-gameplay-freeze | — | `packages/network/src/`, `packages/network-colyseus/src/ColyseusTransport.ts`, `server/src/BaseRoom.ts` |
| Input unificado | ADR-010 (con la precisión D-09) | — | `packages/core/src/input/{CanonicalInput,TouchInputState,InputFrame}.ts`, `src/components/controls/` |
| Audio procedural | ADR-005 | — | `packages/arcade-sound-kit/src/`, `packages/core/src/audio/IAudioPlayer.ts` |
| Sprites | ADR-006 | — | `scripts/sprites/`, `src/games/shared/sprites/` |
| Fronteras/lint | ADR-007 + OPERATING_CONTRACT §3/§5 | — | `scripts/check-*-boundaries*`, `check:agent-guardrails` |
| Ratchets tipos/duplicación | ADR-008, ADR-009 | — | `scripts/typecast-ratchet.ts`, `scripts/duplication-ratchet.ts`, `.jscpd.json` |
| Presupuesto balas shmup 512+128 | — | **ADR-011 Proposed** (sin implementar: no existe `ShmupBulletBudget` ni `tryAcquireBullet` en `src/games/vertical-shmup/`; `EntityPool.ts` extiende `ProjectilePool`) | `src/games/vertical-shmup/EntityPool.ts` |
| Replay/ghost shmup | — | **ADR-012 dirección aprobada, firma pendiente** (sin implementar: no existen `ShmupReplayV1`/`ShmupGhostV1`/`ShmupReplayRecorder`) | `packages/core/src/replay/` (base `DeterministicReplay` citada por ADR-012) |
| Contactos/slopings locomoción | specs adr-003-physics-contact, adr-004, adr-005 (baseline implementada, CI pendiente, D-11) | — | sistemas de locomoción en `packages/core/src/` según cada ADR de specs |

## 12. Pendientes y no verificable en esta consolidación

- **Firmas formales:** ADR-011 (Proposed), ADR-012 (dirección aprobada) y ADR-013 (implementado) carecen de aprobación firmada del technical-director en sus propios archivos. Hasta entonces este blueprint los trata como decisión no vigente o parcialmente aplicada, según corresponda (§10, D-02).
- **Verificación CI de la serie specs:** los estados «pending CI verification» (D-11) no se han re-ejecutado en esta consolidación suelta; no se afirma su cierre.
- **Dependencia de red (D-08)** y **alcance real del servidor respecto a gameplay-kit (D-07)**: requieren comprobar build/resolución de paquetes antes de enmendar manifest o ADR.
- **Colisión de numeración (D-01):** renumerar o fusionar series exigiría actualizar enlaces en todo el repo; se propone como trabajo posterior con migración explícita, no como edición silenciosa.
- **Presupuestos de rendimiento:** solo el Vertical Shmup fija presupuesto (512+128, ADR-011 Proposed). El resto de juegos no tiene presupuesto documentado en ADR — el gate-check lo lista como preocupación del Technical Director (`gate-check:19`).
- **Replicación del servidor** (`server/src/replication/`): existe en código sin ADR propio; su contrato normativo es pendiente de documentar o de cubrir remitendo a ADR-003 con enmienda.

---

*Consolidación generada para el gate Preproducción → Producción. Si un ADR y el código discrepan, manda la §10: no se ha elegido bando.*
