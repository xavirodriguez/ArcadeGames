# Vertical Shmup v1.0 — Test Plan (M0-12)

> **Status:** DRAFT — pendiente de firma de qa-lead.
> **Owner:** qa-lead
> **Fecha:** 2026-12-04
> **Scope:** Stage 1 + mid-boss + boss, Type-A, single-player, Practice/Ghost,
> ranking local.
> **Fuera de scope:** stages 2–5, Type-B/C, co-op, FM, rankings online.

---

## 1. Estrategia

| Nivel | Qué cubre | Herramienta | Gate |
|---|---|---|---|
| Unit | Fórmulas, graze, scoring, power, bombas, input quantize | Jest | Cada PR |
| Integration | Sistemas + ECS + pools + replay | Jest + world harness | M2/M3 |
| Determinismo | 10 seeds × Stage 1, hash por checkpoint | Jest + `DeterministicReplay` | M2/M5 |
| Perf | 512+128 balas, 60 fps, soak | Perfil nativo + logs | M5 |
| Renderer parity | Canvas vs Skia | Visual diff | M5 |
| Manual | Touch, focus, deathbomb, boss, ghost | Checklist + vídeo | M4/M5 |
| Playtest | Diversión, dificultad, claridad | Sesión firmada | M4/M6 |

**Regla:** ningún AC se cierra solo con un test manual; todo AC funcional tiene
un test automatizado o una captura reproducible.

---

## 2. Matriz por milestone

### M0 — Contracts

- [ ] `pnpm run test:ci` (baseline).
- [ ] `pnpm run check:agent-guardrails`.
- [ ] `pnpm run typecheck:app`.
- [ ] Verificar `RandomService` en el path headless.
- [ ] BUG-002/003/004 corregidos o waiver firmado por technical-director
      **antes del 2026-12-09**; M1 no empieza antes.
- [ ] Gate M0 con evidencia.

### M1 — Stage flow + input

- [ ] `VerticalShmupGame` registra Stage 1 y no el endless spawner.
- [ ] `ShmupInputSystem` resuelve teclado + touch + gamepad.
- [ ] Focus cambia velocidad y muestra hitbox.
- [ ] Bomb no se dispara con drag.

### M2 — Deterministic core

- [ ] `VerticalShmupGraze.test.ts`: 18px, una vez por bala, reset al pool.
- [ ] `VerticalShmupScoringV2.test.ts`: multiplicador, thresholds, reset por
      miss, deathbomb conserva, floor entero.
- [ ] `VerticalShmupPower.test.ts`: 8/24/38, carriers autorados 36–40,
      muerte, overflow; sin drop aleatorio.
- [ ] `VerticalShmupBombEconomy.test.ts`: start 3, max 3, boss +1, sin graze
      rewards, miss floor 2.
- [ ] `VerticalShmupBulletBudget.test.ts`: 512/513, reclaim, hash.
- [ ] `VerticalShmupReplayQuantize.test.ts`: round-trip int8.

### M3 — Stage 1

- [ ] `Stage1Flow.test.ts`: secciones A/B/C, mid-boss, boss warning.
- [ ] `Stage1Seeds.test.ts`: 10 seeds, mismas formaciones y hashes.
- [ ] `Stage1Drops.test.ts`: carriers autorados suman 36–40; L4 alcanzable en
      media (38); sin 15 % aleatorio.
- [ ] `Stage1NoOffscreen.test.ts`: culling y TTL.

### M4 — Boss

- [ ] `BossCloudSerpent.test.ts`: 3 fases, HP, timeout 45 s/fase, global
      135 s (Stage 1), transiciones.
- [ ] `BossScoring.test.ts`: phase/no-miss/no-bomb/time, timeout 0.
- [ ] `Deathbomb.test.ts`: ventana 12 ticks, consume 1, conserva mult.
- [ ] Playtest: boss no-miss por diseñador.

### M5 — Practice/Ghost/Perf

- [ ] `VerticalShmupGhost.test.ts`: guardar/cargar/reproducir 14.400 samples.
- [ ] `VerticalShmupReplay.test.ts`: 600 ticks, hash por checkpoint, input
      resuelto (teclado + touch + gamepad) antes de `world.step()`.
- [ ] `VerticalShmupGhostVersion.test.ts`: mismatch → INCOMPATIBLE.
- [ ] Perf: 512+128 en iPhone 12 / Pixel 5, 60 fps p95.
- [ ] Soak 10 min: memoria estable, sin leaks de pools.
- [ ] Renderer parity: diff de posiciones < 1 px.

### M6 — Release gate

- [ ] `pnpm run test:ci`.
- [ ] `pnpm run check:agent-guardrails`.
- [ ] `pnpm run ci`.
- [ ] Smoke E2E móvil: título → run → boss → game over → ranking → practice.
- [ ] Ranking: continue marcado y excluido del top 10.

---

## 3. Casos manuales

| ID | Caso | Pasos | Esperado |
|---|---|---|---|
| TC-01 | Movimiento táctil | Arrastrar por la pantalla | Nave sigue el dedo con lag ≤2 frames; sin saltos |
| TC-02 | Focus | Mantener focus + mover | Velocidad 100; hitbox 2px + ring 18px |
| TC-03 | Graze | Pasar a 17px de una bala | +100 × mult; chime; ring sube |
| TC-04 | Graze repetido | Quedarse junto a una bala | Solo 1 crédito por bala |
| TC-05 | Deathbomb | Morir con bomba y pulsar en <12 ticks | Bomba consume, no muere, i-frames 3 s |
| TC-06 | Deathbomb tarde | Pulsar a 13+ ticks | Miss normal |
| TC-07 | Sin bombas | Morir con 0 bombas | Miss; power baja; respawn 2 s |
| TC-08 | Boss timeout | No disparar 45 s en una fase | Avanza; sin bonus de fase; global Stage 1 ≤135 s |
| TC-09 | Stage clear | Matar boss | 250k; resumen; ranking |
| TC-10 | Continue | Perder todas las vidas y continuar | Score 0; marca CONTINUE; no top 10 |
| TC-11 | Practice Training | Morir en Training | Vidas/bombas infinitas; no ranking |
| TC-12 | Ghost | Grabar run, volver a Practice | Ghost visible, sin colisión |
| TC-13 | Ghost incompatible | Cambiar `rulesVersion` | Mensaje; no reproduce |
| TC-14 | Pause | Pausar/reanudar | Simulación congelada; input no se acumula |
| TC-15 | Haptics off | Desactivar en settings | Sin vibración; resto igual |

---

## 4. Determinismo

- Seeds: `1, 7, 42, 99, 123, 777, 1337, 2024, 4242, 9001`.
- Cada seed corre Stage 1 completa (incluye boss) con un input script fijo.
- Checkpoint cada 60 ticks; hash final; comparar contra golden.
- Cualquier divergencia se reporta con tick y entidad; no se actualiza el golden
  sin investigar.
- El rechazo de balas (ADR-011) forma parte del golden.

---

## 5. Perf y soak

| Prueba | Dispositivo | Criterio |
|---|---|---|
| 512 enemigas + 128 jugador | iPhone 12 | 60 fps p95; frame ≤16,6 ms |
| 512 + 128 | Pixel 5 | 60 fps p95; sin frameskip de simulación |
| Soak 10 min | iPhone 12 | Memoria estable ±5 %; pools ≤ cap |
| Boss fase 3 | Pixel 5 | Sin drop sostenido >2 frames |
| Ghost playback | iPhone 12 | ≤1 ms/frame de render extra |

- Medir con el overlay de debug y `performance.now` en el loop.
- Reportar p50/p95/p99, no solo media.
- Si falla, aplicar LOD antes de recortar balas.

---

## 6. Smoke gate

```bash
pnpm run test:ci
pnpm run check:agent-guardrails
pnpm run typecheck:app
pnpm exec jest src/games/vertical-shmup --runInBand
```

- `pnpm run ci` **no** ejecuta Jest; no usarlo como sustituto de `test:ci`.
- El smoke E2E móvil se documenta en `production/qa/evidence/M6-smoke.md`.

---

## 7. Bugs y triage

- P0: crash, pérdida de save, desync determinista, softlock.
- P1: AC incumplido, boss imposible, deathbomb no funciona.
- P2: balance, HUD, haptics.
- P3: cosmético.
- Todo bug P0/P1 requiere test de regresión antes de cerrar.

---

## 8. Evidencia

- Tests: enlace al archivo Jest + comando.
- Perf: captura de perfil + dispositivo/OS/build/commit.
- Playtest: `production/qa/playtests/PT-*.md` firmado.
- Gate: `production/qa/gates/M*.md`.

---

## 9. Firmas

| Rol | Nombre | Fecha | Estado |
|---|---|---|---|
| qa-lead | Xavi | 2026-12-05 | FIRMADO |
| technical-director | — | — | PENDIENTE |
| producer | — | — | PENDIENTE |
