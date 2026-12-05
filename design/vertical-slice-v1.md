# Vertical Shmup — Definición del vertical slice v1.0 (M0-11)

> **Status:** PROPOSED CON DECISIONES (2026-12-04) — pendiente de firma de game-designer + level-designer.
> **Owner:** game-designer + level-designer
> **Fecha:** 2026-12-04
> **Alcance:** una run completa de Stage 1 + boss. Todo lo demás es 1.x.

---

## 1. Promesa del slice

> “Una run de 4–5 minutos, justa y reproducible, donde el jugador aprende a moverse, enfocar, hacer graze y usar el deathbomb contra un boss de tres fases; puede practicar el stage y competir contra su propio ghost.”

---

## 2. Estructura del Stage 1

| Sección | Duración objetivo | Rol didáctico | Contenido | Mid-boss |
|---|---:|---|---|---|
| A — Ascenso | 60–75 s | Movimiento y disparo | Drones, interceptors, turrets; formaciones legibles | No |
| B — Jardines | 60–75 s | Focus y graze | Spinners, kamikaze, pasillos con gaps; primer carrier | Sí, al final |
| C — Templo | 75–90 s | Síntesis + boss | Mezcla densa, segundo carrier, warning, boss | Boss |
| **Total** | **~4 min** | — | — | 1 |

- **Mid-boss:** 2 patrones, ~300–400 HP, 20–30 s. Es el primer recorte si M3 se desvía.
- **Boss Cloud Serpent:** 3 fases, 900–1.200 HP totales, objetivo 90–120 s,
  cap global 135 s.
  - Fase 1: viento + anillos; enseña lectura de gaps.
  - Fase 2: espiral; enseña focus y graze.
  - Fase 3: lightning/beam; enseña telegraph y bomb.
- **Timeout:** 45 s por fase; global = `fases × 45 s` (Stage 1, 3 fases: **135 s**).
  Timeout → `TIMEOUT`, sin bonus de captura. En 1.x, Stage 5 (6 fases) usa 270 s.
- **Stage clear:** `CAPTURED` paga 250k; `TIMEOUT` paga 0.

> Los conteos exactos de enemigos y la wave table son propiedad del level-designer; esta tabla fija el rol y el presupuesto de tiempo, no la composición final.

---

## 3. Player

| Elemento | v1.0 |
|---|---|
| Nave | Type-A |
| Velocidad | 300 px/s; focus 100 px/s |
| Hitbox | 2 px de radio visual; colisión 2,5 px |
| Disparo | Auto-fire configurable; densidad L1–L4 |
| Options | 2, orbitan y disparan |
| Bomba | Clear + 3 s i-frames; consume 1 |
| Deathbomb | 12 ticks; consume 1; conserva no-miss y multiplicador |
| Power | L1–L4; umbrales 8/24/38; carriers autorados 36–40; sin drop aleatorio |
| Vidas | 3 inicio, 5 máximo; 2 s i-frames al respawn |

---

## 4. Modos

| Modo | Vidas | Bombas | Ranking | Ghost | Uso |
|---|---|---|---|---|---|
| Arcade | 3 | 3 | Top 10 | Sí | Run principal |
| Practice — Arcade rules | 3 | 3 | No | Sí | Rutas y deathbomb |
| Practice — Training | Infinitas | Infinitas | No | No | Aprender patrones |

- Continue: reinicia score/vidas/bombas/power y marca el run como `CONTINUE`; excluido del top 10.
- El ghost se graba en Arcade y Practice — Arcade rules; no en Training.

---

## 5. HUD

| Elemento | Posición | Nota |
|---|---|---|
| Score | Top-left | Formato con comas |
| Hi-score | Top-right | Gris |
| Vidas | Bottom-left | Máximo 5 iconos |
| Bombas | Bottom-right | Máximo 3 iconos |
| Power | Bottom-center | 4 pips |
| Graze mult | Center-top | Ring + “x1.5” |
| Boss HP | Top-center | Barra al acercarse al boss |

- Safe areas móvil; no tapar la hitbox.
- En focus, mostrar hitbox de 2 px + anillo de graze de 18 px.

---

## 6. Controles

| Acción | Móvil | Desktop |
|---|---|---|
| Mover | Drag en cualquier parte | WASD / stick |
| Focus | Segundo dedo o botón focus | Shift / LB |
| Disparar | Auto | Auto o botón |
| Bomb | Botón dedicado bottom-right | Space / RB |
| Pause | Top-right | Esc / Start |

- Arbitraje: el botón de bomba tiene prioridad sobre el drag; dead zone para evitar bombas accidentales.
- Haptics: light graze, medium hit, heavy bomb, success extend; toggle en settings.

---

## 7. Criterios de aceptación del slice

| ID | Criterio | Evidencia |
|---|---|---|
| SLICE-01 | Stage 1 completable de inicio a clear en móvil | Vídeo + checklist |
| SLICE-02 | Boss de 3 fases completable no-miss por diseñador | Playtest firmado |
| SLICE-03 | 10 seeds × full Stage 1 reproducen hashes | Test + log |
| SLICE-04 | 512 balas a 60 fps en dispositivos objetivo | Perfil + soak 10 min |
| SLICE-05 | Graze frame-perfect y score v2 | Unit tests |
| SLICE-06 | Deathbomb se percibe útil y morir conserva coste | Playtest + telemetría |
| SLICE-07 | Practice guarda/carga/reproduce ghost | Round-trip test |
| SLICE-08 | Ranking local correcto con continues | Test de persistencia |
| SLICE-09 | Touch jugable con una mano; sin bombas accidentales sistemáticas | Playtest |
| SLICE-10 | Canvas/Skia muestran las mismas posiciones de bala | Diff visual |

---

## 8. Fuera de scope (1.x)

- Stages 2–5 y sus bosses.
- Type-B/Type-C, unlocks, stage select.
- Co-op local/red.
- FM/YM2612 y soundtrack.
- Rankings online y validación de ghosts.
- Editor de patrones, arrange, tate, ship editor.
- Mid-boss variants por stage.
- Más de 30 fases de boss.

---

## 9. Decisiones registradas (2026-12-04)

| Decisión | Valor |
|---|---|
| Scoring | Modelo B provisional |
| Bombas | Sin recompensa por graze; +1 al capturar boss |
| Power | Carriers autorados 36–40; umbrales 8/24/38 (L4 derivado); sin 15 % aleatorio |
| Boss | 45 s/fase; global `fases × 45 s`; Stage 1 135 s; Stage 5 270 s |
| Replay | Graba input resuelto (ADR-012) |
| Deuda CI | BUG-002/003/004 con fecha límite 2026-12-09, antes de M1 |

## 10. Decisiones abiertas

| Decisión | Default | Owner | Plazo |
|---|---|---|---|
| Composición exacta de waves | Level-designer | level-designer | M3 |
| ¿Mid-boss entra o se recorta? | Entra; primer recorte | game-designer | M0 |
| HP exacto del boss | **900–1.200 (decidido provisional)** | game-designer | M0 |
| Presupuesto de fase | **45 s/fase; global = fases × 45 s (Stage 1: 135 s)** | game-designer | M0 |
| ¿Beam en fase 3? | Sí, F6a | technical-director | M0 |
| ¿Ghost overlay o replay completo? | **Replay con overlay; input resuelto (ADR-012)** | technical-director | M0 |

---

*Este documento es la evidencia de M0-11. Sin él, F5/M3 no tiene un criterio falsable de “slice terminado”.*
