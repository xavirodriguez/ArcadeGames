# ArcadeGames — Implementación de PR3–PR6: Consolidación de contratos F0

**Repositorio:** `xavirodriguez/ArcadeGames`
**Rama de trabajo:** `fix/geo-suelo`
**Especificación:** `docs/F0_CONTRACT_CONSOLIDATION_AUDIT.md`

Actúa como arquitecto senior de TypeScript y motor de juegos ECS. Debes IMPLEMENTAR PR3, PR4, PR5 y PR6, en ese orden, con una confirmación por unidad. No te limites a producir otro análisis o plan.

## Estado actual conocido

Ya se implementaron:

- PR1 — Contrato genérico ECS:
  - Commit: `4307ffe38e9f126f8933f34de1958d58d092c1b9`
  - `World.addSystem()` valida el contrato mínimo de componentes/eventos.
  - `Scene` y `SceneManager` transportan el registro de eventos.
  - `scripts/typecast-ratchet.ts` detecta `as never`.
- PR2 — Contrato temporal:
  - Commit: `5c0f4f346`
  - `World.tick` solo avanza durante simulación autoritativa.
  - Se añadió `World.presentationTick`, no incluido en snapshots.
  - `TimeScale` es recurso snapshot obligatorio.
  - Suite core verificada: 806/806 tests.

Antes de empezar, comprueba el SHA y el estado real del repositorio: puede haber cambios posteriores o trabajo concurrente. No asumas que estos commits siguen siendo HEAD.

También se observaron dos fallos en `test:games:ci`:

1. `FlappyBirdGameplayPass.test.ts`: fallo de near-miss reproducido idénticamente en el baseline PR1; es preexistente.
2. `PhysicsRenderInvariant.test.ts`: falla en el árbol actual pero pasa en el baseline PR1. Queda como regresión pendiente de PR2, posiblemente relacionada con un doble de prueba que no proporciona `presentationTick`.

No ocultes estos fallos ni modifiques tests para hacerlos desaparecer. Si el segundo sigue presente, documéntalo como pendiente de PR2; no lo marques como preexistente.

## Reglas obligatorias

Antes de editar, lee:

- `AGENTS.md`
- `CLAUDE.md`
- `CONTRIBUTING.md`
- `docs/agents/OPERATING_CONTRACT.md`
- `docs/F0_CONTRACT_CONSOLIDATION_AUDIT.md`
- ADRs, ledgers y tests relevantes en `docs/agents/`.

Reglas:

1. Inspecciona rama, SHA y working tree antes de editar.
2. Si hay cambios ajenos sin confirmar, detente y repórtalos. Nunca los sobrescribas ni los descartes.
3. No hagas push ni crees PRs remotos.
4. Una confirmación por PR, con el mensaje indicado.
5. No introduzcas `any`, casts `unknown` o `as never` para evadir incompatibilidades.
6. No debilites TypeScript, tests, cobertura, guardrails ni ratchets.
7. No cambies tests únicamente para ocultar defectos.
8. Preserva APIs públicas salvo cambio justificado y documentado.
9. Aplica correcciones mínimas en la causa raíz.
10. Mantén paridad headless/web/React Native cuando el contrato lo exija.
11. Preserva determinismo, snapshots y rollback.
12. No actualices baselines para convertir un fallo en éxito.
13. Actualiza `docs/agents/types-ledger.md` y documentación de contratos cuando corresponda.
14. No afirmes que un comando pasó si no llegaste a ejecutarlo.

---

# PR3 — Authoritative GameplayFreeze API

**Commit:** `fix(gameplay): centralize GameplayFreeze ownership`

Archivos principales:

- `packages/core/src/runtime/GameplayFreezeMixin.ts`
- `packages/core/src/runtime/BaseGame.ts`
- `packages/core/src/ecs/Schedule.ts`
- `src/games/shared/rendering/HitStopSystem.ts`
- `src/games/shared/rendering/JuiceOrchestrator.ts`
- `src/games/space-invaders/systems/SpaceInvadersCollisionSystem.ts`
- `src/games/hitandrun/systems/HitRunFeedbackSystem.ts`
- `src/games/vertical-shmup/juice/ShmupJuiceHelpers.ts`
- Bootstraps de Hit & Run y Vertical Shmup.

## Objetivo

Una sola API autoritativa para crear y liberar freezes, manteniendo separados:

- Freeze general: cutscenes/suspensiones externas, con propietario explícito.
- Juice HitStop: `requestHitStop()`, `source: "juice"`, prioridad, cooldown y `JuiceHitStopPolicy` snapshot-backed.

`Schedule` debe seguir siendo el único propietario del decremento y expiración normal del countdown.

## Trabajo

1. Extiende `enterGameplayFreeze` para aceptar un propietario explícito, por defecto `"general"`.
2. Un freeze general no debe sobrescribir silenciosamente un freeze Juice activo.
3. Conserva `exitGameplayFreeze`: forma parte de la API pública `IGame`. Documenta su propósito; no lo elimines por falta de callers.
4. Sustituye las escrituras directas de `GameplayFreeze` en Space Invaders:
   - Boss hit: 50 ms.
   - Invader hit: 30 ms.
5. Añade eventos semánticos al catálogo Space Invaders:
   - `boss:hit` para impacto no destructivo al boss.
   - `alien:hit` para impacto no letal al invader.
     No uses `ufo:destroyed` para un boss hit. Aplica también el catálogo sumi-e si corresponde.
6. Hit & Run:
   - Registra `HitStopSystem` durante bootstrap.
   - Migra `applyHitStop` a `requestHitStop`.
   - Conserva `maxHitStopSeconds` y la duración/intención del feedback.
   - Documenta y prueba cualquier diferencia entre el antiguo apilado por máximo y la sustitución por prioridad.
7. Vertical Shmup:
   - Registra `HitStopSystem`.
   - Elimina el helper `requestHitStop` shadowed y delega al compartido.
   - Conserva la conversión de frames a duración.
   - El early-return anterior durante re-simulación causaba divergencia; la ruta canónica debe comportarse determinísticamente.
8. Añade un guardrail ejecutable que impida:
   - `setResource("GameplayFreeze", ...)`
   - `deleteResource("GameplayFreeze")`
     fuera de `GameplayFreezeMixin`, `HitStopSystem` y el scheduler core autorizado.
9. Integra ese guardrail en `check:agent-guardrails`.

## Tests obligatorios

- Freeze general independiente de Juice.
- Freeze general incapaz de sobrescribir Juice activo.
- Prioridad estrictamente creciente de Juice.
- Cooldown y recuperación de prioridad tras expiración.
- Restauración snapshot/rollback de freeze y policy.
- Space Invaders, Hit & Run y Vertical Shmup conservan su feedback.
- Ningún juego escribe/elimina directamente el recurso.
- No hay re-registros que dupliquen `HitStopSystem`.

Verificación mínima:

```bash
pnpm exec jest --runInBand src/games/shared/rendering/__tests__/HitStopSystem.lifecycle.test.ts
pnpm exec jest --runInBand src/games/shared/rendering/__tests__/HitStopSystem.registration.test.ts
pnpm exec jest --runInBand src/games/space-invaders
pnpm exec jest --runInBand --config src/games/hitandrun/jest.config.cjs
pnpm exec jest --runInBand src/games/vertical-shmup
pnpm run typecheck:app
pnpm run check:agent-guardrails
Inspecciona el diff y confirma PR3 antes de continuar.
PR4 — Headless Bootstrap Parity
Commit: fix(bootstrap): register HitStopSystem in headless games
Archivos principales:
- src/games/space-invaders/SpaceInvadersGame.ts
- src/games/space-invaders/scenes/SpaceInvadersGameScene.ts
- src/games/geometrywars/GeometryWarsGame.ts
- src/games/geometrywars/scenes/GeometryWarsGameScene.ts
- server/src/SpaceInvadersRoom.ts
- server/src/GeometryWarsRoom.ts
- src/games/shared/rendering/registerSharedJuiceSystems.ts
Objetivo
Todo juego que produzca hit-stop de catálogo debe registrar HitStopSystem desde su bootstrap, tanto en cliente como en servidor headless, sin duplicados.
Trabajo
1. Escribe primero tests de inicialización de rooms reales. No des por cierto que falta el sistema:
- Space Invaders y Geometry Wars transicionan a escenas incluso en headless.
- Sus escenas actualmente pueden registrar el sistema en onEnter.
- Demuestra el comportamiento actual antes de mover la propiedad.
2. Registra HitStopSystem desde:
- SpaceInvadersGame.onRegisterSystems()
- GeometryWarsGame.onRegisterSystems()
Preferiblemente mediante registerSharedJuiceSystems.
3. Elimina registros duplicados de las escenas.
4. Haz idempotente registerSharedJuiceSystems usando isHitStopSystemRegistered o una comprobación equivalente por tipo de sistema.
5. Revisa y elimina duplicaciones reales de LootSystem, PowerUpSystem y ComboSystem entre juego y escena de Space Invaders.
6. Conserva fases y prioridades:
- HitStop: Simulation, priority 100.
- KineticFlow: Presentation, priority según contrato existente.
7. Corrige el defecto de unidades del servidor Space Invaders:
- BaseRoom.fixedTimeStep = 16.66 está en milisegundos.
- SpaceInvadersGame.runSimulationStep lo pasa directamente a world.update como segundos.
- Asteroids usa 1/60; Geometry Wars usa 0.01666.
- Space Invaders debe usar 1/60, con test de regresión.
8. Prueba inicialización real de rooms, no solamente mundos ensamblados manualmente.
Tests obligatorios
- SpaceInvadersRoom registra HitStopSystem.
- GeometryWarsRoom registra HitStopSystem.
- Hit-stop de catálogo funciona en ambas rooms sin warning de sistema ausente.
- Inicialización web/mobile no duplica sistemas.
- Misma duración de freeze y desplazamiento por segundo real entre rooms equivalentes.
- SpaceInvadersRoom no interpreta 16.66 segundos por tick.
Verificación mínima:
pnpm exec jest --runInBand --config server/jest.config.cjs
pnpm exec jest --runInBand src/games/space-invaders src/games/geometrywars
pnpm exec jest --runInBand src/games/shared/rendering/__tests__/registerSharedJuiceSystems.test.ts
pnpm run typecheck:app
pnpm run check:agent-guardrails
Inspecciona el diff y confirma PR4.
PR5 — InputFrame Schema Consolidation
Commit: fix(network): consolidate InputFrame validation schema
Archivos principales:
- packages/core/src/network/NetTypes.ts
- packages/network/src/NetTypes.ts
- server/src/NetTypes.ts
- server/src/BaseRoom.ts
- src/games/geometrywars/__tests__/InputFrameSync.test.ts
- Adapters y tests de input relevantes.
Restricción arquitectónica aprobada
packages/network debe permanecer independiente de @arcadekernel/core porque scripts/check-network-boundaries.sh prohíbe esa importación. No modifiques ese guardrail para resolver la duplicación.
La alineación entre core y network debe ser estructural y verificada con tests. El servidor sí puede importar core.
Trabajo
1. Mantén InputFrameSchema de core como esquema estructural canónico.
2. Define en core una política de protocolo compartida explícita:
- Límites en constantes nombradas.
- Máximo 16 acciones.
- Máximo 32 caracteres por acción.
- Máximo 32 caracteres por axis key.
- Límites de axes coherentes con la validación actual del servidor.
3. Compón el esquema de servidor desde InputFrameSchema; no dupliques campos con restricciones divergentes.
4. Elimina BaseInputFrameSchema de BaseRoom.
5. Alinea las interfaces de packages/network y server/src/NetTypes.ts:
- protocolVersion?: number
- timestamp?: number
- tick: number
- actions: string[]
- axes: Record<string, number>
6. Elimina as unknown as InputFrame usando el tipo inferido canónico y construcción explícita del frame sanitizado.
7. Extiende InputFrameSync.test.ts para comprobar compatibilidad estructural entre las tres definiciones, incluida la inferencia del esquema core.
8. Respeta scripts/check-input-contract.ts; conserva las expresiones canónicas que valida, incluida la conversión ordenada de acciones.
9. No cambies CanonicalInputState.actions ni la semántica de replay/conversión canónica.
Tests obligatorios
- Frames válidos pasan.
- Campos opcionales ausentes se manejan igual en cliente/servidor.
- Tick negativo o fraccionario falla.
- NaN/Infinity en axes falla.
- Acciones excesivas y claves sobredimensionadas fallan según los límites.
- Tipos cliente/servidor compatibles.
- Conversión canónica y replay sin cambios.
- check:input-contract pasa.
Verificación mínima:
pnpm exec jest --runInBand src/games/geometrywars/__tests__/InputFrameSync.test.ts
pnpm exec jest --runInBand --config packages/core/jest.config.cjs packages/core/tests/CanonicalInput.test.ts
pnpm exec jest --runInBand --config server/jest.config.cjs
pnpm run check:input-contract
pnpm run check:network-boundaries
pnpm run typecheck:app
Inspecciona el diff y confirma PR5.
PR6 — Network Validator & Buffer Integration
Commit: fix(network): integrate input validator and ring buffer
Archivos principales:
- server/src/BaseRoom.ts
- packages/core/src/network/InputValidator.ts
- packages/network/src/InputRingBuffer.ts
- packages/network/src/InputSerializer.ts
- server/package.json
- Tests de red y servidor.
Decisiones aprobadas
- Preservar la política actual de ventana de ticks de BaseRoom.
- InputRingBuffer debe tener capacidad 2048, porque el rango aceptado es:
- pasado: serverTick - 120
- futuro: serverTick + 1000
- span total: 1121 ticks, superior a la capacidad por defecto de 256.
- No uses la política estricta de InputValidator.validateFrame para CompactInputFrame como reemplazo directo: exige progresión estricta y maxTickDelta=10, incompatible con la política actual del servidor.
Trabajo
 1. Extiende InputValidator con una API para el InputFrame semántico, sin romper la API de CompactInputFrame.
 2. Separa claramente:
- Validación estructural Zod.
- Validación semántica de ventana/ticks.
- Sanitización: clamp de axes, acciones permitidas, protocolVersion/timestamp.
 3. Integra ese pipeline en BaseRoom.handleInputMessage.
 4. Conserva:
- Drop de frames malformados.
- Duplicados ignorados.
- Out-of-order dentro de la ventana aceptado.
- Rechazo de ticks obsoletos y saltos extremos.
- Filtrado de acciones permitidas.
- Clamp de axes a -1, 1.
- Política actual para más de 16 axes.
 5. Elimina los bucles redundantes solo después de demostrar equivalencia con los tests existentes.
 6. Sustituye arrays lineales por InputRingBuffer con capacidad 2048:
- Duplicado: buffer.get(tick) !== undefined.
- Lectura por tick: get(currentTick).
- Limpieza: delete(tick) para frames procesados/obsoletos.
- No uses set para sobrescribir duplicados.
 7. Añade @arcadekernel/network como workspace dependency del servidor. El alias de tsconfig ya existe.
 8. Adapta tests que acceden directamente a inputBuffers al nuevo contrato, sin debilitar aserciones.
 9. Añade tests para InputRingBuffer e InputSerializer; actualmente no tienen cobertura directa.
10. Mide antes/después el coste del pipeline de input con un microbenchmark reproducible. No introduzcas una regresión de rendimiento.
Tests obligatorios
- Frames malformados rechazados.
- NaN/Infinity rechazados.
- Saltos extremos rechazados.
- Duplicados ignorados.
- Out-of-order conserva la política actual.
- Wraparound no corrompe frames recientes.
- Frames válidos llegan a simulación.
- Cleanup no elimina frames futuros válidos.
- Reconciliation/prediction determinísticas.
- Suites existentes de SpaceInvadersRoom, AsteroidsRoom, GeometryWarsRoom y replication audit.
Verificación mínima:
pnpm exec jest --runInBand --config packages/network/jest.config.cjs
pnpm exec jest --runInBand --config server/jest.config.cjs
pnpm exec jest --runInBand --config packages/core/jest.config.cjs packages/core/tests/InputValidator.test.ts
pnpm run typecheck:app
pnpm run check:agent-guardrails
Inspecciona el diff y confirma PR6.
Verificación final
Ejecuta realmente:
pnpm run check:ratchet
pnpm run check:input-contract
pnpm run typecheck:app
pnpm run check:agent-guardrails
pnpm exec jest --runInBand --config packages/core/jest.config.cjs
pnpm exec jest --runInBand --config server/jest.config.cjs
pnpm exec jest --runInBand --config packages/network/jest.config.cjs
pnpm run test:games:ci
pnpm run ci
Si algo falla:
- Identifica la causa real.
- Corrige la raíz si pertenece a PR3–PR6.
- No actualices baselines para forzar verde.
- No silencies warnings ni desactives tests.
- Distingue fallos preexistentes de regresiones nuevas con evidencia.
Informe final obligatorio
Para cada PR:
- Archivos modificados.
- Causa raíz corregida.
- Contrato arquitectónico establecido.
- Tests añadidos.
- Comandos ejecutados y resultado real.
- SHA de commit.
Incluye:
1. Fallos no ejecutados o no resueltos y sus razones.
2. Evidencia del guardrail GameplayFreeze.
3. Evidencia de paridad headless.
4. Evidencia de compatibilidad InputFrame.
5. Medición de rendimiento del buffer/validator.
6. Estado pendiente de los dos fallos de juegos heredados de PR2.
7. Tabla final:
Contrato	Estado	Evidencia
GameplayFreeze ownership	Consolidated / Incomplete
HitStop bootstrap	Consolidated / Incomplete
Temporal lifecycle	Consolidated / Incomplete
Snapshot and rollback	Consolidated / Incomplete
ECS generic safety	Consolidated / Incomplete
InputFrame/network	Consolidated / Incomplete
No declares contratos parcialmente implementados como consolidados.
```
