# Auditoría y roadmap de la infraestructura multiplayer

**Estado:** MP-01 completada (auditoría documental; solo lectura)  
**Repositorio:** `xavirodriguez/ArcadeGames`  
**Rama base:** `master`  
**HEAD auditado:** `4ee5c09d0a28a01ded94f132d3a0530156b162c5` (21-12-2026)  
**Alcance:** contratos compartidos de red, servidor autoritativo, buffers de input, ACK/replicación, identidad y ciclo de vida.  
**Fuera de alcance de MP-01:** cambios de código de producción y migraciones de juegos.

---

## 1. Objetivo

Convertir el multiplayer de ArcadeKernel en una infraestructura reutilizable entre juegos, sin trasladar reglas específicas de un juego a `@arcadekernel/core` ni duplicar contratos que ya existen.

La separación objetivo es:

- **Core:** tipos y primitivas independientes de plataforma: `InputFrame`, `NetworkTransport`, `World`, buffers y serialización genérica.
- **Network:** predicción, buffers, interpolación y reconciliación genéricas.
- **Network-Colyseus:** adaptación del contrato de transporte a Colyseus.
- **Server:** validación de frontera, identidad de sesión, autoridad, scheduling de inputs y selección/entrega de snapshots.
- **Game:** componentes, acciones semánticas y reglas de autoridad propias del género o del juego.
- **Hook/adaptador cliente:** conexión, conversión de controles a mensajes de red y entrega de actualizaciones al juego; no debe redefinir la semántica del protocolo.

No introducir rollback completo como primer objetivo. Primero hay que garantizar que los inputs aceptados, los ticks y las líneas base de replicación tengan semántica inequívoca.

## 2. Resumen ejecutivo

| ID | Hallazgo | Severidad | Estado |
|---|---|---:|---|
| MP-A01 | La deduplicación del input se ejecuta después de escribir en los buffers; un frame duplicado o antiguo puede sobrescribir uno aceptado. | Alta | Verificado |
| MP-A02 | El ACK del cliente expresa `stateVersion`, mientras el servidor delta espera un `replicationSequence`; el mensaje delta no incluye esa secuencia. | Alta | Verificado |
| MP-A03 | `sync_tick` consume campos de cliente sin validación runtime de esquema ni límite superior de ACK. | Media-alta | Verificado |
| MP-A04 | Identidad de gameplay y sesión de transporte solo se separan explícitamente en Asteroids; el lifecycle compartido no limpia todos los metadatos de sesión. | Media | Verificado con alcance |
| MP-A05 | `BaseRoom` mantiene un timestep por defecto de `16.66`, aunque los consumidores de simulación esperan segundos. Las salas activas inspeccionadas lo sobrescriben. | Media | Verificado |
| MP-A06 | La documentación describe una ruta genérica de predicción/reconciliación cuya integración productiva no queda demostrada por los call sites encontrados. | Investigación | Evidencia incompleta |

**Prioridad de trabajo:** resolver MP-A01 y MP-A02 antes de ampliar predicción, rollback o funcionalidades por juego.

## 3. Evidencia por hallazgo

### MP-A01 — Deduplicación tardía y sobrescritura de input

**Verificado en el HEAD auditado.**

En `server/src/BaseRoom.ts`:

1. `handleInputMessage()` valida el frame con `InputFrameSchema` y lo sanitiza (aprox. líneas 183–219).
2. Valida la ventana respecto a `currentServerTick` mediante `InputValidator.validateFrame(finalFrame, currentServerTick, maxInputTickLead)`.
3. Escribe el frame en el buffer global y el buffer del cliente (líneas 226–235).
4. Solo después consulta `clientTickHistory` y descarta `rawFrame.tick <= lastClientTick` (líneas 239–243).

En `packages/network/src/InputRingBuffer.ts`, `set()` asigna directamente el slot indexado por tick. No rechaza un frame que tenga el mismo tick que el ya almacenado. `get()` solo comprueba que el tick del objeto almacenado coincida con el tick solicitado; no evita sobrescrituras del mismo tick.

**Consecuencia:** si el servidor ya aceptó un frame futuro para un jugador, una segunda trama con el mismo tick y distinto contenido puede reemplazarlo antes de que la deduplicación retorne. También puede sobrescribirlo un frame fuera de orden que supere la ventana respecto al tick del servidor, pero no la marca de agua de ese cliente.

La validación semántica actual compara el tick con el tick de servidor, no con el último tick aceptado de ese cliente. Son dos reglas distintas y deben mantenerse separadas.

**Cobertura encontrada:** `server/src/__tests__/BaseRoomInputValidator.test.ts` verifica el aislamiento de `allowedActions` por sala, pero no caracteriza duplicados ni reordenamientos en la ruta real de `handleInputMessage`. `AsteroidsRoom.test.ts` cubre input autoritativo válido, no la sobrescritura por duplicado.

**Corrección objetivo:**

- Validar monotonía por cliente antes de escribir en cualquier buffer.
- Mantener la validación independiente de la ventana permitida respecto al servidor.
- Actualizar la marca de agua solo cuando el frame haya superado todas las validaciones y vaya a aceptarse.
- No cambiar `InputRingBuffer.set()` para introducir reglas de sesión que pertenecen a la sala.
- Añadir pruebas que envíen un frame válido y después un duplicado/out-of-order con contenido distinto; el frame almacenado debe permanecer idéntico.
- Cubrir además el límite de ticks futuros, el límite inferior y el wrap del ring buffer.

**Observación asociada:** `BaseRoom.inputBuffer` (global) se escribe y limpia, pero `collectInputsForTick()` consume los buffers por sesión. La búsqueda de referencias de código solo encontró declaración, escritura y limpieza en `BaseRoom`; no se ha eliminado porque antes debe verificarse que ningún consumidor indirecto o subclass dependa de él. Eliminarlo sería una limpieza separada, no parte del fix de deduplicación.

### MP-A02 — ACK delta con semántica incompatible

**Verificado para la ruta `replicationMode: "delta"`. No afecta al modo predeterminado `binary` de Asteroids.**

Servidor:

- `server/src/replication/ReplicationHelpers.ts::sendDeltaState()` obtiene `sequence = ackTracker.nextSequence(sessionId)`.
- Lee `baselineAck = ackTracker.getLastAckedSequence(sessionId)`.
- Entrega ambos valores a `NetworkDeltaSystem.generateDelta()`.
- Envía `world_delta` con `protocolVersion`, `tick` y `delta`, pero no incluye `sequence`.

Core:

- `ReplicationStateTracker` indexa los estados enviados mediante el número de secuencia de replicación.
- `NetworkDeltaSystem.generateDelta()` interpreta el ACK como la secuencia cuyo snapshot puede servir de baseline.
- `ClientAckTracker` mantiene `currentSeq` y `lastAck` independientes del `stateVersion` del World.

Cliente:

- `src/hooks/useMultiplayer.ts::createWorldDeltaHandler()` lee `parsed.stateVersion`.
- Cuando cambia, envía `lastAckedVersion` mediante `sync_tick`.
- `createWorldDeltaBinHandler()` repite ese contrato.
- El payload JSON `WorldDeltaMessage` no declara `sequence`.
- El hook no envía `sequence` en los mensajes iniciales ni periódicos de `sync_tick`.

Servidor receptor:

- `BaseRoom.handleSyncTickMessage()` envía `data.sequence` a `ackTracker.recordAck()` cuando está presente.
- `lastAckedVersion` solo se guarda en `clientAcks`; la búsqueda no encontró consumidores de ese mapa.
- `sendDeltaState()` usa `ackTracker`, no `clientAcks`.

**Consecuencia:** el hook integrado no confirma la secuencia emitida por `ClientAckTracker`. Para un cliente que use la estrategia delta, el ACK de replicación permanece en cero; el servidor fuerza snapshots completos y `ReplicationStateTracker.prune()` no puede podar las entradas del historial. El test de `DeltaReplicationStrategy` simula el ACK llamando directamente a `ackTracker.recordAck("client-1", 1, 1)`, por lo que no prueba el contrato real hook-servidor.

**Corrección objetivo:**

- Diferenciar de forma explícita `simulationTick`, `replicationSequence` y `stateVersion`.
- Incluir `replicationSequence` en cada mensaje replicado que necesite ACK.
- Hacer que el cliente confirme esa secuencia exacta, no el `stateVersion`.
- Conservar `stateVersion` como versión del contenido/base del World, no como identificador de transporte.
- Rechazar ACK negativos, no enteros, duplicados regresivos y ACK superiores a la última secuencia enviada.
- Definir límites de historial y limpieza de sesiones en el tracker.
- Añadir una prueba de integración que conecte el mensaje real de salida con el ACK recibido y demuestre: snapshot inicial completo → ACK de secuencia → delta sobre la baseline reconocida.

**Modo binario:** `BinaryReplicationStrategy` envía snapshots binarios filtrados y no usa `ClientAckTracker` ni `ReplicationStateTracker` para su flujo actual. Debe documentarse como modalidad de snapshots completos/filtrados hasta que exista un contrato distinto de entrega y confirmación; no asumir que ya se beneficia del protocolo delta.

### MP-A03 — `sync_tick` sin validación runtime suficiente

**Verificado; ya estaba señalado en `production/release/rehearsal-2026-12.md` como S-1a.**

`BaseRoom.handleSyncTickMessage(client, data: SyncTickData)` recibe un mensaje externo. El tipo TypeScript no valida el payload en runtime. Se consumen `lastAckedVersion` y `sequence` sin comprobar forma, tipo, integralidad o rango. Solo `timestamp` tiene una comprobación explícita de número finito y positivo.

Esto permite valores malformados en los campos de ACK. En particular, un ACK superior a la secuencia enviada puede dejar el tracker apuntando a una baseline inexistente y provocar resíncronizaciones completas; el servidor no debe confiar en que el cliente solo enviará valores generados por el hook oficial.

**Corrección objetivo:**

- Crear un esquema runtime de `SyncTickData` en la frontera de servidor.
- Validar `protocolVersion`, timestamp y cada ACK antes de mutar mapas o trackers.
- Limitar el ACK de replicación a la última secuencia efectivamente emitida para esa sesión.
- Rechazar el mensaje completo o ignorar los campos inválidos según una política explícita y consistente.
- Añadir pruebas de `NaN`, infinito, string, decimal, negativo, ACK pasado y ACK futuro.
- No actualizar actividad ni baseline cuando el mensaje sea inválido.

El esquema debe representar el protocolo que se acuerde en MP-03; no conservar `lastAckedVersion` como alias ambiguo de una secuencia.

### MP-A04 — Identidad y ciclo de vida de sesión

**Verificado con alcance por juego.**

En `BaseRoom`, los mapas de input, entidades, historial de ticks y ACK se indexan por `client.sessionId`. Ese identificador es adecuado para enrutar mensajes durante una conexión, pero no debe convertirse implícitamente en identidad de gameplay.

Asteroids ya implementa una separación explícita:

- `AsteroidsRoom.sessionPlayerIds` resuelve `sessionId → playerId`.
- `playerId` se asigna de forma determinista dentro de la sala (`player-1`, `player-2`, …).
- `PlayerOwner.playerId` representa identidad de gameplay.
- `Ship.sessionId` conserva el dato de transporte para localizar la nave propia replicada.

Esta distinción está protegida además por `docs/agents/types-ledger.md` (entrada de identidad C1, 14-12-2026). No trasladar `Ship.sessionId` ni el modelo Asteroids a Core.

En las salas de Geometry Wars y Space Invaders inspeccionadas, el estado del jugador sí conserva `sessionId`; no se encontró un bridge común equivalente a C1. Por tanto, la abstracción común de identidad sigue pendiente.

En el lifecycle:

- `BaseRoom.onLeave()` elimina el buffer de input y espera reconexión hasta 10 segundos; si no se recupera, llama a `cleanupClient()`.
- `cleanupClient()` elimina entidad, buffers, ACK map y `newClients`.
- No elimina `clientTickHistory`.
- `ClientAckTracker` y `ReplicationStateTracker` no exponen un método de eliminación por sesión en las APIs inspeccionadas.
- `clientAcks` solo se escribe y no tiene consumidores encontrados.

Esto deja metadatos de sesión innecesarios en salas longevas tras desconexiones definitivas. El comportamiento exacto de reconexión y los callbacks de Colyseus deberán caracterizarse con pruebas de sala, sin asumir que una nueva conexión equivale a una nueva identidad de jugador.

**Contrato objetivo:**

- `playerId`: identidad estable de jugador dentro de la partida/sala.
- `sessionId`: identidad de conexión Colyseus; clave para routing mientras la sesión viva.
- `Entity`: identificador local ECS, nunca identidad de usuario ni clave wire persistente por sí sola.
- token de reconexión: credencial de transporte temporal, no identidad de gameplay.
- Reconexión temporal conserva jugador/entidad según la política de sala; salida definitiva limpia todos los recursos de sesión.
- Los adaptadores de cada juego mapean la identidad común a sus componentes, sin forzar componentes de Asteroids en otros juegos.

**Pruebas necesarias:** join, drop, reconexión dentro/fuera de grace period, nuevo sessionId, expiración, limpieza de buffers/ACKs/tracker/entidad y prevención de doble spawn.

### MP-A05 — Unidad del timestep en BaseRoom

**Verificado; mitigado por overrides en las tres salas de simulación inspeccionadas.**

`BaseRoom.fixedTimeStep` vale `16.66`, pero `runSimulationStep()` pasa ese valor directamente al motor. La simulación ECS consume delta en segundos. Asteroids y Space Invaders fijan `1 / 60`; Geometry Wars hace lo mismo durante setup. Existen pruebas de regresión para esos valores.

El default de la clase base sigue siendo peligroso para cualquier sala futura que olvide sobrescribirlo.

**Corrección objetivo:** expresar el contrato común en segundos y fijar un default coherente de `1 / 60`, o exigir que cada sala declare explícitamente su timestep. Eliminar overrides duplicados solo después de comprobar el contrato de todos los motores. Añadir un test de la clase base y mantener las pruebas por sala como guard de integración.

### MP-A06 — Predicción y reconciliación: integración por demostrar

Las utilidades `RemoteInputPredictor` y `PredictionBuffer` existen en `packages/network`. La búsqueda de instanciaciones productivas no encontró call sites que las construyan; los resultados mostraron principalmente las definiciones y documentación. En cambio, hay juegos que registran `LocalPredictionSystem` y `RemoteInterpolationSystem`, y `NetworkController` está integrado en varios juegos.

El hook `useMultiplayer` mantiene su propio `inputBufferRef` como array limitado a 120 frames, mientras `BaseRoom` crea buffers por cliente con capacidad 2048 y `InputRingBuffer` usa 256 como capacidad por defecto.

La documentación de arquitectura describe una ruta de predicción/reconciliación más completa que los call sites hallados. No asumir que rollback completo funciona end-to-end por el hecho de que existan sus primitivas.

**Acción:** inventariar call sites reales de cada juego y clasificar la modalidad que usa: autoridad servidor + snapshot, predicción local, interpolación remota, replay o rollback/re-simulación. Verificarlo en tests de integración; alinear después la documentación con la capacidad comprobada.

---

## 4. Contrato multiplayer objetivo

Este contrato guía la evolución; no afirma que todas sus partes estén implementadas hoy.

| Concepto | Propietario | Semántica |
|---|---|---|
| `playerId` | Juego/sala | Identidad de gameplay estable durante la partida. |
| `sessionId` | Transporte/servidor | Identifica una conexión y enruta sus mensajes. |
| `simulationTick` | Simulación autoritativa | Tick entero, monotónico, que identifica el estado simulado. |
| `InputFrame.tick` | Cliente + servidor | Tick objetivo al que pertenece un input; el servidor valida ventana y monotonía por sesión. |
| `replicationSequence` | Servidor de replicación | Número monotónico por cliente para cada actualización confirmable. |
| `stateVersion` | World/snapshot | Versión del estado ECS usada para formar y resolver baselines; no es un ACK de transporte. |
| `protocolVersion` | Protocolo | Versión del formato/semántica de los mensajes; se valida en cada frontera. |
| `Entity` | World | Identificador de entidad local del ECS; no se reutiliza como identidad de usuario. |

### Invariantes

1. Un frame rechazado no cambia ningún buffer, watermark ni estado de jugador.
2. Un tick de cliente aceptado no puede sobrescribirse mediante otro frame del mismo tick.
3. El servidor aplica inputs en su tick objetivo; un input futuro nunca se aplica antes de tiempo.
4. Los ticks de simulación avanzan solo por el loop autoritativo y usan segundos como unidad de delta.
5. Cada ACK corresponde a una secuencia enviada y conocida por el servidor.
6. Un ACK no puede retroceder ni superar lo que el servidor ha enviado.
7. Un delta solo se construye a partir de una baseline que el cliente confirmó.
8. Una baseline perdida, incompatible o caducada fuerza un snapshot completo y una nueva negociación de baseline.
9. El cliente no envía posiciones ni estado ECS autoritativo; envía intención/input.
10. Una desconexión temporal y una salida definitiva tienen políticas de limpieza distintas y verificables.
11. El transporte y los mensajes se validan en runtime; TypeScript no es una frontera de seguridad.
12. Las reglas específicas de acciones, componentes, autoridad y ownership siguen perteneciendo a cada juego.

## 5. Roadmap de implementación

Las fases se separan para que cada PR pueda revisarse y revertirse sin migrar varios juegos a la vez.

### MP-02 — Input pipeline consistente (P0)

**Objetivo:** garantizar una única aceptación por sesión y tick, sin sobrescrituras.

Alcance:
- Mover la deduplicación por cliente antes de las escrituras.
- Diferenciar validación de ventana de servidor y watermark de cliente.
- Definir explícitamente política para duplicados, out-of-order y ticks demasiado futuros/pasados.
- Aclarar si las acciones desconocidas se filtran o rechazan: el comentario de `BaseRoom` indica filtrado, mientras `InputValidator` documenta rechazo. Unificar contrato y tests.
- Auditar `inputBuffer` global y quitarlo únicamente si el grafo de referencias confirma que es código muerto.
- No hacer que `InputRingBuffer` conozca sesiones o políticas de gameplay.

Pruebas:
- Frame válido almacenado.
- Mismo tick y contenido distinto: no sobrescribe.
- Tick anterior: no sobrescribe.
- Tick fuera de ventana futura: rechazado sin mutación.
- Frame malformado/axes inválidos/acción no permitida: resultado según política documentada.
- Dos clientes pueden usar el mismo número de tick sin interferirse.
- Wraparound del ring buffer sin colisiones silenciosas.

**DoD:** todos los invariantes 1–3 pasan; regresión integrada sobre la sala real/harness que usa los métodos protegidos sin sustituir el bootstrap ECS.

### MP-03 — Secuencias de replicación y ACK (P0)

**Objetivo:** cerrar el contrato de entrega delta, baseline y recuperación.

Alcance:
- Diseñar un payload compartido con tick, sequence, protocolVersion y contenido.
- Incluir sequence en mensajes JSON delta y en binarios si requieren confirmación.
- ACK explícito con replicationSequence.
- Separar ack de secuencia del estado versionado de World.
- Validar ACK en el servidor contra rango emitido.
- Podar historial tras ACK válido y acotar historial ante pérdida de ACK.
- Definir full snapshot inicial, baseline, delta incremental, resync y timeout.
- Decidir si el modo binario tendrá ACK/baseline o seguirá siendo snapshot completo filtrado; no mezclar ambos contratos accidentalmente.

Pruebas:
- Full inicial → ACK real → delta pequeño.
- ACK duplicado/regresivo/futuro/malformado.
- Paquete perdido, ACK perdido y baseline caducada.
- Cambio estructural que exige full.
- Reconexión con baseline obsoleta.
- Historial de secuencias con límite y limpieza por sesión.

**DoD:** la integración cliente-servidor prueba el mismo contrato wire; el modo delta no depende de invocar `recordAck()` manualmente desde un test.

### MP-04 — Identidad y lifecycle comunes (P1)

**Objetivo:** separar jugador, sesión y entidad sin imponer un modelo de juego.

Alcance:
- Definir contratos mínimos de identidad y mapping en el límite de sala.
- Preservar el bridge de Asteroids como implementación concreta, no como componente obligatorio de Core.
- Definir grace period, reconexión, salida final, expiración y rejoin.
- Añadir cleanup por sesión a trackers y mapas o justificar explícitamente su ciclo de vida.
- Retirar metadatos sin consumidores (`clientAcks`) después de demostrar su inutilidad.
- Formalizar el rol de host/autoridad solo donde los mensajes de sala lo requieran.

Pruebas:
- Dos sesiones no comparten entidad, input, ACK ni identidad.
- Reconnection mantiene la identidad prevista y no duplica el spawn.
- Expiración limpia maps, rings, tracker entries, entidad y estado de jugador.
- Nuevo jugador recibe nueva identidad según la política de sala.
- Limpieza idempotente.

**DoD:** ningún metadato de sesiones definitivas queda retenido por trackers o mapas comunes; cada juego declara su adaptador de identidad.

### MP-05 — Protocolo, sincronización y seguridad de frontera (P1)

**Objetivo:** hacer explícita la versión y las reglas de sincronización.

Alcance:
- Definir schemas runtime de mensajes cliente-servidor y servidor-cliente.
- Validar protocolVersion y rechazar versiones incompatibles con respuesta identificable.
- Definir timestamp como telemetría/RTT, nunca como autoridad de simulación.
- Separar localTick, serverTick, inputTick y replicationSequence.
- Limitar tamaño/elementos de acciones, axes y payloads.
- Aplicar rate limits y controles de acceso acordes al modelo de despliegue (LAN frente a servidor público); no asumir seguridad por usar Colyseus.
- Resolver la política de acciones desconocidas: drop o reject, una sola semántica contractual.

Pruebas:
- Mensajes de versión incorrecta, campos ausentes, extras según política, números no finitos, enteros fuera de rango y payload excesivo.
- Sync tick reordenado/no monotónico.
- Timestamp absurdo no altera el reloj autoritativo.
- Mensajes inválidos no actualizan actividad ni ACK.

**DoD:** cada mensaje externo tiene schema, límites y política de error cubiertos por pruebas.

### MP-06 — Predicción, reconciliación e interpolación (P2)

**Objetivo:** declarar y probar qué modalidad ofrece cada juego.

Alcance:
- Mapear consumidores productivos de `NetworkController`, `LocalPredictionSystem`, `RemoteInterpolationSystem`, `RemoteInputPredictor`, `PredictionBuffer` e `InputRingBuffer`.
- Aclarar diferencia entre predicción de input, predicción física, interpolación remota y rollback.
- Definir el propietario de cada paso del World para evitar doble simulación.
- Comparar capacidades documentadas con las rutas reales y corregir docs.
- No introducir rollback global hasta que MP-02 y MP-03 sean estables.

Pruebas:
- Predicción local sin doble aplicación.
- Snapshot autoritativo corrige divergencia.
- Interpolación remota no cambia estado autoritativo.
- Pérdida/reordenación de snapshots.
- Replay determinista para las modalidades que prometan esa garantía.

**DoD:** cada juego declara una modalidad real y tiene al menos una prueba integrada que verifica su contrato.

### MP-07 — Integración vertical y adopción (P1, tras MP-02/03)

**Objetivo:** demostrar que la infraestructura común funciona fuera del test unitario.

Orden propuesto:
1. Asteroids como referencia de identidad y autoridad más completa.
2. Space Invaders y Geometry Wars como validación de contratos compartidos.
3. Auditar Pong y Flappy Bird por separado: los handlers actuales observados son no-op y no deben presentarse como multiplayer funcional hasta integrar gameplay.
4. Añadir test de sala con dos clientes y ciclo real de conexión cuando el entorno lo permita.

Métricas y observabilidad:
- input received / accepted / rejected con razón;
- input tick lead y antigüedad;
- serverTick y drift local;
- replicationSequence sent / acked;
- porcentaje de full snapshots frente a deltas;
- tamaño y tiempo de serialización;
- baseline resets y resync;
- reconexiones, expiraciones y sesiones limpias.

**DoD:** pruebas de integración por juego y evidencia de red real separadas de mocks in-process. No llamar E2E a un test que solo invoca clientes mock en la misma JVM.

---

## 6. Orden recomendado y criterios de no-regresión

Orden de dependencias:

`MP-02 Input → MP-03 ACK/replicación → MP-04 Identity/Lifecycle → MP-05 Protocolo/seguridad → MP-06 Predicción → MP-07 Adopción por juegos`

Se puede avanzar la auditoría documental de MP-04/05 en paralelo, pero no mezclar cambios de runtime de input, ACK e identidad en un único PR.

No introducir todavía:
- rollback completo o predicción de todo el World;
- transporte distinto de Colyseus;
- componentes de identidad de Asteroids dentro de Core;
- mensajes de posición enviados por el cliente;
- una reescritura de todas las salas;
- cambios al algoritmo ECS para compensar errores de contrato de red.

Cada fase debe incluir pruebas de regresión y actualizar la documentación pertinente. Una fase no se considera cerrada por compilar; requiere evidencia de la ruta cliente-servidor afectada.

## 7. Validación y estado de ejecución

**Inspeccionado directamente en `master` a `4ee5c09`:**
- `AGENTS.md` y `docs/agents/OPERATING_CONTRACT.md`.
- `packages/core/src/network/{NetTypes,InputValidator}.ts`.
- `packages/network/src/InputRingBuffer.ts`.
- `server/src/{BaseRoom,AsteroidsRoom,GeometryWarsRoom,SpaceInvadersRoom}.ts`.
- `server/src/replication/{ReplicationStrategy,ReplicationContracts,ReplicationHelpers,DeltaReplicationStrategy,BinaryReplicationStrategy}.ts`.
- `packages/core/src/network/MultiplayerSystems.ts`.
- `src/hooks/useMultiplayer.ts`.
- Tests de validación, sala Asteroids y estrategias de replicación.
- Registros existentes `docs/agents/asteroids-multiplayer-investigation.md`, `docs/agents/asteroids-gameplay-ledger.md`, `docs/agents/types-ledger.md` y `production/release/rehearsal-2026-12.md`.

**No verificado en MP-01:**
- No se ejecutó Jest, typecheck ni CI: esta entrega es una auditoría documental realizada mediante lectura remota del repositorio.
- No se ejecutó una sesión multiplayer con sockets reales ni una prueba de latencia/pérdida de paquetes.
- No se ha modificado código productivo, schemas, tests ni comportamiento de ningún juego.
- Las búsquedas de call sites de predicción son evidencia de búsqueda en el branch por defecto, no una prueba formal de ausencia de uso dinámico.

**Cierre MP-01:** auditoría y roadmap registrados. El siguiente cambio de runtime recomendado es MP-02, con un test de regresión que reproduzca la sobrescritura por input duplicado antes de corregir el orden de validación/escritura.
