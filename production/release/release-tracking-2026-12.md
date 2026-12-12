# Release tracking — Tiny Aster (3 productos independientes)

**Fecha:** 2026-12-12
**Coordinador:** AGENT 0 (Release Coordinator)
**Base:** `82cdc3206` (fix/3games) · **Roadmap:** `production/roadmaps/release-readiness-executable-2026-12.md`
**Estados permitidos:** PASS / FAIL / NOT VERIFIED / BLOCKED. Ningún porcentaje mezcla implementación con validación pendiente.

## Esta tanda (AGENT 1, 3, 4)

| Commit | Contenido |
|---|---|
| `a9ebb7a02` | AGENT 1 — Fase 0: schema + validador del manifest, GDD-Platformer (DRAFT), ajuste de campos del manifest |
| `1ba902c65` | AGENT 3 — Fase 3: CHANGELOG, PRIVACY/EULA (DRAFT), accesibilidad, release notes por juego |
| (este commit) | AGENT 4 — Fase 4: gate de release por producto + tests negativos + job CI; scripts `release:validate`/`release:gate`; este tracking |

AGENT 2 (assets B002), AGENT 5 (builds), AGENT 6 (playtests/vertical slice) y AGENT 7 (rehearsal) **aún no ejecutados**.

## Estado por fase

| Fase | Estado | Evidencia / detalle |
|---|---|---|
| F0 — Tres productos | **FAIL** | ✅ 3 targets válidos, schema resoluble (`schemas/release-targets.schema.json`), validador ejecutable y verde, GDD existente por juego, identidades `com.ensable.*`/`tinyaster-*` verificadas. ❌ Bloquea: iconos launcher inexistentes (B002, AGENT 2), `assetPolicy.status=UNKNOWN` (B003), GDD-Platformer en DRAFT pendiente de aprobación del PO. |
| F1 — Builds independientes | **NOT VERIFIED** | Sin builds ejecutadas en esta tanda. Web exportable localmente por `EXPO_PUBLIC_GAME_ID`; EAS Android/iOS requiere credenciales/dispositivos. Matriz 3×3 vacía (AGENT 5). |
| F2 — Playtests | **BLOCKED** | Solo existe PT-001 (Asteroids). Las 14 sesiones restantes requieren participantes humanos reales (AGENT 6 debe preparar protocolo/estructura). No se han inventado sesiones. |
| F3 — Documentación | **PASS** (entregables) | ✅ CHANGELOG (historial git real, sin tags → Unreleased), PRIVACY/EULA creados y marcados **DRAFT** (revisión legal humana pendiente, listada como acción), `design/accessibility-requirements.md`, release notes por producto enlazados desde el manifest (rutas verificadas). ⚠️ Decisión de versión por producto (v1.0.0 dry-run 2026-12-09 vs v0.1.0 alpha 2026-12-20) documentada en el CHANGELOG; fuente de verdad **pendiente del PO**. |
| F4 — Gate automático | **PASS** (gate) | ✅ `scripts/release-gate.ts`: 9 checks por target (manifest vía validador, GDD, release notes, identidad, entrypoint, iconos, assetPolicy, sin imports cruzados, i18n). Tests negativos 7/7. Job `release-gate` en CI con artefacto de reporte. ⚠️ `continue-on-error: true` **temporal** por B002/B003 (decisión documentada en el workflow); retirar cuando AGENT 2 entregue iconos y B003 se resuelva. |
| F5 — Rehearsal / Go-No-Go | **BLOCKED** | Requiere F1+F2+F4 verdes por producto, perf/soak/stress/security (AGENT 7) y sign-offs QA/PO humanos. Sin sign-offs fabricados. |
| Preproducción → Producción | **FAIL** | Sin cambios en esta tanda: `docs/architecture/architecture.md` y `control-manifest.md` ausentes, vertical slice = propuesta no jugable (`design/vertical-slice-v1.md`), 1 de 3 sesiones, epics en PLANNING (`production/gate-checks/gate-check-2026-12-11.md`). |

## Estado por producto (salida real del gate, 2026-12-12)

`pnpm run release:gate` → **FAIL (exit 1) honesto** en los tres, únicamente por B002+B003:

| Check | Asteroids | Platformer | Micro Racers |
|---|---|---|---|
| manifest-valid (validador) | PASS | PASS | PASS |
| gdd (existe/no vacío) | PASS | PASS (DRAFT, pendiente PO) | PASS |
| release-notes | PASS | PASS | PASS |
| identity | PASS | PASS | PASS |
| entrypoint | PASS | PASS | PASS |
| icons (B002) | **FAIL** (4 rutas ausentes) | **FAIL** | **FAIL** |
| required-assets (B003) | **FAIL** (`UNKNOWN`) | **FAIL** | **FAIL** |
| direct-start-no-cross-imports | PASS | PASS | PASS |
| i18n (`useTranslation` + locales) | PASS | PASS | PASS |
| **Overall** | **FAIL** | **FAIL** | **FAIL** |

## Bloqueadores resueltos en esta tanda

- Schema del manifest inexistente → creado y resoluble; validador real ejecutable (`pnpm run release:validate`, exit 0).
- GDD-Platformer ausente/incompleto → completo desde el código real (segmentos, constantes, controles), corregidas afirmaciones inventadas del borrador previo. Sigue **DRAFT** (aprobación PO pendiente, §11 del propio GDD).
- Docs de Fase 3 ausentes → creados, verificados contra código/historial y enlazados desde el manifest.
- Sin gate por producto → gate + negativos (7/7) + reporte por target con exit code honesto.
- Contradicción de versiones → investigada y documentada (dry-run v1.0.0 not-ready vs alpha v0.1.0 planning); decisión de fuente de verdad **pendiente del PO** (no reescrito el historial).

## Bloqueadores pendientes

| # | Bloqueador | Owner / desbloqueo |
|---|---|---|
| B002 | `assets/icons/` inexistente (icon/adaptive/splash/favicon ×3) | AGENT 2 |
| B003 | `assetPolicy.status=UNKNOWN` en los 3 targets (nadie debe inventar el estado) | AGENT 2 + PO |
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
| `test:ci` (Jest completo, 24 proyectos) | 550/550 suites, 3121 pass + 6 todo — sin regresiones |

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
