# Registro de hallazgos — Playtests de release (ArcadeKernel)

**Estado:** ESQUELETO. Sin hallazgos de release registrados todavía.
**Protocolo:** [`protocol-release-15min.md`](protocol-release-15min.md)
**Origen:** Fase 2 de [`production/roadmaps/release-readiness-executable-2026-12.md`](../../roadmaps/release-readiness-executable-2026-12.md) (entregable: «Lista priorizada de hallazgos: severidad, frecuencia, impacto, owner y decisión»).

> ⚠️ **Sin filas inventadas.** Solo se añade una fila cuando existe una sesión real ejecutada (archivo `PT-<NNN>-<gameId>.md`) que la respalda. La única fila real en esta primera versión es un puntero de referencia a PT-001 (legacy), sin reclasificar.

---

## 1. Tabla de hallazgos

| ID | Producto | Sesión/origen | Severidad | Frecuencia | Impacto | Owner | Decisión | Re-test |
|---|---|---|---|---|---|---|---|---|
| REF-001 | Asteroids (`asteroids`) | `PT-001-asteroids-first-impression.md` (2026-12-08, tester interno `game-designer (internal)`) — puntero de referencia, sin reclasificar bajo el protocolo de release | Sin reclasificar (en PT-001: multiplayer y audio marcados 🔴 Critical; tres concerns 🟡) | 1 sesión interna legacy; **no** cuenta como sesión de release válida | Ámbito Asteroids; fun **3.5/5** en PT-001; **multiplayer sin probar** («not implemented yet» en PT-001); build registrada `commit:abc1234` sin resolver según anotación de auditoría 2026-12-12 | `PENDING` (los owners por acción figuran en PT-001; no se transcriben como decisión de release) | `PENDING` — re-evaluar con las 5 sesiones de release de Asteroids (PT-002…PT-006) | `PENDING` / `BLOCKED` — sin participantes humanos todavía |

### Cómo se añaden hallazgos (sin inventar)

1. Tras ejecutar una sesión real, cada hallazgo observado se anota primero en el archivo de esa sesión (`PT-<NNN>-<gameId>.md`, citas e interpretaciones separadas).
2. Se crea aquí una fila nueva con ID correlativo `FIND-001`, `FIND-002`, … (nunca reutilizar IDs de filas cerradas), enlazando la(s) sesión(es) de origen.
3. Severidad según el protocolo §7 (`P0`/`P1`/`P2`/`P3`), frecuencia contada sobre las sesiones del título (no estimada) e impacto descrito en términos de onboarding, control, comprensión, loop, HUD/feedback o abandono.
4. Owner = rol responsable de la corrección o de la excepción; nunca una persona inventada. Sin owner asignable, la fila queda `PENDING` y bloquea la aprobación del título si es P0/P1.
5. Nada se cierra sin evidencia enlazada en la columna Re-test.

## 2. Procedimiento de decisión por título

Al completar las cinco sesiones válidas de un juego, se decide **una** opción por producto (nunca por media global de los tres):

| Producto | Decisión | Evidencia / sesiones | Fecha y firma (rol) |
|---|---|---|---|
| Asteroids (`asteroids`) | `PENDING` | 0/5 sesiones release (`PENDING` PT-002…PT-006); PT-001 legacy no válida | `PENDING` |
| Platformer (`platformer`) | `PENDING` | 0/5 sesiones release (`PENDING` PT-007…PT-011) | `PENDING` |
| Micro Racers (`racing`) | `PENDING` | 0/5 sesiones release (`PENDING` PT-012…PT-016) | `PENDING` |

Opciones:

- **Mantener** — el título cumple la regla de aprobación del protocolo §7 (5 sesiones válidas, sin P0 sin resolver, P0/P1 cerrados con re-test o excepción aprobada) y permanece en el manifest.
- **Corregir y repetir** — hay P0/P1 accionables: se asigna owner, se corrige en un commit identificable y se re-ejecuta sesión(es) de re-test con numeración `PT-` nueva, participantes naive y build/commit registrados.
- **Retirar del manifest** — persisten bloqueos críticos tras corrección/re-test, o el PO decide retirar el título. Se registra con evidencia enlazada; las sesiones previas se conservan, no se borran.

### Re-test obligatorio de correcciones P0/P1

- Toda corrección de un hallazgo **P0 o P1** exige re-test registrado antes de darlo por cerrado: nuevo archivo `PT-<NNN>-<gameId>.md` con su commit, enlace cruzado (hallazgo → sesión original → sesión de re-test) y resultado individual conservado.
- Un re-test que no reproduce la corrección no cierra el hallazgo: se mantiene abierto con la nueva evidencia y la decisión del título no puede ser «mantener».
- Las filas de hallazgos no se editan para reescribir el pasado: si cambia la severidad o la decisión, se añade la nueva valoración con fecha y enlace a la sesión que la motiva.

## 3. Separación de ámbitos (recordatorio)

- Las 3 sesiones del **Vertical Slice** (gate de preproducción, otra sesión de trabajo) **no** generan filas aquí ni cuentan para los conteos de §2.
- PT-001 tampoco es evidencia del Vertical Slice (así lo declara su anotación de auditoría); esta fila `REF-001` no se usará para ese gate.
- Filas de otros productos (tests automatizados, builds F1, seguridad F5) no pertenecen a este registro: aquí solo entran hallazgos de sesiones humanas `PT-` de release.

## 4. Estado actual

- Hallazgos de release registrados: **ninguno** (0 sesiones release ejecutadas).
- Única fila real: `REF-001` → PT-001 (referencia fiel, sin editar PT-001).
- Bloqueo vigente: faltan participantes humanos reales para las 15 sesiones (protocolo §10). Hasta entonces, toda fila nueva sería evidencia inventada y está prohibida.

**Referencias:** [`protocol-release-15min.md`](protocol-release-15min.md) · [`PT-001-asteroids-first-impression.md`](PT-001-asteroids-first-impression.md) · [`release-readiness-executable-2026-12.md`](../../roadmaps/release-readiness-executable-2026-12.md) Fase 2 · [`release-tracking-2026-12.md`](../../release/release-tracking-2026-12.md)
