# MP-04 — Identidad y lifecycle comunes: auditoría documental y plan de ejecución

**Estado:** Auditoría completada (solo lectura); decisiones pendientes de aprobación
**Repositorio:** `xavirodriguez/ArcadeGames`
**Base auditada:** `master` @ `3b28bcbc` (rama `docs/mp-04-identity-lifecycle-audit`). MP-02 está fusionado; MP-03 (rama `fix/mp-03-replication-sequence-ack`, pendiente de PR) añade limpieza de trackers en `cleanupClient` y elimina `clientAcks` — ambos relevantes para este inventario y señalados donde aplica.
**Alcance:** modelos de identidad por sala, ciclo de vida de conexión (join/drop/reconexión/expiración), inventario de estado por sesión y su cobertura de limpieza, política de host/autoridad.
**Fuera de alcance MP-04 (documental):** cambios de código de producción; tokens de reconexión/auth; migración cross-sala.

---

## 1. Objetivo

Separar jugador, sesión y entidad sin imponer un modelo de juego: `playerId` (identidad de gameplay estable), `sessionId` (clave de transporte), `Entity` (id local ECS) con políticas explícitas de reconexión, expiración y limpieza — sin trasladar componentes de Asteroids a Core ni duplicar contratos existentes.

## 2. Inventario del estado actual

### 2.1 Modelo de identidad por sala

| Sala | Identidad de gameplay | Puente identidad→juego | Evidencia |
|---|---|---|---|
| Asteroids | `playerId` (`player-1`, `player-2`, …) | **C1**: `sessionPlayerIds` (sessionId→playerId); `PlayerOwner.playerId` es identidad de gameplay; `Ship.sessionId` solo transporte | `AsteroidsRoom.ts:36-38,176-198,200-203,217-227`; protegido por `types-ledger.md` (entrada C1) |
| Geometry Wars | `sessionId` directo | Ninguno | `GeometryWarsRoom.ts:62-63,73` — `state.players` clave sessionId; nombre por defecto `Player ${sessionId}` filtra el id de transporte |
| Space Invaders | `sessionId` directo | Ninguno | `SpaceInvadersRoom.ts:103-104,110` — igual patrón; balas de jugador con `ownerId: "player"` literal (`:195`), sin atribución por jugador |
| Pong | — (sin estado de jugador) | — | `PongRoom.ts:21-25` — spawn/despawn/sync no-op; multiplayer no funcional |
| Flappy Bird | `sessionId` como clave de schema | — | `FlappyBirdRoom.ts:25-31` — `state.birds` clave sessionId; sin entidad ECS |

### 2.2 Ciclo de vida (único en `BaseRoom`; ninguna sala sobrescribe `onJoin`/`onLeave`)

| Fase | Comportamiento actual |
|---|---|
| `onJoin` | Crea ring buffer de input, marca `newClients`, llama `spawnPlayer` → `playerEntities` |
| `onLeave` | Borra el buffer de input de inmediato (anti ghost-inputs); `allowReconnection(client, 10)`; si la reconexión falla → `cleanupClient` |
| Reconexión dentro del grace (10 s) | Colyseus vuelve a llamar `onJoin` con el **mismo** `sessionId`; los trackers (MP-03) y `sessionPlayerIds` (Asteroids) conservan identidad |
| `cleanupClient` (salida definitiva) | `despawnPlayer` + `state.players.delete` + `playerEntities` + `inputBuffers` + `ackTracker.removeSession` + `replicationStateTracker.removeSession` + `newClients` (limpieza de trackers: MP-03) |
| Expiración del grace | Equivale a salida definitiva (`cleanupClient`) |

### 2.3 Estado por sesión y cobertura de limpieza

| Estado | Propietario | ¿Limpieza en salida definitiva? | Notas |
|---|---|---|---|
| `inputBuffers` | BaseRoom | ✅ | |
| `playerEntities` | BaseRoom | ✅ | |
| `newClients` | BaseRoom | ✅ | |
| `ackTracker` | BaseRoom/core | ✅ (MP-03) | |
| `replicationStateTracker` | BaseRoom/core | ✅ (MP-03) | |
| `state.players` (schema) | BaseRoom | ✅ | |
| `sessionPlayerIds` | AsteroidsRoom | ✅ `despawnPlayer` | Reconexión dentro del grace conserva `playerId` |
| `stateHistory` (30 ticks) | AsteroidsRoom | autofrenado | Clave por tick, acotado |
| `replayFrames` (18000) | AsteroidsRoom | autofrenado | Acotado |
| `NetworkMetricsCollector` | AsteroidsRoom | ✅ n/a | Verificado: sin datos por sesión (contadores agregados) |
| `NetworkBudgetManager.cursors` | AsteroidsRoom/core | ❌ **F4** | Un número por sesión; sin `removeSession` |
| `state.birds` | FlappyBirdRoom | ✅ `despawnPlayer` | |
| `clientAcks` | — | — | **Eliminado en MP-03** (item MP-04 ya cumplido) |

## 3. Hallazgos

| ID | Hallazgo | Severidad | Estado |
|---|---|---:|---|
| MP-A07 | El spawn de reconexión no es idempotente: `onJoin`→`spawnPlayer` se re-ejecuta y la entidad anterior queda huérfana (Asteroids/SI) o el wipe destruye otros jugadores (GW) | Alta | Verificado |
| MP-A08 | No existe contrato común de identidad: solo Asteroids separa `sessionId` de `playerId`; GW/SI incrustan `sessionId` en estado de gameplay y nombres | Media | Verificado |
| MP-A09 | La semántica del grace period (10 s, qué persiste, qué se limpia, rejoin tras expirar) es implícita y no está documentada ni testeada | Media | Verificado |
| MP-A10 | `NetworkBudgetManager.cursors` retiene un cursor por sesión definitiva (sin `removeSession`) | Baja | Verificado |
| MP-A11 | `spawnPlayer(client, validOptions: any)` y `onCreate(options: any)` en GW/SI: deuda de tipado en la frontera de opciones (BaseRoom ya valida con `BaseJoinOptionsSchema`) | Baja | Verificado |
| MP-A12 | No hay patrón de host/autoridad en ninguna sala; nada que formalizar por ahora | Info | Verificado (búsqueda sin hallazgos) |

### MP-A07 — Spawn no idempotente en reconexión (Alta)

Colyseus vuelve a invocar `onJoin` con el mismo `sessionId` cuando el cliente reconecta dentro del grace. `BaseRoom.onJoin` llama `spawnPlayer` sin comprobar si ya existe una entidad viva para esa sesión:

- **Asteroids** (`AsteroidsRoom.ts:154-198`): el slot de jugador es idempotente (`findPlayerSlotByPlayerId` + reutilización de `playerId`), pero `createShip` es incondicional → **entidad de nave duplicada**. La nave anterior queda en el mundo (sigue simulándose y replicándose como fantasma; ya no recibe inputs porque `onLeave` borró su buffer) y `cleanupClient` final solo elimina la nueva (`playerEntities` fue sobrescrito) → la nave vieja queda huérfana permanentemente.
- **Space Invaders** (`SpaceInvadersRoom.ts:99-120`): mismo patrón — entidad nueva, anterior huérfana.
- **Geometry Wars** (`GeometryWarsRoom.ts:54-59`): `spawnPlayer` **elimina todas las entidades con componente `"Player"` en cada join** (`world.query("Player")` → `removeEntity`). Verificado que las entidades de jugador llevan ese componente (`GeometryWarsGame.ts:288,301`): en una sesión de 2 jugadores, la entrada del segundo **destruye la entidad del primero**. El único caso correcto es la propia reconexión (borra la entidad vieja del que reconecta).
- **Flappy Bird**: idempotente por construcción (`state.birds.set(sessionId, …)` sobrescribe; sin entidad).

**Corrección objetivo (MP-04):** `spawnPlayer` debe ser idempotente por `(sessionId)`: si `playerEntities` tiene una entidad viva para la sesión (reconexión dentro del grace), reutilizarla (reposicionar si la política lo pide) en vez de crear un duplicado; si la entidad murió o fue despawned, respawnar. Eliminar el patrón wipe-all de GW (sustituir por lógica por sesión).

### MP-A08 — Contrato común de identidad (Media)

El contrato objetivo MP-01 ya define `playerId`/`sessionId`/`Entity`. Hoy solo Asteroids lo implementa (C1). GW/SI usan `sessionId` como identidad de gameplay (mapas de schema, nombres visibles). El plan no debe trasladar componentes de Asteroids a Core: cada juego declara su adaptador de identidad; el bridge C1 queda como implementación de referencia.

**Decisión pendiente (Q2 abajo):** ¿GW/SI adoptan el puente `playerId` ahora (migración por juego) o se documenta `sessionId` como identidad opaca aceptable mientras el juego no requiera identidad estable entre sesiones?

### MP-A09 — Semántica del grace period (Media)

Implícita: 10 s fijos (`BaseRoom.onLeave`); buffer de input borrado al desconectar; entidad/schema/trackers persisten durante el grace; salida definitiva limpia todo; rejoin tras expirar = nuevo `sessionId` = nueva identidad (Asteroids: `player-N++`, el contador de jugadores crece — sin reutilización de plazas abandonadas). Ningún test cubre el ciclo reconectar-reenraltar (los tests mockean `allowReconnection` solo para el rechazo).

**Corrección objetivo:** documentar la política (duración, qué persiste, qué se limpia) y cubrirla con tests de sala: reconexión dentro/fuera del grace, nuevo sessionId, expiración, no-doble-spawn, limpieza idempotente.

### MP-A10 — Fuga de cursor en `NetworkBudgetManager` (Baja)

`MultiplayerSystems.ts:363-436`: `cursors: Map<string, number>` sin método de eliminación. Una entrada por sesión definitiva permanece en salas longevas. **Corrección:** `removeSession(sessionId)` + cableado en la salida definitiva. `NetworkBudgetManager` lo posee AsteroidsRoom (binary/budget modes), así que la limpieza requiere un hook de sala (ver §4.4).

### MP-A11 — `any` en la frontera de opciones de GW/SI (Baja)

`GeometryWarsRoom.ts:44,54` y `SpaceInvadersRoom.ts:45,99`: `options: any` / `validOptions: any`. `BaseRoom.onJoin` ya parsea con `BaseJoinOptionsSchema` y pasa opciones validadas; los parámetros deberían tiparse (`unknown` o la forma del schema). Cuenta contra el typecast-ratchet si se corrige mal; hacer con tipos correctos, no casts.

### MP-A12 — Host/autoridad (Info)

Búsqueda sin hallazgos (`host`/`isHost`/`authority` en `server/src/*.ts`): ninguna sala requiere rol de host. MP-04 lo deja documentado como "no requerido" en vez de formalizar algo hipotético.

## 4. Contrato y plan propuestos (para aprobación)

### 4.1 Contrato de identidad en la frontera de sala (sin componentes en Core)

| Concepto | Propietario | Semántica |
|---|---|---|
| `sessionId` | Transporte/servidor | Clave de routing Colyseus; válida mientras la sesión viva; nunca identidad de gameplay persistente |
| `playerId` | Juego/sala | Identidad de gameplay estable dentro de la sala; política de asignación por sala (Asteroids: orden de join `player-N`; GW/SI: según Q2) |
| `Entity` | World | Id ECS local; jamás identidad de usuario ni clave wire persistente por sí sola (GW/SI ya clavean entidades de schema por `entity.toString()` — aceptable como clave local-wire, documentado como no persistente) |

Cada juego declara su adaptador de identidad mapeando el contrato común a sus componentes. El bridge C1 de Asteroids es la implementación de referencia, no un componente obligatorio de Core.

### 4.2 Spawn idempotente (corrige MP-A07)

Regla: un `(sessionId)` reconectado dentro del grace reutiliza su entidad viva; no se crean duplicados; no se destruyen entidades de otras sesiones. GW: eliminar el wipe-all. Tests: reconexión conserva identidad y no duplica spawn (Asteroids/SI/GW); dos sesiones no comparten entidad/input/ACK/identidad.

### 4.3 Lifecycle documentado y testeado (corrige MP-A09)

Grace = 10 s (default compartido; ver Q3 sobre configurabilidad). Desconexión transitoria: buffer limpiado, entidad+schema+trackers conservados. Salida definitiva: limpieza completa (§2.3) + hooks de sala (4.4). Rejoin tras expirar: identidad nueva según política de sala. Tests del ciclo completo con `allowReconnection` mockeado en ambos sentidos (éxito/rechazo).

### 4.4 Hook de limpieza por sala (corrige MP-A10)

`BaseRoom` expone un hook protegido (p. ej. `onFinalLeaveCleanup(sessionId)`) invocado desde `cleanupClient`, para que salas con estado por sesión propio (`NetworkBudgetManager` en Asteroids) limpien sin acoplar BaseRoom a estrategias concretas. `cleanupClient` debe ser idempotente (llamado dos veces: sin efecto secundario adicional) — hoy lo es de facto, falta el test.

### 4.5 Plan de pruebas MP-04

1. Dos sesiones no comparten entidad, input, ACK ni identidad (join doble, aserciones por sesión).
2. Reconexión dentro del grace: misma identidad, **sin spawn duplicado** (regresión MP-A07 por sala; en GW, además: la entidad del otro jugador sobrevive al join/rejoin).
3. Reconexión fuera del grace: nueva identidad según política de sala; expiración limpia maps, rings, trackers, entidad y estado de schema.
4. Limpieza idempotente de `cleanupClient` (doble llamada).
5. Nuevo jugador recibe nueva identidad (contador `player-N` de Asteroids; política GW/SI según Q2).

### 4.6 Orden de dependencias

`MP-A07 (spawn idempotente) → MP-A10/4.4 (hook de limpieza) → MP-A09 (tests de lifecycle) → MP-A08 (contrato identidad + adaptación GW/SI, según Q2) → MP-A11 (tipos)`. MP-A07 es P0: es un defecto de correcta jugabilidad multi-sesión, no solo higiene.

## 5. Decisiones pendientes (bloquean la implementación)

- **Q1 — GW wipe-all:** ¿se corrige dentro de MP-04 (spawn idempotente + fin del wipe) o el multiplayer de GW se declara fuera de alcance (juego no funcional en producción) y se limita a documentar? Recomendación: corregir — el patrón es incorrecto en cualquier caso y el test de no-interferencia entre sesiones lo cubre de paso.
- **Q2 — Identidad GW/SI:** ¿adoptan el puente `playerId` estilo C1 ahora (migración por juego: schema + componentes + tests) o se documenta `sessionId` como identidad opaca aceptable hasta que cada juego lo requiera? Recomendación: contrato común ya definido; migración GW/SI como tarea por juego diferida (MP-04 define el contrato y el adaptador de Asteroids como referencia; la migración effective de GW/SI puede ser fase separada para no mezclar riesgo).
- **Q3 — Grace period:** ¿10 s fijo como default compartido, o configurable por sala vía `BaseRoomOptions`? Recomendación: default 10 s + opción `reconnectionGraceSeconds` opcional (sin romper salas existentes).

## 6. Estado de ejecución

- Auditoría realizada en `master` @ `3b28bcbc` por lectura directa de: `BaseRoom.ts` (lifecycle completo), `AsteroidsRoom.ts`, `GeometryWarsRoom.ts`, `SpaceInvadersRoom.ts`, `PongRoom.ts`, `FlappyBirdRoom.ts`, `NetworkMetrics.ts`, `NetworkBudgetManager` (`MultiplayerSystems.ts:363-436`), blueprints de GW (`GeometryWarsGame.ts:288,301`), y tests de sala existentes.
- **No verificado en MP-04 (documental):** no se ejecutó Jest ni CI (esta entrega es solo lectura, como MP-01); el comportamiento de reconexión de Colyseus (re-invocación de `onJoin` con el mismo `sessionId`) es contrato de la plataforma, caracterizado por tests en la fase de implementación; no se modificó código productivo.
- **Dependencia ambiental:** la verificación completa (suite core + `typecheck:app`) sigue bloqueada por el conflicto de doble versión de zod introducido por `8415d8db` (área de trabajo `fix/pnpm-lockfile-core-peers` del actor concurrente) — pendiente de resolución ajena, anterior a MP-04.