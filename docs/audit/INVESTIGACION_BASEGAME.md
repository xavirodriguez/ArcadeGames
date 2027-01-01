# Investigación — Ciclo de vida y propiedad de recursos de `BaseGame.restart()` / `destroy()`

Fecha: 2026-12-13
Alcance: `packages/core` (BaseGame, input, audio) + consumidor React Native (`useGame`) + subclases `AsteroidsGame` y `HitAndRunGame`.
Documento de ejecución asociado: `EJECUCION_BASEGAME_LOG.md` (sección de esta tarea).

> Nota de contexto: la separación sesión/destrucción (`teardownSimulation()` + `onTeardown()`) ya existía en la rama al comenzar esta tarea (commit `21f8b00a6`). Esta investigación verificó ese diseño contra el código real, corrigió los defectos restantes (reporter del `Schedule` en el nuevo `World`, idempotencia explícita de `destroy()`, doble propiedad del audio en `useGame`) y añadió la regresión que faltaba.

---

## 1. Inventario del ciclo de vida

| Categoría | Recursos | Dueño | Comportamiento requerido | Implementación |
|---|---|---|---|---|
| Por sesión | `World`, `Schedule`, `SceneManager`, sistemas registrados vía `onRegisterSystems()`, entidades iniciales, recursos de mundo (`GameConfig`, pools registrados, sesión de presentación) | `BaseGame` (sesión) | Recrear en cada `restart()` | `restart()` crea un `World` y `SceneManager` nuevos (`BaseGame.ts:1001-1013`) y re-ejecuta `init()` |
| Por instancia de juego | `unifiedInput` (`IInputSystem`), `audio` (`IAudioPlayer`), `EventBus` (contenedor), `GameLoop`, `ArcadeKernel`, `blueprints` | `BaseGame` (instancia) | Sobrevivir a `restart()` operativos; liberarse solo en `destroy()` | `teardownSimulation()` (`BaseGame.ts:873`) no dispone input/audio; `destroy()` (`BaseGame.ts:926`) es el único liberador |
| De subclase | Pools de entidades (`AsteroidsGame`), `presentationSession` (`HitAndRunGame`) | Subclase | Limpiarse en `restart()` **y** en `destroy()` | Hook protegido `onTeardown()` (`BaseGame.ts:901`), ejecutado por `teardownSimulation()` en ambos caminos: `AsteroidsGame.ts:582`, `HitAndRunGame.ts:284` |
| Externos / prestados | Proveedor de audio inyectado por un llamador que debe seguir usándolo tras destruir el juego | El llamador | **No inyectar** como prestado: la inyección transfiere la propiedad a la instancia (ver §4) | Contrato documentado en `BaseGameConfig.audio` / `inputSystem` (`BaseGame.ts:93-121`) |

### Rutas de fallo del diseño anterior (`restart() → destroy() → init()`)

El `restart()` original llamaba a `destroy()`, que disponía proveedores cuyo `dispose()` es **terminal** (no reversible):

- `UnifiedInputSystem.dispose()` (`packages/core/src/input/UnifiedInputSystem.ts:139-144`): elimina los listeners de ventana (`keydown`/`keyup`/`blur`), vacía su lista de cleanups y borra bindings y teclas activas. Nada re-registra los listeners: el teclado queda muerto tras el primer restart.
- `KeyboardInputProvider.dispose()` (`packages/core/src/input/providers/KeyboardInputProvider.ts:163-170`): retira listeners y marca `isListening = false` sin ruta de reactivación.
- `WebAudioPlayer.dispose()` (`packages/core/src/audio/WebAudioPlayer.ts:528-540`): cierra el `AudioContext` y **vacía la caché SFX decodificada**. El contexto puede recrearse vía `resumeContext()`, pero los buffers ya no existen: todo SFX precargado deja de sonar. `releaseAll()` es un alias exacto de `dispose()` (líneas 546-548).
- `ExpoAudioPlayer.dispose()` (`packages/react-native/src/audio/ExpoAudioPlayer.ts:518-545`): elimina la suscripción de `AppState`, registrada **únicamente en el constructor** (línea 71) y nunca restablecida; además retira todos los players nativos y vacía los pools. `releaseAll()` es también alias de `dispose()` (líneas 552-554).

Conclusión: ningún `dispose()` de proveedor es reutilizable. Por tanto `restart()` no puede pasar por `destroy()`, y `dispose()` **no** debe comportarse como `reset()` en secreto (contratos distintos y explícitos).

---

## 2. Decisiones de arquitectura evaluadas

1. **Separar teardown de sesión de la destrucción terminal** ✅ adoptada.
   `teardownSimulation()` concentra el teardown de sesión (stop del loop, `clearSystems()`, `eventBus.clear()`, hook `onTeardown()`); `destroy()` = `teardownSimulation()` + liberación terminal de proveedores. `restart()` = `onBeforeRestart()` → `teardownSimulation()` → nuevo `World`/`SceneManager` → `init()`. Maneja ciclos repetidos (los proveedores nunca se tocan en restart) y conserva exactamente una ejecución de limpieza de subclase por sesión.
2. **Recreación explícita con fábricas en cada restart** ❌ rechazada.
   Recrear input/audio en cada restart obligaría a re-registrar listeners/AppState/cachés en cada ciclo, perdería la caché SFX web ya decodificada y exigiría una API de "recreate" nueva en cada proveedor (riesgo de convertir `dispose()` en `reset()` encubierto). No aporta nada si los proveedores por-instancia simplemente no se disponen en restart.
3. **Hooks de ciclo de vida protegidos para subclases** ✅ adoptada (combinada con 1).
   `onTeardown()` permite que la limpieza de subclase participe tanto en restart como en destroy sin sobreescribir ni saltarse elifecycle del núcleo. La alternativa anterior (que la subclase sobreescriba `destroy()` y limpie tras `super.destroy()`) dejaba la limpieza de Asteroids/Hit & Run **fuera** de restart cuando restart dejaba de pasar por destroy; con el hook, `AsteroidsGame` solo hace `bulletPool/particlePool/asteroidPool.clear()` y `HitAndRunGame` dispone la `presentationSession` y la desregistra del mundo saliente, en ambos caminos.

---

## 3. Defectos adicionales encontrados y corregidos en esta tarea

### 3.1 El nuevo `World` perdía el error reporter del `Schedule`

El constructor aplica `world.schedule.setErrorReporter(this.errorReporter, this.getDiagnosticContext())` (`BaseGame.ts:364`), pero `restart()` creaba un `World` nuevo sin reaplicarlo. Tras el primer restart, los errores de `Schedule` se perdían (sin reporter) o sin contexto `gameId`/`sessionId`. Corregido en `BaseGame.ts:1002`. La regresión ("new World schedule reports errors with gameId/sessionId context after two restarts", en `BaseGame.RestartTeardown.test.ts`) provoca un error real de `dispose()` de un sistema tras dos restarts y exige un reporte cuyo `context.system`, `gameId` y `sessionId` son los del juego; se verificó que **falla sin el fix** (0 reportes) y pasa con él.

### 3.2 `destroy()` no era explícitamente idempotente

Antes, un segundo `destroy()` re-ejecutaba `teardownSimulation()` y los disposers; solo funcionaba porque los hooks de subclase resultaban idempotentes por accidente. Ahora `destroy()` usa el flag privado `destroyFinalized` (`BaseGame.ts:300`, `926-956`):

- Una segunda llamada es no-op: `onTeardown()` y cada `dispose()` corren **exactamente una vez**.
- Si `onTeardown()` lanza, la liberación de input/audio corre igualmente (bloque `finally`) antes de propagar el error: ningún fallo de limpieza salta la limpieza posterior.
- El flag es distinto del estado `DESTROYED`: un restart cuyo `onTeardown()` lanza deja la instancia en `DESTROYED` sin liberar proveedores, y un `destroy()` posterior aún puede liberarlos exactamente una vez.

### 3.3 Reentrada en `restart()`

`restart()` es asíncrono; dos llamadas concurrentes podían entrelazarse en los `await`. Se añadió el guard `isRestarting` (`BaseGame.ts:292`, `976-1017`): una llamada concurrente se ignora, `restart()` tras `destroy()` es no-op y el flag se restablece en `finally` incluso si hooks lanzan. Cubierto por test ("concurrent restart() while one is in flight is ignored").

---

## 4. Propiedad del audio: un único responsable de `dispose()`

### El problema

`useGame` creaba `defaultAudio` con `useMemo`, lo pasaba como `config.audio` al juego **y** lo disponía en su propio efecto de cleanup, mientras `BaseGame.destroy()` también lo disponía: dos dueños disponiendo el mismo proveedor, apoyándose en que ambos `dispose()` son idempotentes. Además, si el efecto de creación se re-ejecutaba (cambio de `GameClass`/config), el juego anterior disponía el audio singleton y el siguiente juego lo reutilizaba ya dispuesto.

### Contrato adoptado (transferencia al adoptar)

- **BaseGame es el único liberador** del audio que adopta: `destroy()` lo dispone exactamente una vez (`dispose()` con prioridad sobre `releaseAll()`); `restart()` nunca lo toca. Esto vale también para el audio que una subclase crea internamente al no recibirlo (patrón `audio: config.audio || new WebAudioPlayer()` en la mayoría de juegos) — la instancia lo dispone una sola vez, sin fugas de `AudioContext`.
- La propiedad se transfiere **al construirse con éxito y adoptar la instancia exacta** (`game.audio === candidate`). Inyectar un proveedor compartido/prestado que deba sobrevivir al juego no es un caso soportado: el contrato queda explícito en la documentación de `BaseGameConfig.audio`/`inputSystem` y de `GameOptions.audio`.
- Si la construcción **falla** (el constructor lanza antes de transferir), el creador conserva la propiedad y la responsabilidad de disponer.
- Si una subclase **descarta** el candidato y crea el suyo (ocurre en `HitAndRunGame`, `EchoRunnerGame` y `PlatformerGame`, que siempre crean un `WebAudioPlayer` nuevo), el candidato nunca fue usado por el juego: el hook dispone el suyo inmediatamente para no filtrarlo, y un candidato externo queda en manos de su creador.

### Implementación

- `packages/react-native/src/hooks/useGameAudioOwnership.ts` (módulo interno, no exportado en el índice del paquete): `createAudioAttempt()` crea un candidato **nuevo por intento** (sin singleton `useMemo` reutilizable tras un dispose), `releaseAudioAfterFailedConstruction()` dispone solo lo creado por el hook cuando el constructor lanza, y `releaseUnadoptedCreatedAudio()` dispone el candidato creado por el hook solo si la subclase lo descartó.
- `packages/react-native/src/hooks/useGame.ts`: el intento se crea dentro del efecto de construcción (línea 149), se pasa como `config.audio` sin formar parte de la config memoizada (líneas 156, 165), y el cleanup del efecto solo llama a `gameInstance.destroy()` (línea 220) — único disposer del audio adoptado. Sin `GameClass`, no se crea audio alguno.
- Tests de la lógica de propiedad (sin renderer de hooks, no disponible en el repo): `packages/react-native/src/hooks/__tests__/useGame.test.ts`, suite "useGame audio ownership (single disposer)" — adopción no dispone, descarte dispone una vez, fallo de construcción dispone solo lo creado por el hook, externo nunca dispuesto por el hook, fallback `releaseAll()`, `dispose()` que lanza se reporta sin propagar.

### Limitación residual (fuera de alcance)

Si el constructor de una **subclase** crea su propio player (ignorando el candidato) y lanza una excepción tras `super(...)`, ese player de la subclase queda inalcanzable y no puede disponerse desde `useGame` (nadie tiene la referencia). Mitigación futura posible: que esos constructores acepten y adopten `config.audio`. Se registra aquí; no se toca en esta tarea.

---

## 5. Limitación conocida (fuera de alcance, registrada para tarea posterior): listeners externos del EventBus

**No se ha cambiado la semántica global del `EventBus`.** `teardownSimulation()` llama a `eventBus.clear()` (`BaseGame.ts:883`) para vaciar handlers por sesión; esto elimina también los listeners **externos** suscritos sobre el `eventBus` del juego (el contenedor, no el `World`, se reutiliza entre sesiones). Solo se re-registran los tres listeners internos (`registerEventBusListeners()`, `BaseGame.ts:430`).

Consumidores externos afectados identificados (se suscriben una vez asumiendo que el bus del juego es estable):

- `src/components/ui/hud/HudEventAdapter.tsx` (líneas 110-122): 11 suscripciones de animación HUD; su efecto depende de `[world, reduceMotion, onEvent]`, así que solo se re-suscribe si cambia la identidad del `world` pasado por props.
- `src/hooks/campaign/useStoryEventBridge.ts` (línea 102 `game:over` y puente por juego): la referencia al juego no cambia en restart, por lo que no hay re-suscripción.
- `src/hooks/useArcadeTransition.ts` (línea 26, `arcade:state_changed`).
- `src/hooks/useOutrunHaptics.ts` (líneas 142-148, colisiones/checkpoints de Outrun).
- Adaptadores de encuentro/historia que se suscriben por campaña, p. ej. `BaseArcadeAdapter`, `InvasionEncounter`, `GeometryWarsEncounter`.

Solución futura sugerida (tarea separada): registro de listeners con propiedad/etiquetas (internos de sesión vs. externos) y limpieza selectiva por sesión en lugar de `clear()` total, o contrato explícito de re-suscripción al cambiar el `World`. Mientras tanto, el comportamiento es el histórico y **no** se ha modificado en esta tarea.

---

## 6. Otras observaciones registradas (sin cambio en esta tarea)

- `GameLoop.stop()` no reinicia el acumulador de tiempo fijo (`packages/core/src/loop/GameLoop.ts:173-180`): tras un restart puede arrastrarse un resto ≤ `maxDelta` de catch-up. Solo afecta a la primera micro-ráfaga tras restart; se registra, no se toca.
- Las referencias externas a `world` capturadas antes de un restart apuntan al mundo saliente. Los renderers deben obtener el mundo vigente en cada frame (patrón ya documentado en `docs/agents/OPERATING_CONTRACT.md`, fila Hit & Run). No se amplía el alcance a esa refactorización.
- `HitAndRunGame.onRegisterSystems()` también dispone una `presentationSession` previa si existiera (línea 365) como red de seguridad; el camino normal sigue siendo `onTeardown()`.

---

## 7. Archivos de esta tarea

| Archivo | Cambio |
|---|---|
| `packages/core/src/runtime/BaseGame.ts` | Reaplicación del reporter del `Schedule` en restart; idempotencia explícita de `destroy()` con liberación en `finally`; guard de reentrada en `restart()`; contrato de propiedad documentado |
| `packages/react-native/src/hooks/useGame.ts` | Audio por intento (sin singleton reutilizable), único disposer = `BaseGame.destroy()` |
| `packages/react-native/src/hooks/useGameAudioOwnership.ts` | **Nuevo.** Lógica interna de propiedad del intento de audio |
| `packages/core/src/__tests__/BaseGame.RestartTeardown.test.ts` | Ciclos repetidos, reporter del Schedule, fallos e idempotencia |
| `packages/react-native/src/hooks/__tests__/useGame.test.ts` | Suite de propiedad única del audio |
| `src/games/asteroids/__tests__/AsteroidsRestartPools.test.ts` | Ciclos repetidos + destroy idempotente de pools |
| `src/games/hitandrun/__tests__/HitRunRestartTeardown.test.ts` | Ciclos repetidos + destroy de la presentation session |
| `etc/asteroides.api.md` | Sin cambios necesarios: ningún cambio de firma pública en esta tarea (los campos nuevos son privados; `onTeardown()`/`teardownSimulation()` ya figuraban desde `21f8b00a6`) |
