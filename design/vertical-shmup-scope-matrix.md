# Vertical Shmup — Scope Matrix v1.0 (M0-03)

> **Status:** PROPOSED CON DECISIONES (2026-12-04) — pendiente de firma.
> **Owner:** producer
> **Fecha:** 2026-12-04
> **Regla:** todo lo que no esté en la columna v1.0 no se implementa antes del gate M6.

---

## 1. Matriz

| Área / sistema | v1.0 | 1.x | Cortado | Owner | Nota |
|---|---|---|---|---|---|
| Stage 1 + mid-boss + boss | Sí | — | — | level-designer | 3 secciones, ~4 min; boss 45 s/fase y global `fases × 45 s` |
| Stages 2–5 + bosses | No | Sí | — | level-designer | Un gate por stage |
| Type-A | Sí | — | — | game-designer | Nave del slice |
| Type-B | No | Sí | — | game-designer | Desbloqueo 1.x |
| Type-C | No | Sí | — | game-designer | 4 vs 8 posiciones se resuelve en GDD v1.1 |
| Power L1–L4 | Sí | — | — | game-designer | Umbrales 8/24/38; carriers autorados 36–40 |
| Options Type-A (2) | Sí | — | — | game-designer | Orbitan y disparan |
| Focus | Sí | — | — | game-designer | Slowdown + hitbox visible |
| Bomba Type-A | Sí | — | — | game-designer | Clear + i-frames |
| Deathbomb | Sí | — | — | game-designer | 12 ticks |
| Vidas/miss/respawn | Sí | — | — | game-designer | 3 vidas, 2 s i-frames |
| Continues | Sí | — | — | game-designer | Marca de ranking |
| Graze normal | Sí | — | — | game-designer | Radio 18, +100, mult |
| Beam | Solo si el boss lo usa | Beam graze 1.x | — | technical-director | F6a/F6b |
| Mid-boss | 1 | Variantes | — | level-designer | Primer recorte si hay slip |
| Scoring v2 | Sí | Re-baseline | — | economy-designer | Modelo B |
| Extends | Sí | Re-baseline | — | economy-designer | 500k/1.2M/2.5M |
| Practice Stage 1/boss | Sí | Práctica por stage | — | game-designer | Arcade + Training |
| Ghost local | Sí | Ghosts online | — | engine-programmer | Replay versionado |
| Ranking local top 10 | Sí | Ranking online | — | gameplay-programmer | Por nave; solo A en v1.0 |
| Co-op local | No | Sí | — | network-programmer | Fuera de v1.0 |
| Co-op red | No | Sí | — | network-programmer | Server-authoritative |
| FM/YM2612 | No | Sí | — | sound-designer | v1.0 usa kit existente |
| Rankings online | No | Sí | — | backend | Fuera de v1.0 |
| Editor de patrones | No | — | Sí | tools-programmer | Autoría JSON manual |
| Arrange/Tate/Ship editor | No | — | Sí | game-designer | Post-1.x |
| Localización | en/es UI | Resto | — | producer | Solo si el canal lo exige |
| Accesibilidad | Sí | Ampliar | — | ui-programmer | Colorblind, háptica, reduced motion |
| Telemetría local | Sí | Dashboard | — | gameplay-programmer | Sin PII |

---

## 2. Límites duros

1. **No se empieza ningún trabajo de stages 2–5, Type-B/C, co-op ni FM antes del gate M6.**
2. **No se añade una nave, stage o modo nuevo sin recorte equivalente o extensión de calendario.**
3. **No se cambia el scoring/economía sin re-ejecutar los modelos y actualizar las tablas.**
4. **No se cambia el formato de replay/ghost sin ADR y bump de versión.**
5. **No se acepta “lo dejamos para el polish”**: si no está en la matriz, no existe.

---

## 3. Firmas

| Rol | Nombre | Fecha | Estado |
|---|---|---|---|
| creative-director | — | — | PENDIENTE |
| technical-director | — | — | PENDIENTE |
| game-designer | — | — | PENDIENTE |
| economy-designer | — | — | PENDIENTE |
| producer | — | — | PENDIENTE |

---

*Sin estas firmas, M0 no puede cerrar y M1 no puede empezar.*
