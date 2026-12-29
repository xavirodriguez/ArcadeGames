# Hoja de Ruta Unificada: `@arcadekernel` v0.2.0

Esta hoja de ruta consolida los hallazgos verificados de las dos auditorías de **FRACTURE** contra el código real del monorepo, reconciliándolos con [AGENTS.md](../../AGENTS.md), el [OPERATING_CONTRACT.md](../agents/OPERATING_CONTRACT.md) y las decisiones arquitectónicas vigentes ([ADR-011](../specs/adr-011-public-barrel-and-internal-subpath.md), [ADR-012](./ADR-012-shmup-replay-ghost.md), [ADR-024](./ADR-024-gameplay-kit-pure-helpers.md) y [ADR-025](./ADR-025-architecture-governance.md)).

> **Tesis arquitectónica de v0.2.0:** `@arcadekernel` mantiene su núcleo **ECS-first**, pero elimina el acoplamiento accidental de sus utilidades transversales. Las matemáticas, geometría, física vehicular, estelas, replays, hashes y almacenamiento se exponen como **núcleos puros o contratos estructurales** envueltos por sistemas ECS delgados, sin exigir shims en Hermes/Expo ni conversiones `as unknown as`.

## 1. Principios Rectores y Reglas de Gobernanza

1. **Núcleos puros + envoltorios ECS (patrón ADR-024):** Cuando una capacidad no requiere mutar `World` (geometría, paso vehicular, ring buffer de estelas, Voronoi, fusión twin-stick), se implementa como función pura libre de efectos laterales y el `System` ECS delega en ella.
2. **Tipado estructural, nunca `any`:** Las funciones transversales que solo leen recursos o el `Schedule` de `World` aceptarán contratos estructurales mínimos (`WorldResourceView`, `WorldScheduleView`) en lugar de `World<any>`, respetando el ratchet de tipos (`check:ratchet`).
3. **Cero micro-paquetes innecesarios (ADR-024 / ADR-025):** La geometría, Voronoi y mutadores viven en `@arcadekernel/gameplay-kit`; los contratos agnósticos de plataforma en `@arcadekernel/core`; y las implementaciones Expo/RN en `@arcadekernel/react-native`.
4. **Exports nominales y fronteras verificadas en CI (ADR-011):** Prohibido introducir `export *` de módulos mixtos. Todo cambio en `@arcadekernel/core/simulation` o `@arcadekernel/arcade-sound-kit/core` debe ir acompañado de su test de frontera.
5. **Validación estructural sin imponer Zod en runtime (ADR-007):** La persistencia y los replays usan el contrato estructural `{ parse(input: unknown): T }`, compatible con Zod pero sin arrastrarlo a bundles que no lo necesiten.

## 2. Fases

| Fase | Objetivo principal | Estado |
| --- | --- | --- |
| **P0** | Eliminar `wavefile` en `sound-kit/core`, aislar `msgpackr` en `core/multiplayer`, añadir `core/platform`, ampliar `core/simulation`, `EventBus.onListenerError` + `BaseGame`, `HitStopOutcome` + `HitStopRegistrableWorldView`, abrir `GameId`/`VFXVisualProfileId`/`GameKey`, bugfix `InMemoryStorageAdapter` e higiene documental | Completado |
| **P1** | Generalizar `Simulation<TSnapshot, TFrame>`, input multi-eje (`a`/`a2`/`d`), hasher canónico 64-bit, codec UTF-8/Base64URL, `ReplayEnvelopeV2`, `GhostRecorder`, `GameLoop` (`rawDt`, canal HUD, `attachRenderer`/`detachRenderer`, aislamiento por etapa) y `DeterministicSimulationBase` (3 relojes + RNG aislado) | Completado |
| **P2** | `twinStickFusion.ts`, helpers puros de estelas + `buildTrailRibbonGeometry` + `SkiaTrailDrawer`, `MutatorDefinition` risk/reward, `geometry2d.ts` + `voronoi2d.ts`, `stepArcadeVehicle` + `VehicleSteeringSystem`, y ADR-027 (`IRenderSurface2D`) | Completado |
| **P3** | `VersionedStore` / `StorageResult` tipado (Web + RN), `AppLifecycleAdapter` + `HapticsAdapter` granular, `AudioCueController`, `ContinuousAudioLoopController`, `ClipboardAdapter` y `DeepLinkSeedAdapter` | Completado |

## 3. Verificación por PR

- `pnpm run check:agent-guardrails`
- `pnpm --filter=@arcadekernel/core run check:simulation-boundary`
- `pnpm --filter=@arcadekernel/core run check:simulation-consumer`
- `pnpm --filter=@arcadekernel/arcade-sound-kit test` (incluye `core_imports.test.mjs` con prohibición de `wavefile`)
- `pnpm run ci`, `pnpm run test:ci` y `pnpm run test:games:ci`
