# Análisis Detallado — Cuatro Errores Bloqueantes (Launch Checklist ArcadeKernel)

> ⚠️ **SUPERSEDED** — Este análisis de 2026-12-10 refleja el estado previo al cierre de M0. Los cuatro bugs fueron declarados **CLOSED (2026-12-09)** en sus ficheros individuales. Actualización 2026-12-15: BUG-002/003/004 confirmados cerrados y archivados en `production/qa/bugs/closed/`; **BUG-001 formalmente reabierto** (su test de regresión del juego real falla en HEAD) y devuelto a `production/qa/bugs/BUG-001-determinism-divergence.md` con estado OPEN. La re-verificación de Fase 0 confirmó `docs:check` ✅ PASS y `check:ratchet` ✅ PASS. Ver `production/qa/bug-triage-2026-12-15.md`. Este documento se conserva solo como registro histórico; no debe usarse para decidir el estado actual de los bugs.

**Fecha:** 2026-12-10  
**Producto:** ArcadeKernel (repo ArcadeGames) v1.0.0  
**Contexto:** M0 Gate en estado **CONCERNS**; `pnpm run ci` y `pnpm run test:ci` en rojo en HEAD. Fecha límite para M1: 2026-12-09 (ya vencida).

---

## 1. Matriz Resumen

| ID | Severidad | Prioridad | Estado | Bloquea | Asignado | Fecha límite |
|----|-----------|-----------|--------|---------|----------|--------------|
| **BUG-001** | CRITICAL | P0 (bloquea multiplayer) | CLOSED (2026-12-09) | Lanzamiento completo (netcode) | network-programmer | — |
| **BUG-002** | HIGH | P1 (bloquea M0 CI) | CLOSED (2026-12-09) | `pnpm run ci`, `pnpm run check:ratchet` | engine-programmer | 2026-12-08 (vencida) |
| **BUG-003** | HIGH | P1 (bloquea M0 CI evidence) | CLOSED (2026-12-09) | `pnpm run test:ci` | engine-programmer + devops | 2026-12-09 (vencida) |
| **BUG-004** | MEDIUM | P1 (bloquea `pnpm run ci`) | CLOSED (2026-12-09) | `pnpm run docs:check`, `pnpm run ci` | devops-engineer | 2026-12-08 (vencida) |

> Nota de inconsistencia resuelta: el gate M0 (2026-12-06) declaró BUG-002 y BUG-004 cerrados; los archivos individuales fueron actualizados a **CLOSED (2026-12-09)** y archivados en `production/qa/bugs/closed/` el 2026-12-15.

---

## 2. BUG-001 — Divergencia de Determinismo en Re-simulación de Rollback

### Descripción
Este es el error más grave del conjunto. Afecta al núcleo del netcode de rollback del juego **Asteroids** (modo 2 jugadores).

**Fallo observado:**
1. Jugador 1 dispara proyectil en el tick 100.
2. Servidor recibe la entrada en el tick 102 (latencia de 2 ticks).
3. Cliente rebobina al tick 100 y re-simula con la entrada del servidor.
4. **Divergencia:** posición del proyectil difiere en 0.5 unidades en el tick 105.
5. Hash de snapshot (FNV-1a) no coincide → resync completo disparado cada 2-3 actualizaciones del servidor.

### Impacto
- Multiplayer prácticamente injugable: resincronizaciones constantes, saltos de posición visibles, desincronización recurrente.
- Bloquea cualquier lanzamiento que incluya modo multijugador, que es una columna del producto (5 salas Colyseus: Asteroids, Pong, Space Invaders, Geometry Wars, Flappy Bird).
- Severidad CRITICAL / Prioridad P0.

### Estado
- Status: CLOSED (2026-12-09)
- Reportado: 2026-12-03
- Sprint: sprint-001-foundation (bloqueado)
- Asignado: network-programmer
- Root Cause: TBD (no determinado)

### Hipótesis de causa raíz (pendiente de verificar)
| # | Hipótesis | Componente a inspeccionar |
|---|-----------|---------------------------|
| 1 | Uso de `world.gameplayRandom` en spawn de proyectiles (o uso de `Math.random()` / consumo inconsistente de RNG entre cliente y servidor) | `packages/core/src/ecs/World.ts`, sistemas de spawn |
| 2 | Fidelidad de serialización round-trip de `InputFrame` / `CompactInputFrame` (bit-packing, compresión binaria) | `packages/core/src/input/InputFrame.ts`, `packages/network/src/InputSerializer.ts` |
| 3 | Operaciones de punto flotante no deterministas en `MovementSystem` (orden de operaciones, trigonometría, redondeo) | `packages/core/src/systems/MovementSystem.ts` |
| 4 | Acumulador de `GameLoop` que filtra estado entre rewind y replay (estado residual no limpiado al rebobinar) | `packages/core/src/loop/GameLoop.ts` |

### Plan de fix (borrador)
1. Reproducir en entorno aislado con semilla fija y secuencia de entradas conocida.
2. Auditar `packages/network/src/` (`InputRingBuffer`, `PredictionBuffer`, `RemoteInputPredictor`) y `packages/core/src/loop/GameLoop.ts`.
3. Verificar que todo factor de juego determinista use `world.gameplayRandom` y nunca `Math.random()`.
4. Añadir test de regresión en `packages/network/__tests__/determinism-rollback.test.ts`.
5. Validar identidad bit-for-bit entre simulación inicial y re-simulación tras rollback.

### Relaciones
- Relacionado con ADR-001 (ECS & Determinismo) y ADR-003 (Rollback Netcode).
- ST-004: Snapshot System + FNV-1a Hash.
- Depende de que el entorno headless (`/server`) no importe código de presentación (bug histórico de parse de `.png` en server — documentación en OPERATING_CONTRACT.md).

---

## 3. BUG-002 — Regresión del Typecast Ratchet

### Descripción
El repositorio aplica un "ratchet" de deuda técnica: los type casts (`as any`, `as unknown`, `as never`) no pueden aumentar respecto a una línea base comprometida. `pnpm run check:ratchet` falla en commit `2177ef2` con dos categorías sobre la línea base.

### Datos exactos del fallo
```
❌ TYPECAST REGRESSION: 2 file(s) exceeded an individual category baseline:

  - packages/core/src/renderer/shared/SpriteUtils.ts: as any=1 (baseline 0, +1);
    as unknown=0 (baseline 0, +0); as never=0 (baseline 0, +0)
  - scripts/asteroids-harness/__tests__/bots.test.ts: as any=0 (baseline 0, +0);
    as unknown=1 (baseline 0, +1); as never=0 (baseline 0, +0)
```

### Impacto
- Bloquea `pnpm run ci` (se detiene en los guardrails antes de llegar a docs/typecheck/bench).
- Bloquea la evidencia del gate M0 ("CI verde").
- Bloquea AC-10 (cadena de evidencia de aceptación).
- M1 bloqueado hasta fix o waiver del technical-director.

### Estado
- Status: CLOSED (2026-12-09) (per bug file). M0 afirma cerrado 2026-12-06, pero el archivo del bug sigue OPEN.
- Reportado: 2026-12-04
- Asignado: engine-programmer
- Área: `@arcadekernel/core` renderer + test harness
- Fecha límite: 2026-12-08 (vencida)

### Evidencia
- `git diff --stat HEAD -- <archivos afectados>` → vacío (pre-existente en HEAD, sin cambios locales).
- `git log -1 --oneline -- <archivos>` → `b61330c65 Phase 2: Runner, metrics, CLI`.
- Línea base: commit `2177ef25ff3735896276a235daf676fcc22cd582`.

### Plan de fix
1. Reproducir en working tree limpio (descartar cambios ajenos de outrun/space-invaders).
2. Reemplazar `as any` en `SpriteUtils.ts` con tipo guard o unión adecuada.
3. Reemplazar `as unknown` en `bots.test.ts` con fixture/mock tipado.
4. Si un cast es realmente unavoidable, añadir helper tipado estrecho o excepción documentada (no `as any` oculto).
5. Añadir/mantener guardia de regresión para evitar que el ratchet vuelva a subir.
6. Ejecutar `pnpm run check:ratchet`, `pnpm run test:ci`, `pnpm run check:agent-guardrails`.
7. Vincular commit de fix en el bug.

### Restricción del operating contract
No saltar `check:ratchet` ni actualizar línea base sin evidencia; eso viola el contrato de operación del repositorio (AGENTS.md / OPERATING_CONTRACT.md).

---

## 4. BUG-003 — Fallas de Línea Base en `test:ci`

### Descripción
`pnpm run test:ci` en commit `2177ef2` reporta fallas pre-existentes. Hay una ligera discrepancia de conteo entre fuentes (M0 menciona 3 suites / 3 tests; el bug menciona 2 suites / 3 tests / 511 suites aprobadas / 2,824 tests aprobados), pero el punto clave es idéntico: fallas en HEAD no relacionadas con el trabajo actual de Vertical Shmup.

> Nota: la suite de shmup en sí está verde: 18 suites / 99 tests pasan con `pnpm exec jest src/games/vertical-shmup --runInBand`.

### Estado
- Status: CLOSED (2026-12-09)
- Reportado: 2026-12-04
- Asignado: engine-programmer + devops-engineer
- Área: `@arcadekernel/renderer-canvas` + shared UI test config
- Fecha límite: 2026-12-09 (fix o waiver del TD antes de 2026-12-10)

### Fallo 1 — CanvasRendererDrawerContract
Archivo: `packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts`

| Test | Esperado | Real |
|------|----------|------|
| rejects a shape drawer without `draw()` and falls back | `ctx.arc(0, 0, 5, 0, 2π)` | `ctx.arc(0, 0, 6, 0, 2π)` |
| does not crash when an invalid drawer is already present | radius 5 | radius 6 |
| rejects effect drawers without `draw()` and skips them | `errorSpy` 4 calls | 6 calls |

**Hipótesis:** el radio del drawer de fallback o el conteo de errores cambió sin actualizar el test de contrato. Hay que determinar si el test o la implementación es la fuente de la verdad (AGENTS.md: verificar API canónica antes de cambiar consumidores).

**Evidencia:** `git diff --stat HEAD -- <test.ts> <CanvasRenderer.ts>` → vacío.

### Fallo 2 — CampaignScreen no puede parsear dependencia RN
Archivo: `src/games/shared/__tests__/CampaignScreen.test.ts`

```
SyntaxError: Cannot use import statement outside a module
node_modules/.../react-native/Libraries/Utilities/codegenNativeComponent.js:13
import type {HostComponent} from '../../src/private/types/HostComponent';
```

Pila: `react-native-safe-area-context` vía `GameLayoutShell` → `CanvasRenderer` → `CampaignScreen`.

**Hipótesis:** configuración de Jest `transformIgnorePatterns` no incluye `react-native-safe-area-context` / RN codegen, o el test importa componente que trae UI nativa a entorno Node. Es problema de infraestructura de pruebas, no de shmup.

**Evidencia:** `git diff --stat HEAD -- <test.ts> <CampaignScreen.tsx>` → vacío.

### Plan de fix

**Canvas:**
1. Leer path de fallback de `CanvasRenderer` y contrato canónico de shape drawer.
2. Decidir si radio correcto es 5 o 6; actualizar consumidor o test con razón documentada, no ambos a ciegas.
3. Añadir test de regresión para conteo de errores del fallback.

**CampaignScreen:**
1. Inspeccionar `jest.config`/config del proyecto para `transformIgnorePatterns`.
2. Añadir allowlist estrecha para `react-native-safe-area-context` (y RN codegen si requiere); no ampliar a todo `node_modules`.
3. Alternativamente, aislar parte pura de `CampaignScreen` del layout nativo para el test; no añadir mock amplio que oculte integración.
4. Re-ejecutar suite en mismo proyecto.

**Ambos:**
- Ejecutar `pnpm run test:ci` y `pnpm run check:agent-guardrails`.
- Vincular commits de fix.
- No marcar M0 como PASS hasta fix o aceptación explícita como deuda pre-existente aislada por technical-director.

---

## 5. BUG-004 — Líneas Base de Ratchet de Deuda Técnica Pasadas en `docs:check`

### Descripción
`pnpm run docs:check` compara la tabla de política de deuda técnica en `docs/TECHNICAL_DEBT_RATCHETS.md` contra archivos de medición comprometidos (`typecast-baseline.json`, `duplication-baseline.json`). Han derivado: la política ya no coincide con las mediciones.

### Errores observados (9)
1. Technical-debt policy is stale: current `as any` baseline.
2. Technical-debt policy is stale: current `as unknown` baseline.
3. Technical-debt policy is stale: current `as never` baseline.
4. Technical-debt policy is stale: current `any/unknown` baseline.
5. Technical-debt policy is stale: current total type assertion baseline.
6. Technical-debt policy is stale: current `any/unknown` file count.
7. Technical-debt policy is stale: current `never` file count.
8. Technical-debt policy is stale: duplication baseline.
9. Technical-debt policy is stale: duplication line-count baseline.

### Impacto
- Bloquea `pnpm run docs:check`, parte de `pnpm run ci`.
- Incluso si se arregla BUG-002, `docs:check` seguiría rojo por esta deriva.
- Bloquea evidencia del gate M0 y AC-10.
- M1 bloqueado hasta fix o waiver del TD.

### Estado
- Status: CLOSED (2026-12-09) (per bug file). M0 afirma corregido 2026-12-05, pero el archivo del bug sigue OPEN.
- Reportado: 2026-12-04
- Asignado: devops-engineer
- Área: `docs/TECHNICAL_DEBT_RATCHETS.md` vs archivos de medición
- Fecha límite: 2026-12-08 (vencida)

### Evidencia
- `git diff --stat HEAD -- docs/TECHNICAL_DEBT_RATCHETS.md` → vacío (deriva pre-existente en HEAD).
- `scripts/docs-check.mjs` compara tabla de política contra baselines.
- Policy file dice snapshot **2026-11-30**; archivos baseline/medición pueden haber cambiado desde entonces.

### Plan de fix
1. Ejecutar escáneres y capturar totales actuales: `pnpm run check:ratchet`, `pnpm run check:duplication`, `pnpm run check:color-literals`.
2. Actualizar `docs/TECHNICAL_DEBT_RATCHETS.md` a valores medidos **solo si** archivos de medición son correctos y cambio está evidenciado.
3. Si archivos de medición están pasados, arreglar medición/baseline en lugar de "actualizar docs para coincidir con números malos."
4. Re-ejecutar `pnpm run docs:check` y `pnpm run ci`.
5. Añadir test/guardia si deriva de política puede repetirse silenciosamente.

### Restricción del operating contract
No saltar `docs:check` ni editar política sin before/after medido. Es gate de consistencia de documentación, no check cosmético.

---

## 6. Interdependencias y Cadena de Bloqueo

```
BUG-001 (CRITICAL/P0) ──► Multiplayer injugable ──► Lanzamiento bloqueado
BUG-002 (HIGH/P1) ──────► pnpm run ci en rojo ─────► M0 CI gate no pasa
BUG-003 (HIGH/P1) ──────► test:ci en rojo ─────────► M0 CI evidence no pasa
BUG-004 (MEDIUM/P1) ────► docs:check en rojo ──────► pnpm run ci en rojo
```

BUG-002, BUG-003 y BUG-004 son independientes pero convergen en `pnpm run ci`. BUG-001 es ortogonal (determinismo de red) pero es el más crítico para el producto.

### Fecha límite
Hoy es **2026-12-10**. Las fechas límite de BUG-002, BUG-003 y BUG-004 ya vencieron (08 y 09 de diciembre). M1 no puede empezar hasta que estos estén resueltos o waived.

### Inconsistencia de estado a resolver
- Gate M0 (2026-12-06) declara BUG-002 cerrado y BUG-004 cerrado; archivos individuales actualizados a CLOSED (2026-12-09) y archivados en `production/qa/bugs/closed/` el 2026-12-15.

---

## 7. Elementos Condicionales y Adicionales

- **M0 Gate:** Estado CONCERNS; firmas pendientes (technical-director, game-designer, qa-lead, creative-director). ADR-011 y ADR-012 pendientes de aprobación formal.
- **Typecheck:** 12 errores residuales en `AsteroidsCanvasVisuals`, `AsteroidsSkiaVisuals`, FlappyBird `EntityFactory`, `SharedVFX`/`SharedVFXInternal` — `SeededRandom` no satisface `RandomService` (trabajo M0-11 en curso en `packages/core/src/random/`). No es scope M0 pero debe estar verde antes del lanzamiento.
- **Duplication:** `check:duplication` reportaba FAIL (1527 vs baseline 1518, +9 pre-existente) per M0 — verificar estado actual.
- **Debug output:** `packages/react-native/src/hooks/useMultiplayer.ts:109` tiene `console.log("Synced tick: ...")` — verificar que esté gated detrás de `__DEV__` para no dejar ruido en producción.

---

## 8. Sign-Offs Requeridos

- [ ] Creative Director — Contenido y calidad de experiencia
- [ ] Technical Director — Salud técnica y estabilidad (también ADR-011/012 y waivers CI)
- [ ] QA Lead — Calidad y cobertura de pruebas
- [ ] Producer — Schedule y readiness general
- [ ] Release Manager — Build y despliegue
- [ ] Network Programmer — Multiplayer determinismo y netcode (owner de BUG-001)

---

## 9. Próximos Pasos Recomendados

### Inmediato
1. **BUG-001:** Iniciar investigación de root cause (network-programmer). Bloqueante más crítico para el lanzamiento.
2. **BUG-003:** Obtener fix o waiver del technical-director firmado. Necesario para `test:ci` verde.
3. **BUG-002 y BUG-004:** Verificar si realmente se cerraron (según M0) o reabrir formalmente. Si persisten, aplicar fix o waiver.

### Medio plazo (pre-lanzamiento)
4. Revisar `console.log` en `useMultiplayer.ts:109` — verificar gating `__DEV__`.
5. Verificar 12 errores residuales de typecheck en `RandomService` / `SeededRandom`.
6. Verificar estado actual de `check:duplication`.
7. Ejecutar `/gate-check` para veredicto formal PASS/CONCERNS/FAIL.
8. Coordinar sign-offs vía `/team-release`.

---

## 10. Archivos de Referencia

- `production/qa/bugs/BUG-001-determinism-divergence.md` (reopened 2026-12-15)
- `production/qa/bugs/closed/BUG-002-typecast-ratchet-ci-failure.md`
- `production/qa/bugs/closed/BUG-003-test-ci-baseline-failures.md`
- `production/qa/bugs/closed/BUG-004-docs-check-stale-ratchet-baselines.md`
- `production/qa/gates/M0.md`
- `production/releases/launch-checklist-2026-12-09.md`
- `AGENTS.md`
- `docs/agents/OPERATING_CONTRACT.md`
