# Release Rehearsal — ArcadeKernel (Fase 5, AGENT 7)

**Fecha:** 2026-12-13
**Agente:** AGENT 7 (Release QA & Rehearsal, Fase 5)
**Commit probado:** `c369d101b725e6b5930b798f873ab8d289cf8969` (`feat(release): direct per-game web startup with correct title and favicon`, rama `fix/3games`)
**Método:** worktree aislado en HEAD (`/private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/rehearsal-wt`, detached en `c369d101b`), `pnpm install --frozen-lockfile` (exit 0, 1m 42.5s; aviso `Ignored build scripts: sharp@0.34.5`). Sin commit/push/cambio de rama por este agente; sin tocar el WIP concurrente de vertical-shmup del árbol principal. Único fichero escrito en el repo principal: este informe.
**Entorno de medición:** macOS 13.7.8 x86_64, Node `v24.21.0`, pnpm `10.30.3`. Las cifras de rendimiento son de esta máquina y este SHA; no son comparables con dispositivos móviles.

> **Veredicto del rehearsal: BLOCKED / NOT READY para Go.** Hay evidencia ejecutada de perf (parcial y con un benchmark inestable), stress de servidor (suite verde tras build previo) y auditoría estática de seguridad (hallazgos S-1…S-7). Faltan el soak de 8h (**NOT RUN**), presupuestos de frame P99 medidos en dispositivo/navegador, builds Android/iOS (Fase 1), playtests humanos (Fase 2) y los sign-offs QA/PO humanos (plantillas en §7–§8, en blanco). Ninguna aprobación se afirma en este documento.

---

## 1. Resumen de evidencia por fase

| Fase | Estado (fuente) | Evidencia |
|---|---|---|
| F0 — Tres productos | FAIL (`release-tracking-2026-12.md:24`) | Asteroids PASS; Platformer/Racing FAIL por B003 (`assetPolicy=UNKNOWN`). Ver [release-tracking-2026-12.md](./release-tracking-2026-12.md) |
| F1 — Builds independientes | NOT VERIFIED web-subset PASS tras AGENT 5b (`build-matrix-2026-12.md:34-36`) | Web export+título+favicon+HTTP+navegador headless PASS ×3; Android/iOS NOT VERIFIED (sin credenciales EAS). Ver [build-matrix-2026-12.md](./build-matrix-2026-12.md) |
| F2 — Playtests | BLOCKED (`release-tracking-2026-12.md:26`) | Solo PT-001 (Asteroids) en `production/qa/playtests/`; 14 sesiones humanas pendientes (AGENT 6) |
| F3 — Documentación | PASS entregables (`release-tracking-2026-12.md:27`) | CHANGELOG, PRIVACY/EULA **DRAFT**, accesibilidad, release notes por producto |
| F4 — Gate automático | PASS gate, FAIL por producto (`release-tracking-2026-12.md:34-47`) | `pnpm run release:gate` exit 1 honesto solo por B003; job CI `continue-on-error: true` temporal |
| Gate preproducción | FAIL (`release-tracking-2026-12.md:30`) | `production/gate-checks/gate-check-2026-12-11.md` |
| **F5 — Este rehearsal** | **BLOCKED** | Perf §2 + Stress §3 ejecutados; Seguridad §4 (auditoría estática); Soak 8h **NOT RUN** §5; sign-offs humanos pendientes §7–§8 |

---

## 2. PERF — comandos exactos y cifras reales

### 2.1 Presupuestos documentados encontrados (criterio de comparación)

- `docs/framework/technical-preferences.md:33-36`: **60 FPS → 16.67 ms de frame total**; paso fijo `1/60s`; techos de atlas/sprites; memoria por pooling (sin cifra MB).
- `production/release/release-checklist-v0.1.0.md:37` y `production/release/launch-checklist-2026-12-09.md:94`: **frame time P99 ≤ 16.6 ms**.
- Umbrales dentro de los propios benchmarks: `packages/core/tests/BroadphaseScaleBenchmark.test.ts:65` exige `< 200 ms` por escala; `TickBenchmark.test.ts:15-16` solo exige `msPerTick > 0` (sin techo).

**Decisión de comparación:** ninguno de los benchmarks ejecutados mide frame renderizado P99 en dispositivo/navegador; miden sim headless/microbenchmarks. Por tanto el presupuesto de 16.67 ms/P99 queda **NOT VERIFIED** con esta evidencia (las cifras sintéticas se reportan crudas y se comparan solo donde el benchmark define su propio umbral). No existe presupuesto por producto (entidades/tick esperadas en Asteroids/Platformer/Racing) en el repo: sin esa mapping, escalar a 1.000–5.000 entidades sintéticas no es un veredicto de producto.

### 2.2 Qué benchmark aplica a qué producto

| Benchmark | Aplica a | Qué mide (y qué no) |
|---|---|---|
| `pnpm run bench:asteroids:smoke` | Asteroids | Harness headless de bots (Random/Aim/Dodge) + determinismo de métricas; **no** mide FPS ni frame time |
| `inputPathBenchmark.ts` | Core compartido (los 3 productos) | Microbenchmark de conversión/predicción de input; sin umbral propio |
| `TickBenchmark.test.ts` | Core ECS (sintético) | ms/tick por storage (Map vs SparseSet) a 100/1.000/5.000 entidades; no es una escena de producto |
| `BroadphaseScaleBenchmark.test.ts` | Core colisiones (sintético) | Pares candidatos sweep-and-prune a 100…5.000 entidades, umbral propio 200 ms |
| `OnboardingSoakStress.test.ts` (§5) | Platformer (onboarding) | Soak simulado + rollback; **no** cubre Asteroids ni Racing |
| — | **Racing** | **Sin benchmark específico ejecutado → perf de Racing NOT VERIFIED** |

### 2.3 Resultados ejecutados

**(a) `pnpm run bench:asteroids:smoke`** — `node --import tsx --test scripts/asteroids-harness/__tests__/smoke.test.ts` → **PASS 6/6, exit 0**, duración total `29349.4 ms` (wall del harness). Detalle: RandomBot termina dentro del cap en todas las seeds (10207.5 ms), AimBot determinista (1951.1 ms), DodgeBot determinista (1284.1 ms), distancia toroidal OK (0.47 ms), minerales AimBot en runs de 5 s: `0 (0/5 runs)` (observacional, sin assert), ceros estructurales OK (366.0 ms). **Lectura:** evidencia de determinismo/headless de Asteroids, no de rendimiento de frame.

**(b) `pnpm exec tsx packages/core/src/__benchmarks__/inputPathBenchmark.ts`** → **exit 0**:

| Ruta | Operaciones | Tiempo | ops/s | Heap delta neto |
|---|---|---|---|---|
| `canonicalToInputFrame` | 50.000 | 82.49 ms | 606.145 | −41.38 B/op |
| `hasInputAction` | 250.000 | 9.45 ms | 26.453.120 | −0.44 B/op |
| `applyInputFrameToEntity` | 25.000 | 18.39 ms | 1.359.612 | +54.72 B/op |
| `LocalPredictionSystem.update/enqueue` | 10.000 | 27.39 ms | 365.092 | +267.05 B/op |

El propio benchmark advierte: *"heap delta is not an allocation count"*. Sin presupuesto documentado para estas rutas → cifras crudas, **NOT VERIFIED contra presupuesto**.

**(c) `pnpm exec jest --config packages/core/jest.config.cjs --runInBand tests/TickBenchmark.test.ts tests/BroadphaseScaleBenchmark.test.ts`** → **exit 1 (mixto, ver (d))**:

TickBenchmark **PASS** (solo asserta `> 0`):

| Entidades | MapStorage ms/tick | SparseSetStorage ms/tick |
|---|---|---|
| 100 | 2.103 ms (RSS 577.13 MB) | 1.733 ms (RSS 577.26 MB) |
| 1.000 | 50.171 ms (RSS 586.03 MB) | 58.971 ms (RSS 590.20 MB) |
| 5.000 | 947.473 ms (RSS 603.09 MB) | 771.233 ms (RSS 673.58 MB) |

A 100 entidades el tick sintético está bajo 16.67 ms; a 1.000+ lo supera ampliamente. Al no existir mapping producto→escala, esto **no** es un FAIL de producto ni un PASS: es evidencia de que el escalado ECS sintético no cabe en un frame a esas escalas.

**(d) Broadphase — benchmark INESTABLE (hallazgo de rehearsal):**

- Run combinado (arriba): **FAIL** — 100 ent.: 1.95 ms · 1.000: 4.27 ms · 2.000: 7.54 ms · **5.000: 497.20 ms > umbral 200 ms** (4000 pares), exit 1.
- Rerun aislado `pnpm exec jest --config packages/core/jest.config.cjs --runInBand tests/BroadphaseScaleBenchmark.test.ts`: **PASS** — 100: 1.94 ms · 1.000: 33.18 ms · 2.000: 36.35 ms · 5.000: **78.57 ms**, exit 0.

Varianza ×6 en la escala de 5.000 entre runs en la misma máquina (probable contención/GC del run combinado de 61 s). **Veredicto: NOT VERIFIED** — el umbral de 200 ms no es estable bajo carga en este entorno; hace falta repetir en CI/hardware dedicado antes de declarar PASS o FAIL. Recomendación: mediana de N runs y marcas del entorno en el propio test (fuera del alcance AGENT 7: no se ha modificado código).

**(e) Presupuesto 16.67 ms / P99 ≤ 16.6 ms:** ningún comando anterior mide frame renderizado → **NOT VERIFIED**. Para verificarlo harían falta frames reales (web/dispositivo) con percentiles, trabajo de Fase 1/polish, no de este rehearsal headless.

---

## 3. STRESS — Colyseus (suite del servidor)

**Paquete verificado:** `server/package.json` → nombre `asteroides-server`, script `test`: `pnpm exec jest --passWithNoTests`.

**Nota de ejecución (evidencia, no suposición):** el primer intento en el worktree limpio falló 9/10 suites con `Cannot find module '@arcadekernel/core'` porque los `dist/` de workspace no existen en un checkout limpio. Tras `pnpm --filter @arcadekernel/core --filter @arcadekernel/network --filter @arcadekernel/gameplay-kit build` (exit 0), la suite pasó completa — es decir, `pnpm --filter asteroides-server test` **requiere builds previos de core/network/gameplay-kit** en un entorno limpio (CI los provee vía turbo).

**Resultado:** `pnpm --filter asteroides-server test` → **PASS 10/10 suites, 47/47 tests, 59.3 s, exit 0** (antes del build previo: FAIL 9/10 por módulo ausente, no por lógica). Suites: AsteroidsRoom, FlappyBirdRoom, GeometryWarsMultiplayer, GeometryWarsRoom, PongRoom, ReplicationSurfaceAudit, ServerHeadlessBoundary, SpaceInvadersRoom, NetworkMetrics, ReplicationStrategies. Aviso del runner: worker forzado por teardown (open handles) en el run fallido inicial.

**Cobertura de stress existente identificada:**

- `server/src/__tests__/GeometryWarsMultiplayer.test.ts:5,25`: *"simulate stable snapshots and state synchronization under load of **4 players and 150 concurrent enemies**"*. 4 clientes mock (`:27-34`), 150 enemigos inyectados directamente en el ECS (`:46-79`), 10 ticks en bucle con inputs por jugador (`:86-108`), asserts: `players.size == 4`, todos `alive` y dentro de bounds (`:114-119`), `enemies.size >= 150` (`:122`). **Limitaciones honestas:** clientes mock en proceso (sin sockets reales), solo 10 ticks (~0.17 s simulados), enemigos sin sistemas completos de IA/colisión de gameplay. Es un stress de sincronización de estado in-process, **no** un load test de red ni de concurrencia de salas.
- `server/src/__tests__/SpaceInvadersRoom.test.ts:528-529`: verificación multijugador con *"two real concurrent clients"* (2 jugadores).
- `server/src/__tests__/ReplicationSurfaceAudit.test.ts`: auditoría de payloads por estrategia (legacy/interest/binary/delta) para 2 y 8 entidades (`:333-345`).

No se lanzaron servidores externos ni load-testing adicional (fuera de alcance y sin infraestructura en este encargo). **Stress de red (salas × clientes reales, reconexiones, churn) = NOT VERIFIED.**

---

## 4. SEGURIDAD — auditoría estática (solo informe, sin exploits)

Alcance: lectura de código en el worktree (`c369d101b`) + greps. Sin ejecución de exploits, sin valores reales de secretos.

### 4.1 (a) Validación de inputs por sala/mensaje — estado ACTUAL verificado

Comando: `grep -rn 'onMessage\|safeParse' server/src --include='*.ts'` (excl. tests). **La tabla de `docs/audit/FASE5_CIERRE.md:91-102` sigue vigente sin cambios en este HEAD:**

| Room | Mensaje | `safeParse` Zod | Evidencia |
|---|---|---|---|
| BaseRoom | `input` | ✅ `InputFrameSchema` + sanitize + filtro acciones + validación semántica + dedup por tick | `server/src/BaseRoom.ts:147-149,158,168,172-195,212-215` |
| BaseRoom | `sync_tick` | ❌ tipado `SyncTickData` sin schema; `lastAckedVersion`/`sequence` se leen sin validar tipo (`timestamp` sí se valida) | `server/src/BaseRoom.ts:50-55,151-153,226-241` |
| AsteroidsRoom | `start_game` | ❌ handler sin payload `()` | `server/src/AsteroidsRoom.ts:128-131` |
| AsteroidsRoom | `metrics` | ❌ handler solo usa `client` | `server/src/AsteroidsRoom.ts:142-147` |
| GeometryWarsRoom | `start_game` | ❌ handler sin payload `()` | `server/src/GeometryWarsRoom.ts:51-54` |
| SpaceInvadersRoom | `start_game` | ❌ handler sin payload `()` | `server/src/SpaceInvadersRoom.ts:56-58` |
| FlappyBirdRoom | `jump` | ❌ no-op `(_client) => {}` | `server/src/FlappyBirdRoom.ts:24` |
| PongRoom | `move` | ❌ payload `any`, no-op | `server/src/PongRoom.ts:20` |
| BaseRoom + salas | opciones `onCreate` / joins `onJoin` | ✅ `BaseRoomOptionsSchema`/`BaseJoinOptionsSchema` (`name` máx. 32) y `RoomOptionsSchema` por sala | `server/src/BaseRoom.ts:13-20,113,245`; `AsteroidsRoom.ts:58`; `GeometryWarsRoom.ts:20`; `SpaceInvadersRoom.ts:24` |

Matiz de riesgo: los handlers sin schema **ignoran el payload** (no hay superficie de inyección por ahí), pero `start_game` no exige rol de host — cualquier cliente unido puede iniciar la partida (`AsteroidsRoom.ts:128-131` solo comprueba `gameStarted`). `sync_tick` sí consume campos del cliente sin validar tipo antes de guardarlos en mapas de acks (`BaseRoom.ts:230-235`).

### 4.2 (b) Confianza en cliente / imports en `server/`

- **Servidor autoritativo (Asteroids/GeometryWars/SpaceInvaders):** `BaseRoom.tick()` recolecta inputs validados, ejecuta `gameSimulation.runSimulationStep` y sincroniza ECS→Schema (`server/src/BaseRoom.ts:289-324`); las salas instancian el juego headless (`AsteroidsRoom.ts:96-97`, `GeometryWarsRoom.ts:35-36`, `SpaceInvadersRoom.ts:35-36`). El cliente envía inputs, no posiciones: correcto por diseño.
- **Salvedades:** `FlappyBirdRoom`/`PongRoom` no tienen simulación (`setupSimulation` solo `setState`: `FlappyBirdRoom.ts:16-18`, `PongRoom.ts:12-14`) y sus handlers son no-op — no son salas de gameplay reales en este HEAD.
- **Imports prohibidos:** grep de `react|expo|@shopify|react-native|renderer|.png|SpriteRegistry` en `server/src` (excl. tests) → **NONE**. La suite incluye `ServerHeadlessBoundary` en verde (§3). Bien.
- **Sin authN/authZ ni rate-limiting:** `server/src/index.ts` levanta Express + Colyseus sin middleware de autenticación, sin límite de tamaño explícito en `express.json()` y sin configuración CORS visible; la única cota es `maxClients = 4` por sala (`AsteroidsRoom.ts:28`, `GeometryWarsRoom.ts:15`, `SpaceInvadersRoom.ts:15`). Cualquiera que alcance el puerto puede ocupar plazas de sala.

### 4.3 (c) Integridad del guardado local

`src/services/PlayerProfileService.ts`: persiste JSON plano en AsyncStorage (`:201-204` `JSON.stringify(this.profile)`), clave `player:profile` (`:34`). Al cargar valida **forma** con Zod (`:82` `PlayerProfileSchema.parse`), pero el schema admite valores manipulados dentro de la forma: `xp` entero ≥0 sin máximo (`:12`), `stats.*` enteros sin `nonnegative` (`:19-25`), arrays de desbloqueos libres (`:14-17,27-29`). **Sin checksum, HMAC, firma ni cifrado.** En web (AsyncStorage = localStorage) o con acceso al dispositivo, el perfil es editable a mano. Impacto hoy **bajo**: progresión/cosméticos locales; el `leaderboardStore` del servidor es un stub no-op (`server/src/DailyLeaderboardStore.ts:1-3`), así que el perfil no se confía a un backend. Si en el futuro el perfil alimentara leaderboards/logros server-side sin revalidación, la severidad subiría.

### 4.4 (d) Secretos en el repo (grep sin imprimir valores)

Patrones buscados: bloques de clave privada, `AKIA…`, tokens GitHub `gh*_…`, asignaciones `api_key|secret|password|token = "…"`, `Bearer …`, JWT `eyJ….….…`. Resultado (solo rutas+tipo, sin valores):

- **0 hits** de clave privada / AWS / GitHub / Bearer / JWT.
- 13 hits de `generic-secret-assignment`, **todos falsos positivos de narrativa**: condición de historia `secret: "<str>"` (p. ej. `src/games/shared/story/helpers/encounterHelpers.ts:105`, `src/games/asteroids/story/EscapeRouteEncounter.ts:104`, `packages/core/tests/ArcadeNarrativeIntegration.test.ts:93` y equivalentes en otros juegos/tests).
- `.env` está **trackeado** en git (`git ls-files`), pero su único contenido es la clave `EXPO_PUBLIC_COLYSEUS_URL` (prefijo público por diseño de Expo; idéntica clave en `.env.example`). `.gitignore:48` solo ignora `.env*.local`, no `.env` — riesgo futuro si alguien mete un secreto real en `.env`.

### 4.5 (e) Superficie de dependencias

- `pnpm-workspace.yaml:7-15`: `ignoredBuiltDependencies` = `@shopify/react-native-skia`, `@swc/core`, `better-sqlite3`, `esbuild`, `msgpackr-extract`; `onlyBuiltDependencies` = `dtrace-provider`. El install de este rehearsal confirmó el aviso `Ignored build scripts: sharp@0.34.5` (sin efecto en los benchmarks).
- `package.json:12`: `postinstall` raíz ejecuta `setup-skia-web` (binario de skia) + `node scripts/fix-canvaskit-wasm.js` (script local del repo). Sin otros `preinstall/postinstall/prepare` en paquetes del workspace (verificado por script sobre todos los `package.json`).
- `server/package.json` declara `@types/better-sqlite3` pero no hay uso de sqlite en `server/src` (el store de leaderboard es stub, §4.3) — dependencia muerta a revisar.
- **`pnpm audit` NO ejecutado en este rehearsal** (sin red en el encargo) → estado de vulnerabilidades de dependencias **NOT VERIFIED**.

### 4.6 Tabla de hallazgos

| ID | Severidad | Hallazgo | Evidencia (archivo:línea) | Recomendación (owner: otro agente — AGENT 7 no parchea) |
|---|---|---|---|---|
| S-1a | **MEDIA** | `sync_tick` sin schema: `lastAckedVersion`/`sequence` del cliente se guardan sin validar tipo | `server/src/BaseRoom.ts:151-153,230-235` | Schema Zod para `SyncTickData` (enteros ≥0) antes de `recordAck`; test negativo con payloads malformados |
| S-1b | BAJA | `start_game`/`metrics` sin authZ de host; cualquier cliente unido inicia partida o pide métricas | `server/src/AsteroidsRoom.ts:128-147`; `GeometryWarsRoom.ts:51-54`; `SpaceInvadersRoom.ts:56-58` | Rol host o flag de sala; documentar si es aceptado en LAN |
| S-2 | **MEDIA** (exposición pública) / BAJA (LAN) | Sin authN, sin rate-limit, `express.json()` sin límite explícito; única cota `maxClients=4` | `server/src/index.ts:11-24`; `AsteroidsRoom.ts:28` | Auth por token de sala, límite de body, rate-limit por IP/sesión; decidir modelo de despliegue antes de exponer a internet |
| S-3 | BAJA (hoy) | Perfil local en JSON plano sin integridad (checksum/firma); schema admite XP/desbloqueos inflados | `src/services/PlayerProfileService.ts:12,19-25,82,203` | Si el perfil se sube a servidor: validar en servidor y/o HMAC local; topes en schema (`xp`/`level` máximos, stats ≥0) |
| S-4 | INFO/BAJA | `.env` trackeado (solo URL pública hoy); `.gitignore` no cubre `.env` | `.gitignore:48`; claves `.env` = solo `EXPO_PUBLIC_COLYSEUS_URL` | Ignorar `.env*` salvo `.env.example`; rotar si alguna vez hubo secreto (no se afirma que lo hubiera) |
| S-5 | INFO | Superficie de install: build scripts ignorados (sharp, skia, better-sqlite3…), `@types/better-sqlite3` sin uso; `pnpm audit` no ejecutado | `pnpm-workspace.yaml:7-15`; `package.json:12`; `server/package.json` | Ejecutar `pnpm audit` en CI; retirar deps muertas; revisar `onlyBuiltDependencies` |
| S-6 | OBSERVACIÓN | `GeometryWarsRoom.spawnPlayer` elimina **todas** las entidades ECS `Player` previas en cada join | `server/src/GeometryWarsRoom.ts:57-60` | Revisar si es intencional (limpieza de jugador por defecto); afecta a la validez del stress 4P (§3) — owner server |
| — | POSITIVO | `input` validado en profundidad (schema→sanitize→acciones→semántica→dedup); sim autoritativa; sin imports de UI en server | `server/src/BaseRoom.ts:147-215,289-324`; grep §4.2 = NONE; suite §3 verde | Mantener; añadir tests negativos de `sync_tick` (S-1a) |

---

## 5. SOAK 8h — protocolo y estado (**NOT RUN**)

**Estado: NOT RUN / BLOCKED.** No se ejecutó ninguna sesión de 8 horas en este rehearsal y no se afirma lo contrario (el encargo prohíbe sesiones de 8h en esta tarea).

**Harness existente buscado:**

- Sin script ejecutable de soak: no hay `scripts/*soak*`, ni entrada `soak` en `package.json`/`server/package.json`/`packages/*/package.json` (verificado por grep).
- Skill de protocolo presente en el repo: `.opencode/modules/qa/skills/soak-test/SKILL.md` (genera protocolo de observación; duraciones 30m–4h+; **requiere observador humano**, no automatiza la sesión).
- Análogo parcial ejecutado: `src/components/platformer/__tests__/OnboardingSoakStress.test.ts` (Platformer onboarding, simulado). Comando ejecutado `pnpm exec jest --runInBand src/components/platformer/__tests__/OnboardingSoakStress.test.ts` → **FAIL 1/7, exit 1** (113.5 s): el test *"runs 10 minutes of simulated play"* (36.000 ticks, con corte temprano al completar onboarding, `:45-69`) incumple su propio criterio de degradación <2× en `OnboardingHintSystem` (`:77`: post 0.4036 ms vs umbral 0.2711 ms; valores absolutos pequeños frente a 16.67 ms, pero el criterio escrito falla). Los otros 6 tests (rollback 1.000 ticks, transiciones, skip, pausa, gating) pasan. Esto es un soak **simulado de ~10 min de un subsistema**, no el soak de release de 8h.

**Protocolo manual mínimo honesto para el soak de 8h (a ejecutar por QA humano, registrar en `production/qa/soak-test-<fecha>-8h.md`):**

1. Dispositivo/navegador objetivo por producto (web + al menos un móvil real o emulador representativo), build identificada por SHA.
2. Sesión continua de 8h por producto con checkpoints horarios (T+0…T+8h) registrando: FPS/frame P99 (presupuesto 16.67 ms / P99 ≤16.6 ms, §2.1), memoria/RSS, entidades vivas, crashes/hangs, audio, input, HUD.
3. Criterios de fallo: crash o freeze; crecimiento sostenido de memoria entre checkpoints (>50 MB en la sesión como alerta, criterio de la skill soak-test); degradación de frame sostenida fuera de presupuesto; fugas de entidades (conteo creciente sin acotar).
4. Repetir tras fixes de S-1/S-2 si afectan a sesiones largas en servidor (salas Colyseus: soak de sala abierta con churn de joins/leaves y reconexiones).
5. Adjuntar al parte: versión, SHA, dispositivo, registro por checkpoint y enlace al fichero en `production/qa/`; **el soak solo existe si hay ese artefacto firmado por el observador**.

---

## 6. Checklist de rehearsal por producto

Estado = evidencia disponible hoy (este rehearsal + tracking/build-matrix). ☐ pendiente.

| Comprobación | Asteroids | Platformer | Micro Racers |
|---|---|---|---|
| Gate de release (`release:gate`) | ☑ PASS | ☐ FAIL B003 | ☐ FAIL B003 |
| Build web con identidad correcta | ☑ PASS (5b, subconjunto) | ☑ PASS (5b, subconjunto) | ☑ PASS (5b, subconjunto) |
| Builds Android/iOS | ☐ NOT VERIFIED (EAS) | ☐ NOT VERIFIED | ☐ NOT VERIFIED |
| Perf headless ejecutada | ☑ smoke PASS (determinismo) | ☑ soak-sim ejecutado (FAIL 1 criterio, §5) | ☐ sin benchmark |
| Perf frame P99 ≤16.6 ms en dispositivo | ☐ NOT VERIFIED | ☐ NOT VERIFIED | ☐ NOT VERIFIED |
| Stress servidor | ☑ suite verde (AsteroidsRoom) | ☐ sin sala propia en server | ☐ sin sala propia en server |
| Seguridad: inputs validados | ☑ `input`; ☐ `sync_tick` S-1a, `start_game` S-1b | n/a servidor | n/a servidor |
| Soak 8h | ☐ NOT RUN | ☐ NOT RUN (sim 10 min FAIL §5) | ☐ NOT RUN |
| Playtests humanos (F2) | ☐ 1 sesión (PT-001) | ☐ 0 sesiones | ☐ 0 sesiones |
| Sign-off QA (§7) | ☐ PENDING | ☐ PENDING | ☐ PENDING |
| Go/No-Go PO (§8) | ☐ PENDING | ☐ PENDING | ☐ PENDING |

Nota: hoy no hay salas Colyseus para Platformer/Racing en `server/src/index.ts:18-22` (solo asteroids, flappybird, pong, spaceinvaders, geometrywars) — el stress de servidor aplica a Asteroids entre los productos del release.

---

## 7. Plantilla QA Sign-off (PENDING — sin firmar)

> A rellenar por el QA lead humano. Este rehearsal **no** otorga ninguna aprobación.

- **Veredicto:** `PENDING` — ☐ APPROVED ☐ APPROVED WITH CONDITIONS ☐ REJECTED
- **Producto / build (SHA):** __________
- **Evidencia enlazada:** release-tracking-2026-12.md · build-matrix-2026-12.md · este rehearsal (production/release/rehearsal-2026-12.md) · playtests F2 · soak 8h (production/qa/soak-test-*-8h.md)
- **Condiciones / bloqueadores aceptados:** __________
- **Firma QA:** PENDING (en blanco) — Nombre: __________ Fecha: __________

## 8. Plantilla Go/No-Go del PO (PENDING — sin firmar)

> A rellenar por el Product Owner humano tras el sign-off QA.

- **Decisión:** `PENDING` — ☐ GO ☐ NO-GO
- **Alcance aprobado (productos / plataformas):** __________
- **Riesgos aceptados explícitamente (S-1…S-6, soak, P99, F1/F2):** __________
- **Evidencia revisada:** gate F4 · build-matrix F1 · playtests F2 · rehearsal F5 (este documento) · sign-off QA §7
- **Firma PO:** PENDING (en blanco) — Nombre: __________ Fecha: __________

---

## 9. Comandos ejecutados en este rehearsal (resumen verificable)

| Comando (worktree `c369d101b` salvo indicación) | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 (1m 42.5s; aviso ignored build scripts: sharp) |
| `pnpm run bench:asteroids:smoke` | PASS 6/6, exit 0, 29.3 s |
| `pnpm exec tsx packages/core/src/__benchmarks__/inputPathBenchmark.ts` | exit 0 (cifras §2.3b) |
| `pnpm exec jest --config packages/core/jest.config.cjs --runInBand tests/TickBenchmark.test.ts tests/BroadphaseScaleBenchmark.test.ts` | exit 1 (Tick PASS; Broadphase FAIL 497.20 ms > 200 ms a 5.000 ent.) |
| rerun Broadphase aislado (mismo comando, solo ese fichero) | PASS (78.57 ms) → benchmark inestable, NOT VERIFIED |
| `pnpm --filter asteroides-server test` (1er intento, sin dist) | FAIL 9/10 suites: `Cannot find module '@arcadekernel/core'` |
| `pnpm --filter @arcadekernel/core --filter @arcadekernel/network --filter @arcadekernel/gameplay-kit build` | exit 0 |
| `pnpm --filter asteroides-server test` (tras build) | PASS 10/10 suites, 47/47 tests, exit 0 |
| `pnpm exec jest --runInBand src/components/platformer/__tests__/OnboardingSoakStress.test.ts` | FAIL 1/7 (degradación hint >2×, §5), exit 1 |
| Greps de seguridad §4 (Zod/onMessage, imports server, secretos sin valores, scripts de install) | Resultados y líneas en §4 |
| `pnpm run docs:check` (repo principal, tras escribir este .md) | ver §10 |

**No ejecutados (declarado):** soak 8h, `pnpm audit`, builds EAS, playtests humanos, frame P99 en dispositivo. Ninguno se afirma como PASS.

## 10. Verificación documental

- `pnpm run docs:check` en el repo principal tras crear este fichero: **PASS, exit 0** (7/7 tests node + consistency check OK: 16 game modules, 8 workspace packages).

## 11. Bloqueadores para declarar el rehearsal PASS

1. **Soak 8h NOT RUN** en los 3 productos (§5) + fallo del soak-sim de Platformer por revisar.
2. **Presupuesto P99 ≤16.6 ms NOT VERIFIED** (sin medición de frame real) y benchmark Broadphase inestable (§2.3d); Racing sin ningún benchmark.
3. **Sign-offs humanos**: QA (§7) y PO Go/No-Go (§8) en blanco; playtests F2 y builds F1 siguen abiertos según tracking/build-matrix.
4. **Seguridad**: S-1a (`sync_tick` sin schema) y S-2 (sin auth en servidor público) requieren fix/decisión de otro agente antes de exposición pública; S-3/S-4/S-5 como condiciones.
5. **B003** (gate FAIL en Platformer/Racing) y `continue-on-error` del job `release-gate` siguen vigentes según tracking.
