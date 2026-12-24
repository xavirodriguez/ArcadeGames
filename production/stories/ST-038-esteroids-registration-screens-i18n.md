# ST-038: Registro, pantallas src/app, i18n, touch y smoke tests

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
> **Type:** Integration
> **Estimate:** 2 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 fase 5 (registro y validación) |
| **ADR Refs** | ADR-022 (topología src/games + src/app, canvas-only MVP), ADR-007 (vivencia en app), ADR-017 (safe area/viewport), ADR-008/009 |
| **Reference (patrón destino)** | `src/app/outrun/index.tsx` + `src/app/hitandrun/` (pantalla, controles, HUD, i18n) |
| **Epic** | EP-010 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | shogun y streets registrados en el catálogo de juegos del monorepo (registry/rutas existentes) con nombres de producto "Senda del Samurái" y "Furia Urbana" (no "shogun"/"streets" como label de usuario) | Smoke de registro + navegación |
| AC-02 | Pantallas `src/app/shogun/index.tsx` y `src/app/streets/index.tsx` siguiendo el patrón de las existentes: GameErrorBoundary, layout shell, safe-area (ADR-017), HUD, start/game-over screens | Playwright/smoke + revisión |
| AC-03 | Controles: teclado + gamepad + touch con gate `useTouchDevice()` en `controlsSlot` (patrón post-auditoría touch-on-PC); joystick/botones según needs del juego (shogun: steer+accel/brake; streets: 8-dir + 4-5 botones) | Test de visibilidad por pointer type + smoke |
| AC-04 | i18n es/en completo para HUD/menus de ambos juegos (claves en locales existentes, sin strings hardcodeadas) | `check` de hardcoded strings si existe + revisión |
| AC-05 | Renderers (ST-035/036) cableados vía renderer-canvas; MVP canvas-only confirmado (sin imports Skia en estos juegos) | Imports + smoke web |
| AC-06 | Best-score persistido por el mecanismo de persistencia del monorepo (no localStorage crudo); visible en HUD | Test/revisión |
| AC-07 | Parámetros de depuración del estudio (?seed=) Soportados por el mecanismo de debug existente del monorepo (E2E debug API por juego, patrón `__outrunDebug`) — opcional pero deseable para QA | Smoke con seed fijo |
| AC-08 | Smoke tests end-to-end: ambos juegos arrancan, juegan N ticks con input sintético y terminan sin errores en consola | Smoke automatizado + guardrails verdes |

---

## Technical Specification

### New work
- Registro en el sistema de rutas/catálogo del monorepo (seguir el patrón
  de `src/app/index.tsx` y registry vigentes — investigar antes de asumirlo).
- `src/app/shogun/index.tsx`, `src/app/streets/index.tsx`: composición de
  juego + HUD + controles + screens.
- Hooks de control según necesidad (patrón `useOutrunKeyboardControls` etc.
  si aplica; reutilizar componentes de `src/components/controls/` —
  TouchVirtualJoystick, TouchActionButton, TouchHoldButton, TouchDragZone).
- Claves i18n en `src/locales/` (es/en).
- Debug API por juego siguiendo patrón HudE2EDebug (seed fijo para QA/repro).

### Restricciones
- No inventar infraestructura: todo patrón listado existe en el monorepo;
  si algo no existe, escalar a TD antes de crearlo.
- Los juegos NO se agregan a builds por-target hasta que W7-B/W7-C resuelvan
  la poda de rutas (deuda documentada); esto es aceptado — registrar en PR.

---

## QA Test Cases

- **AC-01/02** Given la app web, When se navega a /shogun y /streets, Then pantallas cargan, error boundary activo, HUD visible.
- **AC-03** Given pointer coarse, When la pantalla monta, Then controles táctiles visibles; given pointer fine, Then ocultos.
- **AC-04** Given locale es/en, When se abren menús/HUD, Then todos los strings localizados.
- **AC-08** Given seed fijo, When se juega con input sintético, Then sin errores de consola, estado termina limpio.

---

## Test Evidence Path

Smoke runs (salidas), capturas de pantallas es/en, evidencia de gate táctil.

---

## Definition of Done

- [x] AC-01…AC-08 verificadas (`src/app/index.tsx`, `src/app/_layout.tsx`, `src/app/shogun/index.tsx`, `src/app/streets/index.tsx`, `src/locales/es.ts`+`en.ts`, `ShogunStreetsSmoke.test.ts`, `ShogunRenderComposition.test.ts`, `StreetsRenderComposition.test.ts`)
- [x] shogun y streets cableados en `src/app/` vía `GameLayoutShell` + `<CanvasRenderer onInitialize={...}>` (Canvas-only MVP)
- [x] Guardrails dirigidos verdes (`check:cached-world-references`, `check:color-literals`, `check:game-patterns`, `check:basegame-lifecycle`, `check:gameplayfreeze-ownership`, `check:ratchet`)
- [x] Code review remediations aplicadas
- [x] Cierre de EP-010: nota en ADR-022 (desviaciones canvas-only + estado) y i18n completo en pantallas/HUD (`shogunHud` + `streetsHud`)

---

## Out of Scope / Dependencies

- Skia/nativo → fase posterior (ADR-022 §4). Balance → playtest.
- Depends on: **ST-033, ST-034, ST-035, ST-036** (+ ST-037 si la UI expone sectores).
- cierra el epic.