# ADR-014 — Propiedad de la transición `GAME_OVER → PLAYING` en `BaseGame.restart()`

**Estado:** Aceptada
**Fecha:** 2026-12-13
**Contexto:** ST-011 — el kernel quedaba en `GAME_OVER` (o `PAUSED`) tras reiniciar la sesión
**Autores:** Technical Director (decisión), engine-programmer (implementación)

---

## Contexto

`BaseGame.restart()` reconstruye la sesión (nuevo `World`, re-`init()`) pero no tocaba el `ArcadeKernel`. Si la sesión anterior terminó en `GAME_OVER`, el kernel permanecía en `GAME_OVER` indefinidamente: el listener interno de `game:over` solo transiciona desde `PLAYING`, y el de pausa queda igualmente desincronizado. Caso análogo con `PAUSED`: `restart()` resetea `isPaused` pero el kernel podía quedar en `PAUSED`.

Hechos verificados en el código:

- El kernel arranca en `BOOT`; las pantallas arcade (`src/app/**`) no lo conducen (solo las de story —cyoa/blindstation— crean su kernel y transicionan navegación: `BOOT → LOADING → MENU → STORY`).
- Los únicos productores actuales de `PLAYING` son `BaseGame.resume()` (`PAUSED → PLAYING`) y `ArcadeOrchestrator.notifyPlaying()`; los llamadores de `restart()` (pantallas y `useGame.restart()`) no transicionan el kernel.
- `BaseGame` ya es dueño de las transiciones ligadas a sesión: `PLAYING → PAUSED` en `pause()`, `PLAYING → GAME_OVER` al recibir `game:over`. El kernel es creado por `BaseGame` salvo inyección, y se registra como recurso del mundo.
- `ArcadeOrchestrator.syncKernelState()` tolera transiciones rechazadas/no-op, y `GAME_OVER → PLAYING` es válida según la tabla del kernel.

## Decisión

La reconciliación de estados **ligados a la sesión** pertenece a `BaseGame`, en el único punto por el que convergen todos los restart:

- Tras un `restart()` **con éxito** (nuevo `init()` completado y sesión en `RUNNING`), si el kernel está en `GAME_OVER` o `PAUSED`, `BaseGame` lo transiciona a `PLAYING`.
- Los estados de **navegación global** (`BOOT`, `LOADING`, `TITLE`, `MENU`, `STORY`) quedan intactos: pertenecen al host/orquestador. En particular, el kernel puede permanecer en `BOOT` durante el gameplay standalone actual; eso no es un defecto a corregir aquí.
- Si el re-`init()` falla o la instancia es destruida en vuelo, el kernel **no** se toca (sigue en `GAME_OVER`/`PAUSED`), porque la sesión no llegó a reconstruirse.
- `PLAYING → PLAYING` no requiere acción (el kernel lo trata como no-op); reinicios repetidos desde `GAME_OVER` re-aplican la misma reconciliación sin excepciones.

### Matriz de comportamiento de `restart()` (kernel)

| Estado inicial | Tras restart con éxito | Notas |
|---|---|---|
| `GAME_OVER` | `PLAYING` | Reintentar tras fin de partida |
| `PAUSED` | `PLAYING` | `isPaused` ya se resetea; el kernel se sincroniciza |
| `PLAYING` | `PLAYING` | Sin transición |
| `BOOT` / `LOADING` / `TITLE` / `MENU` / `STORY` | Sin cambio | Navegación: propiedad del host/orquestador |
| Cualquiera + re-init fallido/destruido en vuelo | Sin cambio | La sesión no se reconstruyó |

## Alternativas consideradas

1. **El host transiciona tras llamar a `restart()`.** Rechazada: hay más de una decena de llamadores directos en pantallas además de `useGame.restart()`; duplicaría la lógica en cada host y cualquier caller futuro la olvidaría — justo el fallo actual.
2. **Solo `useGame.restart()` transiciona.** Rechazada: no cubre los llamadores directos de pantallas ni a `GameSession`/consumidores headless de `restart()`.
3. **Transicionar siempre a `PLAYING` al final de restart.** Rechazada: secuestraría los estados de navegación (`STORY`, `MENU`…) legítimos de un host/orquestador que inyectó el kernel compartido.
4. **No tocar nada y documentar que el host debe hacerlo.** Rechazada: es el estado actual; el kernel quedaba incoherente tras el gesto más común (reintentar en game over).

## Consecuencias

- Tras restart desde `GAME_OVER`/`PAUSED`, listeners de `arcade:state_changed` reciben la transición a `PLAYING` (emitida por el kernel), y la sesión vuelve a poder transicionar a `GAME_OVER`/`PAUSED` por los caminos existentes.
- Un host/orquestador que inyecte un kernel compartido conserva la propiedad de la navegación; solo cede la reconciliación de los dos estados ligados a sesión que `BaseGame` mismo produce.
- Sin cambios en la tabla de transiciones de `ArcadeKernel` ni en su API.
- Tests de integración de la matriz: `packages/core/src/__tests__/BaseGame.KernelRestart.test.ts` (ST-011).

## Firmas

| Rol | Nombre | Fecha | Firma |
|-----|--------|-------|-------|
| Technical Director | | 2026-12-13 | Aceptada |
| Engine Programmer | | | |
