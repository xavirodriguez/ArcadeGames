# C1 baseline — commit base

- Fecha: 2026-12-14
- Commit: `1f624808a` (Merge PR #1281) en `master`, árbol limpio salvo `production/qa/evidence/ST-014/` preexistente sin trackear (no tocado).
- Logs completos en esta carpeta: `check-agent-guardrails.log`, `ci.log`, `test-games-ci.log`.

## Resultados en el commit base (antes de cualquier cambio de C1)

| Comando | Resultado |
|---|---|
| `pnpm run check:agent-guardrails` | ✅ PASS (exit 0) |
| `pnpm run ci` | ✅ PASS (exit 0) — incluye guardrails, docs:check, typecheck:app y bench:asteroids:smoke |
| `pnpm run test:games:ci` | ❌ FAIL (exit 1) — **1 fallo preexistente, ajeno a Asteroids** |

### Fallo preexistente (no atribuible a C1)

- Suite: `src/games/vertical-shmup/__tests__/VerticalShmupPerfSoak.test.ts`
- Test: `ST-103A AC-01 / AC-09R — headless perf soak @512 bullets › holds p95 <= 16.7 ms/tick with no upward trend over 36,000 ticks`
- Esperado `<= 16.7`, recibido `108.820006` ms.
- Resumen: 1 failed, 359 passed, 360 total suites; 1 failed, 2104 passed, 2105 total tests. Tiempo 814.195 s.

> Nota: este baseline es más verde que la deuda histórica BUG-002/BUG-003 registrada el 2026-12-05 (ratchets/duplicación/typecheck ya resueltos o re-sincronizados en ST-012). El único rojo en HEAD es el perf-soak de vertical-shmup en entorno local.

## Resultados tras C1 (rama `feat/asteroids-coop-c1-identity`)

Logs locales (gitignored): `c1-check-agent-guardrails.log`, `c1-ci.log`, `c1-test-games-ci.log`.

| Comando | Resultado |
|---|---|
| Suite Asteroids (`jest --config src/games/asteroids/jest.config.cjs`) | ✅ 38/38 suites, 207/207 tests |
| Suite servidor (`pnpm --filter asteroides-server test`) | ✅ 11/11 suites, 50/50 tests |
| `pnpm run check:agent-guardrails` | ✅ PASS (exit 0) |
| `pnpm run ci` | ✅ PASS (exit 0) |
| `pnpm run test:games:ci` | ❌ FAIL (exit 1) — **el mismo único fallo preexistente** |

- `test:games:ci` tras C1: 1 failed, 360 passed, 361 total suites; 1 failed, 2111 passed, 2112 total tests (937 s). El crecimiento vs baseline (+1 suite, +7 tests) es exactamente `AsteroidsPlayerIdentityC1.test.ts`.
- El fallo sigue siendo `VerticalShmupPerfSoak` p95 (96,65 ms este run vs 108,82 ms en baseline; presupuesto 16,7 ms): mismo modo de fallo, entorno local, sin relación con los cambios de Asteroids C1.
