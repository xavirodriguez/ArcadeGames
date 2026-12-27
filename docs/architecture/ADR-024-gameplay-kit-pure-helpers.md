# ADR-024: Promoción de helpers puros de `campaign20` a `@arcadekernel/gameplay-kit`

## Status
Accepted (2026-12-23, aprobado por el usuario).

## Date
2026-12-23

## Context

El port de la campaña de 20 escenarios (`src/games/asteroids/campaign20/`, ADR-023)
dejó en la capa de juego un conjunto de funciones puras y deterministas que no
dependen de Asteroids ni de ninguna plataforma:

- `scenarioMath.ts` (161 líneas): `computeGravityForce`, `computeMagnetForce`,
  `computeCurrentForce`, `reflectVelocity`, `computeLeadAngle`,
  `computeDtScaleAt`, `isPointShelteredFromSolar`, `computeScenarioStars`.
  Todas son `side-effect free`, sin RNG, sin DOM y sin `Date.now()`.
  Dos de ellas (`computeDtScaleAt`, `isPointShelteredFromSolar`) tipan sus
  argumentos con `AsteroidsFieldComponent` / `AsteroidsStructureComponent`, pero
  **solo leen campos genéricos** (`kind`, `radius`, `dtScale`); el acoplamiento
  a tipos del juego es eliminable sin cambiar el comportamiento.
- `AsteroidsCollisionSystem.ts` (líneas 229–342): cola BFS de explosiones en
  cadena con conjunto anti-doble-destrucción. La lógica de propagación es
  independiente de ECS; la aplicación de daño/borrado depende de `World` y
  `WorldCommandBuffer`.
- `AsteroidsEnvironmentSystem.ts` y `AsteroidsRulesSystem.ts`: contienen lógica
  reutilizable *mezclada* con configuración, enums y eventos específicos de
  Asteroids (biomas, `leviathan_*`, `AsteroidsGameState`, `asteroids:*`).

El reglamento del monorepo exige:

- `packages/gameplay-kit` depende solo de `@arcadekernel/core` y `zod`; tiene
  prohibido importar `src/games`, `src/app`, React Native, Expo, Skia o Colyseus
  (`scripts/check-gameplay-kit-boundaries.sh`).
- `packages/core` es platform-agnostic y su barrel público es exportación
  explícita, no `export *` de módulos internos (ADR-011).
- Toda promoción debe conservar determinismo estricto, cero casts nuevos en el
  ratchet (`check:ratchet`) y paridad de duplicación (`check:duplication`).

El propio `ENGINE_FEEDBACK.md` del laboratorio `arcade-esteroids` y su
`ARCADEGAMES_ROADMAP.md` proponen exactamente esta promoción, con la salvedad
de que los sistemas completos de entorno/objetivos requieren decisiones de
componentes y snapshots que hoy no están resueltas.

## Decision

### 1. Promover en este paso solo helpers puros (Tier 1 y Tier 2)

**Tier 1 — `packages/gameplay-kit/src/physics/fieldMath.ts`**

Exportar con tipos estructurales genéricos (sin imports de `campaign20`):

```ts
export interface Vec2 { x: number; y: number }
export interface FieldZone { readonly kind: string; readonly radius: number; readonly dtScale?: number }
export interface ShelterObstacle { readonly x: number; readonly y: number; readonly radius: number }

export function computeGravityForce(dx: number, dy: number, radius: number, strength: number): Vec2;
export function computeMagnetForce(dx: number, dy: number, radius: number, strength: number, polarity: 1 | -1): Vec2;
export function computeCurrentForce(dist: number, radius: number, dirX: number, dirY: number, strength: number): Vec2;
export function reflectVelocity(vx: number, vy: number, nx: number, ny: number): Vec2;
export function computeLeadAngle(sx: number, sy: number, tx: number, ty: number, tvx: number, tvy: number, projSpeed: number): number;
export function computeDtScaleAt(x: number, y: number, zones: ReadonlyArray<{ x: number; y: number; field: FieldZone }>): number;
export function isPointShelteredFromSolar(px: number, py: number, solarX: number, solarWidth: number, structures: ReadonlyArray<ShelterObstacle>): boolean;
export function computeScenarioStars(hitsTaken: number, maxCombo: number): number;
```

Notas de compatibilidad:

- `computeScenarioStars` permanece junto al resto por fidelidad al oráculo, pero
  se documenta como política de puntuación de arcade genérica (no de Asteroids).
- `AsteroidsFieldComponent` y `AsteroidsStructureComponent` satisfacen
  estructuralmente `FieldZone` y `ShelterObstacle` sin adaptación ni cast.
- `src/games/asteroids/campaign20/scenarioMath.ts` pasa a ser un **re-export**
  de `@arcadekernel/gameplay-kit/src/physics/fieldMath` (o barrel equivalente),
  preservando los imports y el oráculo de 13 tests de ADR-023 sin reescritura.

**Tier 2 — `packages/gameplay-kit/src/combat/chainExplosion.ts`**

Extraer únicamente la propagación BFS como función pura sobre un descriptor
abstracto, sin `World`:

```ts
export interface ChainExplosionTarget {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly blastRadius?: number;
}
export function computeChainDetonations<T extends ChainExplosionTarget>(
  initial: T,
  candidates: ReadonlyArray<T>,
  isAlreadyDestroyed?: (target: T) => boolean,
): T[];
```

`AsteroidsCollisionSystem` conserva la propiedad de aplicar daño, VFX, screen
shake y eventos, usando `world.commands` para toda mutación estructural. El
conjunto anti-doble-conteo se mantiene en el sistema (o se pasa por callback)
para no ocultar estado de simulación dentro del helper.

### 2. Diferir la promoción de sistemas completos (Tier 3)

Los siguientes candidatos **no** se promueven en este ADR porque implican
contratos de componentes, fases de `Schedule`, serialización de snapshots o
una segunda consumadora real:

| Candidato | Motivo del diferimiento |
| --- | --- |
| `ForceFieldSystem`, `PortalSystem`, `TimeZoneSystem` | Requieren decidir si viven como componentes nuevos en `CoreComponents` (impacto en `SnapshotSerializer`, `ComponentRoundTripAudit` y `types-ledger.md`) o como recursos genéricos en `gameplay-kit`. |
| `LocalTimeScale` en `PhysicsIntegrateSystem` | Cambiaría `core` y el contrato de `deltaTime` por entidad; afecta a determinismo/rollback de todos los juegos. Necesita ADR propia y medición antes/después. |
| `ScenarioObjectiveSystem` | Los cuatro modos (`destroy_all`, `sabotage`, `survival`, `boss_parts`) están hoy entrelazados con `AsteroidsGameState`; requiere un contrato de objetivo independiente del juego. |
| Comportamientos top-down en `EnemyBehaviorRegistry` | El registro actual está acoplado a plataformeros (`GroundDetector`, `Patrol`, `zeroVelocityXOnEnter`); añadir `seek`/`orbit`/`lead_shoot` exige diseñar una interfaz de IA 360° y verificar que no degrade los juegos existentes. |
| `BasicParticlePool implements IPrefabPool<ParticleParams>` | **Resuelto por consolidación (2026-12-24):** en lugar de crear un tercer canal de partículas, `SharedParticlePool` (`packages/gameplay-kit/src/arcade/ParticlePool.ts`) declara `implements IPrefabPool<ParticleParams>`, propaga `initialSize`/`maxSize` a `ProjectilePool` y delega `clear()` a `super.clear()`. |
| Registro de `TrailSystem` en `campaign20` | **Integrado en juego (2026-12-24):** `AsteroidsCampaignGame` registra `TrailSystem` en `SystemPhase.Presentation`, `EntityFactory.ts` usa `createTrailComponent(...)`, y `@arcadekernel/renderer-canvas` exporta `drawTrailRibbon` / `CanvasTrailWorldEffect`. |

### 3. Reglas de gobernanza para la promoción

- **Exports explícitos**: añadir las exportaciones al barrel
  `packages/gameplay-kit/src/index.ts` de forma nominal (ADR-011 aplica la
  misma disciplina a todos los paquetes públicos). Sin `export *` nuevo de
  módulos mixtos.
- **Sin duplicación persistente**: tras mover los helpers, `campaign20` no
  conserva copias de las implementaciones; solo re-export o llamadas.
- **Paridad verificada**: los tests de `scenarioMath` y de explosión en cadena
  de `campaign20` sirven como oráculo; se añaden tests unitarios en
  `packages/gameplay-kit/src/physics/__tests__/fieldMath.test.ts` y
  `packages/gameplay-kit/src/combat/__tests__/chainExplosion.test.ts` con los
  mismos vectores de entrada y resultados esperados.

## Alternatives Considered

### Promover `AsteroidsEnvironmentSystem` y `AsteroidsRulesSystem` completos a `gameplay-kit`
- **Pros:** menos pasos, reutilización inmediata de campos y portales.
- **Cons:** arrastra `AsteroidsConfig`, `AsteroidsGameState`, biomas y eventos
  `asteroids:*` al paquete compartido, violando `check-gameplay-kit-boundaries`
  en espíritu y acoplando el kit a un juego concreto.
- **Rechazo:** viola la dirección estricta de dependencias del contrato operativo.

### Mantener todo en `src/games/asteroids/campaign20/`
- **Pros:** cero riesgo de API pública.
- **Cons:** duplica matemática física y BFS si otro juego (Shmup, Geometry Wars,
  Pong, Racing) necesita campos de fuerza o explosiones en cadena; contradice el
  objetivo de reutilización de `gameplay-kit`.
- **Rechazo:** la pieza pura ya demostró portabilidad y valor transversal.

### Crear un paquete nuevo `@arcadekernel/environment`
- **Pros:** separa física de entorno del resto del kit.
- **Cons:** superficie de build/CI/docs/ratchet adicional para ~250 líneas de
  funciones puras; fragmenta la API pública sin una segunda consumadora.
- **Rechazo:** YAGNI; `gameplay-kit/src/physics/` y `src/combat/` ya son hogares
  naturales.

## Consequences

### Positive
- `gameplay-kit` gana matemática de campos, reflejos, puntería predictiva y
  explosiones en cadena reutilizable por todos los juegos, con cero dependencias
  de plataforma.
- `campaign20` se convierte en consumador demostrable del kit, cerrando el ciclo
  laboratorio → motor descrito en `ARCADEGAMES_ROADMAP.md`.
- Cero cambios en `packages/core` ni en APIs estables existentes.

### Negative / Risks
- Amplía la superficie pública de `@arcadekernel/gameplay-kit` (requiere revisión
  de API stability y documentación de uso en JSDoc de cada función exportada).
- Cambiar la firma de `computeDtScaleAt` / `isPointShelteredFromSolar` a
  interfaces estructurales es un cambio de tipos fuente-compatible para los
  consumadores actuales, pero debe verificarse con typecheck dirigido.
- Posible incremento menor de `jscpd` durante la transición si no se elimina la
  implementación duplicada en el mismo PR.

## Migration Plan

1. Aprobación de este ADR por `technical-director` / `lead-programmer`.
2. PR único y atómico:
   - Crear `fieldMath.ts` y `chainExplosion.ts` + suites Jest de paridad.
   - Exportar nominalmente desde `packages/gameplay-kit/src/index.ts`.
   - Sustituir `campaign20/scenarioMath.ts` por re-export y llamar a
     `computeChainDetonations` desde `AsteroidsCollisionSystem`.
   - Actualizar `docs/agents/types-ledger.md` si procede.
3. Verificación obligatoria antes de merge:
   - `pnpm --filter=@arcadekernel/gameplay-kit test`
   - `pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand campaign20` (13/13, oráculo 600 ticks)
   - `pnpm run check:agent-guardrails` (salvo deriva preexistente de `check:duplication` / `docs:check`, documentada en ADR-023)
   - `pnpm run typecheck:core` + typecheck dirigido de `gameplay-kit` y `campaign20`
   - `pnpm run check:duplication` confirmando que no hay clone nuevo neto

## Validation Criteria

- Misma semilla y entradas producen resultados idénticos al oráculo de
  `campaign20` antes y después de la promoción.
- `check:gameplay-kit-boundaries`, `check:core-barrel` y `check:ratchet` PASS.
- Cero imports de `src/games`, `src/app` o `campaign20` dentro de
  `packages/gameplay-kit/src`.

## Implementation record (2026-12-23)

PR atómico ejecutado tras aprobación:

- `packages/gameplay-kit/src/physics/fieldMath.ts` + `__tests__/fieldMath.test.ts` (4 suites / 4 tests de paridad).
- `packages/gameplay-kit/src/combat/chainExplosion.ts` + `__tests__/chainExplosion.test.ts` (3 tests de paridad BFS).
- Exports nominales en `packages/gameplay-kit/src/index.ts`.
- `campaign20/scenarioMath.ts` reducido a re-export; `AsteroidsCollisionSystem` usa `computeChainDetonations` y elimina su cola local.
- Verificado: `@arcadekernel/gameplay-kit` 13 suites / 52 tests PASS, `campaign20` oráculo 13/13 PASS (600 ticks), `check:ratchet` PASS (-9 casts), `check:duplication` sin clone nuevo neto (1784 → 1776 líneas), `check:gameplay-kit-boundaries` PASS, typecheck del kit y de `campaign20` PASS, build del kit PASS. Quedan documentadas las derivas preexistentes de `docs:check` y `check:duplication` (ADR-023).

## Related Decisions
- ADR-022 (migración de contenido de `arcade-esteroids`): define el origen y
  las reglas de portabilidad.
- ADR-023 (port de `campaign20`): introduce el oráculo determinista y la fuente
  `856e8f8`.
- ADR-011 (barrel público e internal subpath): disciplina de exportación
  aplicada al barrel de `gameplay-kit`.
- ADR-001 / ADR-004 (determinismo y fixed timestep): los helpers promovidos
  conservan pureza y cero RNG.
