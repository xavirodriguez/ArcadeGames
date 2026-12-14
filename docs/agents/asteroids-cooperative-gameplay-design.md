# Asteroids Cooperative Gameplay — Diseño formal

**Estado:** propuesta de arquitectura para revisión humana (C0).  
**Alcance:** contrato de jugador/controlador, cooperativo local humano + IA y camino de sustitución futura por un jugador remoto.  
**No alcance:** implementación runtime, cambios en `packages/core`, migración del protocolo multiplayer, predicción/reconciliación, hyperspace, tiers o UFO.  
**Regla de ejecución:** este documento no cierra ni modifica estados del `asteroids-gameplay-ledger.md`. Las unidades futuras conservan sus propios prerequisitos, pruebas, CI y checkpoints humanos.

---

## 1. Objetivo

Construir primero una partida cooperativa local de Asteroids en la que un humano y un compañero IA controlen dos naves independientes dentro del mismo `World`.

La IA no será un NPC con física, disparos o colisiones especiales. Será un **jugador con una fuente de input diferente**. Tanto el humano como la IA escribirán el contrato de input que ya consume `AsteroidInputSystem`; movimiento, disparos, colisiones, puntuación, daño, respawn y reglas seguirán pasando por la simulación habitual.

Más adelante, el controlador IA podrá sustituirse por uno remoto sin recrear la identidad del jugador ni duplicar el gameplay.

### Principio rector

> El jugador es una identidad persistente; la nave es una entidad de gameplay que puede reaparecer; el controlador es la fuente temporal de sus inputs.

No se considera que el cooperativo local valide el networking remoto. La validación con dos clientes, snapshots, predicción, reconciliación y autoridad seguirá siendo necesaria para Remote Multiplayer.

---

## 2. Estado actual verificado

Los siguientes puntos se han contrastado con el código de `master`. Se separan hechos actuales de decisiones propuestas.

| Área | Estado verificado | Fuente |
|---|---|---|
| Input por rol | `AsteroidInputSystem` procesa todas las naves con `Input` en `server`, pero solo `LocalPlayer` en `client` y `single`. Una segunda nave local sin `LocalPlayer` no se simula. | `src/games/asteroids/systems/AsteroidInputSystem.ts:28-45` |
| Touch input | `TouchInputState` se mezcla dentro del bucle de entidades. Actualmente el joystick/botones podrían afectar a cada nave procesada; la ruta de disparo también consulta el estado táctil mediante `hasAction`. | `AsteroidInputSystem.ts:26,47-69,103` y consumidor `hasAction` |
| Input ECS | `InputComponent` declara `actions: readonly CanonicalActionName[]` y `axes: Record<string, number>`. No declara `targetAngle`, `rotationAmount` ni `thrust`. | `src/games/asteroids/types/AsteroidTypes.ts:22-27` |
| Fase de input | `AsteroidInputSystem` se registra en `SystemPhase.Simulation`. El schedule registra una fase anterior `Input`, disponible para producir inputs antes de la física. | `src/games/asteroids/AsteroidsGame.ts:244-250` |
| Bootstrap local | `onInitializeEntities` crea un singleton `GameState`, una única nave con `LocalPlayer + Input` y la primera oleada. | `AsteroidsGame.ts:332-364` |
| Bootstrap multiplayer | `onInitializeEntities` retorna inmediatamente en multiplayer; el servidor crea una nave por cliente en `AsteroidsRoom.spawnPlayer`. | `AsteroidsGame.ts:332-334`; `server/src/AsteroidsRoom.ts:150-182` |
| Identidad actual | `Ship.sessionId` existe y se usa para vincular nave/sesión y para asignar `Bullet.ownerId`. Mezcla identidad de jugador con identidad de conexión. | `AsteroidRegistry.ts:29-39`; `AsteroidInputSystem.ts:109-117` |
| Score individual | `PlayerScore` existe por entidad. La resolución de asteroides busca `Bullet.ownerId` y actualiza el `PlayerScore` de la nave encontrada. | `AsteroidRegistry.ts:42`; `AsteroidCollisionSystem.ts:80-103,136-154` |
| Score global | La misma baja incrementa también `GameState.score`. La puntuación de UFO incrementa el singleton y no atribuye el crédito al dueño de la bala. | `AsteroidCollisionSystem.ts:129-154,210-239` |
| Combo | `ComboComponent` puede adjuntarse a una entidad, pero `resolveScoreAndCombo` selecciona actualmente `world.query("Combo")[0]`. Si no hay combo en la nave que obtuvo la baja, una nave puede usar el combo de otra. | `AsteroidCollisionSystem.ts:115-127` |
| Vidas locales | `GameState.lives` es un contador global. La colisión nave-asteroide lo decrementa y el respawn reutiliza la nave hasta agotarlo; al agotarse elimina la entidad. | `AsteroidGameStateSystem.ts:120-140`; `AsteroidCollisionSystem.ts:263-340` |
| Health | El blueprint de nave inicializa `Health.current/max = 3`. El servidor proyecta `Health.current` como `Player.lives`, pero la colisión local decrementa `GameState.lives`, no `Health.current`. No se debe asumir que ambos modelos ya son equivalentes. | `EntityFactory.ts:142-157`; `server/src/AsteroidsRoom.ts:302-305`; `AsteroidCollisionSystem.ts:273-281` |
| Game-over | `AsteroidGameStateSystem.evaluateGameOverCondition` comprueba solo `gameState.lives <= 0`. La sala server, por separado, termina cuando ningún jugador de su schema está vivo. | `AsteroidGameStateSystem.ts:120-122`; `AsteroidsRoom.ts:363-365` |
| Predicción | `NetworkController.predictLocalPlayer` aplica el input a la primera entidad `LocalPlayer`; su paso de simulación por defecto ejecuta `world.update(dt)`. La IA no debe recibir `LocalPlayer` ni un segundo camino de predicción. | `packages/core/src/network/NetworkController.ts:25-56` |
| Helpers de red | `markLocalPlayerEntity` solo añade la etiqueta; `queryPlayerEntity` devuelve el primer `Player` o `LocalPlayer`, por lo que no representa un roster cooperativo. | `src/games/shared/networkUtils.ts:15-24` |
| Topología | El blueprint de nave declara `Boundary.mode = "wrap"`. Toda distancia nueva de gameplay debe respetar el mínimo toroidal por eje. | `src/games/asteroids/EntityFactory.ts:147-152`; ledger U0b |
| IA reusable | La guía de Gameplay Kit documenta `AISystem`, `BehaviorTreeComponent`, `MoveToTargetNode`, `AttackTargetNode` y `FleeNode`. También existen sistemas específicos como `GeometryWarsAISystem` y `VehicleAISystem`. No se ha verificado todavía que la implementación/export de `AISystem` sea utilizable por Asteroids. | `docs/engine-reference/tiny-aster-gameplay-kit.md`; `src/games/geometrywars/systems/GeometryWarsAISystem.ts`; `src/games/racing/systems/VehicleAISystem.ts` |

### Implicaciones

1. El modo `single` necesita procesar todas las naves controladas, no solo la nave marcada `LocalPlayer`.
2. El estado del jugador debe sobrevivir a la destrucción y recreación de su nave.
3. `sessionId` no puede ser la identidad permanente ni el único propietario de score y proyectiles.
4. El input táctil global debe tener un destinatario explícito.
5. El modo cooperativo necesita vidas y combos independientes; `GameState` debe conservar únicamente estado de partida y proyecciones agregadas.
6. La IA debe producir input, no ejecutar física, crear balas ni resolver colisiones directamente.

---

## 3. Modelo de dominio y ECS objetivo

### 3.1 Identidad estable: PlayerSlot

Cada jugador se representa mediante una entidad ECS persistente de tipo lógico **PlayerSlot**. No se destruye cuando su nave pierde una vida o queda eliminada.

Componentes propuestos para esa entidad:

| Componente | Campos conceptuales | Responsabilidad |
|---|---|---|
| `PlayerIdentity` | `playerId: string` | Identidad estable y única durante la partida. |
| `Controller` | `kind: "human" \| "ai" \| "remote"; sessionId?: string` | Fuente activa de input y, cuando proceda, conexión remota. |
| `ControlledShip` | `entityId: Entity` | Referencia a la nave actualmente controlada; puede quedar vacía durante eliminación/respawn. |
| `Lives` | `remaining: number; maximum: number` | Oportunidades restantes del jugador. |
| `PlayerScore` | `score: number` | Puntuación individual. Reutilizar el componente existente. |
| `Combo` | contrato actual de `ComboComponent` | Racha y multiplicador individual. Reutilizar el componente existente. |

La nave conserva `Ship`, `Transform`, `Velocity`, `Input`, `Health`, colisión y presentación. Añade una relación tipada con el `playerId` propietario (por ejemplo `PlayerOwner`). La relación jugador→nave se actualiza al respawnear.

**Razón para separar PlayerSlot y Ship:** hoy la nave se elimina con `removeEntity(ship)` cuando se agotan las vidas. Si identidad, score y controlador solo viven en la nave, también desaparecerían al agotarse la última vida. Un slot persistente permite mantener el jugador, su resultado, su estado eliminado y la posibilidad de asignarle una nave nueva.

### 3.2 Identidad frente a conexión

- `playerId`: identifica al jugador/slot durante toda la partida. Ejemplos locales: `local-0`, `companion-0`.
- `sessionId`: identifica una conexión Colyseus concreta y puede cambiar o desaparecer.
- `entityId`: identifica una entidad ECS concreta; la nave puede cambiar durante el respawn.
- `Bullet.ownerId`: debe representar el `playerId` estable, no un `sessionId`.

Durante una migración, `Ship.sessionId` puede mantenerse como dato de transporte/compatibilidad. No debe convertirse en la fuente de verdad de identidad. El adaptador de red resolverá `sessionId → PlayerSlot → ControlledShip`.

### 3.3 Controller y propiedad exclusiva

Un `PlayerSlot` tiene exactamente un controlador activo en cada tick:

| `Controller.kind` | Productor de input | Uso |
|---|---|---|
| `human` | Adaptador de input local (teclado/táctil/gamepad) | Jugador local. |
| `ai` | `AsteroidsAIControllerSystem` | Compañero local; en el futuro, IA autoritativa del servidor. |
| `remote` | Ingress validado de input de red | Humano conectado a través de una sesión remota. |

El controlador solo escribe el `Input` de la nave enlazada a su propio slot. Ningún controlador puede escribir el input de otro jugador.

El cambio de controlador es una operación atómica en un límite de tick: desactivar el productor anterior, limpiar el input residual, asignar el nuevo controlador y aceptar una sola fuente de input. No se destruye el PlayerSlot ni se reinician vidas, score o combo durante un handoff.

### 3.4 LocalPlayer no es Controller

`LocalPlayer` se conserva como marcador de la entidad que este cliente predice/representa como jugador local. No define la identidad ni el tipo de controlador.

- En single-player/co-op local: solo la nave del humano local lleva `LocalPlayer`; la IA no.
- En un cliente remoto: solo la nave controlada localmente por ese cliente lleva `LocalPlayer`.
- En el servidor autoritativo: la selección de naves se realiza por `Ship + Input`, no por `LocalPlayer`.

No etiquetar la nave IA como `LocalPlayer`, ni ampliar `NetworkController.predictLocalPlayer` para predecirla.

---

## 4. Contrato de input

### 4.1 Forma canónica

El input persistido sigue siendo el contrato existente:

```typescript
Input: {
  type: "Input";
  actions: readonly CanonicalActionName[];
  axes: Record<string, number>;
}
```

La IA debe producir acciones canónicas y ejes normalizados que consumen los adaptadores actuales. No debe mutar `Transform`, `Velocity`, `Ship`, proyectiles ni colisiones.

**Corrección importante:** `targetAngle`, `rotationAmount` y `thrust` aparecen en el input efectivo que se construye antes de llamar a `computeShipPhysics`, pero no forman parte del `InputComponent` declarado. No añadirlos informalmente al componente. Si la IA necesita apuntado absoluto, definir primero un adaptador tipado y comprobar la API canónica de física/input.

### 4.2 Routing por NetworkRole

La query objetivo de `AsteroidInputSystem` será explícita por rol:

| Rol | Naves procesadas |
|---|---|
| `single` | Todas las naves controlables con `Ship + Transform + Velocity + Input`. |
| `server` | Todas las naves controlables con `Ship + Transform + Velocity + Input`. |
| `client` | Solo la nave local marcada `LocalPlayer` (y con Input/estado espacial requerido). |

No procesar todas las naves en `client`: incluiría naves remotas y duplicaría simulación local. En `single`, sí se deben procesar tanto la nave humana como la IA.

### 4.3 TouchInputState

`TouchInputState` es estado global del dispositivo, no un input por nave. Solo puede mezclarse en el input efectivo de la nave humana local.

La guarda debe cubrir **todas** las rutas táctiles: movimiento/rotación, thrust y `hasAction(..., "shoot", touchState)`. No basta con condicionar el bloque que calcula `targetAngle`.

Las demás naves consumen exclusivamente su componente `Input`, producido por su controlador asignado.

### 4.4 Orden de ejecución

`AsteroidInputSystem` se ejecuta actualmente en `SystemPhase.Simulation`. El sistema IA que escribe input debe ejecutarse antes, en `SystemPhase.Input`, para que la física consuma el input del mismo tick.

El sistema de IA debe:
- leer el World y el PlayerSlot/nave asignada;
- producir solo el input de esa nave;
- no guardar estado de gameplay mutable en propiedades de instancia;
- usar componentes/recursos ECS si necesita memoria entre ticks;
- no actuar en `NetworkRole === "client"` para slots IA controlados por el servidor.

---

## 5. Estado individual y reglas cooperativas

### 5.1 Vidas: componente dedicado

Introducir `Lives` en PlayerSlot. No convertir automáticamente `Health.current` en vidas.

La evidencia actual muestra dos semánticas incompatibles:
- el blueprint inicializa `Health.current/max = 3`;
- `AsteroidsRoom.syncWorldToSchema` copia `Health.current` a `Player.lives`;
- la colisión local decrementa `GameState.lives`, no `Health.current`.

C2 debe definir y migrar estas rutas en una sola fuente de verdad. `Health` conserva su semántica de HP/daño si sigue siendo necesaria para el sistema de combate; `Lives` representa oportunidades de reaparición.

Al perder una vida:
1. decrementar solo `Lives` del PlayerSlot propietario de la nave que chocó;
2. limpiar el combo de ese slot;
3. si quedan vidas, crear/reutilizar la nave del slot y aplicar invulnerabilidad;
4. si no quedan vidas, eliminar/desactivar la nave y conservar el PlayerSlot en estado eliminado.

### 5.2 Game-over cooperativo

La condición de partida es:

```text
gameOver =
  playerSlots.length > 0
  AND no existe PlayerSlot con Lives.remaining > 0
```

Una muerte no termina la partida mientras otro slot conserve vidas. Un PlayerSlot sin nave activa durante el respawn no se considera eliminado si todavía tiene vidas.

`BaseGameStateSystem.evaluateGameOverCondition(gameState)` recibe solo el objeto de estado, no el World. No diseñar una consulta ECS dentro de ese hook. La implementación puede calcular la condición en `updateGameState(world, gameState, dt)`, que sí recibe el World, reflejar el resultado en `gameState.isGameOver` y dejar que `evaluateGameOverCondition` compruebe ese flag. No modificar Core sin demostrar que el hook existente no basta.

### 5.3 Score y Combo

- `PlayerScore` es la fuente de verdad de score individual y vive en PlayerSlot.
- `Combo` vive en PlayerSlot. El multiplicador se resuelve desde el slot dueño de la bala, nunca con `world.query("Combo")[0]`.
- `Bullet.ownerId` contiene `playerId`; la resolución busca `PlayerIdentity` del PlayerSlot.
- `GameState.score` se conserva como agregado de equipo derivado: suma de los `PlayerScore.score`. No se incrementa como una segunda autoridad independiente.
- `score:changed` debe conservar una semántica única y documentada: delta individual y nuevo total de equipo, o un payload versionado con ambos valores.
- Los consumidores de HUD/leaderboard deben distinguir score individual y score de equipo antes de migrar.

La ruta actual de muerte de UFO incrementa solo el score global y no consulta `Bullet.ownerId`. La atribución individual de UFO se deja para U7; no se declara resuelta en C0.

### 5.4 Estado global de partida

`GameState` conserva estado compartido:
- nivel/oleada;
- countdown e intermission;
- modo/story y presentación narrativa;
- `isGameOver`;
- agregados de equipo derivados para compatibilidad/UI (`score` y, si un consumidor aún lo necesita, `lives`).

`GameState.lives` no será autoridad de vidas. Cualquier agregado de vidas debe calcularse desde PlayerSlots y documentar su semántica. Antes de retirar o reinterpretar campos, auditar todos sus lectores y escritores.

`resetGameOverState(world)` debe reiniciar PlayerSlots (Lives, PlayerScore, Combo, Controller según política de partida), reponer/recrear sus naves y reiniciar el estado compartido. No puede limitarse a poner `GameState.lives = 3`.

---

## 6. Spawn, respawn y topología

Las posiciones iniciales y los respawns de todas las naves cooperativas deben evitar solapamientos entre jugadores y con obstáculos relevantes. Se usa distancia mínima toroidal por eje, coherente con `Boundary.mode = "wrap"`.

No crear otro algoritmo de spawn. El helper `findSafeSpawnPoint` ya está implementado en U1, pero el ledger mantiene U1 pendiente por sus criterios de cierre. U2 debe adoptarlo en los callsites previstos:
- `spawnAsteroidWave`;
- `AsteroidsRoom.spawnAsteroids(6)`;
- respawn de nave.

El spawn inicial del compañero es un callsite adicional. Antes de implementar C4, ampliar explícitamente el alcance de U2 o registrar la integración como unidad dependiente que reutilice el helper. No saltarse los prerequisitos ni duplicar el algoritmo.

Al llamar al helper, el margen debe incorporar el radio de la nave y la separación requerida. El contrato de U1 define clearance desde la superficie del obstáculo; no confundir ese valor con separación entre centros.

---

## 7. Controlador IA inicial

### 7.1 Alcance de la primera versión

La primera IA será determinista, basada en reglas y con tres estados:

| Estado | Responsabilidad |
|---|---|
| `FOLLOW` | Mantener una distancia útil del humano y evitar estorbarlo. |
| `ENGAGE` | Elegir un asteroide y producir inputs de orientación/thrust/disparo. |
| `EVADE` | Alejarse de amenazas inmediatas y recuperar una trayectoria segura. |

Prioridades:
1. sobrevivir y evitar colisiones;
2. asistir al humano ante amenazas cercanas;
3. atacar objetivos que no estén siendo atendidos, cuando sea posible;
4. mantener una distancia y cobertura útiles;
5. evitar competir por la misma amenaza si existe otra alternativa clara.

No hace falta pathfinding avanzado, ML, modelos externos ni un comportamiento perfecto para la primera versión.

### 7.2 Determinismo

La primera implementación no necesita aleatoriedad. Elegir objetivos con criterios deterministas y desempatar mediante ID estable de entidad.

Si una versión posterior introduce decisiones aleatorias:
- no usar `Math.random()`, reloj ni estado mutable oculto;
- para lógica compartida entre servidor/cliente, seguir D2 del ledger: hash local derivado de `(seed, key, index)`;
- no consumir `world.gameplayRandom` por conveniencia ni alterar sin justificación la secuencia aleatoria de oleadas.

Todas las distancias de selección/evasión deben ser toroidales. Para cada eje, usar la distancia mínima equivalente teniendo en cuenta el ancho/alto del mundo.

### 7.3 Reutilización de Gameplay Kit

La referencia de Gameplay Kit documenta un `AISystem` basado en behavior trees y nodos de movimiento/ataque/huida. Antes de C5, inspeccionar:
- export público real desde `packages/gameplay-kit`;
- implementación y componentes que requiere;
- compatibilidad con snapshot/rollback y determinismo;
- prioridad/fase de ejecución;
- tests y consumidores existentes.

No asumir que la documentación de referencia garantiza que la implementación actual sea adecuada para una nave cooperativa. Reutilizarla si satisface el contrato; de lo contrario, implementar un sistema acotado de Asteroids sin crear una abstracción genérica prematura.

---

## 8. Handoff futuro: IA → humano remoto

El handoff no forma parte del primer cooperativo jugable, pero condiciona el contrato:

1. localizar PlayerSlot mediante `playerId`;
2. validar la autorización de la nueva sesión;
3. programar el cambio en un límite de tick;
4. detener el controlador anterior;
5. limpiar acciones/ejes residuales;
6. asociar el nuevo `sessionId` al controlador remoto;
7. mantener PlayerSlot, score, vidas, combo y nave;
8. aceptar input remoto validado para ese slot.

Debe existir exactamente un controlador productor por slot y tick. La desconexión remota debe permitir devolver el slot a IA sin perder su estado.

`LocalPlayer` se actualiza por cliente para representar la nave que ese cliente predice; no se usa como sustituto de `Controller.kind`.

El handoff real sobre red queda bloqueado por los contratos multiplayer existentes: input autoritativo (U1b), autoridad (U1a/U1f), predicción/reconciliación (U1c/U1d) y estado autoritativo (U1e). C0 no los cierra.

---

## 9. Plan de unidades posteriores

C0 es solo el contrato de diseño. Las siguientes unidades son una propuesta de descomposición; deben registrarse y aprobarse en el ledger antes de ejecución. Una unidad por invocación, sin adelantar dependencias.

| Unidad | Resultado | Dependencias |
|---|---|---|
| C0 — Player Control Contract | Este diseño aprobado por revisión humana. Sin cambios runtime. | — |
| C1 — PlayerSlot & Identity | PlayerSlot persistente, PlayerIdentity, relación con nave y separación playerId/sessionId. | C0 aprobado. |
| C2 — Input Ownership | Controller, asignación exclusiva, routing por NetworkRole y touch solo para LocalPlayer humano. | C1. |
| C3 — Per-player State | Lives, PlayerScore, Combo por slot; GameState como estado compartido/agregado; game-over y reset cooperativos. | C1. |
| C4 — Cooperative Ship Lifecycle | Segundo slot, spawn inicial y respawn con el helper SafeSpawn; ciclo de vida de nave independiente del slot. | C1, C2, C3, U1 y U2 cerradas según ledger. |
| C5 — AI Companion Controller | FOLLOW/ENGAGE/EVADE determinista que produce Input canónico. | C2 y C4. |
| C6 — Cooperative Acceptance | Partida completa humano + IA: score, vidas, respawn, game-over y reinicio. | C3, C4 y C5. |
| C7 — Controller Handoff | Transferencia IA ↔ humano remoto sin recrear PlayerSlot ni duplicar inputs. | C6 y contratos multiplayer U1a–U1f cerrados según sus criterios. |

### Relación con el ledger Asteroids existente

| Unidad del ledger | Relación con Cooperative Gameplay |
|---|---|
| U1a — Guard de autoridad | Requisito para que la IA compartida se ejecute solo en servidor cuando exista modo remoto. Su checkpoint humano sigue pendiente. |
| U1b — Input autoritativo | Base del futuro controlador remoto; no se sustituye por la IA local. |
| U1c — Predicción cliente acotada | No bloquea el primer co-op local; sí forma parte de la preparación para networking remoto. |
| U1d — Tombstones | No bloquea el primer co-op local; necesario para reconciliación/remoción de naves y entidades remotas. |
| U1e — GameState autoritativo | Su política de vidas individuales coincide con C3. Coordinar contratos, pero no marcar U1e como resuelta por C3. |
| U1f — Aislamiento de GameRules | Necesario para evitar resolución duplicada al añadir controlador/IA al modo remoto. |
| U1 — SafeSpawn | Helper necesario para el spawn cooperativo seguro. Su estado de ledger no cambia con este documento. |
| U2 — Adoptar SafeSpawn | Debe cubrir los callsites del ledger y el spawn inicial adicional del compañero, mediante actualización explícita de alcance. |
| U3 — Hyperspace | Fuera del primer compañero funcional; podrá incorporarse después como acción de controlador. |
| U4–U5 — Tiers/HP | Independientes de C0–C7. |
| U6–U10 — UFO | Independientes; score por dueño de bala deberá considerarse al llegar a U7. |

**Importante:** una partida local humano + IA no cuenta como E2E multiplayer de dos clientes. C7 requiere pruebas de red reales y los criterios del ledger.

---

## 10. Matriz mínima de pruebas futuras

| Unidad | Pruebas que deben añadirse |
|---|---|
| C1 | Identidad única; slot persiste al destruir/recrear nave; relación slot→nave coherente; playerId no cambia al cambiar sessionId. |
| C2 | En single se procesan ambas naves; en client solo LocalPlayer; en server todas las naves autoritativas; touch afecta solo al humano local; no hay dos productores sobre el mismo Input. |
| C3 | Perder vida en IA no afecta al humano; perder vida en humano no afecta a IA; combos aislados; score individual correcto; score agregado igual a suma individual; game-over solo cuando ningún slot conserva vidas; reset restaura todos los slots. |
| C4 | Spawn inicial y respawns no se solapan; ambos usan SafeSpawn; respawn actualiza ControlledShip sin cambiar PlayerIdentity; mutaciones estructurales mediante CommandBuffer. |
| C5 | Mismo estado inicial e inputs producen el mismo input IA y hash de estado; IA escribe Input y no muta Transform/Velocity ni crea proyectiles directamente; evasión/targeting respetan wrap toroidal. |
| C6 | Partida completa humano + IA; bajas atribuidas al jugador correcto; el humano puede continuar tras eliminarse la IA y viceversa; game-over y restart funcionan con ambos slots. |
| C7 | Handoff en límite de tick; input residual limpiado; un único controlador activo; desconexión vuelve a IA; sesión nueva conserva playerId; E2E multiplayer de dos clientes. |

No basta con tests unitarios del controlador. C6 necesita integración de ECS con input, física, colisiones, score, vidas y respawn.

---

## 11. Riesgos y decisiones que no deben anticiparse

1. **No convertir `sessionId` en playerId.** Las conexiones son reemplazables; la identidad no.
2. **No alojar todo el estado en la nave.** La nave se destruye; el PlayerSlot persiste.
3. **No reutilizar `Health` como Lives sin definir semántica.** El estado actual del cliente y del servidor ya diverge.
4. **No usar `query("Combo")[0]`.** Los multiplicadores son por jugador.
5. **No aplicar `TouchInputState` a todas las naves.** Es una fuente local y global al dispositivo.
6. **No hacer que la IA mueva la nave o cree balas directamente.** Debe escribir Input.
7. **No etiquetar la IA como `LocalPlayer`.** Es una etiqueta de predicción/localidad, no de identidad.
8. **No ejecutar IA cliente y servidor simultáneamente.** En remoto, la IA debe tener un único dueño autoritativo.
9. **No duplicar SafeSpawn.** Reutilizar U1 y coordinar U2.
10. **No modificar Core o el protocolo de red para resolver un problema exclusivo del co-op local.** La extensión compartida requiere una necesidad demostrada y contratos/tests propios.

---

## 12. Criterios de aprobación de C0

C0 puede pasar a aprobado únicamente cuando la revisión humana acepte:

- [ ] PlayerSlot persistente e identidad separada de conexión y nave.
- [ ] Contrato Controller human/ai/remote y ownership exclusivo del input.
- [ ] Uso de `Input.actions + axes` como forma canónica; adaptador tipado si se requiere apuntado absoluto.
- [ ] Routing por `NetworkRole` y TouchInputState solo para el humano local.
- [ ] Lives, PlayerScore y Combo por PlayerSlot.
- [ ] GameState como estado compartido y proyección agregada, no autoridad de vidas/score individual.
- [ ] Game-over y reset cooperativos.
- [ ] Spawn/respawn con SafeSpawn y dependencias U1/U2.
- [ ] IA determinista, basada en input, con autoridad definida.
- [ ] Handoff futuro sin recrear PlayerSlot.
- [ ] Roadmap C1–C7 y matriz de pruebas aceptados.
- [ ] Ninguna unidad del ledger existente cambia de estado por aprobar este diseño.

**C0 no requiere cambios de runtime ni declara tests de gameplay ejecutados.** Tras la aprobación humana, C1 será la primera unidad de implementación; se ejecutará de forma aislada y con las verificaciones exigidas por el contrato de agentes.

---

## 13. Fuentes inspeccionadas

**Verificado en `master`:**
- `AGENTS.md` y `docs/agents/OPERATING_CONTRACT.md`: límites de arquitectura, determinismo, pruebas y definición de terminado.
- `docs/agents/asteroids-gameplay-ledger.md`: estados/dependencias U1a–U1f y U1–U10, reglas D1–D4.
- `docs/agents/asteroids-multiplayer-investigation.md`: hipótesis multiplayer H1–H4 y evidencia de U1b.
- `src/games/asteroids/systems/AsteroidInputSystem.ts:28-69,103-117`.
- `src/games/asteroids/AsteroidsGame.ts:244-271,332-364`.
- `src/games/asteroids/systems/AsteroidGameStateSystem.ts:120-140`.
- `src/games/asteroids/systems/AsteroidCollisionSystem.ts:80-103,115-154,210-239,263-340`.
- `src/games/asteroids/types/AsteroidRegistry.ts:29-56`.
- `src/games/asteroids/types/AsteroidTypes.ts:1-27,35-50`.
- `src/games/asteroids/EntityFactory.ts:142-157).
- `src/games/shared/networkUtils.ts:15-24,31-70`.
- `packages/core/src/network/NetworkController.ts:25-56`.
- `packages/core/src/systems/BaseGameStateSystem.ts:7-15,77-117`.
- `packages/core/src/components/ComboComponent.ts:1-40`.
- `server/src/AsteroidsRoom.ts:150-215,302-305,363-365`.
- `docs/engine-reference/tiny-aster-gameplay-kit.md`: catálogo documentado de AI Behaviors.

**Pendiente de verificar antes de C5:** implementación y exports actuales de `AISystem`/behavior trees en `packages/gameplay-kit`, cobertura de tests asociada y compatibilidad real con Asteroids/rollback.

