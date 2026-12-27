# GDD-VERTICAL_SHMUP — Propuesta de cambios v1.1 (M0-04)

> **Status:** PROPUESTA CON DECISIONES (2026-12-04) — no aplicada. El GDD aprobado sigue siendo v1.0.0.
> **Owner:** game-designer
> **Reviewers:** technical-director, economy-designer, producer
> **Fecha:** 2026-12-04
> **Objetivo:** reconciliar el GDD con el scope v1.0 (Stage 1 + boss) y eliminar
> contradicciones numéricas antes de implementar.

**Decisiones registradas:** scoring B provisional; bombas sin recompensa por
graze; power autorado 36–40 y L4=38; boss 45 s/fase con techo global
`fases × 45 s`; replay con input resuelto.

---

## 1. Cabecera

| Campo | v1.0 actual | v1.1 propuesto |
|---|---|---|
| Version | 1.0.0 | **1.1.0** |
| Scope | 5 stages, 3 ships, co-op | **v1.0: Stage 1 + boss, Type-A; 1.x: resto** |
| Last Updated | — | 2026-12-04 |

---

## 2. Cambios por sección

### 2.1 §1.1 Core Concept

**Actual:** “Pilot a fighter through 5 stages of bullet hell.”

**Propuesto:** “Pilot Type-A through **Stage 1** in v1.0; stages 2–5 and Types B/C
llegan en 1.x. El vertical slice demuestra el ciclo completo: stage, mid-boss,
boss, scoring, practice y ghost.”

**Razón:** el GDD vende 5 stages; el scope firmado es un slice. Sin este cambio,
EP-009 y el roadmap no son comparables.

### 2.2 §1.4 Session Length

| Actual | Propuesto |
|---|---|
| Single credit 20–25 min (5 × 4–5 min) | **v1.0: 4–5 min por run (Stage 1 + boss). 1.x: 20–25 min.** |

### 2.3 §3.1.1 Ship Types

**Actual:** 3 ships unlockable.

**Propuesto:** v1.0 solo **Type-A** (300 speed, 100 focus, straight+spread, 2
orbiting options, circle clear bomb). Type-B/C se planifican en 1.x con
desbloqueos; no bloquean el slice.

### 2.4 §3.1.2 Power System

**Actual:** levels 1–4, drop from enemies, on death lose 1 level + 2 items.

**Propuesto añadir:**

- Umbrales acumulados: **L2 = 8, L3 = 24, L4 = 38**.
- **Sin drop aleatorio por kills.** Los carriers se autoran y suman **36–40
  unidades** por Stage 1; composición recomendada: 8–12 carriers que sueltan
  7 P grandes (35) + 1–5 P pequeños (1 cada uno). El loader valida el total.
- P pequeño = 1; P grande = 5.
- Al morir: bajar 1 nivel, colocar power en el umbral del nuevo nivel y soltar
  **2 P grandes** solo si se perdió un nivel; suelo **L2**.
- P sobrante en L4: 1.000 por unidad pequeña / 5.000 por P grande.

**Razón:** el presupuesto aprobado de 36–40 unidades no alcanza el umbral
anterior de 48. Bajar L4 a 38 mantiene la curva acordada: conservadora (36) en
L3, media (38) en L4 y experta (40) en L4 con 2 unidades de overflow. No se
añade el 15 % aleatorio porque haría que el power dependiera de kills y no de la
ruta autorada.

### 2.5 §3.1.3 Options

**Actual:** Type-C “4 fixed” pero lista 8 posiciones (N/NE/E/SE/S/SW/W/NW).

**Propuesto:** **Type-C tiene 8 posiciones fijas**, con 4 activas en L2–L3 y 8 en
L4. Type-A v1.0 mantiene **2 orbitando**. Type-B 2 trailing.

**Razón:** resuelve la contradicción 4 vs 8 sin borrar ninguna intención de
diseño; el detalle de Type-C se valida en 1.x.

### 2.6 §3.1.4 Hitbox & Graze

| Actual | Propuesto |
|---|---|
| Hitbox 2px radius | **2px visual; 2,5px de colisión** (el dot visual no es el hitbox real) |
| Graze radius 18px | 18px (sin cambio) |
| Graze +100 × multiplier | 100 × multiplier; **aplica a graze y kills**, no a bonus fijos |
| Multiplier 1.0–2.0 | 1.0 / 1.2 / 1.5 / 1.8 / 2.0 (sin cambio) |

Añadir:

- Reset de streak a 1.0 tras **120 ticks (2 s)** sin graze.
- **Miss** resetea streak y multiplicador; **deathbomb** los conserva.
- Graze durante i-frames de respawn no cuenta; balas limpiadas por bomba no
  cuentan; una bala lenta cuenta una sola vez.
- Beam graze (1.x): 1 crédito cada 6 ticks, máx 20 por beam / 60 por 10 s.

**Razón:** el “2px hitbox” del GDD se lee como colisión y produce una sensación
más dura que la implementada. Separar visual y colisión elimina el bug de
percepción. El resto alinea scoring con `scoring-v2.md`.

### 2.7 §3.2.2 Wave Structure (Per Stage)

**Actual:** 19 waves, 2 mid-bosses, boss.

**Propuesto para v1.0 Stage 1:**

| Sección | Waves | Contenido | Duración |
|---|---|---|---|
| A — Ascenso | 1–4 | Drones, interceptors, turrets | 60–75 s |
| B — Jardines | 5–8 | Spinners, kamikaze, carrier; mid-boss | 60–75 s |
| C — Templo | 9–12 | Mezcla, carrier, warning, boss | 75–90 s |

- **1 mid-boss** en Stage 1 (no 2). El segundo mid-boss pasa a 1.x.
- **1 boss** de 3 fases.
- Stage 1: **12–16 formaciones**; 1.x: 50+.

**Razón:** el GDD tiene 2 mid-bosses por stage; el slice no puede pagar dos.
Recortar el segundo es el recorte de menor impacto y mantiene el ritmo
“enseñar → combinar → boss”.

### 2.8 §3.2.3 Spawn Determinism

**Actual:** seeded, minor variance.

**Propuesto:** sin cambio funcional; añadir explícitamente:

- Todo spawn usa `world.gameplayRandom`; `Math.random()` prohibido en gameplay.
- La selección de formación y la variación menor se graban en el replay; no se
  re-rolan al reproducir.
- El rechazo de balas por presupuesto (ADR-011) es determinista y no altera el
  RNG.

### 2.9 §3.3.1 Bullet Types

**Actual:** “Laser” con “Telegraph 60f → instant”.

**Propuesto:** renombrar a **Beam** y separar dos conceptos:

- **Beam hazard:** rayo telegrafiado que daña; se implementa solo si el boss de
  Stage 1 lo usa (F6a, M5).
- **Beam graze:** crédito de graze sobre el beam; **fuera de v1.0** por defecto
  (F6b, 1.x). Si entra, usa el cap de `scoring-v2.md`.

**Razón:** “laser” se confunde con balas rectas y el graze de beam es una
mecánica aparte; el roadmap ya separó F6a/F6b.

### 2.10 §3.3.3 Bullet Limits

**Actual:** 512 max on screen (pooled).

**Propuesto:**

- **512 balas enemigas** activas (contrato AC-01).
- **128 balas de jugador** activas (Type-A L4 + options).
- **640 proyectiles totales**; rechazo determinista por pool (ADR-011).
- Culling off-screen + 64px; spatial hash 64×64.

**Razón:** “512” no distingue enemigas de jugador; el render real puede superar
512 si se suman. El contrato debe ser explícito y testeable.

### 2.11 §3.4.1 Boss Structure

**Actual:** 5 bosses, 3–6 phases.

**Propuesto:** v1.0 solo **Cloud Serpent** (Stage 1, 3 fases). Stages 2–5 pasan a
la tabla 1.x; no se implementan antes del gate M6.

**Timeout 1.x:** cada boss usa 45 s/fase y un techo global de `fases × 45 s`.
El Stage 5 (6 fases) tiene **270 s**; no se aplica un techo fijo de 150 s.

### 2.12 §3.4.2 Phase Design

| Actual | Propuesto v1.0 |
|---|---|
| HP por fase 300–500 (total 1.500–2.000) | **300–400 por fase (total 900–1.200)** |
| Timeout 90 s por fase | **45 s por fase; global = fases × 45 s** |
| Pattern duration 15–30 s | **15–25 s** |
| Transitions 2 s | 2 s (sin cambio) |

**Razón:** con 90 s/fase, un boss de 3 fases puede durar 4,5 min y disparar la
run a 7+ min. 45 s/fase mantiene el reto y el presupuesto de 4–5 min. El techo
global no es fijo: Stage 1 (3 fases) = **135 s**; Stage 5 (6 fases, 1.x) =
**270 s**. Los HP bajan para que el boss sea derrotable en ese tiempo.

### 2.13 §3.4.3 Boss Scoring

**Actual:** phase 50k × phase; no-bomb 100k; no-miss 200k; time (90−t)×1.000.

**Propuesto:**

- Phase bonus: **25.000 × fase**.
- No-bomb: **25.000 por fase**.
- No-miss: **50.000 por fase**.
- Time: **250 × segundo restante** (presupuesto 45 s).
- Solo se paga en fase **CAPTURED**; timeout no paga.
- **Se elimina la duplicidad** con §3.5.1 “Boss phase clear 50.000 × phase”:
  el bonus vive solo aquí.

**Razón:** el modelo A del scoring demuestra que estos bonus + clear de 1M
ahogan el graze (3–17 %). El modelo B los baja para que el graze sea un pilar.
Los números exactos están en `scoring-v2.md`.

### 2.14 §3.5.1 Base Values

**Actual:** tabla con boss phase clear y stage clear 1M.

**Propuesto:**

| Acción | Puntos |
|---|---:|
| Drone / Interceptor / Turret / Spinner / Kamikaze | 100 / 200 / 300 / 250 / 500 |
| Mid-boss | 10.000 |
| Boss phase clear | **eliminado de aquí; ver §3.4.3** |
| Stage clear `CAPTURED` | **250.000** |
| Stage clear `TIMEOUT` | **0** |
| P en L4 | **1.000 pequeño / 5.000 grande** |

**Razón:** el clear de 1M es el 40–70 % de una run de un solo stage; convierte el
score attack en “sobrevive al clear”. 250k mantiene la recompensa sin dominar.
El P en L4 evita que el power sobrante sea basura.

### 2.15 §3.5.2 Graze Multiplier

**Actual:** tabla de multiplicador; “max theoretical ~50M”.

**Propuesto añadir:**

- El multiplicador aplica a **kills y graze**; no a mid-boss, fase, no-miss,
  no-bomb, tiempo, clear ni P en L4.
- **Miss** resetea streak/multiplicador; **deathbomb** los conserva.
- Continue resetea score y multiplicador.
- Aritmética entera: `floor(base × bp / 1000)`.
- “Max theoretical” se recalcula con el modelo B: **~1,2M por stage v1.0**;
  ~6M para 5 stages en 1.x, no 50M. Si se quiere un 50M aspiracional, es una
  decisión de economía aparte, no un número decorativo.

### 2.16 §3.5.3 Extends

| Actual | Propuesto v1.0 | Propuesto 1.x |
|---|---|---|
| 2M / 6M / 12M / cada 10M | **500k / 1.2M / 2.5M / cada 3M** | 2M / 6M / 12M / cada 10M |

Añadir: máximo **5 vidas**; un extend con vidas al máximo = **100.000 puntos**.

**Razón:** con los totales del modelo B, 2M/6M no se alcanzan en un solo stage.
Los umbrales de slice son los que producen 0/1/2 extends en conservadora/media/
experta. Al añadir stages 2–5 se re-baselizan.

### 2.17 §3.6 Multiplayer

**Actual:** co-op local + network en el alcance.

**Propuesto:** **co-op local y red salen de v1.0** y pasan a 1.x. El GDD debe
decir “v1.0 single-player; co-op 1.x”. Se elimina AC-06 de v1.0.

**Razón:** el slice no tiene presupuesto para netcode, revive, cámara compartida
ni soak de 30 min. Mantenerlo en el GDD hace que EP-009 sea imposible de cerrar.

### 2.18 §4.1 Determinism

**Actual:** seed + input log → exact reproduction.

**Propuesto:**

- Determinismo **por plataforma y versión de reglas/contenido**; no se promete
  bit-exactitud cross-platform en v1.0.
- Replay y ghost llevan `formatVersion`, `contentVersion`, `rulesVersion`,
  `stageId`, `shipId` (ADR-012).
- El replay graba el **input resuelto** (teclado + touch + gamepad) después del
  arbitraje de `ShmupInputSystem` y antes de `world.step()`; no graba intención
  cruda ni `Date.now()`.
- Un mismatch de hash se reporta; no se corrige silenciosamente.

### 2.19 §4.2 Rendering

**Actual:** 512 max, batch draw, slowdown >300 no frameskip.

**Propuesto:**

- 512 enemigas + 128 jugador (ADR-011).
- Batch draw por tipo; sin allocations en hot path.
- **No frameskip**: si el frame real se alarga, la simulación mantiene 60 Hz y
  se sacrifica render (LOD), no se salta simulación.
- LOD: balas pequeñas a 1px/2px según densidad; fondo/partículas reducibles.
- Hitbox focus: 2px dot + 18px ring.

### 2.20 §4.3 Collision

**Actual:** hitbox 2px, graze 18px.

**Propuesto:** colisión jugador **2,5px**; graze **18px**; beam como **cápsula**
si entra en v1.0; spatial hash 64×64.

### 2.21 §4.4 Audio

**Actual:** sound kit + FM synth, 5 stage + 5 boss tracks.

**Propuesto v1.0:** solo `@arcadekernel/arcade-sound-kit` con cues (shot, death,
graze chime, bomb, extend, boss warning). **FM/YM2612 y música de 5 stages pasan
a 1.x.** El graze chime mantiene pitch = streak.

### 2.22 §5.1 HUD

**Actual:** lives max 5, bombs max 3.

**Propuesto:** sin cambio; se alinea el config a **bombas máximo 3** (hoy 5) y se
añade el multiplicador de graze con ring.

### 2.23 §5.2 Menus

**Propuesto v1.0:** Title, Practice (Stage 1/boss), Rankings (local top 10),
Settings. **Ship Select y Stage Select pasan a 1.x** (solo hay Type-A/Stage 1).
Game Over: score, stage, graze %, rank, retry, guardar ghost.

### 2.24 §5.3 Touch Controls

**Propuesto:** sin cambio de intención; añadir arbitraje:

- Botón de bomba con prioridad sobre drag; dead zone para evitar bombas
  accidentales.
- Focus con segundo dedo o botón; auto-fire configurable.
- Haptics con toggle; reduced motion respetado.

### 2.25 §6.1 Assets

**Actual:** 3 ships, 6 enemies, 2 mid-bosses, 5 bosses, 7 bullets, 5 BGs.

**Propuesto v1.0:** Type-A (4 frames), 5 enemigos, **1 mid-boss**, **1 boss
(3 fases)**, 7 tipos de bala, **1 BG de Stage 1 (4 capas)**, UI, VFX. El resto
es 1.x.

### 2.26 §6.2 Pattern Data

**Propuesto v1.0:** **12–16 formaciones** de Stage 1 + **3 fases de boss**.
1.x: 50+ formaciones, 30+ fases, 5 bosses.

### 2.27 §7 Acceptance Criteria

| ID | v1.0 | v1.x |
|---|---|---|
| AC-01 | 512 balas enemigas + 128 jugador a 60 fps | Mantener |
| AC-02 | **Stage 1: 10 seeds × run completa** (staged) | 5 stages |
| AC-03 | Graze frame-perfect | Mantener |
| AC-04 | **Stage 1 boss no-miss** | 5 bosses |
| AC-05 | Scoring v2 (modelo B) | Re-baseline |
| AC-06 | **N/A — diferido a 1.x** | Co-op local + red |
| AC-07 | Practice + ghost local | Práctica por stage |
| AC-08 | Canvas/Skia bullet parity | Mantener |
| AC-09R | **No frameskip + LOD** (reemplaza AC-09) | Soak extendido |
| AC-10 | `test:ci` + `check:agent-guardrails` verdes | Mantener |

### 2.28 §8 Traceability Matrix

**Propuesto:** reemplazar referencias `ST-091..ST-103` por **EP-009A**
(v1.0) y **EP-009B** (1.x). Las historias de co-op, Type-B/C, stages 2–5 y FM
salen de EP-009A.

### 2.29 §9 Risks

Añadir:

- **Economía de bombas:** la recompensa por graze cada 40 hace el deathbomb
  gratuito; se desactiva en v1.0 (`economy.md`).
- **Presupuesto de balas:** sin cap activo, los patrones pueden superar 512;
  ADR-011.
- **Replay táctil:** `ReplayRecorder` no captura touch; ADR-012.
- **Boss timeout:** 90 s/fase dispara la duración; 45 s/fase y global
  `fases × 45 s` (Stage 1: 135 s; Stage 5: 270 s).

### 2.30 §10 Future Extensions

Mover a 1.x explícito: stages 2–5, Type-B/C, co-op, FM, rankings online, editor
de patrones, arrange/tate. No son “futuro indefinido”: son 1.x con gates.

---

## 3. Cómo aplicar

1. Revisar esta propuesta en `/design-review` con game-designer,
   technical-director y economy-designer.
2. Si se aprueba, aplicar los cambios al GDD y bumpear a **1.1.0**.
3. Ejecutar `/propagate-design-change` para actualizar EP-009A/B, ADRs y
   escenarios de test.
4. No implementar ninguna sección marcada 1.x antes del gate M6.

---

## 4. Firmas

| Rol | Nombre | Fecha | Estado |
|---|---|---|---|
| game-designer | — | — | PENDIENTE |
| technical-director | — | — | PENDIENTE |
| economy-designer | — | — | PENDIENTE |
| producer | — | — | PENDIENTE |

---

*Sin estas firmas, el GDD sigue en v1.0.0 y M0 no cierra.*
