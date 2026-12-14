# ST-014 — Informe de medición: inestabilidad de tests de rendimiento

> **Historia:** `production/stories/ST-014-performance-test-instability-investigation.md` (spike, fase 1 — medición)
> **Alcance respetado:** ningún presupuesto temporal, test ni configuración de Jest fue modificado por esta historia (DoD). Toda la evidencia nueva vive en esta carpeta.
> **Fecha de medición:** 2026-12-14 (local, máquina de desarrollo)
> **Entorno:** Intel Core i5-8210Y @1,60 GHz, 4 cores lógicos, Node v24.21.0, pnpm 10.30.3, git `1f624808a` (ver `raw/*.json` campo `env` por corrida).

## Resumen ejecutivo

_PENDIENTE DE DATOS — se completa al cerrar los lotes de medición._

## 1. Síntomas que motivan el spike (PASO B §B.5)

Suite completa `pnpm run test:ci` (serial, `--runInBand`, `NODE_OPTIONS=--max-old-space-size=4096`) en máquina con `loadavg` 24–38 y trabajo concurrente externo:

| Intento | Fallo único | Aislado después |
|---|---|---|
| 1 | `OnboardingSoakStress.test.ts`: postHint `0.081` vs umbral `0.0486` | PASS 7/7 |
| 2 | `packages/core/tests/stress.test.ts`: `52.73 ms/frame` vs presupuesto `<50` (1000 entidades) | PASS a `9.38 ms/frame` |

En ambos intentos los 3219 tests funcionales pasaron. Hipótesis inicial de la historia: contención de CPU del entorno, no regresión de producto.

## 2. Inventario de tests con presupuesto temporal

Clasificación por **robustez del estimador** (cómo se obtiene el número que se compara con el presupuesto), porque es la variable que explica qué suites flakean y cuáles no:

| Suite / test | Presupuesto | Estimador | Clase |
|---|---|---|---|
| `packages/core/tests/stress.test.ts` | `< 50 ms/frame` (1000 entidades, movimiento+colisión, 60 frames) | **Media única** de un solo bloque de 60 frames (`Date.now()`); sin warmup del bloque medido | **A — frágil** |
| `src/components/platformer/__tests__/OnboardingSoakStress.test.ts` | `post < 2×baseline + 0.01` ms, seg e hint | **Ratio de dos medias únicas** de 60 muestras (warmup 10) separadas por el soak de 36 000 ticks | **B — frágil** |
| `packages/core/tests/BroadphaseScaleBenchmark.test.ts` | `< 200 ms` por conteo (100…5000 entidades) | Disparo único por conteo | A — holgura grande |
| `packages/core/src/tests/BoltPerformance.test.ts` | `< 250 ms` (100 ticks, hit+feedback) | Disparo único | A — holgura grande |
| `packages/core/src/tests/stress.test.ts` | `< 25 ms/tick` (1000 entidades, movimiento) | **Mediana de 3 lotes** de 100 ticks, con 20 ticks de warmup JIT explícitos | C — robusto |
| `src/games/platformer/__tests__/PlatformerStompSystem.test.ts` | `< 0.05 ms` (20 enemigos) | **Mejor (mínimo) de 5 lotes** de 200 ticks + warmup 200 | D — robusto |
| `src/games/platformer/__tests__/PlatformerOnboarding.test.ts` (segmento perf) | seg `< 0.05 ms`, hint `< 0.1 ms` | **Mejor de 5 lotes** de 200 + warmup 200 | D — robusto |
| `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts` | `p95 ≤ 16.7 ms/tick` @512 balas, sin tendencia alcista (ratio p95 último/primer cuarto ≤1.3) | **p95 sobre 36 000 ticks** (`process.hrtime.bigint()`) | E — robusto |
| `src/games/asteroids/__tests__/AsteroidsGameplay.test.ts` | spawn de oleada `< 1000 ms` | Disparo único | F — guarda anti-cuelgue, no presupuesto de regresión |
| `src/games/geometrywars/__tests__/WeaponAndBroadphase.test.ts` | — (solo log) | Sin aserción temporal | G — informativo |

Lectura previa a medir: los dos tests que flakean en §B.5 son exactamente los únicos presupuestos de regresión de las clases A/B sin repetición. Las clases C/D/E ya incorporan, en el propio repo, las defensas que sus autores documentan contra jitter de scheduler/GC («a single GC pause or parallel-worker contention spike in one batch cannot flake the threshold on its own», `core/src/tests/stress.test.ts:50-53`; «best batch average … to filter OS/CI scheduling jitter», `PlatformerStompSystem.test.ts:597`).

También se midió una **brecha de observabilidad**: `OnboardingSoakStress` no imprime su métrica; en PASS no hay rastro del ratio baseline→post en la salida de Jest (solo se recupera en FAIL vía Expected/Received). El spike lo compensa con el probe dedicado de la sección 4.3.

## 3. Método

### 3.1 Condiciones (N=10 por condición en las suites sensibles)

| Condición | Qué es | Cómo se induce/registra |
|---|---|---|
| `idle` | Suite aislada, sin carga inducida | Se marca `contaminatedPre` si `load1` previo > 1,5×cores (no ocurrió por causas externas; ver §5.2) |
| `load8` | Aislada con contención conocida | 8 procesos busy-loop con `nice -n 10` (2/core) |
| `load16` | Aislada con contención severa | 16 procesos busy-loop `nice -n 10` (4/core); soak con N=5 (§3.1, desviación 1) |
| probe estimador | Nulo del estimador del soak sin degradación real | `harness/soak-estimator-probe.ts` (200 pares baseline→post inmediatos por variante: idle, load16 constante, toggle `nice 10` y toggle `nice 0`) |
| inventario | Otras suites con presupuesto (clases A/C/D/E) en idle | N=3 por suite |
| `full` | `pnpm run test:ci` completa | N=1 idle y, si el tiempo lo permite, N=1 bajo load16 |

El `loadavg` es un promedio exponencial (τ≈60 s para load1): retrasa ~1 min en reflejar los spinners. Por eso la dosis operativa se reporta como **spinners/core inducidos** junto con la serie de load1 muestreada cada 500 ms durante cada corrida (`loadDuring.samples` en el JSON crudo), y la correlación (§4.2) usa el load1 medio *durante* la corrida.

Piloto descartado (no computa en las estadísticas): 32 spinners sobre `stress` → **FAIL a 113,50 ms/frame** (wall Jest 55 s), que ya indicaba que la contención extrema reproduce el modo de fallo sin tocar código. Las 10 primeras corridas idle del harness se descartaron por un bug de ruta del propio harness (`cwd` = `production/`), detectado en el log y corregido antes de recopilar datos válidos.

**Desviaciones y incidentes de método (registrados, no ocultos):**

1. **Soak bajo load16 con N=5 en vez de N=10.** El primer intento de lote (ver punto 2) tardó 284 s en una sola corrida bajo carga combinada; N=10 habría llevado el lote a ~30-45 min. El mecanismo del soak quedó además demostrado con el probe de 200 pares (§4.3), mucho más barato. Se aplica la cláusula acordada de ajuste de N cuando el piloto muestra coste excesivo.
2. **Contaminación por Jest externo y lote abortado.** A las 22:27 otra sesión en la misma máquina lanzó `test:games:ci` concurrente. El lote soak/load16 iniciado a las 22:28 quedó contaminado (su run01, conservado en `raw/aborted/` y **excluido** de las estadísticas, PASSó en 284 s con load1 medio 128). El lote se abortó a mano, se esperó a que la suite externa terminara y se relanzó limpio. El harness ahora registra `externalJestPidsAtStart` en cada corrida. Este incidente replica, en pequeño, el escenario exacto de §B.5: trabajo concurrente de otra sesión/agente.
3. **Probe toggle con dos prioridades de spinner.** Con spinners `nice -n 10`, el proceso de test (prioridad normal) los desplaza y la ventana `post` apenas se degrada. Se añadió `--spinner-nice 0` (igual prioridad que el trabajo concurrente real de §B.5) y la variante `toggle16nice0`.
4. **`loadavg` en este host sobrestima la dosis.** Con 8-16 spinners el load1 muestreado trepa a 50-140 (macOS cuenta hilos runnables, no procesos). La dosis controlada que se reporta es **spinners/core**; la serie de load1 se conserva como evidencia auxiliar, no como variable independiente limpia. Además, tras ~8 min de saturación sostenida es plausible throttling térmico/power en este i5-8210Y de bajo consumo (las últimas corridas de load16 degradan más); el análisis usa el load1 medio durante la corrida y el runIndex como covariables para no atribuirlo todo a los spinners.

### 3.2 Harness y datos crudos

- `harness/run-measurements.mjs` — ejecuta una suite N veces por condición, parsea la métrica exacta del test (log de `stress`: `took Xms (Yms/frame)`; probe de inventario: medianas/p95 según suite; soak: Expected/Received solo en FAIL), captura duraciones por test de Jest, load1/5/15 cada 500 ms y escribe `raw/<suite>-<cond>-runNN.json` + `.log` + `summary.jsonl`. Los spinners se lanzan en grupo propio y se eliminan al acabar el lote (`pgrep -f spin.mjs` vacío verificado).
- `harness/spin.mjs` — busy-loop puro (carga inducida reproducible).
- `harness/soak-estimator-probe.ts` — réplica exacta de `measureAvgMs` (warmup 10, 60 muestras) sobre el mismo juego/semilla (`PlatformerGame`, seed 41873, `levelSet: onboarding`); mide pares baseline→post *sin nada en medio* para estimar la tasa de falso fallo del estimador por sí solo. Descarta 5 pares de warmup.
- `harness/analyze.mjs` — estadísticas (mediana, p25/p95, IQR, CV, tasa de fallo), Spearman métrica-vs-load1 y vs runIndex, Mann-Whitney idle-vs-cargado; salida en `raw/stats.json`.

### 3.3 Reproducibilidad (AC-04)

```
# Condición idle, línea base (desde la raíz del repo):
node production/qa/evidence/ST-014/harness/run-measurements.mjs --suite stress --condition idle --n 10
node production/qa/evidence/ST-014/harness/run-measurements.mjs --suite soak   --condition idle --n 10

# Misma suite bajo contención inducida conocida (reproduce el flake):
node production/qa/evidence/ST-014/harness/run-measurements.mjs --suite stress --condition load16 --n 10

# Nulo del estimador del soak (sin degradación real posible):
node --import tsx production/qa/evidence/ST-014/harness/soak-estimator-probe.ts --pairs 200 --label idle
node --import tsx production/qa/evidence/ST-014/harness/soak-estimator-probe.ts --pairs 200 --label load16 --spinners 16

# Análisis:
node production/qa/evidence/ST-014/harness/analyze.mjs
```

_Precondición de las corridas idle:_ `load averages` 1-min por debajo de ~1,5×cores y sin trabajo concurrente propio (otros agentes/usuario) sobre la máquina; el harness marca y conserva las corridas que violan esto en vez de descartarlas en silencio.

## 4. Resultados

### 4.1 `packages/core/tests/stress.test.ts` — dosis-respuesta a la contención (N=10 por condición)

Métrica: ms/frame de un único bloque de 60 frames con 1000 entidades (presupuesto `<50`). Wall incluye arranque de Jest/ts-jest.

| Condición | Dosis | n | PASS | mediana ms/frame | p95 | máx | Lectura |
|---|---|---|---|---|---|---|---|
| idle | 0 spinners | 10 | 10 | 7,80 | 11,78 | 11,78 | pasa con margen ~4-6× |
| load8 | 8×`nice -n 10` (2/core) | 10 | 4 | 57,0 | 75,22 | 82,97 | **60 % FAIL** |
| load16 | 16×`nice -n 10` (4/core) | 10 | 0 | 76,9 | 117,52 | 118,02 | **100 % FAIL** |
| (piloto) load32 | 32×`nice -n 10` (8/core) | 1 | 0 | 113,50 | — | — | FAIL (no computa) |

El bloque medido es denso y sostenido (~0,47 s en idle): la contención se le aplica *multiplicativamente* al tiempo de CPU, así que incluso 2 spinners `nice` por core bastan para cruzar el presupuesto en la mayoría de corridas. La tasa de fallo en idle es 0/10 y la mediana idle está a ~6,4× por debajo del presupuesto: el presupuesto no es ajustado para esta máquina en vacío; es ajustado para *cualquier* máquina compartida. Los valores exactos por corrida están en `raw/stress-*.json`; la tabla estadística del analizador, en `raw/stats.json`.

### 4.2 `OnboardingSoakStress.test.ts` (Jest directo)

| Condición | n | PASS | Wall por corrida | Métrica |
|---|---|---|---|---|
| idle | 10 | 10 | 22,9-24,3 s (mediana ~23,4 s) | no observable en PASS (sin log) |
| load16 (N=5, ver nota) | 5 | 4 | 209-240 s | run03 FAIL: `postHint 1,756 ms` vs umbral `0,094` (baseline implícito 0,042 ms; ratio 42×) |
| load16 (contaminado, abortado) | 1 | 1 | 284,1 s | excluido de estadísticas (`raw/aborted/`) |

Nota de contaminación del lote load16: las corridas 01-02 empezaron sin Jest externo; una suite externa `src/games` arrancó a las 23:07:42 *durante* la corrida 03 (su ventana `post` está al final del soak) y estaba presente al inicio de 04-05 (`externalJestPidsAtStart=[86408]`, ambas PASS pese a ello). Lectura honesta: subconjunto limpio al inicio = 2 PASS / 1 FAIL; lote completo = 4 PASS / 1 FAIL. La conclusión no cambia (el probe de §4.3 demuestra el mecanismo sin ninguna carga externa), pero la tasa load16 del soak se reporta con esta salvedad y no como cifra limpia.

Dos corridas idle quedaron marcadas `contaminatedPre` por load1 previo >6, pero ese load1 era residual de las propias corridas Jest previas del lote (la marca es conservadora); pasaron con walls idénticos a las demás.

### 4.3 Probe del estimador del soak (nulo sin degradación real, 200 pares por variante)

El probe replica `measureAvgMs` (warmup 10, 60 muestras) y mide baseline→post inmediatos sin cambiar nada en medio. `wouldFail` = par que violaría `post ≥ 2×baseline + 0.01` si fuera el test real.

| Variante | wouldFail seg | wouldFail hint | Ratio hint mediana | Ratio hint p95 | Comentario |
|---|---|---|---|---|---|
| idle | 2/200 (1,0 %) | **10/200 (5,0 %)** | 0,998 | 7,26 | frágil incluso sin carga |
| load16 constante (`nice 10`) | 2/200 (1,0 %) | 9/200 (4,5 %) | 1,004 | 5,10 | la carga constante no agrava apenas |
| toggle16 (`nice 10`): baseline parado, post cargado | 0/200 | 6/200 (3,0 %) | 0,998 | 2,83 | sin efecto claro vs idle |
| toggle16nice0 (prioridad igual): baseline parado, post cargado | 1/200 (0,5 %) | 5/200 (2,5 %) | 1,001 | 1,45 | sin efecto claro vs idle |

La mediana del baseline de hint es ~2,0 µs/actualización: **la ventana completa de medición dura ~0,12 ms**. Un único stall de scheduler/GC de 0,25-6 ms dentro de la ventana multiplica la media resultante por 20-2600× (ratios máximos observados por variante: 216× (idle), 1148× (load16), 2878× (toggle), 2614× (toggle nice0)). El umbral efectivo en idle es `2×2µs + 10µs = 14µs`, es decir ratio ≈7: cualquier ventana `post` que contenga un stall de ≥~0,7 ms falla. En idle el p95 del ratio ya es 7,26 → ~5 % de falso fallo por aserción y corrida, **sin que exista degradación alguna en el sistema medido**.

### 4.4 Inventario medido en idle (N=3 por suite)

_PENDIENTE — ver `raw/stats.json` cuando se cierre el lote de inventario._

## 5. Análisis y veredictos por hipótesis

_PENDIENTE DE DATOS._

## 6. Diagnóstico reproducible

_PENDIENTE DE DATOS._

## 7. Recomendación de fase 2 (historia derivada)

_PENDIENTE DE DATOS._

## 8. Verificación de la propia historia

_PENDIENTE DE DATOS (`pnpm run check:agent-guardrails`, `pnpm run ci`, suite completa si aplica)._
