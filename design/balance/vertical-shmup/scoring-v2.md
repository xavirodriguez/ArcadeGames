# Vertical Shmup — Scoring v2 (M0-05)

> **Status:** DECIDED (provisional, 2026-12-04) — modelo B; pendiente de firma formal de game-designer + economy-designer.
> **Owner:** economy-designer
> **Fecha:** 2026-12-04
> **Modelo reproducible:** `design/balance/vertical-shmup/score-model.mjs`
> **Alcance:** v1.0 (Stage 1 + boss). Los umbrales de 1.x se re-baselizan al añadir stages 2–5.

---

## 1. Decisiones que cierra esta hoja

| Pregunta | Decisión (provisional 2026-12-04) |
|---|---|
| ¿Qué recibe multiplicador? | Kills de enemigos y graze. **No** lo reciben mid-boss, bonus de fase, no-miss, no-bomb, tiempo, stage clear ni P en L4. |
| ¿El multiplicador se reinicia al morir? | Sí: un **miss** resetea streak a 0 y multiplicador a 1.0. Un **deathbomb** no es miss: conserva streak y multiplicador. Un **continue** resetea score y multiplicador. |
| ¿Peso del graze frente a bonus fijos? | Objetivo: graze **10–40 %** del score según skill; kills 3–7 %; boss+clear 50–85 %. El modelo B lo cumple; el A lo deja en 3–17 %. |
| ¿Extends y límite de vidas? | v1.0: 500k / 1.2M / 2.5M, luego cada 3M. Máximo 5 vidas. 1.x: 2M / 6M / 12M, luego cada 10M, re-baselizado con 5 stages. |
| ¿P con power máximo? | P pequeño = 1.000; P grande = 5.000. Sin multiplicador. Cuenta para extends. |
| ¿Timeout paga bonus? | No: timeout no paga fase, tiempo, no-miss, no-bomb ni stage clear. Una fase `survival` completada sí paga fase y no-miss/no-bomb; no paga tiempo. |
| ¿Stage clear? | 250.000 solo si el stage termina `CAPTURED`; 0 si `TIMEOUT`. |
| ¿Boss phase bonus duplicado? | Se elimina la duplicidad GDD 3.4.3 / 3.5.1: **un solo** bonus de 25.000 × número de fase. |

---

## 2. Reglas de score

### 2.1 Valores base

| Acción | Puntos | Multiplicador |
|---|---:|---|
| Drone | 100 | Sí |
| Interceptor | 200 | Sí |
| Turret | 300 | Sí |
| Spinner | 250 | Sí |
| Kamikaze | 500 | Sí |
| Mid-boss | 10.000 | No |
| Boss phase clear | 25.000 × fase | No |
| No-miss por fase | 50.000 | No |
| No-bomb por fase | 25.000 | No |
| Tiempo por fase | 250 × segundo restante (presupuesto 45 s) | No |
| Stage clear `CAPTURED` | 250.000 | No |
| Stage clear `TIMEOUT` | 0 | No |
| Graze normal | 100 | Sí |
| P pequeño en L4 | 1.000 | No |
| P grande en L4 | 5.000 | No |

### 2.2 Multiplicador de graze

| Graze streak | Multiplicador | Basis points |
|---|---:|---:|
| 0–9 | 1.0x | 1000 |
| 10–29 | 1.2x | 1200 |
| 30–59 | 1.5x | 1500 |
| 60–99 | 1.8x | 1800 |
| 100+ | 2.0x | 2000 |

- **Decay:** 120 ticks (2 s) sin graze → streak 0, multiplicador 1.0.
- **Orden del evento:** primero se incrementa el streak, luego se calcula el multiplicador; el graze que cruza un umbral cobra al nuevo tier.
- **Aritmética:** `score = floor(base * bp / 1000)` por evento. Sin floats en la ruta de score.
- **Graze normal:** una vez por proyectil, flag `grazed` reseteado al volver al pool.
- **Beam graze:** una vez cada 6 ticks por beam, máximo 20 créditos por beam y 60 por ventana de 10 s. (Se implementa en M5 si el beam entra en scope.)
- **Anti-farm:** graze durante i-frames de respawn no cuenta; balas limpiadas por bomba no cuentan; una bala lenta sigue contando una sola vez.

### 2.3 Muerte, deathbomb y continue

| Evento | Score | Streak/multiplicador | Vidas | Bombas | Power |
|---|---|---|---|---|---|
| Miss | Se conserva | Reset a 0 / 1.0 | −1 | `max(b, 2)` | −1 nivel, suelo L2 |
| Deathbomb | Se conserva | Se conserva | Sin cambio | −1 | Sin cambio |
| Continue | Reset a 0 | Reset a 0 / 1.0 | 3 | 3 | L2 |
| Game over | Score final | — | 0 | — | — |

- Un run con continue se marca `CONTINUE` y **no entra** en el top 10 principal; se guarda en una tabla separada.
- Practice no publica al ranking principal.

### 2.4 Boss, timeout y survival

- **Fase HP capturada:** paga fase, no-miss, no-bomb y tiempo.
- **Timeout de fase HP:** avanza a la siguiente fase; no paga fase, tiempo, no-miss ni no-bomb. El boss termina como `TIMEOUT` si se agota el presupuesto global.
- **Fase survival completada:** paga fase y no-miss/no-bomb; no paga tiempo (el tiempo es la condición de éxito).
- **Stage clear:** `CAPTURED` paga 250k; `TIMEOUT` paga 0.
- **Presupuesto de fase:** 45 s; presupuesto global del boss: `fases × 45 s`.
  Stage 1 (3 fases) = **135 s**; Stage 5 (6 fases, 1.x) = **270 s**. Si se agota,
  `TIMEOUT`.

### 2.5 Extends y vidas

- v1.0 (slice): 500.000 / 1.200.000 / 2.500.000, luego cada 3.000.000.
- 1.x (5 stages): 2.000.000 / 6.000.000 / 12.000.000, luego cada 10.000.000; se re-baseliza con datos de runs completas.
- Máximo de vidas: 5. Un extend con vidas al máximo se convierte en 100.000 puntos.
- Las vidas iniciales son 3.

---

## 3. Runs de referencia

Perfiles del script `score-model.mjs`:

- **Conservadora:** 100 kills, 400 grazes, multiplicador medio 1.2; boss con 1 miss y 2 bombas.
- **Media:** 220 kills, 1.200 grazes, multiplicador medio 1.5; boss sin miss y 1 bomba.
- **Experta:** 300 kills, 2.500 grazes, multiplicador medio 1.9; boss sin miss y sin bombas.

### 3.1 Comparación de modelos

| Perfil | Modelo | Kills | Graze | Mid-boss | Boss | Stage clear | Total | Graze % |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Conservadora | A — GDD literal | 16.680 | 48.000 | 10.000 | 305.000 | 1.000.000 | 1.379.680 | 3,5 % |
| Conservadora | **B — Graze-forward** | 16.680 | 48.000 | 10.000 | 151.250 | 250.000 | **475.930** | **10,1 %** |
| Conservadora | C — High-score | 16.680 | 144.000 | 10.000 | 305.000 | 1.000.000 | 1.475.680 | 9,8 % |
| Media | A — GDD literal | 48.750 | 180.000 | 10.000 | 945.000 | 1.000.000 | 2.183.750 | 8,2 % |
| Media | **B — Graze-forward** | 48.750 | 180.000 | 10.000 | 311.250 | 250.000 | **800.000** | **22,5 %** |
| Media | C — High-score | 48.750 | 540.000 | 10.000 | 945.000 | 1.000.000 | 2.543.750 | 21,2 % |
| Experta | A — GDD literal | 87.400 | 475.000 | 10.000 | 1.275.000 | 1.000.000 | 2.847.400 | 16,7 % |
| Experta | **B — Graze-forward** | 87.400 | 475.000 | 10.000 | 393.750 | 250.000 | **1.216.150** | **39,1 %** |
| Experta | C — High-score | 87.400 | 1.425.000 | 10.000 | 1.275.000 | 1.000.000 | 3.797.400 | 37,5 % |

### 3.2 Detalle del modelo B (provisional)

| Concepto | Conservadora | Media | Experta |
|---|---:|---:|---:|
| Kills × mult | 16.680 | 48.750 | 87.400 |
| Graze | 48.000 | 180.000 | 475.000 |
| Mid-boss | 10.000 | 10.000 | 10.000 |
| Boss (fases + no-miss + no-bomb + tiempo) | 151.250 | 311.250 | 393.750 |
| Stage clear | 250.000 | 250.000 | 250.000 |
| **Total** | **475.930** | **800.000** | **1.216.150** |
| Extends alcanzados (500k / 1.2M / 2.5M) | 0 | 1 | 2 |

> Este total no incluye el overflow de P. Con la economía aprobada (L4=38,
> carriers 36–40), el overflow es 0 / 0 / 2.000; la experta subiría a 1.218.150
> sin cambiar sus extends. La hoja `economy.md` es la fuente de ese cálculo.

### 3.3 Sensibilidad del graze (modelo B)

| Grazes | x1.2 | x1.5 | x1.9 |
|---:|---:|---:|---:|
| 400 | 48.000 | 60.000 | 76.000 |
| 800 | 96.000 | 120.000 | 152.000 |
| 1.200 | 144.000 | 180.000 | 228.000 |
| 2.000 | 240.000 | 300.000 | 380.000 |
| 2.500 | 300.000 | 375.000 | 475.000 |

---

## 4. Recomendación

**Adoptado provisionalmente el modelo B (graze-forward)** para v1.0
(2026-12-04):

1. Es el único que hace que el graze sea un pilar real (10 % → 39 %) sin depender de inflar el valor base a 300.
2. Mantiene los bonus fijos como recompensa de ejecución, no como el 70–90 % del score.
3. Da una progresión de extends legible en una sola stage: 0 / 1 / 2.
4. Evita la lectura “el boss y el clear son el juego; el graze es decorativo” que produce el modelo A.

**Modelo A** se conserva como referencia de fidelidad literal al GDD, pero no se recomienda: el clear de 1M y los bonus de boss ahogan el graze y comprimen la diferencia entre una run media y una experta (2,18M vs 2,85M).

**Modelo C** es una alternativa si el equipo quiere números altos y mantener los bonus del GDD; exigiría subir el graze base a 300 y re-tunear extends. No se recomienda para el slice porque infla los totales sin mejorar la curva de skill.

---

## 5. Decisiones para firma formal

| Pregunta | Default propuesto | Owner |
|---|---|---|
| ¿Modelo A, B o C? | **B — decidido provisional 2026-12-04** | game-designer + economy-designer |
| ¿Multiplicador también en kills? | Sí | game-designer |
| ¿Deathbomb conserva multiplicador? | Sí | game-designer |
| ¿Continue resetea score? | Sí, y excluye del top 10 | game-designer |
| ¿Extends de slice 500k/1.2M/2.5M? | Sí; 1.x 2M/6M/12M | economy-designer |
| ¿P en L4 1.000/5.000? | Sí | economy-designer |
| ¿Stage clear 250k solo CAPTURED? | Sí | game-designer |
| ¿Presupuesto de fase 45 s / boss global? | **45 s/fase; global = fases × 45 s (Stage 1: 135 s; Stage 5: 270 s) — decidido provisional 2026-12-04** | game-designer |

---

*Este documento es la evidencia de M0-05. Cualquier cambio de números debe re-ejecutar `score-model.mjs` y actualizar la tabla; no se aceptan valores “a ojo”.*
