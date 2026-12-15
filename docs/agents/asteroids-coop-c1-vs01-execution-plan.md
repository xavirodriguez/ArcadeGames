# Asteroids Cooperative — Plan de ejecución C1 + VS-01

**Estado:** aprobado el 2026-12-14 (C0 aprobado; C1 incluye `Controller` según §3.1/§4 del diseño C0)  
**Base inspeccionada:** `master` (`1f624808a`)  
**Rama documental:** `docs/asteroids-coop-c1-vs01-plan`  
**Alcance:** definir y ejecutar primero la identidad mínima compatible con servidor; después, validar en un spike aislado si una segunda nave controlada por IA puede jugar junto al humano en el mismo `World`.

## 1. Objetivo y criterio de producto

La primera validación no es completar la arquitectura cooperativa. Es comprobar una experiencia mínima:

- Una nave responde al input humano sin cambios de comportamiento.
- Una segunda nave, con identidad distinta, gira hacia asteroides y dispara.
- Ambas conviven en el mismo `World` y pueden destruir asteroides.
- Los proyectiles conservan la identidad de su nave de origen.
- La IA no consume ni recibe el input físico del humano.

C1 establece únicamente la identidad y el puente de propiedad necesarios. VS-01 comprueba la experiencia con una IA elemental. No se adelantan score individual definitivo, respawn, SafeSpawn, oleadas cooperativas ni adaptación completa de dispositivos.

## 2. Evidencia de partida en master

Hallazgos verificados durante la inspección:

| Área | Estado observado | Consecuencia |
|---|---|---|
| Input local | `AsteroidInputSystem` consulta `LocalPlayer` cuando `NetworkRole === "single"`; en servidor consulta naves con `Ship`. | Una nave IA local no entra hoy en el procesamiento de input por el mero hecho de existir. |
| Input táctil | El sistema aplica `TouchInputState` a cada entidad recorrida. | La señal táctil humana no puede compartirse indiscriminadamente con la IA. |
| Propiedad de proyectiles | La creación usa `ship?.sessionId || "player"` como `ownerId`. | Dos naves locales pueden colisionar bajo una identidad genérica; `sessionId` tampoco debe ser identidad de gameplay. |
| Bootstrap de sala | `AsteroidsRoom.spawnPlayer` crea una nave y guarda `client.sessionId` en `Ship.sessionId`; no crea un slot ECS de jugador ni `PlayerOwner`. | C1 debe enlazar la identidad de gameplay con la conexión de transporte. |
| Colisiones | La resolución de propietario consulta actualmente la nave a partir de la identidad de sesión del proyectil. | La migración a `playerId` debe ser extremo a extremo, no solo cambiar el campo del proyectil. |
| Bootstrap local | El modo single crea el jugador humano; no crea una segunda nave IA. | VS-01 debe añadir un camino experimental explícito y opt-in. |
| Topología | El ledger de Asteroids exige distancia mínima toroidal y desempate determinista. | La selección de objetivo debe respetar ambas reglas. |

Archivos de referencia:
- `src/games/asteroids/systems/AsteroidInputSystem.ts`
- `src/games/asteroids/systems/AsteroidCollisionSystem.ts`
- `src/games/asteroids/AsteroidsGame.ts`
- `src/games/asteroids/EntityFactory.ts`
- `src/games/asteroids/types/AsteroidRegistry.ts`
- `server/src/AsteroidsRoom.ts`
- `docs/agents/OPERATING_CONTRACT.md`
- `docs/agents/asteroids-gameplay-ledger.md`

Los detalles exactos de los contratos y consumidores deben volver a inspeccionarse al iniciar cada unidad. Esta tabla no sustituye esa inspección.

## 3. Secuencia y límites

### Unidad 1 — C1: identidad mínima y puente multiplayer

**Objetivo:** que cada nave tenga una identidad estable de jugador, independiente de la conexión de transporte, y que el servidor establezca esa relación al crear una nave.

#### Incluye

1. **Contrato ECS mínimo**
   - Definir `PlayerSlot` (entidad con `PlayerIdentity` + `Controller { kind: "human" | "ai" }`) y `PlayerOwner` en la nave, según el contrato aprobado de C0 (§3.1, §4 del plan de implementación). `Controller` no contiene `sessionId`.
   - `PlayerOwner` será la relación de propiedad de la nave; no añadir un puntero inverso a la identidad.
   - No usar `sessionId` como identidad de gameplay.
   - Mantener la asociación `sessionId → playerId` en el límite de transporte/servidor.
   - Establecer cómo se asigna un `playerId` único y estable dentro de una sala, sin aleatoriedad no determinista.

2. **Bootstrap de servidor**
   - En `AsteroidsRoom.spawnPlayer`, crear el slot/identidad del jugador conectado y asociarlo a la nave recién creada mediante `PlayerOwner`.
   - Mantener `sessionId` como dato de transporte y compatibilidad donde todavía lo necesiten los adaptadores.
   - Revisar alta, desconexión y eliminación de nave para evitar slots huérfanos o asociaciones obsoletas.

3. **Propiedad de proyectiles de extremo a extremo**
   - Cambiar el propietario de proyectil para que transporte `playerId`, no `sessionId` ni el fallback genérico `"player"`.
   - Actualizar la resolución de propietario en colisiones para resolver la nave/slot mediante la identidad de gameplay.
   - Mantener coherentes los tipos, blueprints, snapshots/serialización y consumidores.
   - No introducir todavía reparto de score ni nuevas reglas de atribución.

4. **Compatibilidad**
   - Revisar las rutas single-player, servidor autoritativo y cliente multiplayer.
   - Conservar el comportamiento de un solo jugador como predeterminado.
   - No crear IA ni activar cooperativo local en C1.

#### No incluye

- Controlador de IA o segundo jugador local.
- Cambios de joystick, fusión de dispositivos o política de último dispositivo activo.
- Score individual, bonus, vidas o game-over cooperativo.
- Respawn, reservas de spawn, SafeSpawn u oleadas.
- Cambios de UI o selector de modo.

#### Pruebas obligatorias

- Dos jugadores conectados reciben `playerId` distintos.
- Cada nave tiene exactamente un propietario válido.
- `sessionId → playerId` resuelve correctamente y no se utiliza como identidad de gameplay.
- Dos proyectiles disparados por jugadores distintos conservan propietarios distintos.
- La colisión de cada proyectil resuelve al propietario correcto.
- Alta y desconexión no dejan asociaciones/slots huérfanos.
- El modo single-player existente mantiene una sola nave humana y su comportamiento previo.
- Pruebas de contrato para datos ausentes o inválidos en los límites que correspondan.

#### Criterio de aceptación C1

C1 queda listo para revisión cuando el servidor crea dos jugadores con identidades distintas, cada nave y cada proyectil conserva la relación correcta, las colisiones resuelven al propietario correcto y las regresiones de single-player pasan. No se declara `done` sin ejecutar los checks exigidos por el contrato de agentes.

---

### Unidad 2 — VS-01: spike vertical de segunda nave + IA elemental

**Objetivo:** validar la interacción cooperativa mínima antes de diseñar la IA definitiva o completar el ciclo de vida.

**Aislamiento:** rama/worktree experimental creado desde el commit aprobado de C1. No modificar U1/U2 ni cerrar unidades del ledger de spawn seguro. Registrar la excepción temporal exigida por `OPERATING_CONTRACT.md`: alcance, motivo, responsable y condición de retirada. VS-01 no se presenta como unidad definitiva de IA.

#### Implementación mínima

1. Añadir una segunda nave ECS con identidad propia y propiedad explícita.
2. Añadir un controlador experimental `CompanionBrain` con estado mínimo. No conservar referencias ECS de objetivo (`targetRef`) ni refrescar objetivos por intervalos.
3. En cada tick, seleccionar el asteroide válido más cercano:
   - distancia mínima toroidal;
   - desempate determinista por ID de entidad;
   - sin RNG ni estado mutable oculto en el sistema.
4. Orientar la nave hacia el objetivo y activar disparo mediante su propio `Input`.
5. Separar la producción de input de IA del input físico humano.
6. Adaptar lo mínimo necesario `AsteroidInputSystem` para procesar la nave IA en el World local sin aplicarle `TouchInputState`.
7. Mantener el propietario `playerId` en los proyectiles y comprobar la ruta completa de colisión.
8. Usar asteroides de prueba colocados de forma controlada. No depender de `spawnAsteroidWave`.

#### Activación experimental

- El spike debe activarse mediante una opción interna explícita y opt-in, desactivada por defecto.
- No añadir selector ni cambiar la pantalla de inicio.
- No convertir automáticamente esta opción experimental en configuración pública definitiva. C4 decidirá su contrato de producto tras evaluar el spike.
- El bootstrap normal debe seguir creando únicamente la nave humana.

#### Pruebas obligatorias

- Con la opción desactivada, el roster sigue teniendo una sola nave humana.
- Con la opción experimental activada, el mismo `World` contiene nave humana y nave IA con identidades distintas.
- El input táctil/teclado humano solo afecta a la nave humana.
- La IA produce input para su propia nave y no modifica el input humano.
- La selección de objetivo respeta la distancia toroidal en ambos ejes.
- Los empates se resuelven siempre por el mismo ID.
- La IA gira y dispara hacia un asteroide de prueba.
- Un proyectil IA destruye el asteroide y conserva el propietario correcto.
- La nave humana puede disparar simultáneamente sin interferencia.
- La secuencia de simulación con la misma semilla e inputs reproduce el mismo resultado.
- Las pruebas ejercitan un `World` real y los sistemas de input, física y colisiones; evitar mocks que sustituyan el comportamiento que se pretende validar.

#### Criterio de aceptación VS-01

El spike demuestra, en una sesión reproducible, dos naves simultáneas en el mismo `World`: una controlada por humano y otra por IA, ambas capaces de moverse/disparar y destruir asteroides sin compartir input ni identidad de proyectil.

Al finalizar:
- documentar resultados observados, límites y problemas;
- decidir si la experiencia merece convertirse en una unidad de producto;
- retirar el código experimental descartable o trasladar únicamente las piezas justificadas a C3/C4 mediante una implementación revisada;
- no fusionar el spike directamente como arquitectura definitiva.

## 4. Decisiones aplazadas deliberadamente

| Decisión | Cuándo resolverla | Motivo |
|---|---|---|
| Normalización de `targetAngle` y `rotationAmount` | C2 | El joystick produce semánticas distintas; caracterizar primero el dispositivo real. |
| Política de fusión de dispositivos | C2 | No imponer magnitud máxima ni último dispositivo activo sin pruebas comparativas. |
| IA mantenible, prioridades y comportamiento | C3 | Derivarla de resultados del spike, no anticiparla. |
| Score individual y recompensas colectivas | C4 | Separar contribución individual de score de equipo; corregir entonces todas las rutas de score. |
| Activación de cooperativo como opción de producto | C4 | El spike solo necesita activación experimental interna. |
| Vidas, game-over y atribución completa | C4 | Reglas de producto, no requisitos para probar que el compañero juega. |
| Respawn, SafeSpawn y reservas | C5 | No bloquean el experimento con asteroides controlados. |
| Oleadas considerando las posiciones reales de todas las naves | C5 | La generación actual no garantiza separación respecto a todas las naves. |

## 5. Protocolo de trabajo para agentes

### Antes de cada unidad

1. Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md` y las instrucciones `AGENTS.md` más cercanas.
2. Revisar el estado de rama/worktree y el commit base.
3. Inspeccionar código, tipos, productores, consumidores, serialización, adaptadores y tests actuales.
4. Confirmar si C0 contiene un contrato aprobado que afecte a los nombres o relaciones. No inventar una segunda fuente de verdad.
5. Declarar alcance, archivos probables, pruebas y exclusiones antes de implementar.

### Ejecución y commits

- Una unidad por invocación: primero C1; solo después de revisión/aprobación, VS-01.
- Mantener C1 y VS-01 en cambios separados.
- Agrupar cambios relacionados en el menor número razonable de commits; no crear commits por archivo ni pushes intermedios innecesarios.
- No hacer push, abrir PR ni modificar `master` como parte del spike sin autorización expresa.
- No alterar estados del ledger U1/U2 para representar el avance de C1 o VS-01.
- No usar `any`, `as any`, `@ts-ignore`, tests omitidos, umbrales rebajados ni warnings silenciados para obtener verde.

### Verificación

Ejecutar pruebas específicas durante el desarrollo y, antes de declarar una unidad completa, los checks aplicables del contrato:

- Jest focalizado para los contratos ECS, sala, input, física y colisiones.
- `pnpm run check:agent-guardrails`
- `pnpm run ci`
- `pnpm run test:games:ci` cuando corresponda al alcance.

Informar comandos no ejecutados y su causa exacta. No presentar un check no ejecutado como aprobado. Si CI falla por una causa ajena, registrar evidencia y mantener la unidad pendiente de cierre.

## 6. Entregables

| Entregable | Contenido |
|---|---|
| C1 | Identidad ECS mínima, asociación de servidor y propiedad de proyectiles migrada de extremo a extremo, con pruebas multiplayer. |
| Informe VS-01 | Resultado reproducible del experimento, capturas/logs o evidencia de ejecución disponible, límites observados y decisión de retirar o promover aprendizajes. |
| Decisión posterior | Alcance revisado de C2/C3/C4 basado en evidencia, sin reconciliación documental masiva antes de obtenerla. |

## 7. Definition of Done global

El plan se considera ejecutado cuando C1 supera su aceptación y VS-01 produce evidencia suficiente para decidir el siguiente paso. Esto **no** significa que el cooperativo esté terminado ni que C2–C6 estén aprobadas.

El éxito de VS-01 se mide por la interacción jugable entre dos naves, no por el número de componentes, adaptadores o documentos implementados.

## 8. Anexo C1 — auditoría de identidad y jugador único (2026-12-14)

Inspección al implementar C1 (`feat/asteroids-coop-c1-identity`). Clasificación según C0 §3.5.

### `sessionId` / `Bullet.ownerId`: lectores y escritores

| Rol | Ubicación | Clasificación C1 |
|---|---|---|
| Escritor | `server/src/AsteroidsRoom.ts` `spawnPlayer` → `sessionPlayerIds` (mapa privado) + `createShip({ playerId, sessionId })` | Frontera de transporte: asigna `player-N` determinista por orden de unión y crea el slot. El mapa muere en `despawnPlayer`/`onDispose`. |
| Escritor | `EntityFactory` blueprint `ship` (`sessionId: args.sessionId ?? ""`) | Dato de transporte replicado; nunca identidad de gameplay. |
| Escritor | `AsteroidInputSystem` → `createBullet({ ownerId })` | **Gameplay:** ahora `PlayerOwner.playerId`; sin `PlayerOwner` la nave no dispara (sin fallback `"player"` ni `sessionId`). |
| Escritor | `EntityPool.BulletPool` acquire/reset (`ownerId` param / `undefined`) | Portal de paso; el pool no inventa identidad. |
| Lector | `AsteroidCollisionSystem.resolveScoreAndCombo` | **Gameplay:** resuelve por `findShipByPlayerId` (query `Ship + PlayerOwner`, sin caché en el sistema). Un `ownerId` con forma de `sessionId` no resuelve a nadie (guard en test). |
| Lector | `AsteroidsRoom.syncWorldToSchema` (`Bullet.ownerId` → schema) | Replicación: copia el `playerId` ya resuelto en ECS. |
| Lector | `AsteroidsGame.updateFromServer` (`ship.sessionId !== localSessionId`) | **Transporte (cliente):** etiqueta `LocalPlayer` en la réplica propia. Único lector de `sessionId` que queda; no alimenta gameplay. |
| Lector | tests (`AsteroidsMultiplayer`, `AsteroidsRoom`) | Fixtures de la frontera de transporte; actualizados al nuevo contrato donde afirmaban ownership. |

Eliminados en C1: la caché mutable `playerCache` de `AsteroidCollisionSystem` (fuente de identidad por `sessionId` y estado oculto en sistema) y el fallback `ship?.sessionId || "player"`.

### Consultas de primer resultado (`query(...)[0]`) en producción

| Ubicación | Uso | Clasificación |
|---|---|---|
| `AsteroidsGame.getGameState` (`query("Combo")[0]`, cacheado) | Proyección HUD de combo | Estado individual diferido a **C3** (el `Combo` se mueve al slot). Sin ruta cooperativa activa en C1. |
| `AsteroidCollisionSystem` (`query("Combo")[0]`, ×2) | Multiplicador al destruir asteroide/UFO | Idem C3: resolver desde el slot dueño de `Bullet.ownerId`. Diferido explícito, no oculto. |
| `AsteroidsMissions` (`ships[0]`, ×2) | Transform de la nave para objetivos de misión | Camino estrictamente single-player hoy; debe resolver por `LocalPlayer`/`playerId` antes de activar cooperativo en misiones (C4/C6). |
| `queryPlayerEntity` (helper compartido) | — | Asteroids **no** lo usa (verificado por grep); ningún camino cooperativo C1 depende de él. No se modifica Core. |

### Decisiones de identidad registradas

- `playerId` de partida (`local-0`, `player-N`) ≠ UUID de perfil/leaderboard (ver `docs/agents/types-ledger.md`, entrada 2026-12-14).
- `createShip` sin `playerId` asume el slot local `local-0` (compatibilidad de fixtures single-ship); los bootstraps autoritativos (single y sala) siempre pasan id explícito y la sala ids únicos por conexión.

## 9. Anexo C2 — Contrato de control humano (2026-12-15)

Base de trabajo: `dc58b9838` (C1) sobre `feat/asteroids-coop-c1-identity`. Caracterización previa a cualquier cambio (C0 §4.3); los tests de caracterización se escribieron contra el comportamiento real y solo fallaron donde el comportamiento contradecía el contrato (fuga táctil en servidor y doble aplicación en single-player; ver §9.4).

### 9.1 Trazabilidad del pipeline de input (verificado en código)

| Origen | Dato producido | Almacenamiento | Consumidor | Efecto en la nave |
|---|---|---|---|---|
| Teclado web (`useKeyboardControls`) | Acciones booleanas por tecla (`rotateLeft/Right`, `thrust`, `shoot`, `hyperspace`) | `AsteroidGame.setInputState` → componente `Input` de la nave `LocalPlayer` (`actions` ordenado; `axes.rotate_x/horizontal` desde `rotationAmount`) | `AsteroidInputSystem` → `computeShipPhysics` | Rotación por botones, thrust, disparo, hyperspace de la nave local |
| Joystick táctil (`VirtualJoystick` en la pantalla Asteroids) | Vector normalizado radial `[0,1]`, `y+` hacia abajo; la pantalla además deriva acciones con umbrales `±0.25` y `rotationAmount = x` | (a) recurso `TouchInputState.moveX/moveY`; (b) payload a `setInputState`/red | `AsteroidInputSystem` rama táctil (solo roles `≠ server`, solo nave `LocalPlayer` por query) | Orientación absoluta o rotación relativa según el eje dominante (§9.2) |
| Botones táctiles (`GestureActionButton`/`TouchActionButton`) | `shoot`, `hyperspace`, `thrust` pulsados | `TouchInputState.buttons` + payload a `setInputState`/red | `AsteroidInputSystem.hasAction` (unión OR con `Input.actions`) | Disparo/hyperspace/thrust de la nave local |
| Gamepad | — | — | — | **Sin cableado en Asteroids**: `useCanonicalInputControls` no se monta en la pantalla; los frames canónicos llegan solo por predicción de red (`onApplyInputFrame → setInputState`) |
| Red (cliente) | `InputFrame` por sesión | `InputRingBuffer` (`BaseRoom`, clave `sessionId`, capa de transporte) | `AsteroidsRoom.collectInputsForTick` → `applyInputToEntity(entity)` → componente `Input` de **esa** nave | La nave del remitente; `sessionId` nunca entra en gameplay (C1) |
| Red (servidor) | Mismo `Input` por entidad | `AsteroidInputSystem`, query `Ship+Transform+Velocity+Input` | Rol `server`: cada nave consume exclusivamente su `Input` propio | Sin lectura de `TouchInputState` (§9.4) |

### 9.2 Caracterización del joystick (código y ejecución; sin evidencia de dispositivo físico)

Convención global: coordenadas de pantalla (`y` crece hacia abajo); `rotation = 0` mira a `+X`; rotación positiva gira en sentido horario en pantalla; unidades angulares en radianes en toda la simulación.

- **Centro/magnitud**: `VirtualJoystick` (el de la pantalla Asteroids) usa clamp radial al círculo (`MAX_OFFSET`); magnitud de salida en `[0,1]`, dirección conservada (diagonal no se normaliza por eje). Su `deadZone` por defecto es **0** (la pantalla no lo pasa); con `deadZone = 0` la remapeada es identidad. `TouchVirtualJoystick` (otro componente, no usado en Asteroids) usa `applyDeadzone2D` radial con `deadZone = 0.1` por defecto: radio `≤ deadzone → (0,0)`, resto remapeado `(dist−dz)/(1−dz)`.
- **Semántica por eje en `AsteroidInputSystem`** (la magnitud producida por el componente no es la semántica final):
  - `moveY ≠ 0` y `hypot(moveX,moveY) > 0.15` → **orientación absoluta**: `targetAngle = atan2(moveY, moveX)`; la nave gira hacia ese ángulo por el arco más corto, limitado a `SHIP_ROTATION_SPEED · dt` por tick (`rotateTowardsAngle`; cruce `±π` por el camino corto, verificado en test).
  - `moveY = 0` y `moveX ≠ 0` → **rotación relativa**: `rotationAmount = moveX`; `rotation += moveX · SHIP_ROTATION_SPEED · dt` (sin deadzone en esta rama: `moveX = 0.1` gira un 10 % del paso).
  - `moveY ≠ 0` pero `hypot ≤ 0.15` → **banda muerta del sistema**: no aplica ninguna rama (la rama `rotationAmount` queda consumida por la condición de `moveY`); solo pueden actuar las acciones del componente `Input`.
  - `targetAngle` y `rotationAmount` **no son intercambiables** y no se convierten entre sí: el primero es orientación absoluta en radianes; la segunda es una cantidad de giro relativa adimensional multiplicada por la velocidad de giro.
- **Thrust**: en la rama absoluta, thrust si `moveY < −0.25` **o** `dist > 0.5` **o** botón `thrust` (empujar abajo del todo también empuja hacia adelante tras girar). En la rama X pura, thrust solo por botón.
- **Liberación/cancelación**: `onFinalize` del gesto (incluye cancelación/pérdida de captura según `react-native-gesture-handler`) llama a `onRelease`: la pantalla escribe `setMoveAxis(0,0)` y payload neutro; los botones escriben `setButton(name,false)` en su `onFinalize`. No se pudo verificar en dispositivo real en esta unidad (los tests de componentes existentes son de render); la neutralización a nivel de estado/sistema sí está cubierta por tests.
- **Cambios bruscos de dirección**: el ángulo objetivo puede saltar en un tick; la velocidad de giro por tick lo limita (sin inercia adicional).
- **Temporal**: los eventos de dispositivo son asíncronos (gestos/teclado DOM) y el input se lee una vez por tick a paso fijo `1/60` s (`deltaTime` siempre en segundos). El estado continuo es por nivel (último valor), sin expiración por antigüedad en `TouchInputState`. Un press+release completo entre dos ticks puede no muestrearse (limitación registrada, sin cambios en C2).

### 9.3 Contrato de control humano resultante

1. **Qué produce cada dispositivo**: teclado, acciones booleanas discretas; joystick, un vector continuo normalizado (sin unidades angulares); botones táctiles, flags. Ningún dispositivo produce ángulos: el ángulo nace en el consumidor.
2. **Qué necesita la simulación**: acciones canónicas y ejes (`rotate_x`) en el componente `Input`, más un input efectivo transitorio por nave (`targetAngle` absoluto | `rotationAmount` relativo | botones) que consume `computeShipPhysics`. La representación canónica persistible del apuntado absoluto ya existe si hiciera falta: `axes.target_angle` (lo consume `computeShipPhysics`); no se añade al componente `Input` en C2 (C0 §170).
3. **Quién convierte**: `AsteroidInputSystem` es el único aplicador a física/proyectiles; construye el input efectivo exclusivamente para las naves de su query por rol.
4. **Quién escribe el input humano**: productores mutuamente excluyentes por rol yslot — el bridge local `setInputState` escribe el `Input` de la nave `LocalPlayer` (teclado/predicción); los adaptadores táctiles escriben solo `TouchInputState` (dato de dispositivo, no ECS); el puente de transporte escribe el `Input` de la nave remota correspondiente. Exactamente un productor efectivo por slot y tick; un único aplicador.
5. **Nave receptora**: servidor → mapa de transporte `sessionId → entidad` → `Input` propio de esa nave (la identidad de gameplay es `playerId` vía `PlayerOwner`, C1). Local/cliente → query `LocalPlayer` (en single, la nave del slot `local-0`; en cliente, la réplica propia etiquetada en `updateFromServer`, frontera de transporte).
6. **Entradas simultáneas**: acciones por **unión** (teclado/control × touch). Rotación por **precedencia fija por tipo** dentro de `computeShipPhysics` y la rama táctil: `targetAngle` absoluto (touch con `moveY≠0`) > `axes.rotate_x` (bridge/predicción) > botones `rotateLeft/Right`. Se descarta «último dispositivo activo» (exige marcas temporales/estado que hoy no existen y cambiaría la sensación sin evidencia de dispositivo) y se descarta la fusión por magnitud absoluta de C0 §4.2 para ejes porque mezclaría orientación absoluta con rotación relativa, magnitudes incompatibles (C0 §170/§186). Precedencia fijada por tests de caracterización.
7. **Pérdida de dispositivo**: teclado — `blur`/desmontaje limpian el payload completo; joystick/botones — `onFinalize` neutraliza ejes y botones; servidor — la desconexión borra el buffer de entrada y despawnea la nave sin tocar a otras (C1). Limitación registrada: `TouchInputState` no tiene watchdog de obsolescencia; un productor que desaparezca sin `onFinalize` dejaría el último eje hasta el reinicio del mundo.
8. **Anti-contaminación**: `TouchInputState` no se lee en rol `server` (fix C2); en roles locales la query limita el consumo a la nave `LocalPlayer`. Ninguna resolución de gameplay usa `sessionId`.

### 9.4 Hallazgos e implementación C2

- **Fuga táctil en servidor** (C0 §49): `AsteroidInputSystem` leía `TouchInputState` una sola vez y lo aplicaba dentro del bucle de todas las naves procesadas. En el servidor real el recurso no se registra, pero el contrato quedaba implícito y cualquier mundo servidor con el recurso presente contaminaba todas las naves. **Fix**: no leer el recurso cuando `NetworkRole === "server"` (test de regresión en `AsteroidsRoom.test.ts` que fallaba antes del fix: touch rotaba/disparaba naves autoritativas).
- **Doble aplicación en single-player**: `LocalPredictionSystem` estaba registrado siempre que existiera `networkManager` (también en single-player con `NullTransport`) y aplicaba `computeShipPhysics` en fase `Input`; `AsteroidInputSystem` lo reaplicaba en `Simulation`. Resultado caracterizado por tests: rotación/thrust de teclado y ejes ×2 por tick, touch ×1, y la precedencia rota (la predicción giraba por `axes.rotate_x` antes de que la rama táctil pidiera `targetAngle`). **Fix**: registrar predicción solo con `isMultiplayer`; en single, `AsteroidInputSystem` es el único aplicador. En cliente multiplayer la predicción se mantiene (su reconciliación con snapshots del servidor es preexistente) y la doble aplicación local+touch queda como limitación registrada para la unidad de red, sin tocarla en C2.
- Sin cambios de semántica del joystick, sin nuevo framework de dispositivos y sin tocar Core.

### 9.5 Divergencias explícitas respecto a C0 §4.2 (decisiones C2)

- **No se crea `HumanInputSystem` como clase separada que sobrescriba el `Input` completo cada tick.** Motivo: persistir la fusión en el componente `Input` mezcla aportes sin ownership por campo (las acciones en unión no distinguen origen) y es insegura ante rollback/restore (el componente sí está en snapshot; el estado táctil no), mientras que la lectura por tick en el único aplicador ya cumple el invariante «un productor por slot/tick». Reevaluar en C5: cuando la IA escriba su `Input` (fase `Input`, como el transporte), si el humano local necesita fusión persistente se introducirá el escritor único acotado a la nave `LocalPlayer` y los campos táctiles con ownership explícito.
- **Single procesa solo al humano** (no «todas las naves asignadas a slot» de la tabla C0 §4.4): la query local sigue `LocalPlayer`; procesar una futura nave IA en single es cambio de VS-01/C5, no de C2. Dependencia registrada.
- La extensión para IA queda acotada por el contrato: un controlador IA escribirá el `Input` de **su** nave (nunca `TouchInputState` ni la nave `LocalPlayer`), igual que hoy hace el puente de transporte para humanos remotos.

### 9.6 Tests de caracterización e integración (C2)

- `src/games/asteroids/__tests__/AsteroidInputSystem.test.ts`: +16 tests — centro/neutral, cardinales (X±, arriba, abajo), diagonal, banda muerta `0.15` vs rama X sin deadzone, liberación a centro, arco corto cruzando `±π`, giro+disparo simultáneos con `ownerId = local-0`, unión teclado×touch, precedencias (axes > rotationAmount táctil; targetAngle > axes), aislamiento de la segunda nave y reinicio sin input residual. Ejecución previa al fix de predicción: 3 de estos tests fallaron exponiendo la doble aplicación.
- `server/src/__tests__/AsteroidsRoom.test.ts`: +1 test C2 — con `TouchInputState` presente en el mundo servidor, touch no rota ni dispara ninguna nave y el thrust de A por transporte solo afecta a A (fallaba antes del fix).
