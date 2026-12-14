# Asteroids Cooperative Gameplay — Diseño formal

**Estado:** propuesta de arquitectura revisada tras auditoría C0; pendiente de aprobación humana.  
**Alcance:** contrato de jugador/controlador, cooperativo local humano + IA y camino de sustitución futura por un jugador remoto.  
**No alcance:** implementación runtime, cambios en `packages/core`, migración del protocolo multiplayer, predicción/reconciliación, hyperspace, tiers o UFO.  
**Regla de ejecución:** este documento no cierra ni modifica estados de `asteroids-gameplay-ledger.md`. Las unidades futuras conservan sus propios prerequisitos, pruebas, CI y checkpoints humanos.

## Registro de cambios de esta revisión

Esta revisión integra los hallazgos de la auditoría arquitectónica sin ampliar el alcance runtime de C0:

1. Se separa la composición conceptual final de `PlayerSlot` de los componentes que introducen C1, C2 y C3.
2. Se define `Lives.remaining` como oportunidades de juego restantes, incluida la nave actual.
3. Se aclara la relación entre `Lives`, `Health`, `Player.lives` y el game-over cooperativo.
4. Se documenta la excepción temporal del score de UFO y se añade U7 como prerequisito externo de la aceptación completa C6, sin cambiar el ledger.
5. Se precisa el ownership del input, el aislamiento de touch y el tratamiento de inputs obsoletos durante un handoff.
6. Se exige que la relación con la nave use una referencia ECS válida y compatible con snapshot/restore, no una referencia de objeto asumida como persistente.
7. Se amplían los requisitos de SafeSpawn, determinismo, snapshot/rollback y pruebas de integración.
8. Se fija que el reinicio conserva la identidad y el controlador, pero restaura el estado de la partida y reinicia el estado temporal de la IA.

Esta actualización es una revisión del diseño aportado. No representa una nueva inspección del repositorio, no confirma que las referencias de código sigan intactas en `master` y no declara pruebas ejecutadas.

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
| IA reusable | La guía de Gameplay Kit documenta `AISystem`, `BehaviorTreeComponent`, `MoveToTargetNode`, `AttackTargetNode` y `FleeNode`. También existen sistemas específicos como `GeometryWarsAISystem` y `VehicleAISystem`. No se ha verificado todavía que la implementación/export de `AISystem` sea utilizable por Asteroids. | `docs/engine-reference/tiny-aster-gameplay-kit.md`; `src/games/geometrywars/systems/GeometryWarsAISystem.ts`; `src/games/racing/systems/VehicleAISystem.ts` |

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

Cada jugador se representa mediante una entidad ECS persistente de tipo lógico `PlayerSlot`. No se destruye cuando su nave pierde una vida o queda eliminada.

La composición conceptual final del slot es:

| Componente | Campos conceptuales | Responsabilidad |
|---|---|---|
| `PlayerIdentity` | `playerId: string` | Identidad estable y única durante la partida. |
| `Controller` | `kind: "human" \| "ai" \| "remote"`; `sessionId?: string` | Fuente activa de input y, cuando proceda, conexión remota. |
| `ControlledShip` | `entityId: EntityId \| null` | Identificador de la nave actualmente controlada; `null` durante eliminación o respawn. El tipo concreto debe ser el identificador ECS canónico. |
| `Lives` | `remaining: number`; `maximum: number` | Oportunidades restantes del jugador. |
| `PlayerScore` | Contrato actual | Puntuación individual. Reutilizar el componente existente. |
| `Combo` | Contrato actual de `ComboComponent` | Racha y multiplicador individual. Reutilizar el componente existente. |

Esta tabla describe el modelo final, no el alcance de una sola unidad. La introducción se divide deliberadamente:

- **C1:** crea la entidad persistente `PlayerSlot`, `PlayerIdentity` y la relación tipada jugador-nave.
- **C2:** incorpora `Controller` y formaliza el ownership del input.
- **C3:** incorpora `Lives`, `PlayerScore` y `Combo` al slot, y migra las reglas de estado individual.
- **C4:** implementa el ciclo de vida de las naves enlazadas a los slots.

No se debe adelantar la composición completa a C1 ni hacer que C3 tenga que reconstruir la identidad creada por C1.

La nave conserva `Ship`, `Transform`, `Velocity`, `Input`, `Health`, colisión y presentación. Añade una relación tipada con el propietario (`PlayerOwner`, referida por `playerId`). La relación slot→nave se actualiza al respawnear.

**Contrato de referencia ECS:** `ControlledShip` no debe guardar una referencia de objeto asumida como estable. Debe utilizar el identificador canónico de entidad compatible con el ECS. Antes de C1 hay que comprobar su comportamiento en snapshot/restore, clonación y reutilización de IDs. Si el ECS reutiliza identificadores, la referencia debe poder detectar una entidad obsoleta, por ejemplo mediante la generación que ofrezca el propio ECS. La selección del tipo concreto es una decisión de implementación de C1, no una nueva abstracción de Core.

La relación debe ser opcional mientras el jugador no tenga nave. Toda lectura debe validar que la entidad sigue existiendo y mantiene la relación `PlayerOwner` esperada.

### 3.2 Identidad frente a conexión y entidad

- `playerId`: identifica al jugador/slot durante toda la partida. Ejemplos locales: `local-0`, `companion-0`.
- `sessionId`: identifica una conexión Colyseus concreta y puede cambiar o desaparecer.
- `entityId`: identifica una entidad ECS concreta; la nave puede cambiar durante el respawn.

`Bullet.ownerId` debe representar el `playerId` estable, no un `sessionId` ni el ID de la nave.

Durante una migración, `Ship.sessionId` puede mantenerse como dato de transporte/compatibilidad. No debe convertirse en la fuente de verdad de identidad. El adaptador de red resolverá `sessionId → PlayerSlot → ControlledShip` mediante una asociación validada.

### 3.3 Controller y propiedad exclusiva

Un `PlayerSlot` tiene exactamente un controlador activo por tick:

| `Controller.kind` | Productor de input | Uso |
|---|---|---|
| `human` | Adaptador de input local (teclado/táctil/gamepad) | Jugador local. |
| `ai` | `AsteroidsAIControllerSystem` | Compañero local; en el futuro, IA autoritativa del servidor. |
| `remote` | Ingress validado de input de red | Humano conectado a través de una sesión remota. |

El controlador solo escribe el `Input` de la nave enlazada a su propio slot. Ningún controlador puede escribir el input de otro jugador.

C2 debe definir un único punto de ownership/dispatch por slot y tick. El sistema que consume el input no debe combinar indiscriminadamente contribuciones de varios controladores. El `Controller.kind` determina qué adaptador está autorizado a producir el input efectivo del slot en ese tick.

El cambio de controlador es una operación atómica en un límite de tick:

1. Desactivar el productor anterior.
2. Invalidar cualquier input pendiente del productor anterior.
3. Limpiar `actions` y todos los ejes del `Input` de la nave.
4. Asociar el nuevo controlador y, si procede, la nueva sesión.
5. Aceptar input únicamente del nuevo productor.

El handoff no destruye el `PlayerSlot` ni reinicia vidas, score o combo.

Para C7, los inputs remotos deben quedar vinculados a la generación/version del controlador vigente. Un paquete retrasado de una sesión o controlador anterior debe rechazarse. La generación es un requisito de fencing del handoff; no implica modificar el protocolo multiplayer durante C0 ni C1–C6.

### 3.4 LocalPlayer no es Controller

`LocalPlayer` se conserva como marcador de la entidad que este cliente predice/representa como jugador local. No define la identidad ni el tipo de controlador.

- En single-player/co-op local: solo la nave del humano local lleva `LocalPlayer`; la IA no.
- En un cliente remoto: solo la nave controlada localmente por ese cliente lleva `LocalPlayer`.
- En el servidor autoritativo: la selección de naves se realiza por relación de jugador, `Ship` e `Input`, no por `LocalPlayer`.

No etiquetar la nave IA como `LocalPlayer`, ni ampliar `NetworkController.predictLocalPlayer` para predecirla.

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

La IA debe producir acciones canónicas y ejes normalizados que consumen los adaptadores actuales. No debe mutar `Transform`, `Velocity`, `Ship`, proyectiles ni colisiones.

`targetAngle`, `rotationAmount` y `thrust` aparecen en el input efectivo que se construye antes de llamar a `computeShipPhysics`, pero no forman parte del `InputComponent` declarado. No añadirlos informalmente al componente. Si la IA necesita apuntado absoluto, definir primero un adaptador tipado y comprobar la API canónica de física/input.

Antes de C5 hay que documentar a partir del código real:

- Acciones canónicas aceptadas por Asteroids para rotación, thrust y disparo.
- Nombres, rangos y normalización de los ejes utilizados.
- Conversión de esos datos al input efectivo de `computeShipPhysics`.
- Si el input relativo existente permite orientar la nave de forma determinista sin añadir campos al componente.

C5 no debe inventar una convención paralela para los ejes ni escribir propiedades que el consumidor no reconoce.

### 4.2 Routing por NetworkRole

La selección de naves procesadas por `AsteroidInputSystem` será explícita por rol:

| Rol | Naves procesadas |
|---|---|
| `single` | Todas las naves controlables asignadas a un `PlayerSlot`, con `PlayerOwner + Ship + Transform + Velocity + Input`. |
| `server` | Todas las naves controlables asignadas a un `PlayerSlot`, con los componentes requeridos. |
| `client` | Solo la nave local marcada `LocalPlayer`, con los componentes requeridos. |

En `single`, se procesan tanto la nave humana como la IA. En `server`, se procesan las naves autoritativas de los jugadores y la IA cuando el servidor sea su dueño. En `client`, no se procesan indiscriminadamente las naves remotas.

No basta con consultar todas las entidades que tengan componentes similares a una nave: en single/server la relación `PlayerOwner` debe permitir comprobar que la nave pertenece a un slot registrado y controlable.

### 4.3 TouchInputState

`TouchInputState` es estado global del dispositivo, no un input por nave. Solo puede mezclarse en el input efectivo de la nave humana local.

La guarda debe cubrir todas las rutas táctiles:

- Movimiento y rotación.
- Thrust.
- `hasAction(..., "shoot", touchState)` y cualquier otra consulta de acciones táctiles.

No basta con condicionar el bloque que calcula `targetAngle`.

El touch se aplica únicamente cuando coinciden el slot del humano local, `Controller.kind === "human"` y la nave `LocalPlayer` correspondiente. Las demás naves consumen exclusivamente su componente `Input`, producido por su controlador asignado.

La introducción de varios gamepads o varios humanos locales queda fuera del primer co-op; cada nuevo dispositivo deberá tener un destino explícito, sin reutilizar un estado táctil global para todas las naves.

### 4.4 Orden de ejecución y ownership de escritura

`AsteroidInputSystem` se ejecuta actualmente en `SystemPhase.Simulation`. Los sistemas que producen input, incluida la IA, deben ejecutarse antes, en `SystemPhase.Input`, para que la física consuma el input del mismo tick.

C2 debe verificar el orden efectivo del schedule y garantizar que los productores autorizados terminan antes de la simulación. No debe existir una carrera en la que teclado, touch, IA o ingress remoto escriban el mismo `Input` sin una regla de prioridad/ownership.

El sistema IA debe:

- Leer el `World` y el `PlayerSlot`/nave asignada.
- Producir solo el input de esa nave.
- No guardar estado de gameplay mutable en propiedades de instancia.
- Usar componentes/recursos ECS si necesita memoria entre ticks.
- No actuar en `NetworkRole === "client"` para slots IA controlados por el servidor.

## 5. Estado individual y reglas cooperativas

### 5.1 Vidas: componente dedicado

Introducir `Lives` en `PlayerSlot`. No convertir automáticamente `Health.current` en vidas.

La semántica de `Lives.remaining` queda fijada así:

- Es el número de oportunidades de juego restantes del jugador.
- Incluye la oportunidad correspondiente a la nave actualmente activa.
- Una configuración inicial de `3` significa una nave inicial y hasta dos reapariciones.
- Cada muerte que consume una vida decrementa `remaining` exactamente una vez.
- Si tras el decremento `remaining > 0`, el slot puede recibir una nave nueva mediante respawn.
- Si `remaining === 0`, el jugador queda eliminado y no vuelve a recibir nave durante esa partida.

`maximum` representa el máximo de oportunidades configuradas para ese slot. Debe cumplirse `0 <= remaining <= maximum`.

La evidencia actual muestra dos semánticas incompatibles:

- El blueprint inicializa `Health.current/max = 3`.
- `AsteroidsRoom.syncWorldToSchema` copia `Health.current` a `Player.lives`.
- La colisión local decrementa `GameState.lives`, no `Health.current`.

La migración debe mantener separados estos conceptos:

| Dato | Semántica objetivo |
|---|---|
| `Lives.remaining` | Oportunidades de juego restantes del jugador. |
| `Lives.maximum` | Máximo de oportunidades del jugador. |
| `Health.current` | Puntos de salud de la nave actual. |
| `Health.max` | Salud máxima de la nave actual. |
| `Player.lives` en Colyseus | Proyección de `Lives.remaining`, si el contrato actual del schema y sus consumidores permiten esa semántica. |
| `GameState.lives` | Agregado de compatibilidad derivado de los slots, solo mientras existan consumidores que lo necesiten. No es autoridad. |

C3 debe auditar todos los lectores y escritores de `GameState.lives`, `Health.current` y `Player.lives`. No debe reinterpretar silenciosamente un campo de red ni modificar la forma del protocolo. Si la semántica del schema o de sus consumidores no admite la proyección indicada, C3 debe documentar la incompatibilidad y coordinarla con las unidades multiplayer pertinentes antes de cambiarla.

Al perder una vida:

1. Decrementar solo `Lives` del `PlayerSlot` propietario de la nave que chocó.
2. Limpiar el combo de ese slot.
3. Si quedan oportunidades, crear/reutilizar la nave del slot y aplicar invulnerabilidad.
4. Si no quedan oportunidades, eliminar/desactivar la nave y conservar el `PlayerSlot` en estado eliminado.

`Health.current` puede gestionar daño dentro de la vida actual de la nave, pero no sustituye a `Lives`.

### 5.2 Game-over cooperativo y roster

La condición de partida es:

```ts
gameOver =
  registeredPlayerSlots.length > 0 &&
  no registered PlayerSlot has Lives.remaining > 0;
```

El roster de una partida local se registra e inicializa antes del primer tick de gameplay. Un slot creado pero todavía sin `Lives` no debe participar en el cálculo: la inicialización incompleta es un error de bootstrap que debe impedir que empiece la partida, no una señal de eliminación.

Un slot sin nave activa durante el respawn no se considera eliminado si todavía tiene `Lives.remaining > 0`.

Para el primer co-op local, el roster es fijo durante la partida. La incorporación/salida dinámica de participantes y la política ante desconexiones remotas pertenecen a C7; no deben resolverse implícitamente dentro del cálculo local de game-over.

`BaseGameStateSystem.evaluateGameOverCondition(gameState)` recibe solo el objeto de estado, no el `World`. No diseñar una consulta ECS dentro de ese hook. La implementación puede calcular la condición en `updateGameState(world, gameState, dt)`, que sí recibe el `World`, reflejar el resultado en `gameState.isGameOver` y dejar que `evaluateGameOverCondition` compruebe ese flag. No modificar Core sin demostrar que el hook existente no basta.

Si no existen slots registrados, la partida no debe iniciar; no se debe interpretar el roster vacío como una partida ganada o perdida.

### 5.3 Score y Combo

- `PlayerScore` es la fuente de verdad del score individual y vive en `PlayerSlot`.
- `Combo` vive en `PlayerSlot`. El multiplicador se resuelve desde el slot dueño de la bala, nunca con `world.query("Combo")[0]`.
- `Bullet.ownerId` contiene `playerId`; la resolución busca `PlayerIdentity` del `PlayerSlot` correspondiente.
- `GameState.score` es una proyección agregada de equipo, no una segunda autoridad independiente.
- La semántica del evento `score:changed` debe ser única y documentada: delta individual y nuevo total de equipo, o un payload versionado con ambos valores. No mezclar ambos contratos sin versión explícita.
- Los consumidores de HUD/leaderboard deben distinguir score individual y score de equipo antes de migrar.

**Excepción UFO pendiente de U7:** la ruta actual de muerte de UFO incrementa solo el score global y no consulta `Bullet.ownerId`. Por tanto, antes de completar la atribución de UFO no se puede afirmar que `GameState.score === sum(PlayerScore.score)` para todas las fuentes de puntuación.

La política de transición es:

1. C3 migra las fuentes de puntuación que ya atribuyen la baja a una bala/jugador y establece la agregación individual correspondiente.
2. C3 no debe descartar, duplicar ni atribuir arbitrariamente la puntuación de UFO para forzar la igualdad.
3. La atribución individual de UFO sigue perteneciendo a U7. El ledger no cambia de estado por este documento.
4. C6 no puede aprobar la invariante global de score ni cerrar la aceptación completa mientras U7 no haya resuelto esa ruta y se haya integrado.
5. Una vez integrada U7, todas las fuentes de puntuación incluidas en la partida deben actualizar el `PlayerScore` correcto; entonces `GameState.score` debe ser exactamente la suma de los scores individuales.

No se introduce un segundo contador autoritativo permanente para ocultar la excepción. Si la implementación de U7 decide otra semántica de puntuación para UFO, deberá documentarla y actualizar explícitamente este contrato antes de C6.

### 5.4 Estado global de partida y restart

`GameState` conserva estado compartido:

- Nivel/oleada.
- Countdown e intermission.
- Modo/story y presentación narrativa.
- `isGameOver`.
- Agregados de equipo derivados para compatibilidad/UI (`score` y, si un consumidor aún lo necesita, `lives`).

`GameState.lives` no será autoridad de vidas. Cualquier agregado de vidas debe calcularse desde `PlayerSlots` y documentar su semántica. Antes de retirar o reinterpretar campos, auditar todos sus lectores y escritores.

`resetGameOverState(world)` debe:

- Conservar `playerId` y la pertenencia al roster.
- Conservar `Controller.kind` y `sessionId` si la sesión sigue siendo válida; no convertir IA en humano ni remoto en IA por efecto del restart.
- Restaurar `Lives.remaining = Lives.maximum`.
- Reiniciar `PlayerScore` y `Combo`.
- Recrear o reasignar las naves y actualizar `ControlledShip`.
- Restaurar la salud de la nueva nave conforme a su blueprint.
- Reiniciar el estado compartido de partida.
- Reiniciar el estado temporal de la IA almacenado en componentes/recursos ECS.
- Limpiar las acciones y los ejes residuales antes de aceptar input del nuevo ciclo.

La política de participación/controladores es distinta de la política de reinicio de score, vidas y oleadas. Si una sesión remota ya no es válida, el fallback corresponde al mecanismo explícito de C7; no debe inferirse durante un restart local.

## 6. Spawn, respawn y topología

Las posiciones iniciales y los respawns de todas las naves cooperativas deben evitar solapamientos entre jugadores y con obstáculos relevantes. Se usa distancia mínima toroidal por eje, coherente con `Boundary.mode = "wrap"`.

No crear otro algoritmo de spawn. El helper `findSafeSpawnPoint` ya está implementado en U1, pero el ledger mantiene U1 pendiente por sus criterios de cierre. U2 debe adoptarlo en los callsites previstos:

- `spawnAsteroidWave`.
- `AsteroidsRoom.spawnAsteroids(6)`.
- Respawn de nave.
- Spawn inicial del compañero IA, como callsite adicional que debe incorporarse explícitamente al alcance de U2 antes de ejecutar C4.

**Secuencia obligatoria de dependencia:**

1. Proponer y aprobar la ampliación de U2 para incluir el spawn inicial del compañero y las pruebas de separación entre naves.
2. Actualizar formalmente el alcance de U2 en el ledger mediante el proceso habitual; este documento no lo modifica.
3. Ejecutar U2 con sus prerequisitos y criterios actualizados.
4. Cerrar U2 mediante su checkpoint humano.
5. Permitir C4.

Al llamar al helper, el margen debe incorporar el radio de la nave y la separación requerida. El contrato de U1 define clearance desde la superficie del obstáculo; no confundir ese valor con separación entre centros.

Antes de cerrar U2/C4 hay que verificar que el helper y sus callsites consideran:

- Naves de jugadores ya activas como obstáculos relevantes.
- Posiciones reservadas por otros spawns del mismo lote.
- Radio de colisión de cada nave y separación mínima requerida.
- Distancia toroidal por eje.
- Obstáculos relevantes y límites del mundo.

Dos llamadas consecutivas no deben recibir un conjunto de obstáculos idéntico si la primera posición debe quedar reservada para la segunda. No duplicar el algoritmo: ampliar el contrato/entrada del helper si la inspección demuestra que necesita admitir posiciones ocupadas o reservas.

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

### 7.2 Determinismo y geometría toroidal

La primera implementación no necesita aleatoriedad. Elegir objetivos con criterios deterministas y desempatar mediante ID estable de entidad. No depender del orden accidental de iteración de `world.query()`; ordenar o seleccionar mediante una regla estable.

Todas las distancias, vectores de orientación, selección y evasión deben respetar la topología toroidal. No basta con calcular una distancia escalar mínima: el controlador necesita el **vector de desplazamiento mínimo firmado por eje**, para orientar la nave correctamente cuando objetivo y nave están a ambos lados de un límite del mundo.

Si una versión posterior introduce decisiones aleatorias:

- No usar `Math.random()`, reloj ni estado mutable oculto.
- Para lógica compartida entre servidor/cliente, seguir D2 del ledger: hash local derivado de `(seed, key, index)`.
- No consumir `world.gameplayRandom` por conveniencia ni alterar sin justificación la secuencia aleatoria de oleadas.

El estado temporal de la máquina de estados (por ejemplo, objetivo elegido, temporizadores discretos o histéresis para evitar cambios continuos entre FOLLOW/ENGAGE/EVADE) debe residir en componentes/recursos ECS compatibles con snapshot/restore. No mantenerlo únicamente en propiedades mutables de la instancia del sistema.

### 7.3 Reutilización de Gameplay Kit

La referencia de Gameplay Kit documenta un `AISystem` basado en behavior trees y nodos de movimiento/ataque/huida. Antes de C5, inspeccionar:

- Export público real desde `packages/gameplay-kit`.
- Implementación y componentes que requiere.
- Compatibilidad con snapshot/rollback y determinismo.
- Prioridad/fase de ejecución.
- Tests y consumidores existentes.
- Capacidad de producir únicamente el `Input` canónico de Asteroids, sin mutar directamente física o gameplay.

No asumir que la documentación de referencia garantiza que la implementación actual sea adecuada para una nave cooperativa. Reutilizarla si satisface el contrato; de lo contrario, implementar un sistema acotado de Asteroids sin crear una abstracción genérica prematura.

## 8. Handoff futuro: IA ↔ humano remoto

El handoff no forma parte del primer cooperativo jugable, pero condiciona el contrato:

1. Localizar `PlayerSlot` mediante `playerId`.
2. Validar que la nueva sesión está autorizada para controlar ese slot; recibir un `playerId` en un paquete no demuestra autorización.
3. Programar el cambio en un límite de tick.
4. Detener el controlador anterior e invalidar su generación/version.
5. Limpiar `actions` y todos los ejes residuales.
6. Asociar el nuevo `sessionId` al controlador remoto.
7. Aceptar input remoto validado únicamente para el slot y generación vigentes.
8. Mantener `PlayerSlot`, score, vidas, combo y nave.

Debe existir exactamente un controlador productor por slot y tick. La desconexión remota debe permitir devolver el slot a IA sin perder su estado, conforme a una política explícita de timeout/autoridad que se definirá en C7.

`LocalPlayer` se actualiza por cliente para representar la nave que ese cliente predice; no se usa como sustituto de `Controller.kind`.

El handoff real sobre red queda bloqueado por los contratos multiplayer existentes: input autoritativo (U1b), autoridad (U1a/U1f), predicción/reconciliación (U1c/U1d) y estado autoritativo (U1e). C0 no los cierra.

Antes de implementar C7 hay que verificar además dónde se registra y ejecuta la IA autoritativa en el servidor. No asumir que el servidor ejecuta automáticamente el mismo schedule que `AsteroidsGame`.

## 9. Plan de unidades posteriores

C0 es solo el contrato de diseño. Las siguientes unidades son una propuesta de descomposición; deben registrarse y aprobarse en el ledger/proceso de trabajo correspondiente antes de ejecución. Una unidad por invocación, sin adelantar dependencias.

| Unidad | Resultado | Dependencias |
|---|---|---|
| C0 — Player Control Contract | Este diseño aprobado por revisión humana. Sin cambios runtime. | — |
| C1 — PlayerSlot & Identity | `PlayerSlot` persistente, `PlayerIdentity`, relación con nave y separación `playerId`/`sessionId`; referencia ECS segura. | C0 aprobado. |
| C2 — Input Ownership | `Controller`, asignación exclusiva, routing por `NetworkRole`, ownership de escritura y touch solo para `LocalPlayer` humano. | C1. |
| C3 — Per-player State | `Lives`, `PlayerScore`, `Combo` por slot; `GameState` como estado compartido/agregado; proyección de schema, game-over y reset cooperativos. | C1. La atribución completa de UFO sigue pendiente de U7 y bloquea la aceptación global de score en C6. |
| C4 — Cooperative Ship Lifecycle | Segundo slot, spawn inicial y respawn con SafeSpawn; ciclo de vida de nave independiente del slot. | C1, C2, C3, U1 y U2 cerradas según ledger y alcance actualizado. |
| C5 — AI Companion Controller | FOLLOW/ENGAGE/EVADE determinista que produce `Input` canónico. | C2 y C4. |
| C6 — Cooperative Acceptance | Partida completa humano + IA: score, vidas, respawn, game-over y reinicio; invariantes de todas las fuentes de score. | C3, C4, C5 y U7 cerrado e integrado. No modifica por sí mismo el estado de U7. |
| C7 — Controller Handoff | Transferencia IA ↔ humano remoto sin recrear `PlayerSlot` ni duplicar inputs. | C6 y contratos multiplayer U1a–U1f cerrados según sus criterios. |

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
| U2 — Adoptar SafeSpawn | Debe cubrir los callsites del ledger y el spawn inicial adicional del compañero, mediante actualización explícita de alcance y pruebas de reservas/separación entre naves. |
| U3 — Hyperspace | Fuera del primer compañero funcional; podrá incorporarse después como acción de controlador. |
| U4–U5 — Tiers/HP | Independientes de C0–C7. |
| U6–U10 — UFO | Independientes del diseño C0. La atribución del score de UFO a `playerId` sigue perteneciendo a U7 y es prerequisito de la aceptación global de score en C6. |

**Importante:** una partida local humano + IA no cuenta como E2E multiplayer de dos clientes. C7 requiere pruebas de red reales y los criterios del ledger. La dependencia de C6 respecto a U7 es una condición de integración/aceptación; no cambia el estado ni los criterios del ledger de U7.

## 10. Matriz mínima de pruebas futuras

| Unidad | Pruebas que deben añadirse |
|---|---|
| C1 | Identidad única; slot persiste al destruir/recrear nave; relación slot→nave coherente; `playerId` no cambia al cambiar `sessionId`; una referencia a nave destruida se detecta como inválida; snapshot/restore conserva o reconstruye la relación correctamente. |
| C2 | En single se procesan ambas naves; en client solo `LocalPlayer`; en server todas las naves autoritativas asignadas; touch afecta solo al humano local en movimiento, thrust y disparo; no hay dos productores sobre el mismo `Input`; se limpian acciones y todos los ejes al cambiar de controlador. |
| C3 | Perder vida en IA no afecta al humano; perder vida en humano no afecta a IA; combos aislados; score individual correcto; proyección agregada correcta para las fuentes atribuidas; UFO permanece como excepción explícita hasta U7; proyección de `Lives` hacia schema/consumidores validada; game-over solo cuando ningún slot registrado conserva vidas; roster vacío/inicialización incompleta impide comenzar; reset restaura slots y conserva controladores válidos. |
| C4 | Spawn inicial y respawns no se solapan con naves ni obstáculos; ambos usan SafeSpawn; reservas de un spawn se respetan en los siguientes; respawn actualiza `ControlledShip` sin cambiar `PlayerIdentity`; mutaciones estructurales mediante `CommandBuffer`. |
| C5 | Mismo estado inicial e inputs producen el mismo input IA y hash de estado; restore/resimulación desde snapshot reproduce el mismo comportamiento; IA escribe `Input` y no muta `Transform`/`Velocity` ni crea proyectiles directamente; evasión/targeting usan vector toroidal firmado; desempates no dependen del orden accidental de query. |
| C6 | Partida completa humano + IA; bajas atribuidas al jugador correcto para todas las fuentes, incluido UFO tras U7; el humano puede continuar tras eliminarse la IA y viceversa; game-over y restart funcionan con ambos slots; igualdad `GameState.score === sum(PlayerScore.score)` en todos los escenarios incluidos. |
| C7 | Handoff en límite de tick; input residual limpiado; un único controlador activo; paquete retrasado de generación anterior rechazado; desconexión vuelve a IA; sesión nueva conserva `playerId`; autorización validada; E2E multiplayer de dos clientes; schedule autoritativo del servidor verificado. |

No basta con tests unitarios del controlador. C6 necesita integración de ECS con input, física, colisiones, score, vidas y respawn. La aceptación completa también debe cubrir todas las fuentes de puntuación activas, incluida la ruta UFO una vez cerrada U7.

## 11. Riesgos y decisiones que no deben anticiparse

- No convertir `sessionId` en `playerId`. Las conexiones son reemplazables; la identidad no.
- No alojar todo el estado en la nave. La nave se destruye; el `PlayerSlot` persiste.
- No almacenar una referencia de objeto ECS sin verificar su validez tras snapshot/restore y reutilización de IDs.
- No reutilizar `Health` como `Lives` sin definir semántica. El estado actual del cliente y del servidor ya diverge.
- No usar `world.query("Combo")[0]`. Los multiplicadores son por jugador.
- No aplicar `TouchInputState` a todas las naves. Es una fuente local y global al dispositivo.
- No permitir que dos productores escriban el input de un slot durante el mismo tick.
- No hacer que la IA mueva la nave o cree balas directamente. Debe escribir `Input`.
- No etiquetar la IA como `LocalPlayer`. Es una etiqueta de predicción/localidad, no de identidad.
- No ejecutar IA cliente y servidor simultáneamente. En remoto, la IA debe tener un único dueño autoritativo.
- No duplicar SafeSpawn. Reutilizar U1 y coordinar U2.
- No dar por resuelto el score global mientras UFO mantenga una ruta de puntuación no atribuida; U7 bloquea la aceptación global de score en C6.
- No modificar Core o el protocolo de red para resolver un problema exclusivo del co-op local. La extensión compartida requiere una necesidad demostrada y contratos/tests propios.
- No cambiar de controlador por efecto de `restart`; el reinicio restaura el estado de partida, no la identidad ni el ownership.

## 12. Criterios de aprobación de C0

C0 puede pasar a aprobado únicamente cuando la revisión humana acepte:

- [ ] `PlayerSlot` persistente e identidad separada de conexión y nave.
- [ ] Composición final de `PlayerSlot` diferenciada del alcance incremental de C1, C2 y C3.
- [ ] Referencia `ControlledShip` basada en identificador ECS válido y compatible con snapshot/restore.
- [ ] Contrato `Controller` human/ai/remote y ownership exclusivo del input por slot y tick.
- [ ] Uso de `Input.actions + axes` como forma canónica; adaptador tipado si se requiere apuntado absoluto.
- [ ] Routing por `NetworkRole` y `TouchInputState` solo para el humano local en todas las rutas táctiles.
- [ ] `Lives.remaining` definido como oportunidades restantes, incluida la oportunidad de la nave actual.
- [ ] `Health`, `Lives`, `Player.lives` y `GameState.lives` con semánticas diferenciadas y migración auditada.
- [ ] `PlayerScore` y `Combo` por `PlayerSlot`; `GameState` como estado compartido y proyección agregada.
- [ ] Excepción UFO explícita; U7 identificado como prerequisito de la invariante global de score en C6.
- [ ] Roster registrado e inicializado antes del primer tick; game-over y restart cooperativos definidos.
- [ ] Spawn/respawn con SafeSpawn y ampliación formal de U2 antes de ejecutar C4.
- [ ] Separación entre naves y reservas de posiciones incluida en el contrato de SafeSpawn.
- [ ] IA determinista, basada en input, con geometría toroidal y estado compatible con snapshot/restore.
- [ ] Handoff futuro sin recrear `PlayerSlot`, con autorización y rechazo de inputs de controladores obsoletos.
- [ ] Roadmap C1–C7 y matriz de pruebas aceptados.
- [ ] Ninguna unidad del ledger existente cambia de estado por aprobar este diseño.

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
- `docs/engine-reference/tiny-aster-gameplay-kit.md`: catálogo documentado de AI Behaviors.

**Pendiente de verificar antes de las unidades correspondientes:**

- Tipo y garantías del identificador ECS para `ControlledShip`, snapshot/restore y reutilización de IDs (C1).
- Orden efectivo del schedule y exclusividad de escritura de los adaptadores de input (C2).
- Todos los lectores/escritores de score, vidas y schema Colyseus (C3).
- Cobertura real de obstáculos/reservas del helper `findSafeSpawnPoint` y alcance actualizado de U2 (U2/C4).
- Implementación y exports actuales de `AISystem`/behavior trees en `packages/gameplay-kit`, tests y compatibilidad real con Asteroids/rollback (C5).
- Atribución de score de UFO a `playerId` mediante U7 antes de aceptar la invariante completa en C6.
- Registro y schedule de IA autoritativa en servidor, mecanismo de autorización y fencing de sesión (C7).

---

**Resultado de esta revisión:** C0 queda como **propuesta revisada pendiente de aprobación humana**. La revisión no aprueba automáticamente C0, no inicia C1 y no modifica ningún estado del `asteroids-gameplay-ledger.md`.