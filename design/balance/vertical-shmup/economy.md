# Vertical Shmup — Economía de recursos (M0-06)

> **Status:** DECIDED (provisional, 2026-12-04) — pendiente de firma formal de game-designer + economy-designer.
> **Owner:** economy-designer
> **Fecha:** 2026-12-04
> **Modelo reproducible:** `design/balance/vertical-shmup/economy-model.mjs`
> **Alcance:** v1.0 (Stage 1 + boss). Los presupuestos de 1.x se re-baselizan con 5 stages.

**Decisiones registradas el 2026-12-04:**

- Scoring: **modelo B provisional**.
- Bombas: **sin recompensa por graze** en v1.0; se mantiene +1 al capturar boss.
- Power: **carriers autorados 36–40 unidades**; se elimina el 15 % aleatorio.
- L4: **38** (antes 48), derivado para que el presupuesto autorado mantenga L4
  alcanzable; pendiente de firma del game-designer.
- Boss: **45 s por fase**; el techo global se corrige a `fases × 45 s` (Stage 5: 270 s).

---

## 1. Recursos iniciales y topes

| Recurso | Inicio | Tope | Fuente |
|---|---:|---:|---|
| Vidas | 3 | 5 | Extends |
| Bombas | 3 | 3 | Boss +1; sin recompensa por graze en v1.0 |
| Power | L1 (0) | L4 (38) | Carriers autorados; sin drop aleatorio |
| Options | 2 desde L1 | 2 | Type-A |
| Continues | 0 | Ilimitados con marca | Monedas/entrada |

**Decisión:** tope de bombas **3**, no 5. El HUD del GDD ya dice máximo 3; el config actual (`BOMB_STOCK_MAX = 5`) se alinea a 3 en M2.

---

## 2. Power: presupuesto y progresión

### 2.1 Reglas

- P pequeño = 1 unidad; P grande = 5 unidades.
- Umbrales acumulados: **L2 = 8, L3 = 24, L4 = 38**.
- **No hay drop aleatorio por kills.** Los carriers se autoran en el stage y
  suman **36–40 unidades** por Stage 1.
  - Composición recomendada: 8–12 carriers que sueltan 7 P grandes (35) + 1–5
    P pequeños (1 cada uno).
  - El level-designer coloca los carriers; el loader valida que el total esté
    entre 36 y 40 y falla si no.
- Al morir: se baja un nivel y se coloca el power en el umbral del nuevo nivel;
  se sueltan **2 P grandes (10 unidades)** solo si se perdió un nivel.
- Suelo L2: si ya está en L2, no baja más y no suelta P.
- P sobrante en L4 se convierte a puntos: 1.000 por unidad pequeña, 5.000 por P
  grande.

### 2.2 Presupuesto resultante

| Perfil | P unidades | Composición | Nivel al boss | Overflow |
|---|---:|---|---:|---:|
| Conservadora | 36 | 7 grandes + 1 pequeño | L3 | 0 |
| Media | 38 | 7 grandes + 3 pequeños | L4 | 0 |
| Experta | 40 | 7 grandes + 5 pequeños | L4 | 2.000 |

**Por qué L4 = 38:** con el presupuesto aprobado de 36–40 unidades, el umbral
anterior de 48 dejaba L4 inalcanzable en una sola stage. Bajar L4 a 38 conserva
la curva acordada: una ruta conservadora (36) se queda en L3, una media (38)
llega a L4 y una experta (40) obtiene 2 unidades de overflow. No se añade
aleatoriedad para “arreglar” la progresión.

### 2.3 Transiciones al morir

| Nivel | Unidades antes | Al morir | +2 P grandes | Resultado |
|---|---:|---:|---:|---:|
| L4 | 38+ | L3 (24) | +10 | 34 (L3) |
| L3 | 24+ | L2 (8) | +10 | 18 (L2) |
| L2 | 8+ | L2 (8) | 0 (sin pérdida de nivel) | 8 (L2) |

La transición L4→L3 deja al jugador a 4 unidades de recuperar L4. Es
deliberadamente suave para v1.0, pero **puede ser demasiado suave**; el playtest
de M4 decide si se sueltan 2 P grandes o solo 1. No se cambia el número sin
evidencia de playtest.

---

## 3. Bombas: sin recompensa por graze

### 3.1 Problema detectado en el baseline

El código actual recompensa 1 bomba cada 40 grazes
(`GRAZE_BOMB_THRESHOLD = 40`) y +1 por boss, con tope 5. Los perfiles de
referencia producían:

| Perfil | Grazes | Bombas por graze | + boss | Ganadas | Final con tope 3 | Desperdicio |
|---|---:|---:|---:|---:|---:|---:|
| Conservadora | 400 | 10 | 1 | 11 | 3 | 9 |
| Media | 1.200 | 30 | 1 | 31 | 3 | 30 |
| Experta | 2.500 | 62 | 1 | 63 | 3 | 63 |

**Conclusión:** con 400–2.500 grazes por stage, la recompensa cada 40 grazes
mantiene las bombas siempre al tope. El deathbomb deja de ser una decisión de
recursos y se convierte en un botón gratuito; contradice el pilar de
supervivencia y la regla “deathbomb consume bomba”.

### 3.2 Decisión para v1.0

**Desactivar la recompensa de bombas por graze en v1.0.** Reglas vigentes:

- Inicio: 3 bombas.
- Boss capturado: +1 bomba (tope 3).
- Deathbomb/miss: −1 bomba.
- Miss: `bombs = max(bombs, 2)`.
- No hay bombas por kills, graze ni pickups en v1.0.

| Perfil | Bombas inicio | Gastadas | Misses | Boss +1 | Final | Desperdicio |
|---|---:|---:|---:|---:|---:|---:|
| Conservadora | 3 | 2 | 2 | 1 | 3 | 0 |
| Media | 3 | 1 | 0 | 1 | 3 | 0 |
| Experta | 3 | 0 | 0 | 1 | 3 | 1 |

Con esta regla, una bomba gastada duele: el jugador no puede reponerla hasta el
boss, y el deathbomb compite con la bomba ofensiva.

### 3.3 Alternativas consideradas

| Alternativa | Veredicto |
|---|---|
| Recompensa cada 40 grazes (actual) | Rechazada: 10–63 bombas/stage, tope 3, deathbomb gratis. |
| Recompensa cada 250 grazes, máx 1/stage | Viable para 1.x; añade contador y telemetría. |
| Sin recompensa por graze (v1.0) | Aprobada: simple, alineada con el GDD, recurso escaso. |
| Bombas como pickups de enemigos | Fuera de scope v1.0; requeriría arte y drop table. |

Si 1.x recupera la recompensa por graze, el umbral debe ser **≥250 grazes** y
con un tope de **1 bomba por stage**, no 40.

---

## 4. Vidas, extends y continues

### 4.1 Extends

- v1.0: 500.000 / 1.200.000 / 2.500.000, luego cada 3.000.000.
- 1.x: 2.000.000 / 6.000.000 / 12.000.000, luego cada 10.000.000
  (re-baselizar con 5 stages).
- Máximo de vidas: 5. Un extend con vidas al máximo se convierte en 100.000
  puntos.

| Perfil | Score | Extends v1.0 | Vidas finales (sin morir) |
|---|---:|---:|---:|
| Conservadora | 475.930 | 0 | 3 |
| Media | 800.000 | 1 | 4 |
| Experta | 1.216.150 | 2 | 5 |

> El overflow de P de la experta (2.000 puntos) no cambia los extends; el total
> con overflow sería 1.218.150. La tabla de scoring no lo incluye para mantener
> separadas las reglas de score y la economía de power.

### 4.2 Continues

- Continue: reinicia score a 0, multiplicador a 1.0, vidas a 3, bombas a 3,
  power a L2; reinicia el stage desde el inicio.
- El run se marca `CONTINUE` y **no entra** en el top 10 principal; se guarda en
  una tabla separada.
- Practice no publica al ranking principal.

### 4.3 Practice

| Modo | Vidas | Bombas | Ranking | Uso |
|---|---|---|---|---|
| Practice — Arcade rules | 3 | 3 | No | Rutas y deathbomb real |
| Practice — Training | Infinitas | Infinitas | No | Aprender patrones |

La distinción es importante: con vidas infinitas no se puede validar la
sensación de deathbomb, porque morir no tiene coste.

---

## 5. Deathbomb

- Ventana: **12 ticks** desde el impacto letal (configurable para playtest).
- No hay hit-stop en el impacto letal; el freeze empieza al activar la bomba.
- Si hay bomba: consume 1, cancela la muerte, concede 3 s de i-frames, conserva
  no-miss y multiplicador.
- Si no hay bomba o se agota la ventana: miss normal.
- El log de inputs conserva el formato por tick; la ventana se mide en ticks, no
  en milisegundos.

---

## 6. Decisiones y preguntas abiertas

| Pregunta | Decisión 2026-12-04 | Owner | Estado |
|---|---|---|---|
| ¿Modelo de scoring? | **B provisional** | game-designer + economy | Decidido provisional |
| ¿Recompensa de bombas por graze? | **No en v1.0** | game-designer | Decidido |
| ¿Tope de bombas 3? | **Sí** | game-designer | Decidido |
| ¿Power 15 % + 4 carriers? | **No; carriers autorados 36–40, L4=38 derivado** | game-designer | Decidido provisional; L4 pendiente de firma |
| ¿Soltar 2 P grandes al morir? | **Sí provisional**; revisar en playtest M4 | game-designer | Pendiente de playtest |
| ¿Extends v1.0 500k/1.2M/2.5M? | **Sí** | economy-designer | Decidido provisional |
| ¿Continue resetea score y excluye del top 10? | **Sí** | game-designer | Decidido provisional |
| ¿Practice Training con bombas infinitas? | **Sí** | game-designer | Decidido provisional |

---

*Este documento es la evidencia de M0-06. Cualquier cambio de umbrales debe
re-ejecutar `economy-model.mjs` y actualizar las tablas.*
