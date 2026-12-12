# Protocolo de playtest de release — sesión de 15 minutos por juego

**Estado:** SOLO PROTOCOLO. Ninguna sesión de release bajo este protocolo se ha ejecutado todavía.
**Origen:** Fase 2 de [`production/roadmaps/release-readiness-executable-2026-12.md`](../../roadmaps/release-readiness-executable-2026-12.md) (§ «Fase 2 — Playtests por título»).
**Fecha de preparación:** 2026-12-12
**Rama/HEAD al preparar:** `fix/3games` @ `1ee934b638c7d3b1f15d0cada68f023404388177` (solo procedencia del documento; ninguna sesión ha usado este commit como build).
**Registro de hallazgos asociado:** [`findings-register.md`](findings-register.md)

> ⚠️ **No inventar evidencia.** Este documento prepara estructura y guion. No afirma sesiones, resultados, citas ni firmas. Todo campo de sesión permanece `PENDING` hasta su ejecución real con participantes humanos.

---

## 1. Alcance

Tres productos independientes, cinco sesiones de 15 minutos por juego, **15 sesiones de release en total**:

| Producto (nombre visible) | `gameId` técnico | Módulo |
|---|---|---|
| Asteroids | `asteroids` | `src/games/asteroids` |
| Platformer | `platformer` | `src/games/platformer` |
| Micro Racers | `racing` | `src/games/racing` |

En código, Micro Racers se identifica como `racing`; el nombre visible del producto sigue siendo **Micro Racers**. No crear un cuarto ID `micro-racers`.

### Separación respecto al Vertical Slice (obligatoria)

- Las **3 sesiones del Vertical Slice** (gate de preproducción, juego vertical-shmup) pertenecen a otra sesión de trabajo y a otro gate. **No cuentan** para estas 15 sesiones de release, ni como participantes, ni como evidencia de Asteroids/Platformer/Micro Racers.
- A la inversa, ninguna sesión de release de estos tres juegos cuenta para el gate del Vertical Slice.
- PT-001 (Asteroids, primera impresión interna) tampoco es evidencia del Vertical Slice; su propia anotación de auditoría (2026-12-12) lo prohíbe. Ver §3.

## 2. Participantes y formato

### Criterios de participantes

- **5 personas por juego** que **no hayan visto previamente ese título** (criterio literal de Fase 2 del roadmap).
- Excluidas de las sesiones de release: personas del equipo de desarrollo de ese juego y participantes de playtests previos de ese mismo título. PT-001 fue conducida por `game-designer (internal)`: ese perfil no es válido como participante naive de release.
- Se recomienda no reutilizar a la misma persona entre juegos distintos, para evitar transferencia de aprendizaje entre títulos. Si ocurriera, debe quedar registrado en el archivo de la sesión como desviación (participante, juegos previos en esta tanda, orden).
- Sin datos identificativos en los archivos: alias anónimo por sesión (p. ej. `PARTICIPANTE-01`), sin nombres, contactos ni datos personales.

### Formato

- **Sesiones separadas por juego, nunca agrupar:** una sesión = un juego, un participante, 15 minutos. Prohibido evaluar dos juegos en la misma sesión o «reciclar» una sesión para dos títulos.
- Moderador distinto del participante; el moderador no explica el juego por adelantado (ver guion §5).
- Plataforma/dispositivo reales por sesión: registrar build y dispositivo exactos (§4). Una plataforma comprometida pero no probada queda `NOT VERIFIED`, nunca `PASS`.

## 3. Esquema de nombres y numeración

Archivo por sesión: `production/qa/playtests/PT-<NNN>-<gameId>.md`

- `<NNN>`: correlativo de tres dígitos, **sin reutilizar nunca** un número ya asignado, aunque una sesión se invalide o se repita. Las repeticiones tras corrección reciben número nuevo.
- `<gameId>`: `asteroids`, `platformer` o `racing` (coincide con el ID técnico de Fase 0; no usar el nombre visible).

### PT-001 ya existe (legacy, no reutilizable)

| Archivo existente | Ámbito real | Cuenta para las 15 de release |
|---|---|---|
| `PT-001-asteroids-first-impression.md` | Asteroids, primera impresión interna (`game-designer (internal)`, 2026-12-08, iOS Simulator/Web). Build registrada como `commit:abc1234`, que según la anotación de auditoría de 2026-12-12 **no resuelve a ningún commit del repositorio**. Multiplayer: «not implemented yet» / sin probar. | **No.** Es anterior a este protocolo, participante interno y build sin resolver. Se conserva como referencia histórica (ver `findings-register.md`) y su numeración queda ocupada: la primera sesión de release será **PT-002**. |

Consecuencia: las 15 sesiones válidas de release ocuparán `PT-002`…`PT-016` (cinco por juego). Ninguna está ejecutada:

| Slot | Archivo previsto | Juego | Estado |
|---|---|---|---|
| PT-002 | `PT-002-asteroids.md` | Asteroids | `PENDING` |
| PT-003 | `PT-003-asteroids.md` | Asteroids | `PENDING` |
| PT-004 | `PT-004-asteroids.md` | Asteroids | `PENDING` |
| PT-005 | `PT-005-asteroids.md` | Asteroids | `PENDING` |
| PT-006 | `PT-006-asteroids.md` | Asteroids | `PENDING` |
| PT-007 | `PT-007-platformer.md` | Platformer | `PENDING` |
| PT-008 | `PT-008-platformer.md` | Platformer | `PENDING` |
| PT-009 | `PT-009-platformer.md` | Platformer | `PENDING` |
| PT-010 | `PT-010-platformer.md` | Platformer | `PENDING` |
| PT-011 | `PT-011-platformer.md` | Platformer | `PENDING` |
| PT-012 | `PT-012-racing.md` | Micro Racers | `PENDING` |
| PT-013 | `PT-013-racing.md` | Micro Racers | `PENDING` |
| PT-014 | `PT-014-racing.md` | Micro Racers | `PENDING` |
| PT-015 | `PT-015-racing.md` | Micro Racers | `PENDING` |
| PT-016 | `PT-016-racing.md` | Micro Racers | `PENDING` |

Estos archivos **no se crean** hasta ejecutar cada sesión. Crear los 15 archivos vacíos ahora podría leerse como sesiones celebradas; por eso esta tabla es solo la reserva de numeración.

## 4. Build/commit por sesión (obligatorio)

Cada archivo `PT-<NNN>-<gameId>.md` debe registrar, antes de cualquier resultado:

- Commit SHA exacto del que parte la build (verificable con `git rev-parse HEAD` en el momento de la sesión). Un identificador que no resuelva en el repo invalida la trazabilidad de la sesión (lección de PT-001).
- Artefacto/build ID si existe (nombre de build Web o perfil EAS), plataforma y dispositivo/navegador, sistema operativo.
- Fecha y hora de inicio, duración real, moderador (alias/rol, sin datos personales) y alias del participante.
- Confirmación de «sin exposición previa a este título»: sí/no y cómo se comprobó.

Si la build cae o se cambia el commit a mitad de tanda, las sesiones afectadas se registran con su propio commit; no se mezclan sesiones de builds distintas bajo un mismo veredicto sin declararlo.

## 5. Guion fijo de 15 minutos (por sesión y juego)

Guion literal de Fase 2 del roadmap. El moderador no añade instrucciones fuera de este guion.

| Minutos | Acción del moderador | Qué se observa |
|---|---|---|
| 0–2 | Entrega el dispositivo/build **sin explicar el juego**. Observa si entiende cómo empezar. | Arranque autónomo, primer toque/acción, titubeos. |
| 2–5 | No interviene salvo registro. | Descubrimiento de controles y comprensión del objetivo. |
| 5–10 | No interviene salvo registro. | Loop principal, feedback, dificultad y respuesta a errores. |
| 10–13 | Pide que llegue a un objetivo/fin de ronda **sin dar instrucciones**. | Progreso hacia objetivo sin ayuda; bloqueos y abandonos. |
| 13–15 | Entrevista breve y valoración (§6). | Fun, claridad, deseo de repetir, citas. |

Reglas de moderación:

- Toda ayuda del moderador se anota con tiempo, motivo y texto literal o paráfrasis fiel; una sesión con ayuda deja de medir «comprensión sin ayuda» para ese hito y debe declararlo.
- No enseñar controles ni objetivos durante los minutos 0–13.
- Si el participante abandona antes del minuto 13, registrar hora y motivo textual; el abandono **es** un resultado, no una sesión nula que se borra.

## 6. Métricas exactas a capturar (por sesión)

Definiciones operativas para que las 15 sesiones sean comparables:

| Métrica | Definición / cómo se registra |
|---|---|
| Tiempo hasta iniciar partida | Segundos desde la entrega (min 0) hasta que la partida está en curso y el participante ejerce control efectivo. `PENDING` si no ocurre. |
| Tiempo hasta comprender objetivo | Segundos hasta que el participante verbaliza el objetivo correctamente sin ayuda, o actúa de forma inequívoca hacia él tras verbalizarlo. Registrar criterio usado y si hubo ayuda previa. `PENDING` si no se observa. |
| Ayudas solicitadas | Número, minuto, petición textual del participante y ayuda dada por el moderador (o «sin ayuda»). |
| Bloqueos | Episodios en los que no progresa hacia iniciar, comprender o completar el objetivo (minuto, duración, causa observable). |
| Errores de control | Acciones fallidas atribuibles a controles/HUD (minuto, descripción). |
| Abandono | Sí/no, minuto y motivo textual si abandona. |
| Comprensión HUD/feedback | Qué elementos del HUD y qué feedbacks interpretó bien/mal (observado y preguntado en entrevista); sin inferir más allá de lo dicho/hecho. |
| Diversión (fun) | 1–5, respuesta literal a «¿Cuánto te has divertido?» (1 = nada, 5 = mucho). |
| Claridad | 1–5, respuesta literal a «¿Te ha quedado claro qué tenías que hacer y cómo?» (1 = nada claro, 5 = totalmente claro). |
| Repetir | Sí/no literal a «¿Volverías a jugar a esto?» (registrar «sí, pero…» textual si lo matiza). |
| Citas anonimizadas | Citas textuales anonimizadas en sección propia, **separadas** de interpretaciones del moderador (secciones distintas, ver plantilla §8). |

Prohibido promediar para ocultar casos: se conservan los valores individuales de las cinco sesiones por juego. Cualquier media que se calcule en el análisis debe mostrarse junto a los cinco valores individuales y su distribución.

## 7. Severidad y regla de aprobación

### Severidad de hallazgos (clasificación al registrar en `findings-register.md`)

| Severidad | Criterio |
|---|---|
| **P0 — Bloqueo crítico** | Impide iniciar partida, comprender el objetivo, usar controles del loop principal o llegar a un objetivo/fin de ronda. Incluye crash que corta la sesión y abandono causado por incomprensión. |
| **P1 — Mayor** | Dificulta gravemente onboarding, control o comprensión, aunque exista vía de recuperación (p. ej. errores de control repetidos, HUD/feedback esencial mal interpretado, dificultad que bloquea el loop, ayuda necesaria para progresar). |
| **P2 — Menor** | Fricción que no bloquea el loop principal ni la comprensión del objetivo. |
| **P3 — Observación** | Mejora de pulido o preferencia sin impacto observable en onboarding/control/comprensión. |

Un **bloqueo crítico de onboarding, control o comprensión** es todo P0 de esa naturaleza: sin acción asignada, ese título no puede declararse aprobado por playtest (DoD literal de Fase 2). La severidad se asigna por impacto **y** frecuencia entre las sesiones del título, nunca solo por la media de fun/claridad.

### Regla de aprobación por título

Un juego supera esta fase solo si se cumplen **todas**:

1. Cinco sesiones válidas ejecutadas (15 minutos, participante naive, build registrada), conservadas individualmente.
2. **Sin bloqueos críticos (P0) sin resolver.** La media de fun/claridad **no compensa** un P0: «la media no basta».
3. Todo hallazgo P0/P1 tiene corrección aplicada y **re-test registrado** (§9) con resultados conservados, o excepción aprobada y registrada en `findings-register.md` con owner y motivo.
4. Decisión explícita por título (§9), firmada por rol (sin firmas inventadas: campo `PENDING` hasta firma real).

Si falta cualquier punto, el estado del título es `PENDING` o `BLOCKED`, nunca aprobado por defecto.

## 8. Plantilla por sesión (todos los campos `PENDING` hasta ejecución real)

Copiar esta plantilla para crear cada `PT-<NNN>-<gameId>.md` en el momento de ejecutar la sesión. No rellenar ningún campo con datos inventados ni «de ejemplo».

```markdown
# PT-<NNN>: <Asteroids|Platformer|Micro Racers> — Playtest de release (15 min)

> **Estado:** PENDING (no ejecutada hasta completar todos los campos)
> **Commit/build:** PENDING
> **Fecha/hora:** PENDING
> **Moderador (rol/alias):** PENDING
> **Participante (alias anónimo):** PENDING
> **Exposición previa a este título:** PENDING (sí/no y cómo se comprobó)
> **Plataforma/dispositivo/OS:** PENDING
> **Duración real:** PENDING

## Métricas (valores individuales, sin promediar)
- Tiempo hasta iniciar partida: PENDING
- Tiempo hasta comprender objetivo: PENDING
- Ayudas solicitadas (n.º, minuto, texto): PENDING
- Bloqueos observados (minuto/duración/causa): PENDING
- Errores de control: PENDING
- Abandono (sí/no, minuto, motivo): PENDING
- Comprensión HUD/feedback: PENDING
- Diversión 1–5: PENDING
- Claridad 1–5: PENDING
- Repetir (sí/no): PENDING

## Citas anonimizadas (textuales, sin interpretación)
- PENDING

## Observaciones e interpretaciones (separado de las citas)
- PENDING

## Hallazgos derivados
- PENDING (enlazar ID de findings-register.md al registrarlos; no inventar IDs)

## Desviaciones del protocolo
- PENDING (ayudas dadas, reutilización de participante entre juegos, problemas de build/dispositivo)
```

## 9. Procedimiento de decisión por título y re-tests

Al completar las cinco sesiones válidas de un título, se registra una única decisión por juego:

| Decisión | Cuándo |
|---|---|
| **Mantener** | Cumple la regla de aprobación de §7. El título sigue en el manifest. |
| **Corregir y repetir** | Existen P0/P1 accionables. Se corrige, se registra en `findings-register.md` y se re-ejecuta sesión(es) de re-test con numeración nueva, participantes naive y build/commit nuevos registrados. |
| **Retirar del manifest** | Persisten bloqueos críticos tras corrección/re-test o el coste de corregir supera lo asumido. La retirada se registra con evidencia enlazada; no se borran las sesiones previas. |

- Cada corrección **P0/P1** exige re-test registrado antes de cerrar el hallazgo: nuevo archivo `PT-<NNN>-<gameId>.md`, commit de la corrección, y enlace cruzado hallazgo ↔ sesión original ↔ sesión de re-test.
- Las sesiones originales no se editan tras registrarse; las correcciones y re-tests son entradas nuevas.
- El detalle operativo vive en [`findings-register.md`](findings-register.md).

## 10. Estado actual (sin evidencia inventada)

| Juego | Sesiones release válidas | Estado |
|---|---|---|
| Asteroids | 0 / 5 (`PENDING` PT-002…PT-006) | `BLOCKED` — faltan participantes humanos naive; PT-001 es legacy interna, no válida (§3) |
| Platformer | 0 / 5 (`PENDING` PT-007…PT-011) | `BLOCKED` — faltan participantes humanos naive |
| Micro Racers (`racing`) | 0 / 5 (`PENDING` PT-012…PT-016) | `BLOCKED` — faltan participantes humanos naive |

Bloqueadores conocidos a registrar en cada sesión cuando aplique:

- PT-001 evidenció el riesgo de build no trazable (`commit:abc1234` sin resolver) y quedó **sin multiplayer probado** en Asteroids: la sesión de release debe declarar alcance single-player/multiplayer realmente probado, sin presuponer cobertura.
- F1 (builds por plataforma) define qué artefactos pueden entregarse en Min 0–2; una sesión sobre build provisional debe registrarlo como desviación, no como build de release.

**Referencias:** [`release-readiness-executable-2026-12.md`](../../roadmaps/release-readiness-executable-2026-12.md) Fase 2 · [`release-tracking-2026-12.md`](../../release/release-tracking-2026-12.md) · [`PT-001-asteroids-first-impression.md`](PT-001-asteroids-first-impression.md) · [`findings-register.md`](findings-register.md)
