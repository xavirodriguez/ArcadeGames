# Asteroids Cooperative Gameplay — Plan de implementación

**Estado:** C0 aprobado por el humano el 2026-12-14. Autoriza C1; cada unidad conserva su checkpoint humano (C1 requiere revisión antes de VS-01).
**Diseño de referencia:** `docs/agents/asteroids-cooperative-gameplay-design.md`.
**Ledger:** `docs/agents/asteroids-gameplay-ledger.md` permanece independiente. Este plan no cambia estados ni criterios de U1a–U1f o U1–U10.
**Alcance:** cooperativo local humano + IA, desde identidad persistente hasta aceptación integrada.
**Fuera de alcance:** networking remoto, protocolo, predicción/reconciliación, cambios en `packages/core`, hyperspace, tiers y nuevas variantes UFO.

## 1. Decisiones de arquitectura que el plan da por adoptadas

1. **Relación jugador–nave:** `PlayerOwner.playerId` en la nave es la única fuente de verdad. No existe `ControlledShip`, puntero inverso, referencia de objeto ni caché slot→nave. Resolver mediante query `Ship + PlayerOwner`.
2. **Identidad:** `PlayerIdentity.playerId` es estable y no deriva de `sessionId`. `Bullet.ownerId` contiene `playerId`. `Controller` no lleva `sessionId` en C1–C6.
3. **Controlador local:** `Controller.kind` solo es `human | ai` en C1–C6. Handoff remoto, autorización, generaciones y fencing pertenecen al apéndice futuro C7 y no condicionan C0.
4. **Input humano:** un único `HumanInputSystem` lee teclado, touch y gamepad. Es el único escritor del `Input` humano y lo sobrescribe completo cada tick.
5. **Fusión de dispositivos:** unión de acciones; por eje, seleccionar el valor normalizado de mayor magnitud absoluta; empate con prioridad fija `keyboard > touch > gamepad`; sin contribución equivale a cero. No usar timestamps ni último dispositivo activo.
6. **Touch:** añadir primero tests de caracterización del joystick actual, incluida su orientación absoluta, zona muerta, diagonales, saturación y wrap angular. No migrar a ejes relativos antes de fijar esa línea base.
7. **IA y objetivos:** solo persistir `targetRef` si `EntityId` contiene generación válida y snapshot-safe; en ese caso, selección completa cada 10 ticks y validación cada tick. Si no contiene generación o no puede probarse la garantía, no persistir el objetivo y recalcular candidatos cada tick.
8. **Estado durable:** `RespawnState` vive en `PlayerSlot`; `CompanionBrain` vive en el slot IA. Ambos sobreviven a la ausencia/destrucción de la nave.
9. **Score:** `awardScore(world, points, attribution)` es la única API de escritura. Atribución individual o reparto colectivo por roster. El equipo incrementa el total una vez por el importe completo; un único evento contiene deltas individuales y nuevo total.
10. **Bonus colectivo:** incluir todos los slots registrados, incluso eliminados; ordenar por `playerId` ordinal ascendente; repartir `floor(points / N)` a cada uno y un punto adicional a los primeros `points % N`. El resultado no depende del orden de query.
11. **Game-over:** colisiones y actualización de vidas preceden a la evaluación en el mismo tick. `updateGameState` calcula la condición antes de cualquier retorno temprano y existe un único escritor normal de `isGameOver`.
12. **Aliados:** naves de jugador atraviesan otras naves sin daño ni bloqueo. Balas propias/aliadas atraviesan naves de jugador sin consumir el proyectil; fuego amigo desactivado.
13. **Singletons:** auditar `queryPlayerEntity`, UFO aim, cámara/HUD, power-ups, condición de oleada y cualquier `query(...)[0]`. Todo camino cooperativo resuelve por `playerId` o usa una política explícitamente global.
14. **Spawn inicial:** nave IA en offset fijo determinista; crear las dos naves antes de la oleada inicial. El callsite existente `spawnAsteroidWave` recibe ambas naves como obstáculos.
15. **SafeSpawn/U2:** SafeSpawn se utiliza para respawns en los callsites ya incluidos en U2. El spawn inicial IA no añade un callsite, no amplía U2 ni cambia la API del helper. Las reservas se gestionan desde el caller.
16. **Dependencias:** C4 requiere U1/U2 cerradas según criterios y checkpoints existentes; C6 requiere U7 cerrada e integrada para cubrir UFO. No se modifica el ledger desde este plan.

Estas decisiones deben coincidir con `docs/agents/asteroids-cooperative-gameplay-design.md`. Si hay divergencia, detener la implementación y corregir ambos documentos en un mismo cambio.

## 2. Grafo de dependencias

```text
C0 aprobado y diseño reconciliado
  └── C1 PlayerSlot & Identity
        ├── C2 Input Adapters & Ownership
        └── C3 Per-player State & Score
              └── C4 Cooperative Ship Lifecycle
                    └── C5 AI Companion Controller
                          └── C6 Cooperative Acceptance

C4 también requiere U1 + U2 cerradas según el ledger.
C6 requiere U7 cerrada e integrada para cubrir todas las fuentes de score.
C7 (handoff remoto) queda fuera de este plan ejecutable.
```

C2 y C3 pueden desarrollarse en ramas de trabajo separadas después de C1, pero la integración debe respetar sus dependencias y no introducir cambios simultáneos en los mismos contratos ECS.

## 3. Fase 0 — C0: reconciliar y aprobar el contrato

**Objetivo:** mantener un único contrato coherente entre diseño y plan.

C0 queda documentalmente alineado cuando ambos archivos expresan las mismas reglas sobre identidad, input, bonus, objetivos IA, spawn, aliados, singleton y GameRules. La aprobación humana de C0 se registró el 2026-12-14.

**Checklist de reconciliación que debe verificarse en el diff:**
- No existe relación slot→nave inversa ni referencias positivas a `ControlledShip`.
- `Controller` no contiene `sessionId` ni `remote` para C1–C6; C7 se mantiene fuera de los gates.
- Un único `HumanInputSystem` es el escritor de input humano, con regla de fusión explícita.
- Los tests de caracterización táctil preceden a cualquier cambio de ejes.
- El reparto de bonus utiliza el roster completo, incluye slots eliminados y tiene regla determinista de resto.
- El target IA usa la regla condicional de generación de EntityId.
- Temporizador de respawn y CompanionBrain viven en PlayerSlot.
- Game-over se evalúa después de las colisiones/vidas y antes de retornos tempranos.
- La matriz de colisiones aliadas y la auditoría de singletons están reflejadas en diseño, plan y tests.
- El spawn fijo IA no añade callsite a U2; `spawnAsteroidWave` recibe ambas naves como obstáculos; SafeSpawn no cambia de API.

**Salida:** documentos coherentes y C0 aprobado (2026-12-14). No implica runtime, CI ni cambios en el ledger.

## 4. C1 — PlayerSlot & Identity

**Objetivo:** introducir identidad persistente y eliminar dependencias de consultas ambiguas de jugador.

**Inspección previa**
- Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md`, C0 aprobado y ledger.
- Revisar `AsteroidRegistry.ts`, `AsteroidTypes.ts`, `EntityFactory.ts`, `AsteroidInputSystem.ts`, `AsteroidCollisionSystem.ts` y `AsteroidsRoom.ts`.
- Enumerar lectores/escritores de `Ship.sessionId` y `Bullet.ownerId`.
- Buscar consultas first-result (`query(...)[0]`) y singletons con estado de jugador; incluir `queryPlayerEntity`, puntería UFO, cámara/HUD, power-ups y condición de oleada.

**Implementación**
1. Crear la entidad `PlayerSlot` con `PlayerIdentity { playerId }` y `Controller { kind: "human" | "ai" }`.
2. Añadir `PlayerOwner { playerId }` a la nave.
3. No crear `ControlledShip`, puntero inverso, caché ni referencia de objeto.
4. Resolver nave por query `Ship + PlayerOwner` y coincidencia de `playerId`; aceptar cero resultados durante respawn/eliminación.
5. Migrar ownership de proyectiles a `playerId`. Mantener `sessionId` solo en los límites de transporte/compatibilidad que la auditoría demuestre necesarios; no añadirlo a `Controller`.
6. Crear roster local determinista. C1 no crea todavía la segunda nave.
7. Clasificar las consultas auditadas como estado global, dato individual o caller estrictamente single-player. Los caminos cooperativos deben resolver jugador por `playerId`; no modificar helpers compartidos/Core sin necesidad demostrada.
8. Hacer las mutaciones estructurales mediante CommandBuffer cuando el World esté actualizándose.

**Pruebas**
- IDs de jugador únicos en el roster.
- Destruir una nave no destruye su slot.
- La query `Ship + PlayerOwner` devuelve la nave correcta y cero si no existe.
- `Bullet.ownerId` identifica al jugador propietario.
- Ningún camino cooperativo depende del primer resultado de `queryPlayerEntity` u otra query de jugadores.
- Snapshot/restore conserva identidad y ownership sin una relación duplicada.

**DoD:** tests de C1 y typecheck dirigidos pasan; no hay referencias inversas ni cache slot→nave.

## 5. C2 — Human Input Ownership

**Objetivo:** un único productor humano fusiona todos los dispositivos y escribe el input completo de su slot.

**Inspección previa**
- Seguir el flujo real desde teclado, touch y gamepad hasta `setInputState`, `TouchInputState`, `AsteroidInputSystem` y `computeShipPhysics`.
- Inspeccionar `CanonicalActionName`, InputComponent, ejes admitidos por física y orden del Schedule.
- Añadir tests de caracterización del joystick táctil actual antes de migrar `targetAngle` a ejes relativos.

**Implementación**
1. Crear `HumanInputSystem` en `SystemPhase.Input`; será el único escritor del `Input` del slot humano.
2. Los adaptadores de teclado/touch/gamepad solo leen y normalizan los dispositivos; no escriben ECS.
3. Aplicar fusión determinista: unión de acciones; por eje gana el valor con mayor magnitud absoluta; empate fijo `keyboard > touch > gamepad`; ausencia equivale a cero.
4. Sobrescribir el `Input` completo cada tick, incluyendo acciones y todos los ejes. Limpiar estado residual al perder foco, pausar o desconectar dispositivo.
5. No cambiar el joystick táctil a ejes relativos hasta que los tests capturen y protejan la salida actual y prueben la equivalencia del nuevo mapping.
6. Eliminar toda lectura/mezcla de `TouchInputState` desde `AsteroidInputSystem`.
7. `AsteroidInputSystem` consume el `Input` ECS de cada nave elegible. No combina entradas de dispositivos.
8. Routing: `single` procesa todas las naves asignadas; `server` procesa las autoritativas; `client` solo `LocalPlayer`.
9. El controlador IA (C5) será el único escritor del input IA; C2 puede probar el ownership con un productor de test.
10. Verificar Input→Simulation→Physics en el schedule real.

**Pruebas**
- `HumanInputSystem` es el único escritor humano; se llama una vez por tick y sobrescribe el objeto completo.
- Unión de acciones y selección por magnitud máxima; desempates respetan prioridad fija; neutral limpia valores anteriores.
- Tests de caracterización de touch: reposo, zona muerta, cardinales, diagonales, saturación, wrap angular, thrust y disparo.
- La migración del joystick mantiene la respuesta registrada por la caracterización.
- Touch afecta solo al humano local en movimiento, thrust y disparo.
- En single se procesan humano e IA; no existen dos productores para el mismo slot.
- El orden Input→Simulation→Physics se verifica con integración.

**DoD:** un solo escritor de Input humano, sin lectura de TouchInputState en AsteroidInputSystem, tabla de ejes documentada y tests de routing/fusión pasan.

## 6. C3 — Per-player State & Score

**Objetivo:** vidas, combo y score individual pertenecen al slot; GameState conserva estado compartido y agregados.

**Inspección previa**
- Buscar todos los escritores y lectores de `GameState.lives`, `GameState.score`, `PlayerScore`, `Combo`, `Health.current` y eventos `score:changed`.
- Auditar asteroides, UFO, misiones, power-ups, cámara/HUD y leaderboard.
- Verificar el orden efectivo de `AsteroidCollisionSystem` y `AsteroidGameStateSystem` en `SystemPhase.GameRules`, incluidas prioridades y retornos tempranos.
- Inspeccionar la matriz real de colisiones entre naves y proyectiles de jugadores.

**Implementación**
1. Añadir `Lives { remaining, maximum }`, `PlayerScore` y `Combo` a PlayerSlot. `Health` permanece como HP de la nave.
2. Migrar pérdida de vida al slot propietario; al morir, decrementar solo sus vidas y limpiar su combo.
3. Implementar `awardScore(world, points, attribution)` como única API de escritura. `points` debe ser entero no negativo y representar el importe final después del cálculo de score/combo.
4. Atribución individual: todo el importe al `playerId` indicado.
5. Atribución colectiva: usar todos los slots registrados, incluidos los eliminados. Orden ordinal ascendente de `playerId`; asignar `floor(points / N)` a todos y el resto de un punto a los primeros `points % N`. El tamaño `N` se obtiene del roster, nunca se fija a dos.
6. El total de equipo aumenta exactamente una vez por el importe completo. Emitir un único `score:changed` con deltas por jugador y nuevo total. La suma de los deltas debe igualar `points`.
7. Prueba concreta: 5 puntos y roster `companion-0`, `local-0` ⇒ 3 y 2. Añadir roster de 3, slot eliminado incluido, distinto orden de query y roster vacío.
8. Migrar las rutas atribuibles encontradas. La ruta UFO queda coordinada con U7; no declarar el score global completo hasta que U7 use `awardScore`.
9. Resolver combo desde el slot dueño de `Bullet.ownerId`; eliminar `world.query("Combo")[0]`.
10. Calcular agregado de equipo desde slots o mantenerlo mediante awardScore como proyección derivada, nunca segunda autoridad.
11. Game-over debe usar roster inicializado y `Lives.remaining`. Un slot sin nave pero con vidas no está eliminado.
12. Asegurar que colisiones/vidas preceden a evaluación de game-over en el mismo tick. `updateGameState` calcula la condición antes de cualquier retorno temprano por countdown/intermission; la evaluación consume esa condición y tiene un único escritor normal de `isGameOver`.
13. `resetGameOverState` restaura vidas, score, combo y estado compartido sin cambiar identidad/controlador.

**Pruebas**
- Muerte de cada jugador afecta solo sus vidas y combo.
- Bonus impar con roster de 2 y 3: suma individual igual al premio; remainder a IDs más bajos.
- Slot eliminado cobra su parte; roster vacío no muta score.
- Resultado de reparto independiente del orden de query.
- Evento único, team total incrementado una vez y `GameState.score === sum(PlayerScore.score)` para fuentes integradas.
- Fuego amigo desactivado conforme a la matriz C0.
- Game-over ocurre en el mismo tick tras la última muerte, incluso si countdown/intermission está activo.
- Roster vacío o incompleto no puede iniciar partida.
- Restart restaura todos los slots sin cambiar playerId/controlador.

**DoD:** no quedan escritores de score/vidas fuera de los contratos definidos; pruebas de score, orden y game-over pasan. C3 no cambia estados del ledger.

## 7. C4 — Cooperative Ship Lifecycle

**Objetivo:** crear dos slots/naves, gestionar muerte/respawn y producir la oleada inicial sin solapamientos.

**Dependencias bloqueantes:** C1, C2 y C3; U1 y U2 cerradas según criterios y checkpoints humanos existentes. No ampliar U2.

**Implementación**
1. Crear el slot humano y el slot IA en bootstrap local.
2. Crear la nave humana en su posición actual y la IA en un offset fijo, determinista y validado respecto a los radios/distancia mínima toroidal.
3. Crear ambas naves antes de generar la primera oleada.
4. El callsite existente de `spawnAsteroidWave` recibe ambas naves activas como obstáculos; no se añade callsite ni API a SafeSpawn.
5. Añadir `PlayerOwner` a cada nave. No mantener una relación slot→nave adicional.
6. En muerte, conservar el slot. Si quedan vidas, crear `RespawnState { ticksRemaining }` en el slot; si no, eliminar/desactivar solo la nave y conservar el slot eliminado.
7. El temporizador decrece por ticks de simulación y permanece en PlayerSlot mientras no haya nave.
8. Cuando llega a cero, respawn usa `findSafeSpawnPoint` de U1 desde los callsites existentes en U2. El caller proporciona asteroides, naves activas y posiciones reservadas; añade la posición recién elegida antes de resolver otro spawn.
9. No cambiar la firma ni el algoritmo de SafeSpawn. El spawn inicial del compañero no usa SafeSpawn ni amplía U2.
10. Aplicar invulnerabilidad de respawn y sincronizar Transform/world coordinates según la fase real.
11. Toda creación/eliminación durante update usa CommandBuffer y no deja dos naves activas para el mismo playerId.
12. Implementar la matriz aliada C0: naves aliadas no se bloquean/dañan; balas propias/aliadas atraviesan naves de jugador sin consumirse.

**Pruebas**
- Dos slots y naves con owners distintos; offset inicial separado.
- La primera `spawnAsteroidWave` trata ambas naves como obstáculos y no genera asteroides solapados con ninguna.
- Respawn evita asteroides, naves y posiciones reservadas.
- Temporizador reside en el slot y sobrevive al periodo sin nave, snapshot/restore y ticks de simulación.
- Eliminar/recrear nave no cambia identidad ni score/vidas/combo/brain del slot.
- Pruebas de nave-nave, bala propia-nave propia y bala aliada-nave.
- No hay dos naves activas para el mismo playerId; mutaciones estructurales por CommandBuffer.

**DoD:** ciclo de vida y primera oleada pasan integración ECS; SafeSpawn/U1/U2 conservan sus criterios/estados existentes, sin cierre implícito ni ampliación de alcance.

## 8. C5 — AI Companion Controller

**Objetivo:** IA determinista que produce únicamente Input canónico y conserva su cerebro mientras la nave no existe.

**Inspección previa**
- Verificar implementación/exports reales de `AISystem`/behavior trees en Gameplay Kit, componentes, tests, snapshots y consumidores.
- Reutilizarlo solo si cumple determinismo, serialización y ownership; de lo contrario, implementar un sistema acotado de Asteroids.
- Verificar tipo, generación y semántica snapshot/restore de `EntityId`, así como el vector toroidal firmado.

**Implementación**
1. Añadir `CompanionBrain` al PlayerSlot IA, nunca a la nave. Mantener modo, histéresis y estado de selección allí; sobrevive a la destrucción/respawn de nave.
2. Ejecutar el controlador en `SystemPhase.Input`, después de disponer de estado/input relevante y antes de Simulation.
3. Ejecutar solo cuando el slot IA sea propiedad de esta simulación; no producir input en un cliente para una IA autoritativa en servidor.
4. Si `EntityId` contiene generación snapshot-safe, guardar `targetRef { entityId, generation }`, hacer selección completa cada 10 ticks y validar ID+generación+elegibilidad en cada tick. Invalidación implica reacquisición inmediata.
5. Si `EntityId` no tiene generación, o no se prueba esa garantía, no persistir `targetRef`; recalcular la selección completa de candidatos cada tick. Nunca tratar la mera existencia del ID como prueba de identidad.
6. Desempatar por ID estable y no depender del orden accidental de query.
7. Implementar FOLLOW/ENGAGE/EVADE con prioridades de supervivencia, asistencia al humano y ataque de amenazas no atendidas.
8. Usar geometría toroidal para distancia, orientación, selección y evasión.
9. Producir solo `Input.actions + axes`; no mutar Transform/Velocity/Ship, crear balas ni resolver colisiones.
10. Sin aleatoriedad inicial. Si se introduce después, seguir D2 del ledger sin consumir `gameplayRandom` por conveniencia.

**Pruebas**
- Mismo estado/input produce el mismo Input IA y hash.
- Snapshot/restore/resimulation reproduce modo, histéresis, timer y selección.
- Con generación válida: retarget cada 10 ticks, validar generación cada tick y reacquire temprano ante destrucción/cambio.
- Sin generación: no se almacena targetRef y se ejecuta selección cada tick.
- IDs reutilizados nunca identifican silenciosamente un objetivo distinto.
- `CompanionBrain` persiste si la nave se destruye y durante respawn.
- El desempate es independiente del orden de query; evasión/targeting respetan wrap toroidal.
- El sistema solo escribe Input del slot IA y nunca toca física directamente.

**DoD:** IA reproducible, estado durable en PlayerSlot y fallback de target seguro según las garantías reales de EntityId.

## 9. C6 — Cooperative Acceptance

**Objetivo:** validar una partida completa humano + IA en ECS real y cerrar los supuestos de jugador único.

**Dependencias:** C3, C4 y C5; U7 cerrado e integrado para que todas las fuentes de puntuación estén cubiertas. C6 no modifica el estado de U7.

**Escenarios de aceptación**
1. Ambos jugadores disparan y las bajas se atribuyen al propietario correcto.
2. Bonus de misión se reparte por el roster, con la política de resto aprobada, incluidos slots eliminados.
3. UFO atribuye score a través de la ruta integrada por U7.
4. Muere el humano: la IA sigue jugando; muere la IA: el humano sigue jugando.
5. Respawn conserva identidad, vidas restantes, score, combo y CompanionBrain según sus contratos.
6. La partida termina solo cuando todos los slots inicializados se quedan sin vidas.
7. La primera oleada evita ambas naves; las oleadas posteriores consideran las naves activas.
8. Cámara/HUD, UFO aim, power-ups, condición de oleada y queryPlayerEntity presentan comportamiento cooperativo explícito, sin first-result accidental.
9. Friendly fire y colisión entre aliados siguen la matriz definida.
10. Restart restaura ambos jugadores y permite continuar una nueva partida.
11. HUD y eventos muestran score individual y total coherentes.

**Pruebas**
- Integración de World con Input, Simulation, Physics, Collision, GameRules, score, vidas, respawn y restart.
- Muerte de cada jugador, muerte simultánea y último jugador eliminado.
- Todas las fuentes de score verificadas, incluida UFO.
- Fusión de inputs humanos y ownership IA sin doble productor.
- Matriz de colisiones aliadas completa.
- Auditoría de todos los singleton/first-query enumerados en C0.
- Sin mutación estructural fuera de CommandBuffer.
- Al menos una prueba de partida determinista de extremo a extremo con hash/estado esperado.

**DoD:** matriz C1–C6 verde, U7 integrado sin alterar su historial de ledger, revisión humana de aceptación completada.

## 10. C7 — Handoff remoto (apéndice futuro, no vinculante)

C7 no forma parte del cooperativo local C1–C6 ni de los criterios de aprobación de C0. No implementar ni añadir `remote` o `sessionId` a `Controller` en esta fase.

Si se reactiva C7, requerirá diseño independiente y U1a–U1f cerradas: autorización de sesión, handoff en límite de tick, invalidación del productor anterior, fencing/versionado y rechazo de paquetes antiguos, desconexión a IA y E2E real de dos clientes. No asumir que C1–C6 han validado networking.

## 11. Política de cambios, commits y checkpoints

- Una unidad C por invocación de implementación. No empezar la siguiente hasta revisar DoD, pruebas y checkpoint humano de la anterior.
- Trabajar sobre una rama de implementación derivada de la base aprobada; no mezclar C1–C6 con PRs de U1/U2/U7.
- Mantener cambios locales agrupados por unidad. Evitar commits de formato, commits intermedios sin valor y pushes repetidos. Antes de publicar, consolidar mediante squash en el menor número de commits que conserve trazabilidad y los checkpoints acordados.
- No crear una PR por cada subpaso. Mantener una PR de implementación coherente, salvo que un bloqueo de dependencia exija separar una unidad.
- No modificar `packages/core`, el protocolo multiplayer ni el ledger sin necesidad demostrada, pruebas propias y aprobación explícita.
- No ocultar fallos con tests omitidos, thresholds reducidos, warnings silenciados o cambios de tests que enmascaren el defecto.

## 12. Verificación y cierre

Antes de editar:
- Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md`, C0 aprobado y ledger.
- Inspeccionar implementación, tipos, productores/consumidores y tests de cada ruta afectada.
- Registrar baseline y comandos relevantes.

Durante cada unidad:
- Ejecutar primero tests dirigidos del sistema afectado.
- Añadir regresiones para la causa y para los límites de contrato.
- Ejecutar `pnpm run check:agent-guardrails` y `pnpm run ci` en el alcance exigido por el operating contract.
- Ejecutar `pnpm run test:games:ci` y `pnpm run test:ci` cuando el alcance de la unidad afecte a esas suites o lo exija CI.
- No declarar una comprobación pasada si no se ejecutó. Informar fallos preexistentes y fallos introducidos por separado.

Cierre de C6:
- Todas las pruebas de aceptación C1–C6 pasan.
- `pnpm run check:agent-guardrails`, `pnpm run ci` y las suites Jest relevantes pasan.
- CI de GitHub pasa en el commit final.
- La revisión humana acepta el comportamiento cooperativo.
- El ledger refleja únicamente estados realmente completados por sus propios criterios; este plan no marca unidades U como resueltas.

## 13. Bloqueos conocidos antes de empezar

1. C0 queda documentalmente alineado entre diseño y plan en esta revisión, pero aún requiere aprobación humana explícita antes de C1.
2. C2 debe caracterizar el joystick táctil real antes de migrar `targetAngle` a ejes relativos.
3. C3 debe auditar todos los escritores/lectores reales de score, vidas y efectos de power-ups; U7 sigue siendo prerequisito de la atribución UFO completa en C6.
4. C4 requiere U1/U2 cerradas según los criterios y checkpoints existentes. No añade el spawn inicial del compañero a U2 ni cambia SafeSpawn.
5. C4/C6 deben comprobar que `spawnAsteroidWave` recibe ambas naves en la oleada inicial.
6. C5 debe inspeccionar EntityId. Sin generación snapshot-safe, la selección de objetivo se recalcula cada tick y no se persiste targetRef.
7. La auditoría de singletons/first-query y la matriz de colisiones deben cerrarse mediante inspección y tests dirigidos en las unidades correspondientes.

**Resultado esperado:** cooperativo local determinista humano + IA, dos identidades persistentes, dos naves independientes, input unificado, estado individual correcto y una simulación compartida sin rutas especiales de gameplay.
