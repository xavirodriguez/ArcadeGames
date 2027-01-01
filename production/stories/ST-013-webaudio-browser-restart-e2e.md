# ST-013: Browser-level WebAudio restart and disposal verification

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE (2026-12-13 — spec Chromium verde 3/3 + matriz CI; evidencia en `production/qa/evidence/ST-013/results.md`)
> **Type:** Integration
> **Priority:** P2
> **Estimate:** 2 days
> **Assignee:** qa-lead
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-13

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | Validación en navegador real de la corrección de `restart()` (`21f8b00a6`); PASO B §B.3/B.5 (`docs/audit/EJECUCION_BASEGAME_LOG.md`) |
| **ADR Refs** | ADR-001 (ECS Architecture); contrato de audio en `IAudioPlayer` / `WebAudioPlayer.dispose()` |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, subsistema de audio) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Escenario E2E en Chromium real: cargar un SFX real, reproducirlo, `restart()`, reproducir el mismo SFX | Spec Playwright nueva (p. ej. `e2e/basegame-webaudio-lifecycle.spec.ts`) en verde |
| AC-02 | Se distingue funcionamiento del contexto (`AudioContext.state`), disponibilidad del buffer y reproducción efectiva; no basta "no lanzó excepción" | Aserciones sobre las tres señales en la spec |
| AC-03 | La caché de SFX decodificados sobrevive al restart (la segunda reproducción reutiliza el buffer, sin re-decodificar ni re-fetchear) | Contadores/instrumentación del harness E2E (signales observables, sin modificar el producto para el test) |
| AC-04 | Tras el desmontaje definitivo (`destroy()`), el `AudioContext` queda cerrado y los recursos liberados; una reproducción posterior no suena | Aserción de estado cerrado + ausencia de reproducción en la misma sesión de navegador |
| AC-05 | La spec es estable en CI (sin flakes por autoplay ni por timing) | Ejecuciones repetidas en CI registradas en la evidencia |

---

## Technical Specification

### Escenario (del encargo original, §B.3 elevado a navegador)

1. Cargar un SFX real con `WebAudioPlayer` en Chromium.
2. Reproducirlo y comprobar reproducción efectiva.
3. Ejecutar `restart()`.
4. Reproducir el mismo SFX: debe seguir sonando porque `restart()` ya no dispone el audio.
5. Desmontar definitivamente (`destroy()`).
6. Verificar cierre del contexto y liberación de recursos.

### Observabilidad (tres señales independientes)

- **Contexto:** `ctx.state` pasa por `running` tras el primer gesto/arranque controlado y a `closed` tras `destroy()`. En Chromium headless puede requerirse la flag de autoplay (`--autoplay-policy=no-user-gesture-required`) vía configuración de Playwright del proyecto.
- **Caché:** contar decodificaciones/fetch del recurso (instrumentación en el harness sobre las APIs de plataforma); tras restart no debe repetirse la decodificación del mismo SFX.
- **Reproducción:** eventos de la fuente de audio (start/ended) o contador de reproducciones instrumentado en el harness; "no lanzó" no cuenta como reproducción.

### Trabajo

- Spec E2E nueva reutilizando la infra existente (`playwright.config.ts`, patrones de `e2e/`), sin modificar `WebAudioPlayer` para hacerla pasar.
- Si la spec destapa un defecto real del producto, se registra como finding enlazado y se corrige en su propia historia/PR acotada — no se infla esta historia.

### Fuera de alcance

- Audio nativo móvil (`ExpoAudioPlayer`): su contrato de dispose es gemelo; la validación en dispositivo queda para QA manual si se decide.
- Cambios en la política de dispose de proveedores (ya fijada: terminal y de único dueño).

---

## Test Evidence Path
`production/qa/evidence/ST-013/` (spec + trazas/resultados de CI)

---

## Definition of Done

- [x] AC-01…AC-05 verificados con Chromium real (`production/qa/evidence/ST-013/results.md`)
- [x] Spec estable en CI (ejecuciones repetidas sin flakes) — 3/3 local + entrada `webaudio-lifecycle` en la matriz E2E

## Out of Scope / Dependencies

- Independiente de ST-010/ST-011/ST-012. No bloquea el merge de la corrección principal; es la validación de navegador que los dobles de Jest no pueden sustituir.

## Notes

> Los tests de Jest del PASO B usan un doble fiel a `WebAudioPlayer.dispose()` (caché que se vacía). Esta historia verifica el comportamiento con el proveedor real: contexto, buffers y reproducción efectiva son tres cosas distintas y las tres deben comprobarse.
