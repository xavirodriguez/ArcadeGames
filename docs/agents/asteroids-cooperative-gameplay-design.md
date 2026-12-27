# Asteroids Cooperative Gameplay — Diseño formal

**Estado:** contrato C0 aprobado por el humano el 2026-12-14; C1 puede ejecutarse sobre este contrato.  
**Alcance:** contrato de jugador/controlador, cooperativo local humano + IA y camino de sustitución futura por un jugador remoto.  
**No alcance:** implementación runtime, cambios en `packages/core`, migración del protocolo multiplayer, predicción/reconciliación, hyperspace, tiers o UFO.  
**Regla de ejecución:** este documento no cierra ni modifica estados de `asteroids-gameplay-ledger.md`. Las unidades futuras conservan sus propios prerequisitos, pruebas, CI y checkpoints humanos.

## Registro de cambios de esta revisión

Esta revisión incorpora las decisiones aprobadas para el contrato cooperativo local y elimina reglas incompatibles que sobrevivían entre secciones:

1. `PlayerOwner.playerId` es la única relación jugador–nave; no existe `ControlledShip`, puntero inverso ni caché.
2. C1–C6 solo contemplan controladores `human | ai`; `Controller` no contiene `sessionId`. El handoff remoto queda como apéndice C7 no vinculante.
3. Un único `HumanInputSystem` lee teclado, touch y gamepad, fusiona sus valores y sobrescribe el `Input` completo del jugador humano en cada tick.
4. C2 debe caracterizar mediante tests el comportamiento actual del joystick táctil antes de convertir su orientación absoluta a ejes relativos.
5. Los bonus colectivos se distribuyen sobre el roster registrado, incluidos los slots eliminados. El resto entero se asigna por orden ordinal ascendente de `playerId`.
6. El objetivo IA solo se persiste si el identificador ECS contiene generación. Sin generación, se selecciona de nuevo cada tick; con generación válida, se permite refresco completo cada 10 ticks y validación en cada tick.
7. `RespawnState` y `CompanionBrain` viven en `PlayerSlot`, no en la nave.
8. Se fijan las reglas de colisión entre aliados, la auditoría de supuestos de jugador único, el orden de GameRules y el uso de ambas naves como obstáculos para la oleada inicial.
9. El compañero comienza en un offset determinista validado. Este spawn no añade un callsite a U2 ni requiere ampliar o cambiar la API de SafeSpawn.

Esta es una reconciliación documental de C0. No representa una nueva inspección del repositorio ni declara pruebas de runtime ejecutadas.

---



## 1. Objetivo

Construir primero una partida cooperativa local de Asteroids en la que un humano y un compañero IA controlen dos naves independientes dentro del mismo `World`.

La IA no será un NPC con física, disparos o colisiones especiales. Será un jugador con una fuente de input diferente. Tanto el humano como la IA escribirán el contrato de input que ya consume `AsteroidInputSystem`; movimiento, disparos, colisiones, puntuación, daño, respawn y reglas seguirán pasando por la simulación habitual.

Más adelante, el controlador IA podrá sustituirse por uno remoto sin recrear la identidad del jugador ni duplicar el gameplay.

### Principio rector

**El jugador es una identidad persistente; la nave es una entidad de gameplay que puede desaparecer y reaparecer; el controlador es la fuente temporal de sus inputs.**

No se considera que el cooperativo local valide el networking remoto. La validación con dos clientes, snapshots, predicción, reconciliación y autoridad seguirá siendo necesaria para Remote Multiplayer.

## 2. Estado actual verificado

Los siguientes puntos proceden de la inspección de `master` descrita en la versión anterior de C0. Se conservan como evidencia de partida, pero esta revisión documental no los ha vuelto a comprobar contra el repositorio.

| Área | Estado verificado en la inspección anterior | Fuente |
|---|---|---|
| Input por rol | `AsteroidInputSystem` procesa todas las naves con `Input` en server, pero solo `LocalPlayer` en client y single. Una segunda nave local sin `LocalPlayer` no se simula. | `src/games/asteroids/systems/AsteroidInputSystem.ts:28-45` |
| Touch input | `TouchInputState` se mezcla dentro del bucle de entidades. El joystick/botones podrían afectar a cada nave procesada; la ruta de disparo también consulta el estado táctil mediante `hasAction`. | `AsteroidInputSystem.ts:26,47-69,103` y consumidor `hasAction` |
| Input ECS | `InputComponent` declara `actions: readonly CanonicalActionName[]` y `axes: Record<string, number>`. No declara `targetAngle`, `rotationAmount` ni `thrust`. | `src/games/asteroids/types/AsteroidTypes.ts:22-27` |
| Fase de input | `AsteroidInputSystem` se registra en `SystemPhase.Simulation`. El schedule registra una fase anterior `Input`, disponible para producir inputs antes de la física. | `src/games/asteroids/AsteroidsGame.ts:244-250` |
| Bootstrap local | `onInitializeEntities` crea un singleton `GameState`, una única nave con `LocalPlayer + Input` y la primera oleada. | `AsteroidsGame.ts:332-364` |
| Bootstrap multiplayer | `onInitializeEntities` retorna inmediatamente en multiplayer; el servidor crea una nave por cliente en `AsteroidsRoom.spawnPlayer`. | `AsteroidsGame.ts:332-334`; `server/src/AsteroidsRoom.ts:150-182` |
| Identidad actual | `Ship.sessionId` existe y se usa para vincular nave/sesión y para asignar `Bullet.ownerId`. Mezcla identidad de jugador con identidad de conexión. | `src/games/asteroids/types/AsteroidRegistry.ts:29-39`; `AsteroidInputSystem.ts:109-117` |
| Score individual | `PlayerScore` existe por entidad. La resolución de asteroides busca `Bullet.ownerId` y actualiza el `PlayerScore` de la nave encontrada. | `AsteroidRegistry.ts:42`; `AsteroidCollisionSystem.ts:80-103,136-154` |
| Score global | La misma baja incrementa también `GameState.score`. La puntuación de UFO incrementa el singleton y no atribuye el crédito al dueño de la bala. | `AsteroidCollisionSystem.ts:129-154,210-239` |
| Combo | `ComboComponent` puede adjuntarse a una entidad, pero `resolveScoreAndCombo` selecciona actualmente `world.query("Combo")[0]`. Una nave puede usar el combo de otra. | `AsteroidCollisionSystem.ts:115-127` |
| Vidas locales | `GameState.lives` es un contador global. La colisión nave-asteroide lo decrementa y el respawn reutiliza la nave hasta agotarlo; al agotarse elimina la entidad. | `AsteroidGameStateSystem.ts:120-140`; `AsteroidCollisionSystem.ts:263-340` |
| Health | El blueprint de nave inicializa `Health.current/max = 3`. El servidor proyecta `Health.current` como `Player.lives`, pero la colisión local decrementa `GameState.lives`, no `Health.current`. No se debe asumir que ambos modelos ya son equivalentes. | `EntityFactory.ts:142-157`; `server/src/AsteroidsRoom.ts:302-305`; `AsteroidCollisionSystem.ts:273-281` |
| Game-over | `AsteroidGameStateSystem.evaluateGameOverCondition` comprueba solo `gameState.lives <= 0`. La sala server, por separado, termina cuando ningún jugador de su schema está vivo. | `AsteroidGameStateSystem.ts:120-122`; `AsteroidsRoom.ts:363-365` |
| Predicción | `NetworkController.predictLocalPlayer` aplica el input a la primera entidad `LocalPlayer`; su paso de simulación por defecto ejecuta `world.update(dt)`. La IA no debe recibir `LocalPlayer` ni un segundo camino de predicción. | `packages/core/src/network/NetworkController.ts:25-56` |
| Helpers de red | `markLocalPlayerEntity` solo añade la etiqueta; `queryPlayerEntity` devuelve el primer `Player` o `LocalPlayer`, por lo que no representa un roster cooperativo. | `src/games/shared/networkUtils.ts:15-24` |
| Topología | El blueprint de nave declara `Boundary.mode = "wrap"`. Toda distancia nueva de gameplay debe respetar el mínimo toroidal por eje. | `src/games/asteroids/EntityFactory.ts:147-152`; ledger U0b |
| IA reusable | La guía de Gameplay Kit documenta `AISystem`, `BehaviorTreeComponent`, `MoveToTargetNode`, `AttackTargetNode` y `FleeNode`. También existen sistemas específicos como `GeometryWarsAISystem` y `VehicleAISystem`. No se ha verificado todavía que la implementación/export de `AISystem` sea utilizable por Asteroids. | `docs/engine-reference/arcadekernel-gameplay-kit.md`; `src/games/geometrywars/systems/GeometryWarsAISystem.ts`; `src/games/racing/systems/VehicleAISystem.ts` |

### Implicaciones

- El modo `single` necesita procesar todas las naves controladas, no solo la nave marcada `LocalPlayer`.
- El estado del jugador debe sobrevivir a la destrucción y recreación de su nave.
- `sessionId` no puede ser la identidad permanente ni el único propietario de score y proyectiles.
- El input táctil global debe tener un destinatario explícito.
- El modo cooperativo necesita vidas y combos independientes; `GameState` debe conservar únicamente estado de partida y proyecciones agregadas.
- La IA debe producir input, no ejecutar física, crear balas ni resolver colisiones directamente.
- El contrato de score debe contemplar todas las fuentes de puntuación antes de declarar completa la aceptación cooperativa.

## 3. Modelo de dominio y ECS objetivo

### 3.1 Identidad estable: PlayerSlot

Cada jugador se representa mediante una entidad ECS persistente de tipo lógico `PlayerSlot`. El slot permanece aunque la nave se destruya, respawnee o quede eliminada.

| Componente | Campos conceptuales | Ubicación y responsabilidad |
|---|---|---|
| `PlayerIdentity` | `playerId: string` | Slot. Identidad estable y única durante la partida. |
| `Controller` | `kind: "human" | "ai"` | Slot. Único productor de input permitido en C1–C6. Sin `sessionId`. |
| `Lives` | `remaining: number`; `maximum: number` | Slot. Oportunidades restantes. |
| `RespawnState` | `ticksRemaining: number` | Slot. Temporizador que debe sobrevivir mientras no exista nave. Solo está presente cuando hay un respawn pendiente. |
| `PlayerScore` | Contrato actual | Slot. Puntuación individual. |
| `Combo` | Contrato actual de `ComboComponent` | Slot. Racha y multiplicador individual. |
| `CompanionBrain` | modo, histéresis y estado de selección compatible con ECS | Slot IA. Persiste entre la destrucción y recreación de su nave. No se añade al slot humano. |

La composición se introduce por unidades:

- **C1:** `PlayerSlot`, `PlayerIdentity`, `Controller` y propiedad de nave.
- **C2:** ownership de input y `HumanInputSystem`.
- **C3:** `Lives`, `PlayerScore`, `Combo` y reglas de puntuación/game-over.
- **C4:** `RespawnState` y ciclo de vida de nave.
- **C5:** `CompanionBrain` en el slot IA.

La nave conserva `Ship`, `Transform`, `Velocity`, `Input`, `Health`, colisión y presentación. Añade únicamente `PlayerOwner { playerId }`.

No existe una relación inversa slot→nave: no se añade `ControlledShip`, puntero, referencia de objeto ni caché. Para localizar la nave se consulta `Ship + PlayerOwner` y se filtra por `playerId`. Con dos jugadores, esta query es suficientemente barata y evita sincronización duplicada. Cero resultados significa respawn pendiente o jugador eliminado.

C1 debe verificar la API real de query. No debe crear una abstracción nueva en Core.

### 3.2 Identidad frente a conexión y entidad

- `playerId`: identifica al jugador/slot durante toda la partida. Ejemplos locales: `local-0`, `companion-0`.
- `sessionId`: identifica una conexión Colyseus concreta y puede cambiar o desaparecer. No forma parte de `PlayerIdentity` ni de `Controller` en C1–C6.
- `entityId`: identifica una entidad ECS concreta. La nave puede cambiar durante el respawn.

`Bullet.ownerId` debe representar el `playerId` estable, no un `sessionId` ni el ID de nave.

Durante una migración, `Ship.sessionId` puede mantenerse únicamente como dato de transporte/compatibilidad si sus consumidores actuales lo requieren. No puede convertirse en fuente de identidad. C1 debe enumerar sus lectores y evitar propagarlo al modelo local de `Controller`.

### 3.3 Controller y propiedad exclusiva

Un `PlayerSlot` tiene exactamente un productor de input por tick:

| `Controller.kind` | Único productor | Responsabilidad |
|---|---|---|
| `human` | `HumanInputSystem` | Lee teclado, touch y gamepad; fusiona todas las fuentes y escribe el input completo del humano. |
| `ai` | `AsteroidsAIControllerSystem` | Produce el input completo del slot IA. |

Los adaptadores de dispositivo no escriben componentes ECS. Son lectores/normalizadores invocados por `HumanInputSystem`. Ningún adaptador de teclado, touch o gamepad puede escribir directamente el `Input` del slot.

El productor solo puede escribir el input de su propio slot. El sistema que consume input no combina contribuciones de varios controladores: recibe un único `Input` ya resuelto.

El handoff remoto no forma parte del modelo ni de los criterios de C1–C6. La eventual introducción de un controlador remoto se documenta como trabajo futuro C7, fuera de la aprobación de C0.

### 3.4 LocalPlayer no es Controller

`LocalPlayer` se conserva como marcador de la entidad que este cliente predice/representa como jugador local. No define la identidad ni el tipo de controlador.

- En single-player/co-op local: solo la nave del humano local lleva `LocalPlayer`; la IA no.
- En un cliente remoto: solo la nave controlada localmente por ese cliente lleva `LocalPlayer`.
- En el servidor autoritativo: la selección de naves se realiza por relación de jugador, `Ship` e `Input`, no por `LocalPlayer`.

No etiquetar la nave IA como `LocalPlayer`, ni ampliar `NetworkController.predictLocalPlayer` para predecirla.

### 3.5 Auditoría de supuestos de jugador único

C1 debe buscar consultas que eligen el primer resultado (`query(...)[0]`), singletons con estado de jugador y consumidores que asumen una sola nave. La auditoría debe incluir, como mínimo:

- `queryPlayerEntity`: ningún camino cooperativo puede depender de que devuelva el primer jugador. Resolver por `playerId`/`PlayerOwner`; conservar el helper actual solo para callers que demuestren que requieren exactamente un jugador.
- **Puntería del UFO:** seleccionar entre naves activas del roster; usar distancia toroidal mínima y desempatar por `playerId` estable. No elegir la primera nave de una query.
- **Cámara y HUD:** la cámara sigue al humano `LocalPlayer`; el HUD distingue score/vidas individuales y total de equipo. La IA no se convierte en objetivo de cámara por aparecer primero en una query.
- **Power-ups:** cada pickup debe declarar si su efecto es individual o global. Los efectos individuales se aplican al `PlayerOwner` que recoge el objeto; no al primer jugador ni al primer componente coincidente.
- **Condición de oleada:** evaluar el estado compartido desde el roster completo y las entidades hostiles; nunca desde la primera nave o jugador.
- **Score, combo, vidas y estado de partida:** auditar todos los lectores/escritores singleton y clasificarlos como estado global derivado o estado propio de un slot.

La auditoría debe dejar una tabla de lectores/escritores y una prueba por cada ruta cooperativa afectada. No se cambia un helper compartido/Core solo para ocultar un supuesto de primer jugador en un caller de Asteroids.

## 4. Contrato de input

### 4.1 Forma canónica

El input persistido sigue siendo el contrato existente:

```ts
Input: {
  type: "Input";
  actions: readonly CanonicalActionName[];
  axes: Record<string, number>;
}
```

La IA debe producir acciones canónicas y ejes normalizados. No debe mutar `Transform`, `Velocity`, `Ship`, proyectiles ni colisiones.

`targetAngle`, `rotationAmount` y `thrust` aparecen en el input efectivo que se construye antes de llamar a `computeShipPhysics`, pero no forman parte del `InputComponent` declarado. No añadirlos informalmente al componente. C2 debe documentar cómo representar el apuntado absoluto dentro del contrato canónico existente.

### 4.2 Un único HumanInputSystem

`HumanInputSystem` es el único escritor de `Input` para el slot `human`. Se ejecuta en `SystemPhase.Input`, lee el estado de teclado, touch y gamepad, normaliza cada fuente y sobrescribe el objeto `Input` completo cada tick, incluidas acciones y todos los ejes. Los adaptadores de dispositivo no escriben en ECS.

Regla determinista de fusión:

1. **Actions:** unión de las acciones activas producidas por los dispositivos.
2. **Axes:** normalizar cada contribución a `[-1, 1]`; seleccionar la de mayor valor absoluto por eje.
3. **Empate de magnitud:** prioridad fija `keyboard > touch > gamepad`. No usar timestamps, orden de eventos ni último dispositivo activo.
4. **Sin contribución:** escribir `0` para ese eje. No conservar valores del tick anterior.
5. **Estado incompleto:** al perder foco, pausar o no disponer de un dispositivo, limpiar las acciones y ejes que ese dispositivo aportaba antes de fusionar.

El resultado fusionado se escribe una sola vez en el `Input` del slot humano. Debe existir exactamente un productor por slot y tick: `HumanInputSystem` para humano y `AsteroidsAIControllerSystem` para IA.

### 4.3 Caracterización del joystick táctil antes de migrar ejes

Antes de sustituir la orientación absoluta actual del joystick táctil (`targetAngle`) por ejes relativos, C2 debe añadir tests de caracterización del comportamiento existente. Como mínimo:

- Centro, reposo y zona muerta.
- Desplazamientos cardinales y diagonales.
- Límites de magnitud y saturación.
- Transición angular alrededor del límite `-π/π`.
- Conversión observable desde `TouchInputState` hasta orientación/input efectivo de física.
- Thrust y disparo simultáneos con orientación.

Solo después de fijar esa línea base puede cambiarse la representación a ejes relativos. Los tests deben demostrar que el nuevo adaptador conserva la respuesta intencionada; no deben actualizarse para aceptar una regresión accidental.

### 4.4 Touch y routing por NetworkRole

`TouchInputState` es estado global del dispositivo. Solo `HumanInputSystem` puede leerlo y solo cuando el slot humano local tiene `Controller.kind === "human"` y la nave correspondiente es `LocalPlayer`. Las rutas de movimiento, rotación, thrust y disparo deben pasar por el mismo input fusionado.

| Rol | Naves procesadas por `AsteroidInputSystem` |
|---|---|
| `single` | Todas las naves controlables asignadas a un `PlayerSlot`. |
| `server` | Todas las naves autoritativas asignadas a slots. |
| `client` | Solo la nave local marcada `LocalPlayer`. |

En single se procesan humano e IA. En server solo se procesan naves cuyo input sea autoritativo en ese servidor. En client no se simulan indiscriminadamente naves remotas.

### 4.5 Orden de ejecución

`HumanInputSystem` y el controlador IA producen input en `SystemPhase.Input`. `AsteroidInputSystem` consume exclusivamente el `Input` ECS en su fase actual de simulación. C2 debe verificar el orden efectivo del schedule y probar Input→Simulation→Physics mediante integración.

No debe existir carrera entre teclado, touch, gamepad o IA ni más de un escritor del mismo `Input` en un tick.

## 5. Estado individual y reglas cooperativas

### 5.1 Vidas y temporizador de respawn

Introducir `Lives` en `PlayerSlot`. No convertir automáticamente `Health.current` en vidas.

La semántica de `Lives.remaining` queda fijada así:

- Es el número de oportunidades de juego restantes del jugador.
- Incluye la oportunidad correspondiente a la nave actualmente activa.
- Una configuración inicial de `3` significa una nave inicial y hasta dos reapariciones.
- Cada muerte que consume una vida decrementa `remaining` exactamente una vez.
- Si tras el decremento `remaining > 0`, el slot programa respawn.
- Si `remaining === 0`, el jugador queda eliminado, pero su `PlayerSlot` permanece en el roster hasta finalizar la partida.

`maximum` representa el máximo de oportunidades configuradas para ese slot. Debe cumplirse `0 <= remaining <= maximum`.

El temporizador de respawn vive en `RespawnState { ticksRemaining }` dentro del `PlayerSlot`, nunca en la nave ni en estado mutable privado del sistema. Así conserva su cuenta mientras la nave no existe y es compatible con snapshot/restore.

La evidencia actual muestra dos semánticas incompatibles:

- El blueprint inicializa `Health.current/max = 3`.
- `AsteroidsRoom.syncWorldToSchema` copia `Health.current` a `Player.lives`.
- La colisión local decrementa `GameState.lives`, no `Health.current`.

La migración debe mantener separados estos conceptos:

| Dato | Semántica objetivo |
|---|---|
| `Lives.remaining` | Oportunidades de juego restantes del jugador. |
| `Lives.maximum` | Máximo de oportunidades del jugador. |
| `RespawnState.ticksRemaining` | Tiempo restante antes de recrear la nave. |
| `Health.current` | Puntos de salud de la nave actual. |
| `Health.max` | Salud máxima de la nave actual. |
| `Player.lives` en Colyseus | Proyección de `Lives.remaining`, si el contrato actual del schema y sus consumidores permiten esa semántica. |
| `GameState.lives` | Agregado de compatibilidad derivado de los slots, solo mientras existan consumidores que lo necesiten. No es autoridad. |

C3 debe auditar todos los lectores y escritores de `GameState.lives`, `Health.current` y `Player.lives`. No debe reinterpretar silenciosamente un campo de red ni modificar la forma del protocolo.

### 5.2 Game-over cooperativo, orden y roster

La condición de partida es:

```ts
gameOver =
  registeredPlayerSlots.length > 0 &&
  no registered PlayerSlot has Lives.remaining > 0;
```

El roster local se registra e inicializa antes del primer tick. Es fijo durante C1–C6. Un slot creado pero todavía sin `Lives` es un error de bootstrap y debe impedir el inicio; no cuenta como jugador eliminado.

Un slot sin nave durante el respawn no está eliminado si conserva `Lives.remaining > 0`. La partida termina únicamente después de que todos los slots registrados se queden sin vidas.

**Orden obligatorio de GameRules:**

1. Resolver colisiones que puedan destruir naves.
2. Aplicar una sola vez la pérdida de vida y actualizar el `Lives` del slot propietario.
3. Evaluar la condición de game-over desde el roster ya actualizado.
4. Publicar/consumir la transición de estado.

C3 debe inspeccionar el schedule real, prioridades y orden de registro de `AsteroidCollisionSystem` y `AsteroidGameStateSystem`; no asumir que el orden del código fuente equivale al orden de ejecución. La evaluación debe ocurrir en el mismo tick que consume la última vida.

`updateGameState(world, gameState, dt)` debe calcular la condición derivada antes de cualquier retorno temprano por countdown, intermission u otra rama. `BaseGameStateSystem.evaluateGameOverCondition(gameState)` recibe solo el objeto de estado, no el `World`; no diseñar una query ECS dentro de ese hook. Debe consumir la condición ya calculada.

Debe existir un único escritor autorizado de `isGameOver` para la transición normal. El reset tiene un ownership explícito y no compite con el evaluador. No modificar Core salvo que la inspección demuestre que el hook existente no basta.

### 5.3 Score individual, equipo y bonus colectivo

- `PlayerScore` es la fuente de verdad del score individual y vive en `PlayerSlot`.
- `Combo` vive en `PlayerSlot`. El multiplicador se resuelve desde el slot dueño de `Bullet.ownerId`, nunca con `world.query("Combo")[0]`.
- `Bullet.ownerId` contiene `playerId`; la resolución busca `PlayerIdentity` del slot correspondiente.
- `GameState.score` es una proyección agregada de equipo, no una segunda autoridad.
- Toda escritura pasa por `awardScore(world, points, attribution)`, que actualiza las puntuaciones individuales, incrementa el total del equipo exactamente una vez y emite un único evento `score:changed`.

La atribución tiene dos variantes conceptuales:

- `{ kind: "individual", playerId }`: el importe completo se asigna al slot indicado.
- `{ kind: "roster-equal" }`: el importe se distribuye entre todos los slots registrados en el roster de la partida.

`points` es el importe final, entero y no negativo después de aplicar las reglas de score y combo. La distribución colectiva utiliza el tamaño real del roster, no una constante de dos jugadores:

1. Ordenar todos los slots por `playerId` ascendente con comparación ordinal independiente del locale.
2. Calcular `base = floor(points / rosterSize)` y `remainder = points % rosterSize`.
3. Asignar `base` a cada slot.
4. Asignar un punto adicional a los primeros `remainder` slots del orden estable.

**Los slots eliminados también reciben su parte.** La eliminación retira la nave, no la pertenencia al roster ni el derecho a una recompensa colectiva de misión.

Ejemplo obligatorio de test: con los slots `companion-0` y `local-0`, un bonus de 5 puntos produce deltas 3 y 2, respectivamente; la suma individual aumenta exactamente 5 y el total de equipo aumenta exactamente 5. El resultado no puede depender del orden de iteración de ECS. Añadir también un caso con tres slots y un bonus no divisible, un slot eliminado que recibe su parte y un roster vacío que no debe mutar score.

Un solo evento `score:changed` debe transportar los deltas por `playerId` y el nuevo total de equipo. La suma de los deltas individuales debe ser exactamente igual a `points`.

**Excepción UFO pendiente de U7:** la ruta actual de muerte de UFO incrementa solo el score global y no consulta `Bullet.ownerId`. C3 no debe descartar, duplicar ni atribuir arbitrariamente esa puntuación para forzar la igualdad. La atribución individual de UFO sigue perteneciendo a U7. C6 no puede aprobar la invariante global mientras U7 no se haya integrado.

### 5.4 Estado global y restart

`GameState` conserva estado compartido:

- Nivel/oleada.
- Countdown e intermission.
- Modo/story y presentación narrativa.
- `isGameOver`.
- Agregados derivados para compatibilidad/UI (`score` y, si un consumidor aún lo necesita, `lives`).

`GameState.lives` no será autoridad de vidas. Cualquier agregado de vidas se calcula desde `PlayerSlots`.

`resetGameOverState(world)` debe:

- Conservar `playerId`, roster y `Controller.kind`.
- Restaurar `Lives.remaining = Lives.maximum` y limpiar `RespawnState`.
- Reiniciar `PlayerScore` y `Combo`.
- Recrear las naves conservando `PlayerOwner.playerId`; el slot no almacena una referencia a la nave.
- Restaurar la salud de cada nave según su blueprint.
- Reiniciar el estado compartido de partida.
- Reiniciar el `CompanionBrain` del slot IA.
- Limpiar las acciones y los ejes antes de aceptar input del nuevo ciclo.

### 5.5 Matriz de colisiones entre aliados

El primer cooperativo local desactiva el daño entre jugadores y el fuego amigo:

| Par de colisión | Comportamiento |
|---|---|
| Nave de jugador A vs nave de jugador B | Sin daño, pérdida de vida, empuje ni bloqueo; las naves pueden atravesarse. |
| Bala de A vs nave de A | Ignorar la nave como objetivo; la bala no se consume y continúa. |
| Bala de A vs nave de B | Ignorar la nave aliada como objetivo; la bala no se consume y continúa. |
| Bala de jugador vs asteroide/UFO/enemigo | Mantener la resolución normal y atribuir el resultado al `Bullet.ownerId`. |
| Asteroide/UFO/enemigo vs nave de jugador | Mantener las reglas normales de daño/vida. |

C3/C4 deben verificar las categorías y filtros reales de colisión y añadir pruebas de cada par. No basta con desactivar el daño si la respuesta física sigue bloqueando las naves o consume balas aliadas.

## 6. Spawn, respawn y topología

Las posiciones iniciales y los respawns deben evitar solapamientos con las naves y los obstáculos relevantes. Se usa distancia mínima toroidal por eje, coherente con `Boundary.mode = "wrap"`.

### 6.1 Spawn inicial de las naves

La nave humana conserva su posición inicial actual. El compañero IA aparece en un offset fijo, determinista y separado de la nave humana según sus radios y la distancia mínima acordada. El bootstrap debe crear ambas naves antes de generar la primera oleada de asteroides.

El callsite existente de `spawnAsteroidWave` debe recibir ambas naves activas como obstáculos para la oleada inicial. No puede tratar únicamente la nave humana ni depender de `LocalPlayer` para construir la lista de obstáculos.

El spawn inicial del compañero no usa `findSafeSpawnPoint`, no añade un callsite nuevo a U2 y no requiere ampliar el alcance ni la API del helper.

### 6.2 Respawn y dependencia de SafeSpawn

No crear otro algoritmo de spawn. C4 utiliza `findSafeSpawnPoint` para los respawns, sujeto a U1 y a los callsites ya incluidos en U2. La dependencia es la finalización de U1/U2 conforme a sus criterios y checkpoints existentes; este diseño no los amplía ni modifica.

El llamador proporciona los obstáculos actuales y las posiciones reservadas. Después de elegir un spawn, incorpora esa posición reservada a la lista antes de la siguiente selección. No cambiar la firma ni el algoritmo de SafeSpawn desde este plan.

Antes de C4, la inspección debe confirmar que el helper y sus callsites existentes permiten considerar:

- Todas las naves de jugador activas como obstáculos.
- Posiciones ya reservadas por otros spawns del mismo lote.
- Radio de colisión de cada nave y separación mínima requerida.
- Distancia toroidal por eje.
- Obstáculos relevantes y límites del mundo.

Si el helper no admite las reservas necesarias desde sus entradas actuales, C4 queda bloqueado. No ampliar ni modificar el contrato de SafeSpawn ni el alcance de U2 dentro de C4; cualquier propuesta distinta requiere una decisión de diseño y planificación independiente antes de continuar.

### 6.3 Temporizador de respawn

`RespawnState.ticksRemaining` vive en `PlayerSlot`, no en la nave. El contador avanza en ticks de simulación, sobrevive a la ausencia de nave y queda incluido en snapshot/restore. Cuando llega a cero, C4 programa la creación de la nave mediante `CommandBuffer`, comprueba que no existe ya una nave activa para ese `playerId` y limpia el estado pendiente.

## 7. Controlador IA inicial

### 7.1 Alcance de la primera versión

La primera IA será determinista, basada en reglas y con tres estados:

| Estado | Responsabilidad |
|---|---|
| `FOLLOW` | Mantener una distancia útil del humano y evitar estorbarlo. |
| `ENGAGE` | Elegir un asteroide y producir inputs de orientación/thrust/disparo. |
| `EVADE` | Alejarse de amenazas inmediatas y recuperar una trayectoria segura. |

Prioridades:

1. Sobrevivir y evitar colisiones.
2. Asistir al humano ante amenazas cercanas.
3. Atacar objetivos que no estén siendo atendidos, cuando sea posible.
4. Mantener una distancia y cobertura útiles.
5. Evitar competir por la misma amenaza si existe otra alternativa clara.

No hace falta pathfinding avanzado, ML, modelos externos ni un comportamiento perfecto para la primera versión.

### 7.2 Determinismo, persistencia de objetivo y geometría toroidal

La IA no necesita aleatoriedad en la primera versión. La selección de objetivos debe ser determinista y desempatar mediante identificador estable; no depender del orden accidental de `world.query()`.

**Regla obligatoria según la forma de EntityId:**

- Antes de persistir un objetivo, C5 debe comprobar el tipo y las garantías reales de `EntityId`.
- **Si el identificador incluye una generación válida y esa generación forma parte del estado ECS serializado/snapshot:** se permite guardar `targetRef { entityId, generation }` en `CompanionBrain`. Se hace una selección completa cada **10 ticks de simulación**, se valida en cada tick que coinciden ID y generación y que el objetivo sigue siendo elegible, y se reacquire inmediatamente si deja de serlo.
- **Si el identificador no incluye generación:** no se persiste `targetRef`. La selección completa de candidatos se recalcula cada tick. No basta con comprobar que el número de ID sigue existiendo, porque ECS podría haberlo reutilizado para otra entidad.
- Si no puede demostrarse la semántica de generación/snapshot, se aplica la segunda regla: no persistir objetivo y recalcular cada tick.

Los contadores de refresco e histéresis avanzan por ticks enteros de simulación, nunca por reloj o tiempo de pared. No se mantiene estado mutable de gameplay únicamente en propiedades de instancia del sistema.

Todas las distancias, vectores de orientación, selección y evasión deben respetar la topología toroidal. El controlador necesita el **vector de desplazamiento mínimo firmado por eje**, no solo una distancia escalar.

Si una versión posterior introduce decisiones aleatorias:

- No usar `Math.random()`, reloj ni estado mutable oculto.
- Para lógica compartida entre servidor/cliente, seguir D2 del ledger: hash local derivado de `(seed, key, index)`.
- No consumir `world.gameplayRandom` por conveniencia ni alterar sin justificación la secuencia aleatoria de oleadas.

`CompanionBrain` pertenece al `PlayerSlot` IA, nunca a la nave. Sus modos, histéresis, contador de refresco y eventual `targetRef` sobreviven a la destrucción de la nave y se incluyen en snapshot/restore. Solo se reinician al comenzar una nueva partida mediante restart.

### 7.3 Reutilización de Gameplay Kit

La referencia de Gameplay Kit documenta un `AISystem` basado en behavior trees y nodos de movimiento/ataque/huida. Antes de C5, inspeccionar:

- Export público real desde `packages/gameplay-kit`.
- Implementación y componentes que requiere.
- Compatibilidad con snapshot/rollback y determinismo.
- Prioridad/fase de ejecución.
- Tests y consumidores existentes.
- Capacidad de producir únicamente el `Input` canónico de Asteroids, sin mutar directamente física o gameplay.

No asumir que la documentación de referencia garantiza que la implementación actual sea adecuada para una nave cooperativa. Reutilizarla si satisface el contrato; de lo contrario, implementar un sistema acotado de Asteroids sin crear una abstracción genérica prematura.

## 8. Handoff futuro: IA ↔ humano remoto (apéndice no vinculante)

Esta sección describe una posible evolución posterior. No forma parte del alcance de C0 ni de los criterios de aprobación de C0/C1–C6. C1–C6 no implementan `remote`, autorización de sesión, generación de controlador, fencing de paquetes ni handoff.

Si se reactiva C7, su diseño deberá resolver como mínimo:

1. Resolver el `PlayerSlot` por `playerId`.
2. Validar que la sesión está autorizada para ese slot; recibir un `playerId` no demuestra autorización.
3. Programar el cambio en un límite de tick.
4. Detener al productor anterior y evitar que escriba de nuevo.
5. Limpiar `actions` y todos los ejes residuales.
6. Asociar la conexión remota mediante un binding explícito externo al contrato local C1–C6.
7. Rechazar inputs de sesiones/controladores obsoletos mediante una política de versión/fencing definida en C7.
8. Mantener `PlayerSlot`, vidas, score, combo y propiedad de nave.

El detalle de `sessionId`, generaciones y fencing no condiciona la aprobación de C0. Si se implementa C7, deberá satisfacer U1a–U1f y pruebas reales de dos clientes. También habrá que verificar dónde se registra y ejecuta la IA autoritativa en el servidor; no asumir que comparte automáticamente el schedule de `AsteroidsGame`.

`LocalPlayer` sigue representando la nave que predice cada cliente; no sustituye a `Controller.kind`.

## 9. Plan de unidades posteriores

C0 es el contrato de diseño. Las unidades siguientes son una propuesta de descomposición; deben registrarse y aprobarse en el proceso correspondiente antes de ejecución. Una unidad por invocación, sin adelantar dependencias.

| Unidad | Resultado | Dependencias |
|---|---|---|
| C0 — Player Control Contract | Contrato cooperativo local coherente y aprobado por revisión humana. Sin cambios runtime. | — |
| C1 — PlayerSlot & Identity | `PlayerSlot` persistente, `PlayerIdentity`, `Controller.kind`, `PlayerOwner` y auditoría de consultas/supuestos de un único jugador. Sin relación inversa slot→nave. | C0 aprobado. |
| C2 — Human Input Ownership | Un único `HumanInputSystem` fusiona teclado/touch/gamepad; caracterización táctil previa; routing y ownership exclusivo por slot/tick. | C1. |
| C3 — Per-player State & Rules | `Lives`, `PlayerScore`, `Combo`, `awardScore`, reparto colectivo por roster, game-over y colisiones entre aliados. | C1 y C2. U7 sigue siendo prerequisito para aceptar toda la atribución UFO en C6. |
| C4 — Cooperative Ship Lifecycle | Segundo slot/nave, offset inicial determinista, `RespawnState` en slot, respawn SafeSpawn y primera oleada que trata ambas naves como obstáculos. | C1–C3 y U1/U2 cerradas según criterios y checkpoints existentes. Sin ampliar U2. |
| C5 — AI Companion Controller | `CompanionBrain` en el slot IA; FOLLOW/ENGAGE/EVADE determinista y objetivo persistido solo si EntityId lleva generación válida. | C2 y C4. |
| C6 — Cooperative Acceptance | Partida completa humano + IA: singleton auditado, input, colisiones, vidas, score, respawn, game-over y reinicio; todas las fuentes de score verificadas. | C3–C5 y U7 cerrado e integrado. No modifica por sí mismo el estado de U7. |
| C7 — Controller Handoff | Futuro handoff IA ↔ humano remoto, fuera del alcance inicial y no vinculante para C0. | Diseño futuro y contratos multiplayer U1a–U1f cerrados según sus criterios. |

### Relación con el ledger Asteroids existente

| Unidad del ledger | Relación con Cooperative Gameplay |
|---|---|
| U1a–U1f — Multiplayer | No bloquean el cooperativo local C1–C6. Son requisitos para C7 remoto y conservan sus propios checkpoints. |
| U1 — SafeSpawn | Helper necesario para el respawn cooperativo. Su estado de ledger no cambia con este documento. |
| U2 — Adoptar SafeSpawn | C4 consume únicamente los callsites y criterios ya incluidos en U2. No se añade el spawn inicial del compañero como callsite ni se amplía la API de SafeSpawn. El callsite existente `spawnAsteroidWave` debe recibir las dos naves como obstáculos para la primera oleada cooperativa. |
| U3 — Hyperspace | Fuera del primer compañero funcional; podrá incorporarse después como acción de controlador. |
| U4–U5 — Tiers/HP | Independientes de C0–C7. |
| U6–U10 — UFO | Independientes del diseño C0. La atribución del score de UFO a `playerId` sigue perteneciendo a U7 y es prerequisito de la aceptación global de score en C6. |

Una partida local humano + IA no cuenta como E2E multiplayer de dos clientes. C7 requiere pruebas de red reales y los criterios del ledger. La dependencia de C6 respecto a U7 no cambia el estado ni los criterios del ledger de U7.

## 10. Matriz mínima de pruebas futuras

| Unidad | Pruebas que deben añadirse |
|---|---|
| C1 | Identidad única; slot persiste al destruir/recrear nave; query `Ship + PlayerOwner` devuelve la nave correcta o cero; `Bullet.ownerId` conserva `playerId`; auditoría de `queryPlayerEntity`, consultas `[0]`, UFO, cámara/HUD, power-ups y condición de oleada; ningún camino cooperativo selecciona el primer jugador arbitrariamente. |
| C2 | `HumanInputSystem` es el único escritor del input humano; las acciones se fusionan por unión y los ejes por magnitud absoluta con prioridad de empate fija; Input completo sobrescrito cada tick; tests de caracterización del joystick táctil antes del cambio de ejes; equivalencia de la respuesta tras migrar; single procesa humano e IA; no hay dos productores sobre un slot. |
| C3 | Vidas y combos aislados; fuego amigo desactivado; nave-nave no bloquea ni daña; bala propia/aliada atraviesa naves sin consumirse; `awardScore` conserva la suma de puntos para roster de 2 y 3; bonus impar reparte el resto por `playerId`; slot eliminado recibe su parte; resultado independiente del orden de query; game-over se calcula tras colisiones/vidas en el mismo tick incluso en countdown/intermission; reset conserva identidad/controlador. |
| C4 | Dos naves con owners distintos; spawn inicial separado; `spawnAsteroidWave` recibe ambas naves como obstáculos en la primera oleada; respawn usa `RespawnState` del slot y SafeSpawn; reservas se respetan; muerte/destrucción no borra el temporizador ni la identidad; CommandBuffer para mutaciones estructurales. |
| C5 | `CompanionBrain` permanece en PlayerSlot tras destruir la nave; si EntityId lleva generación, refresco cada 10 ticks y validación ID+generación cada tick; si no lleva generación, no se persiste `targetRef` y se recalcula cada tick; snapshot/restore reproduce el mismo resultado; desempate determinista y geometría toroidal. |
| C6 | Partida completa humano + IA; todos los singleton/first-query auditados tienen comportamiento cooperativo explícito; atribución de score incl. UFO tras U7; eliminación de uno no afecta al otro; respawn, oleadas, game-over y restart funcionan con ambos slots; `GameState.score === sum(PlayerScore.score)`. |
| C7 | Solo tras reactivar su alcance: handoff en límite de tick, autorización, fencing y E2E real de dos clientes. No es gate de C0–C6. |

C6 necesita integración de ECS con input, física, colisiones, score, vidas, respawn y GameRules. La aceptación completa también cubre todas las fuentes de puntuación activas, incluida la ruta UFO una vez cerrada U7.

## 11. Riesgos y decisiones que no deben anticiparse

- No convertir `sessionId` en `playerId`. En C1–C6, `Controller` no guarda `sessionId`.
- No alojar en la nave el estado que debe sobrevivir a su destrucción: identidad, vidas, temporizador de respawn, score, combo y `CompanionBrain` pertenecen al slot.
- No almacenar un objetivo ECS persistente sin generación. Si no existe generación, recalcular candidatos cada tick.
- No reutilizar `Health` como `Lives` sin definir semántica.
- No usar `world.query("Combo")[0]` ni otras consultas first-result en caminos cooperativos.
- No permitir que adaptadores de teclado, touch y gamepad escriban por separado el mismo input. El único escritor humano es `HumanInputSystem`.
- No migrar el joystick táctil a ejes relativos antes de crear sus tests de caracterización.
- No permitir colisión dañina/bloqueante entre naves aliadas ni fuego amigo en el primer cooperativo.
- No lanzar la oleada inicial sin incluir ambas naves como obstáculos de `spawnAsteroidWave`.
- No añadir el spawn inicial del compañero a U2, cambiar la API de SafeSpawn ni duplicar el algoritmo.
- No dividir bonus entre un número fijo de dos jugadores: usar el tamaño del roster y una regla determinista para el resto. Los slots eliminados conservan su parte.
- No dar por resuelto el score global mientras UFO mantenga una ruta de puntuación no atribuida; U7 bloquea la aceptación global de score en C6.
- No convertir el apéndice remoto C7 en requisito de C0 ni ampliar el modelo local con `remote`/sesión antes de diseñar C7.
- No modificar Core o el protocolo de red para resolver un problema exclusivo del co-op local sin necesidad demostrada, pruebas propias y aprobación explícita.

## 12. Criterios de aprobación de C0

C0 puede pasar a aprobado únicamente cuando la revisión humana acepte el contrato completo y las correspondencias entre este documento y el plan:

- [ ] `PlayerSlot` persistente; `PlayerOwner.playerId` como única relación jugador–nave; sin `ControlledShip`, referencia inversa ni caché.
- [ ] `Controller.kind` es `human | ai` en C1–C6; no incluye `sessionId` ni `remote`.
- [ ] Un único `HumanInputSystem` lee teclado/touch/gamepad, aplica la regla de fusión y sobrescribe el input humano completo cada tick.
- [ ] Tests de caracterización del joystick táctil preceden cualquier migración de orientación absoluta a ejes relativos.
- [ ] `AsteroidInputSystem` consume solo el input ECS; ownership exclusivo por slot y tick.
- [ ] `Lives`, `RespawnState`, `PlayerScore`, `Combo` y `CompanionBrain` están ubicados en PlayerSlot conforme a su unidad de introducción.
- [ ] Game-over se evalúa tras colisiones y actualización de vidas en el mismo tick; `updateGameState` no omite la evaluación por retornos tempranos y existe un único escritor normal de `isGameOver`.
- [ ] `awardScore(world, points, attribution)` actualiza individual/equipo y emite un solo evento; la suma de deltas individuales coincide con el premio completo.
- [ ] Bonus colectivo distribuido usando el tamaño del roster; resto asignado por orden ordinal ascendente de `playerId`; slots eliminados incluidos.
- [ ] Excepción UFO explícita; U7 identificado como prerequisito de la invariante global de score en C6.
- [ ] Fuego amigo desactivado y colisiones entre naves aliadas no dañinas ni bloqueantes.
- [ ] Supuestos singleton/first-query auditados: `queryPlayerEntity`, UFO aim, cámara/HUD, power-ups y condición de oleada.
- [ ] Spawn inicial del compañero mediante offset determinista; no usa SafeSpawn ni añade un callsite a U2.
- [ ] La primera oleada se genera después de crear ambas naves y `spawnAsteroidWave` recibe las dos como obstáculos.
- [ ] Respawn usa SafeSpawn en los callsites existentes de U2, sin ampliar su alcance/API; reservas aportadas por el caller.
- [ ] `RespawnState` vive en PlayerSlot. `CompanionBrain` también vive en el slot IA y sobrevive a la destrucción de la nave.
- [ ] Persistencia de objetivo IA condicional: solo con EntityId generacional snapshot-safe se refresca cada 10 ticks; sin generación no se persiste y se recalcula cada tick.
- [ ] C7 remoto queda en apéndice no vinculante y no condiciona la aprobación de C0.
- [ ] Roadmap C1–C6 y matriz de pruebas aceptados; ninguna unidad del ledger existente cambia de estado.

C0 no requiere cambios de runtime ni declara tests de gameplay ejecutados. Tras la aprobación humana, C1 será la primera unidad de implementación; se ejecutará de forma aislada y con las verificaciones exigidas por el contrato de agentes.

## 13. Fuentes inspeccionadas en la revisión original

Verificado en `master` durante la inspección que originó la versión anterior de C0:

- `AGENTS.md` y `docs/agents/OPERATING_CONTRACT.md`: límites de arquitectura, determinismo, pruebas y definición de terminado.
- `docs/agents/asteroids-gameplay-ledger.md`: estados/dependencias U1a–U1f y U1–U10, reglas D1–D4.
- `docs/agents/asteroids-multiplayer-investigation.md`: hipótesis multiplayer H1–H4 y evidencia de U1b.
- `src/games/asteroids/systems/AsteroidInputSystem.ts:28-69,103-117`.
- `src/games/asteroids/AsteroidsGame.ts:244-271,332-364`.
- `src/games/asteroids/systems/AsteroidGameStateSystem.ts:120-140`.
- `src/games/asteroids/systems/AsteroidCollisionSystem.ts:80-103,115-154,210-239,263-340`.
- `src/games/asteroids/types/AsteroidRegistry.ts:29-56`.
- `src/games/asteroids/types/AsteroidTypes.ts:1-27,35-50`.
- `src/games/asteroids/EntityFactory.ts:142-157`.
- `src/games/shared/networkUtils.ts:15-24,31-70`.
- `packages/core/src/network/NetworkController.ts:25-56`.
- `packages/core/src/systems/BaseGameStateSystem.ts:7-15,77-117`.
- `packages/core/src/components/ComboComponent.ts:1-40`.
- `server/src/AsteroidsRoom.ts:150-215,302-305,363-365`.
- `docs/engine-reference/arcadekernel-gameplay-kit.md`: catálogo documentado de AI Behaviors.

**Pendiente de verificar durante las unidades correspondientes (no afirmado como inspección realizada en esta revisión documental):**

- Tipo de `EntityId`: presencia de generación, validación de referencias y compatibilidad snapshot/restore (C5).
- Orden efectivo del schedule de GameRules y retornos tempranos de `updateGameState` (C3).
- Productores reales de teclado/touch/gamepad y salida actual del joystick para construir los tests de caracterización (C2).
- Lectores/escritores de score, vidas, power-ups, HUD y schema Colyseus (C3/C6).
- Todas las consultas first-result y supuestos singleton, en particular UFO aim, cámara/HUD, oleadas y `queryPlayerEntity` (C1/C6).
- Comportamiento real de las categorías de colisión para naves y proyectiles aliados (C3/C4).
- Obstáculos que recibe `spawnAsteroidWave` en la primera oleada y reservas soportadas por los callsites existentes de `findSafeSpawnPoint` (C4).
- Implementación y exports de `AISystem`/behavior trees en `packages/gameplay-kit`, tests y compatibilidad real con Asteroids/rollback (C5).
- Atribución de score de UFO a `playerId` mediante U7 antes de aceptar la invariante completa en C6.
- Schedule de IA autoritativa, autorización y fencing remoto solo si C7 vuelve a priorizarse.

---

**Resultado de esta revisión:** C0 quedó como propuesta revisada y fue **aprobado por el humano el 2026-12-14**. Esta aprobación no modifica ningún estado del `asteroids-gameplay-ledger.md`; C1 se ejecuta como unidad separada con su propio checkpoint.