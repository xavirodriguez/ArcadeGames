# ArcadeKernel — Plan técnico de evolución del núcleo de simulación

**Repositorio:** xavirodriguez/ArcadeGames  
**Paquete:** @arcadekernel/core  
**Referencia:** master (actualizado 2027-01-01; referencia original 21/12/2026)  
**Estrategia:** tres iniciativas, tres PRs principales.

## Objetivo

Evolucionar ArcadeKernel hacia un motor ECS independiente que permita crear videojuegos sin depender de la arquitectura completa de ArcadeGames.

| ID | Iniciativa | Resultado | Prioridad |
|---|---|---|---|
| I1 | Núcleo de simulación independiente | ECS, snapshots y loop sin dependencias opcionales pesadas | P0 |
| I2 | Consistencia de estado | Restauraciones y comandos diferidos fiables, también ante errores | P0 |
| I3 | Contratos de ejecución | API explícita para RNG, sistemas y mutaciones de componentes | P1 |

## Principios obligatorios

- Mantener la compatibilidad con el entrypoint público actual.
- Evitar duplicar funcionalidades que ya existen.
- Mantener TypeScript estricto; no introducir any ni casts para ocultar problemas.
- No reducir cobertura ni desactivar tests.
- No introducir dependencias de React Native, Expo o Colyseus en el núcleo de simulación.
- No cambiar silenciosamente el comportamiento de los juegos existentes.
- Mantener separadas las responsabilidades de simulación, presentación y transporte.
- Una iniciativa debe poder revisarse y validarse de forma independiente.

## Relación con la arquitectura existente

ADR-015 define la extracción de simulaciones específicas de juegos hacia @arcadekernel/games. Este plan es complementario: @arcadekernel/core proporciona las primitivas genéricas del motor; @arcadekernel/games aloja la simulación concreta de cada juego. No mover juegos ni lógica específica a core como parte de estas iniciativas.

---

# I1 — Separar el núcleo de simulación

**PR-1:** feat(core): add dependency-light simulation entrypoint

## Estado actual

packages/core/src/index.ts reúne ECS, snapshots, física, runtime, audio, rendering, networking, story y configuración.

Ejemplos de dependencias opcionales presentes en el grafo general:

- packages/core/src/config/BaseConfigSchema.ts: zod.
- packages/core/src/runtime/ContentLoader.ts: zod.
- packages/core/src/network/MultiplayerSystems.ts: msgpackr.

El objetivo no es eliminar estas funcionalidades, sino evitar que sean necesarias para utilizar el núcleo de simulación.

## Diseño

Crear packages/core/src/simulation.ts como entrypoint recomendado para videojuegos independientes.

Exports iniciales:

| Categoría | API |
|---|---|
| ECS | Entity, Component, World, Query |
| Sistemas | System, SystemPhase, Schedule |
| Mutaciones | WorldCommandBuffer |
| Blueprints | Contratos de BlueprintRegistry necesarios para World |
| Snapshots | WorldSnapshot, SnapshotSerializer, SnapshotRestore |
| Snapshots SoA | SnapshotSerializerSoA, SnapshotRestoreSoA, SoADeserializer |
| Hash y buffer | SnapshotHash, SnapshotBuffer |
| Determinismo | SeededRandom |
| Loop | GameLoop, FrameScheduler |
| Eventos | EventBus |
| Tipos | ComponentRegistry, ComponentType, EventRegistry y contratos imprescindibles |

No exportar inicialmente configuración basada en Zod, networking, serialización MessagePack, rendering, audio, Story Engine ni componentes específicos de videojuegos.

Los exports deben ser explícitos. Evitar exportar indiscriminadamente directorios completos.

## Configuración del paquete

Actualizar packages/core/package.json para añadir el subpath ./simulation, con resoluciones types, import, require y default equivalentes a los entrypoints existentes.

Actualizar el build de tsup para generar index, internal y simulation en ESM, CJS y declaraciones.

Mantener @arcadekernel/core como API general compatible. No sustituirla por el nuevo entrypoint.

## Dependencias opcionales

Auditar el grafo runtime transitivo del nuevo entrypoint, no solo los imports del barrel.

Mantener Zod y msgpackr fuera del grafo de ./simulation. Determinar y documentar la declaración correcta de dependencias de los módulos opcionales del paquete general. No resolver el problema declarando dependencias que la simulación no necesita.

## Compatibilidad browser

Verificar que los módulos transitivos no dependan de APIs exclusivas de Node en tiempo de importación. En particular, revisar el fallback de __DEV__ en World.ts: en navegadores sin process debe existir un comportamiento seguro y coherente con el resto de los renderizadores.

## Pruebas

Crear packages/core/tests/SimulationEntrypoint.test.ts y, en una fase posterior, una comprobación de bundle/metafile.

- Import ESM y CommonJS.
- Resolución TypeScript.
- Instanciación de World y creación de entidades.
- Captura de snapshot.
- Exposición de GameLoop y SeededRandom.
- Importación browser sin APIs exclusivas de Node.
- Grafo runtime transitivo sin Zod ni msgpackr.

No aceptar una búsqueda textual de imports en simulation.ts como prueba suficiente. La comprobación de dependencias debe analizar el bundle o grafo transitivo efectivo.

## Definition of Done

- [ ] Nuevo entrypoint /simulation.
- [ ] package.json y build actualizados.
- [ ] Build ESM, CJS y declaraciones TypeScript.
- [ ] API general existente compatible.
- [ ] Grafo transitivo sin Zod ni msgpackr.
- [ ] Smoke test de consumo en navegador.
- [ ] Documentación de imports recomendados.
- [ ] CI y typecheck correctos.

---

# I2 — Garantizar consistencia de snapshots y CommandBuffer

**PR-2:** fix(core): harden snapshot restoration and command buffer

## 2.1. Invalidar cachedEntities al restaurar

Archivo principal: packages/core/src/snapshots/SnapshotInternalAccess.ts.

Problema: restoreWorldMetadata() reemplaza activeEntities, pero no invalida internal.cachedEntities. world.entities podría devolver una caché perteneciente a un estado anterior.

Solución: añadir cachedEntities a InternalWorldAccess y establecer internal.cachedEntities = null al restaurar. La restauración debe funcionar sin que el consumidor invoque world.clear() previamente.

Pruebas en packages/core/src/snapshots/__tests__/SnapshotRoundTrip.test.ts:

1. Consultar world.entities y calentar la caché.
2. Capturar snapshot.
3. Crear y destruir entidades.
4. Restaurar sin world.clear().
5. Comprobar world.entities y las queries inmediatamente después del restore.
6. Repetir con AoS y SoA.
7. Repetir con MapStorage y SparseSetStorage.

## 2.2. Validar snapshots antes de modificar el World

Actualmente, la validación de rngVersion ocurre después de modificar parte de los metadatos.

Mover las comprobaciones de formato, presencia y versión compatibles a una fase previa a cualquier mutación del estado activo.

Un snapshot incompatible debe rechazarse sin dejar el World parcialmente actualizado por una validación fallida.

No convertir toda la restauración en una transacción con rollback interno de cada operación: eso queda fuera de alcance.

## 2.3. Formalizar la eliminación de entidades

Archivos: packages/core/src/ecs/World.ts y WorldCommandBuffer.ts.

El CommandBuffer ya comprueba isAlive antes de ejecutar removeEntity. Por tanto, no introducir safeRemoveEntity inmediatamente ni duplicar la lógica de destrucción.

Contrato dentro de sistemas y durante una actualización:

- Mutaciones estructurales mediante world.commands.
- Eliminación mediante world.commands.removeEntity(entity).
- Recuperación de entidades pooled mediante world.reclaimEntity(entity).

Documentar la diferencia de entorno: en desarrollo, World.removeEntity detecta y rechaza la mutación estructural directa durante update; en producción, la deriva al buffer. No eliminar la protección de desarrollo.

## 2.4. Endurecer WorldCommandBuffer.flush()

Archivo: packages/core/src/ecs/WorldCommandBuffer.ts.

Hallazgo: flush intercambia los buffers antes de ejecutar los comandos. Si un comando lanza una excepción, el lote antiguo puede quedar retenido en el buffer reciclado y reaparecer en un flush posterior.

Contrato deseado:

1. Separar el lote que se ejecuta de los nuevos comandos.
2. Ejecutar los comandos en orden.
3. Limpiar siempre el lote ejecutado mediante finally.
4. Propagar la excepción original.
5. No volver a ejecutar comandos del lote fallido.
6. Descartar las operaciones restantes del lote fallido.
7. Definir qué ocurre con comandos encolados durante un flush fallido; recomendación: descartarlos también para evitar que sobrevivan efectos secundarios de un lote abortado.

No presentar flush como una transacción atómica: las operaciones que ya se ejecutaron no se revierten automáticamente.

## Pruebas del CommandBuffer

Crear o ampliar packages/core/tests/CommandBufferConsistency.test.ts:

- Eliminación repetida: un único borrado efectivo.
- Dos sistemas solicitan eliminar la misma entidad.
- Query coherente después de aplicar comandos.
- Reutilización de identificadores y generaciones correctas.
- Un comando falla durante flush: el lote no se repite.
- Flush posterior: solo ejecuta comandos nuevos.
- reclaim repetido: una recuperación por tick.
- Restore después de reclaim: sin estado temporal residual.

Ampliar CollisionPipeline.integration.test.ts para reproducir varias colisiones que intentan destruir la misma entidad durante el mismo tick.

## Definition of Done

- [ ] cachedEntities se invalida al restaurar.
- [ ] Restore AoS y SoA sin world.clear().
- [ ] Queries coherentes inmediatamente después de restore.
- [ ] Snapshots incompatibles se rechazan antes de modificar el estado.
- [ ] Eliminaciones repetidas idempotentes.
- [ ] CommandBuffer no repite lotes después de excepciones.
- [ ] Política de comandos fallidos documentada y probada.
- [ ] Tests de colisiones y pooling correctos.
- [ ] Garantías de rollback existentes preservadas.

---

# I3 — Formalizar los contratos de ejecución

**PR-3:** feat(core): formalize deterministic execution contracts

## 3.1. Ejecución mediante Schedule o manual

Archivos principales:

- packages/core/src/ecs/World.ts
- packages/core/src/ecs/Schedule.ts
- packages/core/src/ecs/System.ts

Problema: Schedule.update() gestiona isUpdating, desbloqueo/bloqueo del RNG, ejecución, flush y avance del tick. Invocar sistemas manualmente no obtiene estas garantías.

Introducir una API pública de contexto manual, con una forma equivalente a:

    world.runManualUpdate(deltaTime, (world, dt) => {
      inputSystem.update(world, dt);
      movementSystem.update(world, dt);
      collisionSystem.update(world, dt);
      gameplaySystem.update(world, dt);
    });

Contrato:

1. Rechazar actualizaciones anidadas.
2. Marcar World.isUpdating.
3. Desbloquear gameplayRandom.
4. Ejecutar un callback síncrono.
5. Bloquear RNG mediante finally.
6. Restablecer isUpdating.
7. Definir y documentar la responsabilidad del tick.
8. Ejecutar un único flush tras ejecución correcta.
9. Si el callback falla, descartar los comandos estructurales añadidos durante esa ejecución y propagar la excepción.

La ejecución manual no debe simular un Schedule completo. No incorpora fases, prioridades, pausas, escalado temporal ni GameplayFreeze. El desarrollador conserva esas responsabilidades.

El mecanismo común de gestión de RNG, flags y checkpoint del CommandBuffer debe compartirse internamente con Schedule para evitar dos implementaciones divergentes.

## 3.2. Contrato de gameplayRandom y renderRandom

Archivo principal: packages/core/src/random/SeededRandom.ts.

Actualmente el RNG de gameplay empieza bloqueado y Schedule lo desbloquea durante la actualización. Schedule mantiene el RNG desbloqueado durante Presentation, lo que permite que sistemas visuales alteren la secuencia autoritativa.

Contrato:

| Contexto | Aleatoriedad |
|---|---|
| Simulation | gameplayRandom |
| Transform | gameplayRandom |
| Collision | gameplayRandom |
| GameRules | gameplayRandom |
| Presentation | renderRandom |
| Renderizado | renderRandom |
| Código externo fuera de ejecución | gameplayRandom bloqueado |

Ajustar Schedule para bloquear gameplayRandom antes de Presentation. Los sistemas visuales utilizarán renderRandom.

Para ejecución manual, el callback representa un contexto autoritativo. El código de presentación se ejecuta fuera de él.

Pruebas:

- RNG comienza bloqueado.
- Schedule lo desbloquea durante la simulación.
- Presentation no puede consumir gameplayRandom.
- Presentation sí puede consumir renderRandom.
- RNG termina bloqueado.
- Las excepciones no dejan el RNG desbloqueado.
- Ejecución manual respeta el contrato.
- Operaciones visuales no alteran secuencias de gameplay.

No modificar el algoritmo Xoshiro128** ni el formato de snapshots de RNG durante esta iniciativa.

## 3.3. Contrato de lectura y modificación de componentes

Archivo principal: packages/core/src/ecs/World.ts.

API existente:

| Método | Responsabilidad |
|---|---|
| getComponent() | Lectura compatible, actualmente con tipo mutable |
| readComponent() | Lectura DeepReadonly |
| getMutableComponent() | Acceso mutable explícito y actualización de versión |
| mutateComponent() | Modificación controlada mediante callback |

Problema: getComponent() devuelve una referencia congelada superficialmente en desarrollo, pero mutable en producción. La firma TypeScript no expresa esa diferencia.

Contrato recomendado:

- Lecturas nuevas mediante readComponent().
- Escrituras normales mediante mutateComponent().
- getMutableComponent() solo para casos excepcionales y justificados.
- Mantener getComponent() por compatibilidad en esta iniciativa.

Migración:

1. Inventariar usos de getComponent().
2. Localizar escrituras directas.
3. Migrar escrituras a mutateComponent().
4. Migrar nuevas lecturas a readComponent().
5. Mantener getComponent() sin cambio disruptivo.
6. Valorar una firma readonly para una futura versión mayor.

Object.freeze() seguirá siendo superficial. DeepReadonly protege en compilación, no ofrece una garantía de congelación profunda en runtime.

Pruebas:

- readComponent rechaza mutaciones en TypeScript.
- mutateComponent actualiza stateVersion.
- mutateComponent actualiza versiones del componente.
- Componentes congelados pueden modificarse mediante el mecanismo controlado.
- Propiedades anidadas respetan el contrato de tipos.
- No existen cambios silenciosos en versiones de estado.

## 3.4. Documentación

Crear packages/core/docs/EXECUTION_CONTRACT.md.

Incluir:

1. Diferencias entre Schedule y ejecución manual.
2. Ciclo de vida de una actualización.
3. Responsabilidad del tick.
4. Política de gameplayRandom y renderRandom.
5. Uso obligatorio de CommandBuffer para cambios estructurales durante sistemas.
6. Diferencias entre lectura y modificación de componentes.
7. Tratamiento de excepciones.
8. Dos ejemplos completos: un juego con Schedule y otro con ejecución manual.

## Definition of Done

- [ ] API pública de ejecución manual.
- [ ] Gestión compartida del contexto.
- [ ] Protección contra llamadas anidadas.
- [ ] RNG bloqueado al salir del contexto.
- [ ] Presentation utiliza RNG visual.
- [ ] Ejecución manual y programada respetan el contrato.
- [ ] Buffer no conserva operaciones de una ejecución fallida.
- [ ] readComponent y mutateComponent documentados.
- [ ] Auditoría de escrituras directas.
- [ ] Tests de tipos y runtime.
- [ ] Documentación terminada.

---

# Secuencia de implementación

I1 es independiente y puede desarrollarse en paralelo con el análisis de I2. Cerrar I2 antes de implementar I3, porque la ejecución manual depende de una política estable para el buffer y las excepciones.

| Entrega | Alcance | Resultado | Estado actual (2027-01-01) |
|---|---|---|---|
| PR-1 | Entry point /simulation | Core independiente | **Implementado** (`packages/core/src/simulation.ts`) |
| PR-2 | Snapshot y CommandBuffer | Estado consistente | **Implementado** (`SnapshotRoundTrip.test.ts`, `WorldCommandBuffer.test.ts`) |
| PR-3 | Ejecución, RNG y componentes | API predecible | **En curso / parcial** (revisar criterios de `I3` en `packages/core/`) |

Cada PR debe permanecer independiente y ser revisable sin necesitar cambios de los siguientes.

# Validación global

Ejecutar como mínimo:

    pnpm --filter=@arcadekernel/core build
    pnpm --filter=@arcadekernel/core typecheck
    pnpm --filter=@arcadekernel/core test
    pnpm check:core-boundaries
    pnpm check:core-barrel
    pnpm typecheck:app

Añadir pruebas específicas de bundle del nuevo entrypoint y regresiones de snapshot, CommandBuffer y ejecución manual. No dar por terminada una iniciativa solo porque compila el paquete; verificar también los consumidores actuales.

# Fuera de alcance

- Reescribir el ECS.
- Sustituir MapStorage o SparseSetStorage.
- Cambiar el algoritmo de RNG.
- Rediseñar el protocolo de networking.
- Modificar la implementación de rollback.
- Rehacer los sistemas de física.
- Migrar todos los videojuegos a la nueva API en una sola entrega.
- Introducir congelación profunda de componentes.
- Crear paquetes independientes para cada módulo opcional.

# Definition of Done global

**Independencia**
- Proyecto externo puede utilizar @arcadekernel/core/simulation.
- No necesita instalar Zod ni msgpackr para ese entrypoint.
- Puede construir una simulación ECS y ejecutar el loop en navegador.
- No depende de ArcadeGames, Expo o React Native.

**Consistencia**
- Restore AoS y SoA sin limpiar previamente el World.
- No existen cachés de entidades pertenecientes a estados anteriores.
- CommandBuffer soporta eliminaciones duplicadas.
- Errores no provocan repetición silenciosa de comandos.
- Validaciones fallidas no dejan el World parcialmente modificado.

**Ergonomía**
- El desarrollador puede utilizar Schedule o ejecución manual.
- RNG tiene un contrato verificable.
- Presentation no altera la secuencia aleatoria del gameplay.
- La modificación de componentes utiliza una API explícita.
- Existen ejemplos y documentación suficientes para utilizar ArcadeKernel sin estudiar su implementación interna.

---

## Registro de ejecución — 21/12/2026

- Rama de trabajo: feat/core-simulation-foundation.
- Base: master en 12a3b1f453054a23e2ed1870877e3ded515cb94f.
- Primer paso I1: preparar el subpath /simulation, su build y una prueba de aislamiento frente a Zod y msgpackr.
- I2 e I3 permanecen pendientes; no se consideran implementadas por haber registrado este plan.


## I3 — Auditoría e implementación inicial

- `WorldCommandBuffer.truncate(length)` ya proporciona el checkpoint necesario para descartar solo los comandos encolados por una actualización manual fallida; no se añade una segunda API.
- Schedule comparte un contexto de ejecución en World y bloquea `gameplayRandom` mientras ejecuta sistemas de Presentation. `renderRandom` continúa disponible.
- El commit diferido posterior a las fases sigue desbloqueando temporalmente `gameplayRandom` porque los blueprints de gameplay pueden necesitar aleatoriedad autoritativa. Los sistemas Presentation no deben encolar blueprints autoritativos que consuman ese stream; las variaciones visuales deben usar `renderRandom`.
- El callback de `runManualUpdate` es síncrono, incrementa un tick autoritativo y no implementa por sí solo pausa, freeze, timeScale ni fases. El llamante es dueño de esas políticas.
- PR independiente contra `master`: `feat/core-manual-execution-master`. La CI solo se dispara para PRs cuyo destino es `master` o `develop`; no se usa una PR apilada para validar este cambio.
## Registro de ejecución — compatibilidad browser de I1

La auditoría del grafo runtime de `@arcadekernel/core/simulation` detectó dos accesos adicionales a `process.env.NODE_ENV` en dependencias directas:
- `packages/core/src/ecs/Query.ts`: evaluación de módulo.
- `packages/core/src/loop/GameLoop.ts`: construcción de GameLoop.

El seguimiento `fix/core-simulation-browser-compat` añade fallback seguro para ambos y una regresión que carga el entrypoint, crea un World y construye GameLoop con `globalThis.process` temporalmente ausente. La ausencia de Zod/msgpackr sigue cubierta por el smoke test existente; el bundle transitivo browser aún requiere una verificación de build específica antes de cerrar I1.


## Registro de ejecución — guarda automatizada de I1

Se añadió `packages/core/scripts/check-simulation-entrypoint.mjs`, ejecutado mediante `pnpm run check:core-simulation-boundary` e integrado en `check:agent-guardrails`.

La comprobación recorre:
- El grafo de imports relativo desde `src/simulation.ts`, incluyendo imports/exportaciones estáticas y llamadas literales a `import()` o `require()`.
- El grafo de imports del artefacto `dist/simulation.js` generado por el build ESM.

Rechaza Zod, msgpackr, módulos built-in de Node, Expo, React Native, Skia y Colyseus. También falla ante imports relativos no resolubles y cuando falta el artefacto compilado, de modo que CI no pueda omitir la comprobación por ausencia de build.

Esta guarda complementa la regresión runtime sin `process` de `SimulationEntrypoint.test.ts`; no sustituye una prueba de integración en una aplicación browser independiente.


## I1 — peer dependency contract

- `zod` (`^4.1.4`) and `msgpackr` (`^1.11.12`) are now declared as optional peer dependencies of the compatibility entrypoint.
- `@arcadekernel/core/simulation` remains free of both packages in its runtime source and compiled ESM dependency graph.
- `packages/core/README.md` distinguishes the recommended lightweight simulation entrypoint from the broader compatibility API and documents which integration requires each optional peer.
## Registro de ejecución — actualización posterior a PR-1

- I1 inicial se integró mediante PR #1301 (merge commit `4ee5c09d0a28a01ded94f132d3a0530156b162c5`).
- La CI principal de PR #1301 terminó correctamente; el job de Sentinel Core & Network Build quedó `skipped` de forma intencionada porque la CI principal posee build y tests de workspace.
- I1 queda **cerrada (2026-12-24)** tras añadir la validación de bundle transitivo browser y consumo aislado (`packages/core/scripts/verify-simulation-consumer.mjs`).
- I2 comienza en `fix/core-snapshot-commandbuffer-consistency`: invalidación de caché, prevalidación de snapshot, seguridad de Trail durante restores fallidos y limpieza de lotes de CommandBuffer tras excepciones.


### I2 — Correcciones derivadas de la primera CI

La primera ejecución completa de CI de PR #1302 detectó dos regresiones en la prevalidación introducida por I2:

- `rngVersion` se validaba todavía después de `restoreSnapshotResources()`. Un snapshot con RNG incompatible podía restaurar recursos antes de lanzar el error. La validación ahora forma parte de `validateWorldSnapshotForRestore()`, antes de cualquier aplicación de recursos o metadatos.
- Las pruebas de replicación JSON demostraron que `JSON.stringify()` convierte los huecos de `generations` en `null`. La validación admite `null` únicamente como representación de un slot ausente y la restauración lo normaliza a una posición vacía, para que `createEntity()` inicialice la generación correctamente.

Se añadió una regresión explícita de snapshot AoS serializado y restaurado mediante JSON. No se modificaron los tests de caracterización que descubrieron la incompatibilidad.

La primera CI de PR #1302 falló en `@arcadekernel/core#test` (3 suites, 15 tests) y en el test de componentes de Arkanoid (1 suite, 6 tests), todos los fallos relacionados con la validación de generaciones JSON, salvo el test que detectó la aplicación anticipada de recursos. La nueva ejecución debe confirmar que ambas causas quedan resueltas.

## Cierre de I1 — bundle transitivo browser y consumidor aislado (2026-12-24)

- Script reproducible: `packages/core/scripts/verify-simulation-consumer.mjs` (`pnpm --filter=@arcadekernel/core check:simulation-consumer` / `pnpm run check:core-simulation-consumer`, integrado en `.github/workflows/ci.yml`).
- El arnés copia únicamente `package.json` y `dist/` de `@arcadekernel/core` a un directorio temporal aislado sin `node_modules` de Expo, React Native, Skia, Colyseus, Zod ni `msgpackr`.
- Validación de tipos (`tsc --noEmit` con `skipLibCheck: false`, `moduleResolution: Node16`, `strict: true` contra `dist/simulation.d.ts`): **PASS**.
- Bundle transitivo browser (`esbuild`, `platform: browser`, `format: esm`, `target: es2022`): **113.89 KB raw (27.52 KB gzip)**, cero imports/requires de `node:*`, `zod`, `msgpackr`, `react-native`, `expo`, `@shopify/react-native-skia` o `@colyseus`.
- Smoke test runtime aislado (`World` + `System` + `SeededRandom` + `GameLoop` + `SnapshotSerializerSoA` + `SnapshotRestoreSoA` + `hashSoA`): `midHash=3e367419`, `finalHash=34edef48`, `tick=102`, `entities=4`, determinismo idéntico tras restore.
- `pnpm --filter=@arcadekernel/core check:simulation-boundary`: **37 archivos fuente / 2 archivos ESM / External ESM imports: none — PASS**.
