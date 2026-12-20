# Game Architecture Contracts — Plan de trabajo

**Versión:** 0.2 (correcciones tras revisión TD)
**Estado:** APROBADO CON CORRECCIONES — listo para ejecutar W0
**Fecha de aprobación:** 2026-12-19
**Aprobado por:** Technical Director
**Repositorio:** `xavirodriguez/ArcadeGames`
**Productos:** Asteroids, Platformer y Micro Racers
**Línea base verificada:** `master` @ `9d0d4b4a8caa2aa0dedbc05c4f9f4e5db5216a38` (árbol limpio)
**Evidencia de línea base:** [`docs/audit/2026-12-19-game-contracts-baseline.md`](audit/2026-12-19-game-contracts-baseline.md)

> Este documento establece el trabajo necesario para consolidar los contratos de arquitectura de los tres productos. No autoriza por sí mismo refactors arquitectónicos ni cambios de código. Primero deben aprobarse las decisiones de diseño y verificarse las condiciones de partida.

---

## 0. Registro de cambios respecto a v0.1

La v0.1 se redactó sobre `8a9fa4e`, que **es ancestro** de la línea base actual con 12 commits de diferencia. Tres premisas diagnósticas resultaron falsas o incompletas al verificarlas. Cambios aplicados:

| # | Cambio | Motivo verificado |
|---|---|---|
| C1 | Línea base re-fijada en `9d0d4b4` | `8a9fa4e` está 12 commits atrás; la CI relevante cambió de estado |
| C2 | **W2-A se cierra como ya resuelto** | `pnpm run check:ratchet` → exit 0, con 5 typecasts menos que el baseline |
| C3 | **Nuevo W0.5 bloqueante: reparar `RacingGame`** | `RacingGame` no compila (6 errores tsc) y su constructor lanza `ReferenceError`; 9 tests de `src/games/racing` fallan |
| C4 | W2-B se divide en W2-B1 (Flappy) y W2-B2 (Racing, absorbido por W0.5) | El "fallo de typecheck de la aplicación" son dos causas independientes, una de ellas en código de producción |
| C5 | W4 se reduce a spike de viabilidad | Platformer y Racing ya se instancian headless en Jest; el hueco real es semilla explícita y stepping sin `GameLoop` |
| C6 | W7 se parte en W7-A (topología) / W7-B (mecanismo de build) / W7-C (verificación) | El criterio de artefacto no es alcanzable con `EXPO_PUBLIC_GAME_ID`; requiere decisión de poda de rutas |
| C7 | W3-B exige reconciliación previa del estado de BUG-001 | El bug consta como cerrado y archivado; un gate-check posterior lo marca contradictorio |
| C8 | W8 consume los inventarios de deuda de tipos existentes | `docs/audit/type-debt-inventory.{md,json}` y `scripts/typecast-targets.json` ya existen |
| C9 | Nuevo apartado de mapeo ADR-GAME → ADRs existentes | Ya coexisten dos namespaces ADR con colisiones de numeración |
| C10 | W9 con referencia cruzada obligatoria a RRI-00A/00B | Comparten superficie de lifecycle foreground/background |

---

## 1. Objetivo

Establecer un conjunto coherente de garantías técnicas que permita desarrollar, probar y distribuir Asteroids, Platformer y Micro Racers como productos independientes, sin imponerles una implementación interna idéntica.

El trabajo persigue cinco objetivos:

1. Definir qué garantías debe cumplir cualquier juego del proyecto.
2. Identificar qué capacidades son específicas de cada producto.
3. Aplicar una estrategia común de pruebas de lifecycle y determinismo.
4. Verificar que cada producto puede compilarse y distribuirse de forma independiente.
5. Mejorar la seguridad de tipos y los límites entre módulos sin introducir abstracciones innecesarias.

### Principio arquitectónico

**Mismos contratos externos cuando existe una garantía compartida; libertad de implementación cuando las necesidades del juego son diferentes.**

No se pretende unificar las jerarquías de clases, introducir networking en todos los juegos ni extraer automáticamente Platformer o Racing a paquetes compartidos.

---

## 2. Alcance y exclusiones

### Incluido

- Bootstrap y creación de instancias.
- Lifecycle del motor y de cada juego.
- Determinismo de la simulación.
- Aplicación reproducible de inputs.
- Snapshot, restore y rollback cuando el producto lo requiera.
- Contratos ECS y seguridad de tipos.
- Límites entre módulos de juegos.
- Builds y artefactos independientes por producto.
- Política de pruebas y criterios de aceptación.

### Fuera de alcance

- Rediseñar las mecánicas de los juegos.
- Unificar los renderizadores Canvas y Skia.
- Garantizar paridad visual entre renderizadores.
- Introducir multiplayer en Micro Racers v1.
- Implementar rollback en juegos que no lo necesitan.
- Unificar las clases base por motivos exclusivamente estéticos.
- Reescribir sistemas que ya cumplen sus contratos.
- Resolver todos los problemas históricos de CI en el mismo cambio.

Los cambios visuales, de gameplay y de assets deben seguir sus propios planes de trabajo.

---

## 3. Modelo de contratos

El proyecto utilizará dos categorías de contratos.

### 3.1 Contratos comunes

| Contrato | Garantía |
|---|---|
| Bootstrap | El juego puede inicializarse mediante una entrada explícita y controlada. |
| Lifecycle | Las operaciones básicas de inicio, pausa, reanudación, reinicio y destrucción tienen un comportamiento definido. |
| Determinismo | La misma configuración inicial y la misma secuencia de inputs producen el mismo resultado de simulación. |
| Input | Las entradas utilizadas en pruebas pueden reproducirse de manera controlada. |
| Tipado | Las interfaces entre sistemas, componentes y recursos expresan sus dependencias sin coerciones inseguras evitables. |
| Límites de módulos | Un juego no depende directamente de la implementación privada de otro. |
| Distribución | Cada producto puede construirse y verificarse como un artefacto independiente. |

### 3.2 Capacidades opcionales

| Capacidad | Significado |
|---|---|
| Replay | Reproducción de una secuencia histórica de inputs. |
| Snapshot | Captura del estado necesario para restaurar la simulación. |
| Restore | Reconstrucción del estado a partir de un snapshot. |
| Rollback | Restauración de un estado anterior y nueva simulación con inputs corregidos. |
| Networking | Comunicación con otros participantes o sistemas remotos. |

Estas capacidades no son equivalentes entre sí:

- Una prueba determinista no demuestra que exista un sistema de replay de producto.
- Un replay no demuestra que sea posible restaurar un snapshot.
- Poder restaurar un snapshot no demuestra que el rollback funcione.
- Un juego no necesita rollback por el mero hecho de compartir motor con otro que sí lo utiliza.

### 3.3 Requisitos de precisión del contrato de determinismo (nuevo en v0.2)

"Ticks y hashes iguales" no es falsable sin definir el alcance. Todo ADR derivado de ADR-GAME-03 debe declarar:

1. **Qué cubre el hash comparado**: qué función (`hashSoA` u otra), sobre qué recursos y componentes, y si incluye el estado del RNG.
2. **Qué no cubre**: presentación, partículas, audio, estado de UI.
3. **Fuentes de aleatoriedad admitidas**: `world.gameplayRandom` exclusivamente para gameplay; `world.renderRandom` para presentación. `Math.random()` y `RandomService` fuera de esas fuentes son violaciones del contrato.
4. **Semilla obligatoria**: `BaseGame` usa `Math.floor(Math.random() * 0xFFFFFFFF)` como fallback (`BaseGame.ts:388`). Toda factory de contrato debe pasar semilla explícita; el fallback no es aceptable en pruebas de contrato.

---

## 4. Matriz de capacidades por producto

| Capacidad | Asteroids | Platformer | Micro Racers |
|---|---|---|---|
| Bootstrap común | Obligatorio | Obligatorio | Obligatorio |
| Lifecycle común | Obligatorio | Obligatorio | Obligatorio |
| Determinismo de simulación | Obligatorio | Obligatorio | Obligatorio (incluida IA) |
| Input reproducible en pruebas | Obligatorio | Obligatorio | Obligatorio |
| Replay como producto | No exigido por este plan | No exigido por este plan | No exigido por este plan |
| Snapshot / restore | Validar implementación existente | No exigido | No exigido |
| Rollback | Validar implementación existente | No exigido | No exigido |
| Networking | Según la arquitectura existente | No requerido por este plan | Excluido de v1 |
| Aislamiento de módulos | Obligatorio | Obligatorio | Obligatorio |
| Build independiente | Obligatorio | Obligatorio | Obligatorio |

### 4.1 Asteroids

Asteroids será el primer producto de referencia para los contratos compartidos. Primer adoptante de `defineGameContractSuite` (`packages/games/src/asteroids/__tests__/AsteroidsGame.contract.test.ts`).

El trabajo debe:

- Verificar la suite común ya existente.
- Aclarar cómo se representa y restaura el estado de `StoryRuntime`.
- Validar por separado los escenarios de rollback.
- Mantener diferenciadas la simulación, la presentación y la lógica específica de Asteroids.

`StoryRuntime` aparece como un componente cuyo estado no es actualmente serializable. No debe forzarse su serialización hasta decidir qué datos forman parte del estado determinista y cuáles pueden reconstruirse.

### 4.2 Platformer

Debe cumplir los contratos comunes de bootstrap, lifecycle y determinismo. Antes de extender la suite compartida debe demostrarse que puede:

- Instanciarse sin depender del árbol de React Native. *(Parcialmente demostrado: `PlatformerGame({ seed })` se construye en Jest.)*
- Configurar una semilla de forma explícita. *(El constructor acepta `seed`.)*
- Avanzar mediante una secuencia controlada de inputs. *(Pendiente: el test de lifecycle existente usa `game.start()` y por tanto el `GameLoop` real.)*
- Exponer los resultados necesarios para comprobar determinismo.

No se exigirá snapshot, rollback ni networking mientras no exista un requisito de producto que lo justifique.

**Dependencia de release independiente:** el GDD de Platformer está en `DRAFT`. La aprobación del GDD pertenece al proceso de producto y no debe confundirse con la aprobación de sus contratos técnicos.

### 4.3 Micro Racers

Debe cumplir los contratos comunes de bootstrap, lifecycle y determinismo. La primera versión mantiene simulación single-player contra IA, sin requisitos de multiplayer ni rollback de red.

Precisión necesaria (v0.2): `RacingGame implements INetworkGame` y registra `NetworkManager` con `NullTransport` en single-player. El plan no añadirá infraestructura de networking, pero **debe verificar que la infraestructura existente no perturba el determinismo** (ticks de `NetworkManager`, captura de snapshots, sistemas de predicción/interpolación registrados condicionalmente).

Las decisiones de determinismo deben incluir el comportamiento de la IA cuando participe en la simulación. La aleatoriedad debe depender de fuentes controladas y reproducibles.

---

## 5. Alcance de la suite común

`docs/GAME_CONTRACTS.md` ya describe la estrategia de conformidad. Este documento la adopta como referencia, en lugar de crear un framework paralelo.

La suite común debe comprobar:

1. Inicialización en estado `RUNNING` con semilla conocida.
2. Pausa y reanudación idempotentes.
3. Reinicio con la semántica de semilla definida por el contrato.
4. Destrucción terminal de la instancia.
5. Ejecución de dos instancias con la misma semilla y los mismos inputs.
6. Igualdad de ticks y hashes para las ejecuciones comparadas.

Cada juego debe aportar:

- Una factory headless con configuración controlada.
- Una secuencia no vacía de `CompactInputFrame`.
- Un adaptador `applyInput(game, frame)` que traduzca explícitamente cada frame a la API de input del juego.
- Un modo de avanzar la simulación sin depender del reloj real.

**Importante:** `BaseGame.step()` invoca `onApplyInputFrame()`, pero la implementación base es un no-op. Pasar un `CompactInputFrame` no garantiza que el juego reciba automáticamente el input. Cada adaptador debe conectar el frame con la API real del juego.

### Fuera de esta suite

- Paridad visual entre Canvas y Skia.
- Corrección de assets o recursos gráficos.
- Comportamiento multiplayer.
- Corrección completa de las transiciones de gameplay a `GAME_OVER`.
- Restauración de snapshots.
- Rollback de inputs corregidos.

---

## 6. Plan de trabajo

### W0 — Congelar la línea base

**Objetivo:** trabajar sobre una referencia verificable.

Tareas:

1. Registrar el SHA exacto de `master` antes de comenzar (**`9d0d4b4a8caa2aa0dedbc05c4f9f4e5db5216a38`**).
2. Confirmar que `docs/GAME_CONTRACTS.md` y `release-targets.json` corresponden a esa referencia.
3. Ejecutar y registrar la CI relevante.
4. Identificar qué fallos ya existían antes de cada cambio.
5. Registrar el estado de las builds de los tres productos.

**Estado:** `PASS` — informe en `docs/audit/2026-12-19-game-contracts-baseline.md`.

**Aceptación:** existe informe con SHA, comandos y resultados; fallos preexistentes identificados; ningún fallo se atribuye a un cambio nuevo sin evidencia.

---

### W0.5 — Reparar la construcción de Micro Racers *(nuevo, bloqueante)*

**Objetivo:** devolver `RacingGame` a un estado construible y tipado, como precondición de W4-Racing y W6.

**Causa raíz identificada:** `ConfigService.load<T>(gameId, schema, rawConfig)` tiene tres parámetros (`packages/core/src/config/ConfigService.ts:41`), pero `RacingGame` lo invoca con cuatro y referencia un identificador `racingConfig` que ya no existe.

Evidencia:

```
src/games/racing/RacingGame.ts(91,7):   error TS2554: Expected 3 arguments, but got 4.
src/games/racing/RacingGame.ts(91,24):  error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(279,30): error TS2552: Cannot find name 'racingConfig'
src/games/racing/RacingGame.ts(285,15): error TS2339: Property 'viewportWidth' does not exist
```

```
jest src/games/racing → Test Suites: 2 failed, 16 passed (18)
                        Tests: 9 failed, 59 passed (68)
● RacingGame camera centering
  ReferenceError: racingConfig is not defined
    at new RacingGame (RacingGame.ts:91:24)
```

Tareas:

1. Determinar si el cambio de aridad de `ConfigService.load` fue una decisión deliberada (con ADR) o una regresión.
2. Restaurar el contrato correcto en el consumidor, no debilitar `ConfigService`.
3. Resolver el acceso a `viewportWidth`/`viewportHeight` desde `racingConfigRaw` (la unión de tipos no expone esos campos).
4. Añadir test de regresión que construya `RacingGame` y verifique viewport de cámara.
5. Verificar que el determinismo no depende del fallback `Math.random()` de semilla.

**Aceptación:**

- `pnpm run typecheck:app` no reporta errores de `src/games/racing/**`.
- `jest src/games/racing` → 0 fallos.
- Existe test de regresión que falla con la implementación rota.
- No se usa `as any`, `@ts-ignore` ni se relaja el schema.

---

### W1 — Aprobar la matriz de contratos

**Objetivo:** fijar las garantías comunes y las capacidades opcionales.

Tareas:

1. Revisar la matriz del apartado 4.
2. Confirmar qué capacidades exige cada producto.
3. Documentar las diferencias entre determinismo, replay, snapshot, restore y rollback.
4. Aprobar las decisiones de lifecycle.
5. Fijar el alcance del hash y las fuentes de aleatoriedad admitidas (apartado 3.3).
6. Actualizar los ADR correspondientes **con el mapeo del apartado 11**.

**Aceptación:**

- Cada contrato tiene alcance y criterio de aceptación.
- Cada capacidad opcional tiene un producto asociado o queda explícitamente fuera de alcance.
- No existen requisitos de networking o rollback impuestos a Micro Racers v1.

---

### W2 — Recuperar la CI transversal

**Objetivo:** resolver los fallos existentes de CI sin mezclarlos con los contratos de los tres productos.

#### W2-A — Typecast ratchet — `CERRADO: ya resuelto`

`pnpm run check:ratchet` → **exit 0** en `9d0d4b4`, con 5 typecasts menos que el baseline. No hay trabajo pendiente. Si en el futuro vuelve a rojo, se abre una unidad nueva con la evidencia de ese momento.

#### W2-B1 — Flappy Bird: generic del renderer

**Alcance:** 6 tests fallando (`jest src/games/flappybird` → 6 failed / 141) y 3 errores de `tsc` en `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts`. La causa observada es única: `CanvasRenderer<CoreComponentRegistry> | SkiaRenderer<CoreComponentRegistry>` no es asignable a `Renderer<FlappyBirdComponentRegistry, RenderContext>`; `SkiaRenderer.render` recibe `SkCanvas` donde el contrato declara `RenderContext`.

**Debe demostrarse** si los 6 fallos de Jest y los 3 errores de `tsc` comparten causa raíz antes de corregirlos como una unidad. No se asume.

#### W2-B2 — Typecheck de la aplicación

**Movido a W0.5.** Los 6 errores restantes de `typecheck:app` son de `RacingGame` y bloquean un producto del plan.

**Aceptación (W2):**

- Cada fallo tiene causa identificada.
- Las pruebas originales se mantienen.
- No se utilizan `skip`, `xit`, umbrales rebajados ni silenciamiento de warnings.
- La CI vuelve a ejecutarse y se conserva la evidencia.

**Regla de integración:** la CI transversal roja no impide desarrollar cambios aislados que puedan validarse de forma independiente. Sin embargo, no se declarará una integración global correcta mientras queden fallos sin resolver o sin una excepción explícita y aprobada.

---

### W3 — Snapshot y rollback de Asteroids

#### W3-A — Decisión sobre `StoryRuntime`

1. Identificar qué información de `StoryRuntime` afecta a la simulación.
2. Separar estado determinista de estado de presentación o derivable.
3. Determinar qué información necesita persistirse y qué puede reconstruirse.
4. Definir las implicaciones para snapshot y restore.
5. Registrar la decisión en un ADR antes de implementar cambios estructurales.

#### W3-B — Reconciliación y validación de BUG-001

**Prerrequisito nuevo (v0.2):** el estado de BUG-001 es contradictorio en el repositorio.

- `production/qa/bugs/closed/` lo registra como cerrado el 2026-12-09 y archivado el 2026-12-15.
- `production/gate-checks/gate-check-2026-12-11.md` lo marca como `CONCERNS`: "BUG-001 claimed closed by TD, but playtest still lists as Critical".
- Existen tests de determinismo de rollback (`packages/games/src/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts`, `packages/network/src/__tests__/determinism-rollback.test.ts`).

Tareas:

1. Reconciliar el estado del bug con el registro de release **antes** de ejecutar pruebas. Si se re-abre, hacerlo con registro explícito, no por implicación.
2. Recuperar el escenario exacto de reproducción.
3. Verificar las condiciones iniciales.
4. Ejecutar la prueba humana pendiente.
5. Comparar el resultado con las pruebas automatizadas.
6. Registrar el resultado como aprobado, fallido o bloqueado, con evidencias.

**Aceptación:**

- W3-A tiene una decisión arquitectónica aprobada y pruebas específicas.
- W3-B dispone de un resultado humano documentado y de un estado de bug coherente con el tracker.
- No se declara resuelto un problema de rollback basándose exclusivamente en una prueba de determinismo.

---

### W4 — Spike de viabilidad headless *(reducido en v0.2)*

**Objetivo:** comprobar las precondiciones reales de Platformer y Micro Racers, no re-demostrar lo ya demostrado.

Ya demostrado (no requiere trabajo): ambas clases se instancian y avanzan ticks en Jest sin React Native.

Huecos reales a verificar, por juego:

1. Que la instancia se construye con `isHeadless` explícito y no por detección de `window`.
2. Que la semilla se pasa explícitamente y `getSeed()` la devuelve.
3. Que la simulación avanza N ticks **sin `start()`**, es decir sin `GameLoop` ni reloj real.
4. Que dos instancias con la misma semilla y los mismos inputs producen ticks y hash iguales.
5. Que las dependencias que impiden la ejecución headless quedan documentadas.

**Aceptación:**

- Existe una prueba mínima reproducible por juego.
- Ninguna prueba de viabilidad llama `start()`.
- Se documentan dependencias que impiden la ejecución headless.
- No se introducen abstracciones compartidas para ocultar diferencias entre implementaciones.

Si un juego no cumple estas condiciones, se documenta el bloqueo y se propone una solución específica antes de continuar con su suite completa.

---

### W5 — Suite de conformidad de Platformer

**Dependencia:** W4 aprobado para Platformer.

1. Adaptar la factory headless.
2. Añadir el adaptador `CompactInputFrame`.
3. Cubrir bootstrap y lifecycle.
4. Comparar ticks y hashes con la misma semilla y secuencia de inputs.
5. Reemplazar el uso de `game.start()` en `PlatformerLifecycle.test.ts` o documentar por qué ese test sigue siendo válido como prueba separada.
6. Añadir guard ejecutable que impida `start()` en pruebas de contrato (ver R9 del apartado 13).

**Aceptación:**

- Platformer ejecuta la suite común.
- La secuencia de inputs se aplica realmente al juego.
- Los resultados son reproducibles y no dependen de wall-clock.
- Las pruebas específicas de gameplay siguen siendo independientes.

---

### W6 — Suite de conformidad de Micro Racers

**Dependencia:** W0.5 y W4 aprobados para Racing.

1. Adaptar la factory headless.
2. Añadir el adaptador `CompactInputFrame`.
3. Cubrir bootstrap y lifecycle.
4. Comprobar determinismo de la simulación, incluida la IA.
5. Asegurar que las fuentes de aleatoriedad están controladas.
6. Verificar que el `NetworkManager` con `NullTransport` no altera ticks ni hash.
7. No introducir networking ni rollback nuevos.

**Aceptación:**

- Micro Racers ejecuta la suite común.
- Las ejecuciones comparadas producen ticks y hashes iguales.
- Las pruebas no dependen del reloj real.
- La configuración single-player permanece intacta.

---

### W7 — Aislamiento de módulos y builds independientes

Partido en tres unidades con dependencia estricta: **W7-A → W7-B → W7-C**.

#### W7-A — Topología y aislamiento de imports

**Problema no cubierto por v0.1:** existen dos árboles de juegos.

```
packages/games/src/   → asteroids, geometrywars, space-invaders, shared
src/games/            → 14 juegos (platformer, racing, outrun, hitandrun, …)
```

Y el test de contrato del juego que vive en el paquete importa el suite que vive en la aplicación:

```ts
// packages/games/src/asteroids/__tests__/AsteroidsGame.contract.test.ts
import { defineGameContractSuite } from "../../../../../src/games/shared/testing/GameContractSuite";
```

Tareas:

1. Decidir en ADR la topología: qué juegos viven en el paquete, cuáles en la app, y por qué.
2. Decidir dónde vive el suite de contrato compartido de forma que ningún paquete dependa de la aplicación.
3. Detectar imports directos de la implementación privada de otro juego.
4. Identificar dependencias compartidas legítimas.
5. Añadir regla automatizada que impida nuevas dependencias no autorizadas, integrada en `check:agent-guardrails`.

**Aceptación:** topología documentada; regla automatizada en CI; cero imports paquete→aplicación en código de producción.

#### W7-B — Mecanismo de build por target

**Problema no cubierto por v0.1:** `app.config.ts` sólo cambia identidad. No poda rutas. `src/app/` tiene 24 rutas y `src/app/index.tsx` importa estáticamente un array `GAMES` con todos los juegos, por lo que un `expo export` por target incluye todos los juegos.

Tareas:

1. Retomar el spike ya definido en `docs/single-game-apps/PHASE2_AUDIT.md`: `plugins: [["expo-router", { root: "src/app-single" }]]` cuando hay `GAME_ID`.
2. Decidir en ADR el mecanismo de poda (raíz de router alternativa, entrypoint por target u otro).
3. Ejecutar `EXPO_PUBLIC_GAME_ID=<id> expo export` por target y **medir** qué módulos de otros juegos entran en el bundle.
4. Registrar comandos, configuración y resultado.

**Aceptación:** mecanismo decidido en ADR; medición reproducible del contenido del bundle por target.

#### W7-C — Verificación del artefacto

**Dependencia:** W7-B cerrado.

1. Comprobar identidad, esquema y configuración del producto.
2. Verificar que el bundle no incorpora implementaciones privadas de otros juegos.
3. Inspeccionar el contenido real del artefacto, no sólo el resultado exitoso del comando de build.
4. Marcar cada target como verificado únicamente tras completar las comprobaciones.

**Aceptación:**

- Cada target compila de manera independiente.
- Las identidades y entrypoints coinciden con `production/release/release-targets.json`.
- Existen evidencias de que los artefactos no incluyen otros juegos innecesariamente.

---

### W8 — Seguridad de tipos y contratos ECS

**Objetivo:** corregir contratos insuficientemente tipados sin introducir refactors masivos.

Punto de partida (v0.2): **consumir los inventarios existentes**, no crear uno nuevo.

- `docs/audit/type-debt-inventory.md`
- `docs/audit/type-debt-inventory.json`
- `scripts/typecast-targets.json`

Tareas:

1. Priorizar APIs públicas, recursos ECS y límites entre paquetes.
2. Corregir primero las dependencias con mayor impacto transversal.
3. Evitar `any`, aserciones encadenadas y supresiones cuando exista una alternativa tipada razonable.
4. Añadir pruebas que demuestren el comportamiento preservado.

**Aceptación:**

- Cada cambio tiene una causa y un alcance documentados.
- No se rebajan las comprobaciones del compilador.
- No se añaden supresiones para silenciar errores.
- Las APIs afectadas conservan su compatibilidad o documentan explícitamente el cambio.

---

### W9 — Focus y background de aplicación

**Objetivo:** definir cómo responde cada juego cuando la aplicación pierde o recupera el foco.

**Referencia cruzada obligatoria (v0.2):** `RRI-00A` ya incluyó "lifecycle foreground/background" en su mapa acotado, y `RRI-00B` está definiendo una matriz de liveness. W9 es política de producto; RRI es diagnóstico de stalls. No deben duplicarse pruebas ni conclusiones. Ver `docs/audit/2026-12-19-rri-00a-viewport-stall-inventory.md`.

Antes de implementar:

1. Definir la política de pausa al pasar a background.
2. Definir la política al recuperar el foco.
3. Determinar cómo interactúa con pausa manual y estados terminales.
4. Definir cómo se evita avanzar la simulación con tiempo acumulado durante el background.
5. Documentar diferencias justificadas por plataforma.

**Aceptación:**

- Existe una política de aplicación aprobada.
- Las transiciones de foco no duplican ni contradicen operaciones manuales de lifecycle.
- Hay pruebas específicas de integración con el ciclo de vida de la aplicación.

---

## 7. Dependencias y orden de ejecución

| Línea | Trabajo | Dependencias |
|---|---|---|
| Gobernanza | W0 → W1 | Ninguna |
| Reparación | W0.5 | W0 |
| CI transversal | W2-B1 | W0 (independiente de W0.5) |
| Asteroids | W3-A y W3-B | W0; W1; reconciliación de BUG-001 |
| Platformer | W4 → W5 | W1 |
| Racing | W0.5 → W4 → W6 | W1 |
| Distribución | W7-A → W7-B → W7-C | W1; W0 |
| Tipado | W8 | W0 y alcance de contratos aprobado |
| Focus/background | W9 | W1; referencia a RRI-00A/00B |

### Orden recomendado

1. Congelar la línea base (W0). **Hecho.**
2. Aprobar los contratos y la matriz (W1).
3. Reparar Micro Racers (W0.5) en paralelo con W1 y W2-B1.
4. Resolver las decisiones específicas de Asteroids (W3).
5. Spike de viabilidad headless (W4).
6. Completar Platformer y Micro Racers (W5 y W6).
7. Topología, mecanismo de build y verificación de artefactos (W7-A/B/C).
8. Abordar la deuda de tipos priorizada (W8).
9. Aprobar e implementar focus/background (W9).

W7-A puede comenzar antes de terminar W5 y W6. La validación final de artefactos (W7-C) debe usar la configuración resultante de los cambios integrados.

---

## 8. Criterios generales de terminado

Ningún paquete de trabajo se considera terminado únicamente porque el código compile.

Cada paquete debe aportar:

- Alcance y archivos afectados.
- Causa del problema o necesidad.
- Decisión técnica cuando corresponda.
- Pruebas ejecutadas y resultados.
- Evidencia reproducible.
- Documentación actualizada.
- Riesgos o limitaciones pendientes.

### Reglas de ejecución

1. No añadir `skip`, `xit` ni equivalentes.
2. No rebajar umbrales para hacer pasar CI.
3. No silenciar warnings o errores sin resolver su causa.
4. No modificar tests solo para acomodarlos a una implementación defectuosa.
5. No introducir abstracciones compartidas sin demostrar que eliminan una duplicación o garantizan un contrato real.
6. No modificar simultáneamente varios contratos sin separar las pruebas y evidencias.
7. No declarar una capacidad verificada si solo se ha probado una parte de su comportamiento.
8. Mantener los cambios en unidades revisables, con commits y resultados asociados.

### Estados permitidos

- `NOT STARTED`: sin trabajo.
- `IN PROGRESS`: implementación o investigación en curso.
- `BLOCKED`: dependencia o decisión pendiente.
- `PASS`: criterio de aceptación demostrado.
- `FAIL`: criterio ejecutado y no satisfecho.
- `DEFERRED`: trabajo aplazado mediante una decisión explícita.
- `CANCELLED`: trabajo que dejó de ser necesario (nuevo en v0.2; aplica a W2-A).

`DEFERRED` no equivale a `PASS`. `CANCELLED` exige causa documentada.

---

## 9. Gates de validación

| Gate | Condición |
|---|---|
| G0 — Baseline | SHA y estado inicial documentados. **PASS** |
| G1 — Contratos | Matriz y decisiones arquitectónicas aprobadas. |
| G2 — Asteroids | Suite común y validaciones específicas completadas; BUG-001 resuelto o explícitamente bloqueado. |
| G3 — Platformer | Viabilidad headless y suite común aprobadas. |
| G4 — Micro Racers | W0.5 cerrado; viabilidad headless y suite común aprobadas. |
| G5 — Distribución | Mecanismo de build decidido; builds y contenido de los tres artefactos verificados. |
| G6 — Calidad transversal | CI, tipado y límites de módulos validados. |
| G7 — Lifecycle de aplicación | Política y pruebas de focus/background aprobadas. |

Un producto puede superar su gate técnico sin que los demás lo hayan superado. No debe presentarse el conjunto como listo para release hasta que se cumplan todos los gates que el proceso de release haya marcado como obligatorios.

---

## 10. Observaciones de release que deben permanecer separadas

- **Asteroids:** GDD aprobado; los targets consultados aparecían como `verified: false` en las tres plataformas.
- **Platformer:** GDD en `DRAFT`; política de assets en estado `UNKNOWN` (11 assets V1 pendientes, B003).
- **Micro Racers:** GDD aprobado; `usesNetwork: false`; política de assets `UNKNOWN` y el icono derivado de ASSET-079 figuraba como placeholder pendiente de aprobación.

Por tanto:

1. La existencia de iconos no demuestra que los assets estén aprobados.
2. Un GDD aprobado no demuestra que el producto compile. *(Micro Racers es la prueba literal de esto en la línea base actual.)*
3. Una build exitosa no demuestra que el artefacto esté aislado.
4. La aprobación de contratos técnicos no sustituye las validaciones de producto y release.

Estos asuntos deben seguir su propio registro de release.

---

## 11. ADR necesarios y mapeo obligatorio

Ya coexisten dos namespaces ADR con colisiones de numeración: `docs/architecture/ADR-001..021` y `docs/specs/adr-001..011` (ADR-001, ADR-002 y ADR-003 apuntan a documentos distintos según carpeta). Los ADR-GAME deben declarar explícitamente su relación con los existentes para no añadir una tercera capa contradictoria.

| ADR | Decisión | Se relaciona con |
|---|---|---|
| ADR-GAME-01 | Contratos comunes y capacidades opcionales por producto. | ADR-008 (type safety ratchet) |
| ADR-GAME-02 | Semántica de bootstrap y lifecycle. | ADR-014 (BaseGame kernel restart ownership), ADR-016/017/021 (viewport ownership, rollback isolation) |
| ADR-GAME-03 | Determinismo, inputs reproducibles, alcance del hash y fuentes de aleatoriedad. | ADR-001 (ECS determinism), ADR-004 (fixed timestep), ADR-010 (input contract), ADR-013 (seeded random) |
| ADR-GAME-04 | Snapshot, restore y rollback; tratamiento de `StoryRuntime`. | ADR-003 (rollback netcode), ADR-020 (invalid dimensions snapshots) |
| ADR-GAME-05 | Topología de juegos, límites de módulos e imports. | ADR-007 (module boundaries), ADR-011 (public barrel / internal subpath), ADR-015 (games simulation package) |
| ADR-GAME-06 | Mecanismo de build por target y validación de artefactos. | `production/release/release-targets.json`, `docs/single-game-apps/PHASE2_AUDIT.md` |
| ADR-GAME-07 | Política de focus/background de la aplicación. | ADR-016 (viewport ownership), `RRI-00A` |

Cada ADR debe incluir contexto, opciones consideradas, decisión, consecuencias, productos afectados y pruebas que la verifican.

**Nota de gobernanza:** resolver la colisión de namespaces de ADR es trabajo de W1. Añadir `ADR-GAME-*` sin esa resolución empeora la trazabilidad.

---

## 12. Resultado esperado

Al completar este plan:

- Los tres productos cumplirán un conjunto común de contratos verificables.
- Cada producto conservará las capacidades que realmente necesita.
- Asteroids tendrá delimitados y probados sus requisitos de snapshot y rollback.
- Platformer y Micro Racers tendrán una vía headless demostrada antes de asumir que pueden adoptar la suite.
- Micro Racers seguirá siendo single-player en v1, con la infraestructura de red existente verificada como neutral.
- La independencia de los productos estará demostrada mediante topología, imports, builds y artefactos.
- Los problemas de CI y de seguridad de tipos tendrán trazabilidad propia.
- Las decisiones de focus/background no se confundirán con el lifecycle interno del motor.

**Criterio final:** el proyecto no necesita que los tres juegos funcionen internamente igual. Necesita que cada uno demuestre las garantías que promete, que las diferencias estén documentadas y que cada producto pueda construirse y distribuirse sin depender de los demás.

---

## 13. Riesgos abiertos registrados en la revisión

| ID | Riesgo | Mitigación |
|---|---|---|
| R6 | Colisión de namespaces ADR | Resolver en W1 antes de escribir ADR-GAME-* |
| R7 | Contrato de determinismo no falsable | Apartado 3.3 obligatorio en ADR-GAME-03 |
| R8 | W9 solapa con RRI-00A/00B | Referencia cruzada obligatoria |
| R9 | Sin enforcement de "no wall-clock / no `start()`" | Guard ejecutable en W5, integrado en `check:agent-guardrails` |
| R10 | W8 reinventa inventario existente | Consumir `docs/audit/type-debt-inventory.*` |
| R11 | Fallback de semilla `Math.random()` en `BaseGame` | Prohibido en factories de contrato; verificar en W4 |
| R12 | Dos árboles de juegos sin decisión | W7-A como ADR bloqueante antes de W7-B/C |
