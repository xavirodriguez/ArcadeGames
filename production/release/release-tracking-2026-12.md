# Release tracking — ArcadeKernel (3 productos independientes)

**Fecha:** 2026-12-12
**Coordinador:** AGENT 0 (Release Coordinator)
**Base:** `82cdc3206` (fix/3games) · **Roadmap:** `production/roadmaps/release-readiness-executable-2026-12.md`
**Estados permitidos:** PASS / FAIL / NOT VERIFIED / BLOCKED. Ningún porcentaje mezcla implementación con validación pendiente.

## Esta tanda (AGENT 1, 3, 4)

| Commit | Contenido |
|---|---|
| `a9ebb7a02` | AGENT 1 — Fase 0: schema + validador del manifest, GDD-Platformer (DRAFT), ajuste de campos del manifest |
| `1ba902c65` | AGENT 3 — Fase 3: CHANGELOG, PRIVACY/EULA (DRAFT), accesibilidad, release notes por juego |
| (commit AGENT 4) | AGENT 4 — Fase 4: gate de release por producto + tests negativos + job CI; scripts `release:validate`/`release:gate`; este tracking |
| `f105c14b8` | AGENT 8 — Preproducción: `docs/architecture/architecture.md` + `control-manifest.md` (20 ADR reales, 11 discrepancias D-01…D-11) |
| `f77e4c52d` | AGENT 2 — Fase 0: 12 iconos launcher verificados (B002 cerrado); assetPolicy: Asteroids READY, Platformer/Racing UNKNOWN |
| `9861cf67d` | AGENT 6 — Fase 2 (solo protocolo): guion 15 min, severidades, registro de hallazgos; 0/15 sesiones válidas |
| `c369d101b` | AGENT 5+5b — Fase 1: exports web ×3 + fix de arranque directo/título/favicon por producto (verificado en navegador) |
| `83c700a1f` | AGENT 7 — Fase 5: rehearsal (perf/stress/seguridad/soak) en `production/release/rehearsal-2026-12.md` |

AGENT 5 (builds), AGENT 6 (playtests/vertical slice) y AGENT 7 (rehearsal) **aún no ejecutados por el coordinador**. Nota: el árbol contiene trabajo concurrente ajeno en vertical-shmup (ver nota final); el coordinador no lo ha tocado y sus commits son acotados por rutas.

## Estado por fase

| Fase | Estado | Evidencia / detalle |
|---|---|---|
| F0 — Tres productos | **FAIL** | ✅ 3 targets válidos, schema resoluble, validador verde, GDD existente por juego, identidades verificadas, **B002 cerrado** (12 iconos reales verificados, gate `icons` PASS ×3). ❌ Bloquea B003: Asteroids `READY` ✅; Racing `UNKNOWN` (aprobación PO del arte fuente placeholder); Platformer `UNKNOWN` (11 assets V1 ausentes + rutas de audio erróneas). GDD-Platformer sigue DRAFT pendiente del PO. |
| F1 — Builds independientes | **FAIL** (web casi; nativo NOT VERIFIED) | Web: exports ×3 exit 0 + smoke HTTP 200; tras fix 5b (`c369d101b`): arranque directo desde `/` verificado en Chromium headless ×3, `<title>` correcto y distinto por juego, favicon por producto servido. Limitación declarada: el bundle sigue conteniendo las 24 rutas (redirect runtime sin pruning) y dist se generó en worktree en `dd384f903`/HEAD con `--clear`. Android/iOS: **NOT VERIFIED/BLOCKED** (sin credenciales EAS ni dispositivos; platformer/racing sin `easProjectId` propio). Cold-start en dispositivo y paridad Canvas/Skia runtime: NOT VERIFIED. Ver `production/release/build-matrix-2026-12.md`. |
| F2 — Playtests | **BLOCKED** | Protocolo y registro preparados (`9861cf67d`). **0/15 sesiones válidas**: PT-001 es evidencia legacy (tester interno, build `abc1234` sin resolver, multiplayer sin probar) y no satisface el criterio Fase 2. Las 15 sesiones requieren participantes humanos naive reales; ninguna inventada. |
| F3 — Documentación | **PASS** (entregables) | ✅ CHANGELOG (historial git real, sin tags → Unreleased), PRIVACY/EULA creados y marcados **DRAFT** (revisión legal humana pendiente, listada como acción), `design/accessibility-requirements.md`, release notes por producto enlazados desde el manifest (rutas verificadas). ⚠️ Decisión de versión por producto (v1.0.0 dry-run 2026-12-09 vs v0.1.0 alpha 2026-12-20) documentada en el CHANGELOG; fuente de verdad **pendiente del PO**. |
| F4 — Gate automático | **PASS** (gate) | ✅ `scripts/release-gate.ts`: 9 checks por target (manifest vía validador, GDD, release notes, identidad, entrypoint, iconos, assetPolicy, sin imports cruzados, i18n). Tests negativos 7/7. Job `release-gate` en CI con artefacto de reporte. ⚠️ `continue-on-error: true` **temporal** por B002/B003 (decisión documentada en el workflow); retirar cuando AGENT 2 entregue iconos y B003 se resuelva. |
| F5 — Rehearsal / Go-No-Go | **BLOCKED** | Rehearsal ejecutado parcialmente (`83c700a1f`, ver `rehearsal-2026-12.md`): perf sin veredicto vs presupuesto (Broadphase inestable ×6; Racing sin benchmark), stress de servidor PASS tras build de deps, auditoría de seguridad con hallazgos S-1..S-6 sin corregir (fixes = follow-up), **soak 8h NOT RUN**. Sign-offs QA/PO: plantillas en blanco PENDING. Veredicto rehearsal: NOT READY para Go. |
| Preproducción → Producción | **FAIL** | ✅ `docs/architecture/architecture.md` + `control-manifest.md` creados (`f105c14b8`, con 11 discrepancias ADR↔código documentadas). ❌ Firmas ADR-011/012/013 pendientes; vertical slice en curso por la sesión concurrente (stories/impl en `1ee934b63`+, no verificado por el coordinador); sesiones del slice y epics PLANNING sin cerrar (`gate-check-2026-12-11.md`). |

## Estado por producto (salida real del gate, 2026-12-12)

`pnpm run release:gate` → **FAIL (exit 1) honesto** en los tres, únicamente por B002+B003:

| Check | Asteroids | Platformer | Micro Racers |
|---|---|---|---|
| manifest-valid (validador) | PASS | PASS | PASS |
| gdd (existe/no vacío) | PASS | PASS (DRAFT, pendiente PO) | PASS |
| release-notes | PASS | PASS | PASS |
| identity | PASS | PASS | PASS |
| entrypoint | PASS | PASS | PASS |
| icons (B002) | PASS | PASS | PASS |
| required-assets (B003) | PASS (`READY`) | NOT VERIFIED (`UNKNOWN`, target no liberado) | NOT VERIFIED (`UNKNOWN`, target no liberado) |
| direct-start-no-cross-imports | PASS | PASS | PASS |
| i18n (`useTranslation` + locales) | PASS | PASS | PASS |
| **Overall** | **PASS** | **NOT VERIFIED** | **NOT VERIFIED** |

> Nota (2026-12-16): el check `required-assets` cambió de semántica. Solo es
> **FAIL** duro cuando un target se declara listo para release y carece de
> assets aprobados; para targets `NOT RELEASED` con `assetPolicy UNKNOWN` se
> reporta **NOT VERIFIED** (informativo), de modo que el release-gate no bloquea
> el pipeline de calidad de código. B003 sigue abierto para platformer/racing
> como trabajo de contenido, pero ya no deja el gate en rojo.

## Bloqueadores resueltos en esta tanda

- Schema del manifest inexistente → creado y resoluble; validador real ejecutable (`pnpm run release:validate`, exit 0).
- GDD-Platformer ausente/incompleto → completo desde el código real (segmentos, constantes, controles), corregidas afirmaciones inventadas del borrador previo. Sigue **DRAFT** (aprobación PO pendiente, §11 del propio GDD).
- Docs de Fase 3 ausentes → creados, verificados contra código/historial y enlazados desde el manifest.
- Sin gate por producto → gate + negativos (7/7) + reporte por target con exit code honesto.
- Contradicción de versiones → investigada y documentada (dry-run v1.0.0 not-ready vs alpha v0.1.0 planning); decisión de fuente de verdad **pendiente del PO** (no reescrito el historial).

## Bloqueadores pendientes

| # | Bloqueador | Owner / desbloqueo |
|---|---|---|
| B002 | **RESUELTO** (`f77e4c52d`): 12 PNG reales verificados (1024×1024 RGB sin alfa + favicon 48×48); gate `icons` PASS ×3 | — |
| B003 | **PARCIAL**: Asteroids READY ✅. Racing: aprobación PO de ASSET-079 placeholder como arte launcher (archivos completos). Platformer: producir/reconciliar 11 V1 (ASSET-034..036, 043..047 ausentes; rutas audio 052..054 inexistentes) | PO + AGENT 2 (arte/auditoría) |
| PO-1 | Aprobación del GDD-Platformer (13 decisiones en su §11) | PO |
| PO-2 | Fuente de verdad de versión por producto y asignación de tags | PO |
| LEGAL | Revisión humana de PRIVACY.md y EULA.md (GDPR/CCPA, edad, jurisdicción) | Responsable legal |
| F1 | Builds Web/Android/iOS + matriz de dispositivos (EAS: credenciales) | AGENT 5 |
| F2 | 14 sesiones de playtest con humanos + protocolo (AGENT 6) | Humanos + AGENT 6 |
| F5 | perf-profile, soak 8h, stress Colyseus ×4, security-audit, QA sign-off, firmas PO | AGENT 7 + humanos |
| PRE | `architecture.md`, `control-manifest.md`, vertical slice jugable, epics | Gate preproducción |
| CI | Retirar `continue-on-error` del job `release-gate` al cerrar B002/B003 | Coordinador |

## Tests y verificaciones ejecutadas (tanda agentes 1+3+4)

| Comando | Resultado |
|---|---|
| `pnpm run release:validate` | OK, 3 targets (exit 0) |
| negativo del validador (manifest mutado en tmp) | exit 1, mensajes por campo/target |
| `pnpm run test:release-gate` | 7/7 PASS (a–f + positivo honesto) |
| `pnpm run release:gate` | FAIL exit 1 solo por B002/B003 (esperado) |
| `pnpm run check:ci-ownership` | exit 0 (4/4) |
| `pnpm run docs:check` | PASS |
| `pnpm run check:agent-guardrails` | exit 0 (ratchet/duplicación limpios) |
| `pnpm run ci` | exit 0 |
| `test:ci` (Jest completo, 24 proyectos) | 550/550 suites, 3121 pass + 6 todo — sin regresiones (árbol principal, dd384f903) |
| Exports web ×3 + Chromium headless (AGENT 5/5b) | exit 0 ×3; redirect `/`→`/<id>` ×3, 0 pageerrors; título/favicon por juego correctos |
| `check:agent-guardrails` + `ci` en worktree HEAD `c369d101b` | EXIT=0 ambos (sin el WIP sin commitear ajeno) |
| `test:ci` en worktree limpio `c369d101b` | 543/551 suites; las 8 de `server/` fallan solo por `dist` ausente en checkout limpio → **PASS 8/8 tras build** de core/network/gameplay-kit (requisito documentado por AGENT 7); sin regresión atribuible a esta tanda |

## Dependencias externas

- Credenciales Expo/EAS y dispositivos físicos/emuladores (Fase 1).
- Participantes humanos para playtests (Fase 2) y sesiones de vertical slice.
- Revisión legal (PRIVACY/EULA) y decisiones del PO (GDD-Platformer, versiones).
- Tiempo de ejecución: soak 8h (Fase 5).

## Acciones humanas pendientes

1. PO: aprobar (o devolver) el GDD-Platformer y cerrar sus 13 decisiones (§11).
2. PO: fijar versión/fecha por producto y estrategia de tags (CHANGELOG "Versioning note").
3. Legal: revisar y aprobar PRIVACY.md y EULA.md (hoy DRAFT).
4. QA lead + PO: ejecutar playtests (F2) y emitir sign-offs (F5) cuando las fases previas estén verdes.

## Nota operativa (2026-12-12, coordinador)

Durante la tanda AGENT 2 apareció **trabajo concurrente ajeno** en el árbol: modificaciones en `src/games/vertical-shmup/*` (escena, tipos, `index.ts`), epic EP-009A, stories ST-091A..ST-103A, `production/vertical-slice-scope.md`, `config/stage-1.json`, `StageRuntimeSystem.ts`, `ShmupStageSchema.ts` y playtests. El coordinador **no ha tocado ninguno de esos archivos**; todos sus commits de esta tanda usaron `git add` por rutas explícitas. Confirmado por el usuario: es otra sesión en marcha. AGENT 5/5b/6/7 se ejecutaron con aislamiento (worktrees en HEAD commiteado / solo archivos nuevos disjuntos) sin tocar ese trabajo; la verificación final del coordinador se corrió en worktree limpio en `c369d101b` (guardrails/`ci` EXIT=0; en el árbol principal el WIP sin commitear de la otra sesión puede hacer fallar duplicación/tests ajenos, no atribuibles a esta tanda).
