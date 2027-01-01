# ST-011: Define GAME_OVER → PLAYING transition ownership

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE (2026-12-13 — ADR-014 aceptada e implementada en `BaseGame.restart()`)
> **Type:** feature (empieza con spike/decisión ADR)
> **Priority:** P1
> **Estimate:** 3 days (incluye ADR)
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-13

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | Contrato funcional de `restart()` — hallazgo B.7 del PASO B (`docs/audit/EJECUCION_BASEGAME_LOG.md`) |
| **ADR Refs** | ADR-001 (ECS Architecture); **ADR-014** (propiedad de la transición en restart) — `docs/architecture/ADR-014-basegame-kernel-restart-ownership.md` |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, kernel de estados arcade) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | ADR breve que asigna la propiedad de la transición `GAME_OVER → PLAYING` tras restart (coordinador del kernel/host vs. `BaseGame`) y distingue estado de sesión de estado global | ADR aceptada enlazada desde esta historia |
| AC-02 | Matriz de comportamiento definida para restart desde `GAME_OVER`, `PLAYING` y `PAUSED` (y, si aplica, `TITLE`/`MENU`) | Tabla en la ADR; casos reflejados en tests |
| AC-03 | Test de integración: reiniciar desde `GAME_OVER` deja la sesión reconstruida **y** el kernel en el estado decidido (`PLAYING`) | Test en la suite del dueño elegido (core u host), verde en CI |
| AC-04 | Sin transiciones inválidas ni excepciones del kernel al reiniciar repetidamente (restart×N desde cualquier estado de la matriz) | Test de ciclos repetidos |
| AC-05 | El comportamiento queda documentado donde lo lee quien implementa pantallas/orquestación | TSDoc/ADR/docs enlazados en el PR |

---

## Technical Specification

### Hechos actuales (verificados en PASO B, §B.7)

- `ArcadeKernel` permite `GAME_OVER → PLAYING` en su tabla de transiciones, pero **nadie lo ejecuta al reiniciar**: `BaseGame.restart()` no toca el kernel (ni antes ni después de `21f8b00a6`).
- Los únicos productores actuales de transiciones a `PLAYING` son `BaseGame.resume()` (desde `PAUSED`) y `ArcadeOrchestrator.notifyPlaying()` (desde loading, a señal del host).
- Los llamadores de `restart()` en pantallas (`src/app/**/index.tsx`) y `useGame.restart()` no transicionan el kernel.
- Caso límite a decidir: restart en `PAUSED` — `restart()` resetea `isPaused` pero el kernel puede quedar en `PAUSED`.

### Hipótesis arquitectónica a validar en la ADR

Si `GAME_OVER` es estado del kernel (coordinador global), la transición pertenece al coordinador del kernel/host que orquesta el restart; `BaseGame` debería limitarse a reconstruir la sesión. La ADR debe confirmar o refutar esta hipótesis con el código real de orquestación (`GameSession`, `ArcadeOrchestrator`, hosts de minijuegos) antes de implementar.

### Trabajo

1. Spike/ADR: propiedad, matriz de estados, momento de la transición (antes/después de `init()`), interacción con pausa y con `game:over`.
2. Implementación mínima en el dueño decidido.
3. Tests de integración según AC-03/AC-04.

### Fuera de alcance

- Cambiar la tabla de transiciones de `ArcadeKernel` salvo que la ADR lo justifique.
- Migrar consumidores de `World` (ST-012) ni validación de audio (ST-013).

---

## Test Evidence Path
`production/qa/evidence/ST-011/` (ADR + salida de los tests de integración)

---

## Definition of Done

- [x] AC-01…AC-05 verificados
- [x] ADR aceptada y enlazada (ADR-014)
- [x] Suites del core/host afectadas en verde; sin regresiones en lifecycle (ST-010 no se ve afectado)

## Out of Scope / Dependencies

- Depende de decisión (ADR) previa a la implementación; no bloquea el merge de la corrección principal de lifecycle (`21f8b00a6`), que no altera este comportamiento preexistente.
- Ortogonal a ST-010/ST-012/ST-013/ST-014.

## Notes

> Pregunta que debe responder la ADR en una frase: "Cuando un jugador pulsa reintentar en GAME_OVER, ¿qué componente concreto mueve el kernel a PLAYING, y en qué orden respecto a la reconstrucción de la sesión?"
