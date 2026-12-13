# ADR-012: Vertical Shmup Replay and Local Ghost Format

## Status
Accepted (2026-12-13) — aprueba ST-098A (Vertical Shmup Replay and Local Ghost). `ShmupReplayV1` + `ShmupGhostV1`, versionado por `contentVersion`/`rulesVersion`, replay de input resuelto antes de `step()`.

## Date
2026-12-04

## Decision record

The producer approved the following direction on 2026-12-04:

- The replay records the **resolved** input frame (keyboard + touch + gamepad)
  after `ShmupInputSystem` arbitration and before `world.step()`.
- Raw intent, `Date.now()`, and platform-specific event timestamps are not
  simulation inputs.
- The two-artifact split (`ShmupReplayV1` + `ShmupGhostV1`) is retained.

Formal ADR acceptance is still required in the M0 gate.

## Context

El GDD pide Practice con guardado/carga de ghost y replay determinista
(`AC-02`, `AC-07`). El core ya tiene dos mecanismos distintos:

| Mecanismo | Qué hace | Problema para el shmup |
|---|---|---|
| `ReplayRecorder` / `RecordedReplay` | Lee `InputSystem` y guarda `timestamp: Date.now()` | No captura el input táctil del shmup (`TouchInputState`); no tiene versión de contenido; el timestamp no es determinista. |
| `DeterministicReplay` | `seed` + `initialSnapshot` + `CompactInputFrame[]` | Es la base correcta, pero no lleva `contentVersion`, `stageId`, `shipId` ni checkpoints de hash. |

Además, un ghost solo necesita la posición visual de la nave. Reproducir una
simulación completa en paralelo para pintar el ghost duplica CPU y añade riesgo
de desync sin beneficio de gameplay.

## Decision

Se separan **dos artefactos** con propósitos distintos.

### 1. `ShmupReplayV1` — fuente de verdad determinista

```ts
interface ShmupReplayV1 {
  formatVersion: 1;
  game: "vertical-shmup";
  contentVersion: string;   // p.ej. "stage1-v1.0.0"
  rulesVersion: string;     // p.ej. "scoring-v2"
  stageId: "stage-1";
  shipId: "type-a";
  seed: number;
  tickRate: 60;
  initialSnapshot: WorldSnapshot;
  inputs: CompactInputFrame[];
  checkpoints: Array<{ tick: number; hash: string }>;
  finalHash: string;
  createdAt: string;        // metadata, nunca input de simulación
}
```

- Se construye sobre `DeterministicReplay` (seed + snapshot + inputs), añadiendo
  el sobre de versión/contenido y checkpoints.
- `createdAt` es metadata; no se usa para simular.
- `inputs` usa `CompactInputFrame`:
  - `t`: tick absoluto.
  - `b`: bitmask — bit 0 shoot, bit 1 bomb, bit 2 focus. Pause **no** se graba
    (no forma parte de la simulación).
  - `a`: `[moveX, moveY]` cuantizado a int8 (`-127..127`) y desnormalizado por el
    `ShmupInputSystem` con la misma fórmula que el input en vivo.
- Se graba el frame **resuelto** (teclado + touch + gamepad) después del
  arbitraje de `ShmupInputSystem` y antes de `world.step()`.
- Checkpoint de hash cada 60 ticks y al final.

### 2. `ShmupGhostV1` — pista visual para el ghost local

```ts
interface ShmupGhostV1 {
  formatVersion: 1;
  stageId: "stage-1";
  shipId: "type-a";
  rulesVersion: string;
  tickRate: 60;
  samples: Array<{
    t: number;
    x: number;      // cuantizado a 0.1 px
    y: number;      // cuantizado a 0.1 px
    focus: boolean; // para el sprite/animación
  }>;
  sourceScore: number;
}
```

- Se graba una muestra por tick desde la transform del jugador.
- El playback **no simula**: interpola posiciones y dibuja la nave/options del
  ghost como capa visual sin colisión.
- No se usa para validar determinismo; para eso está `ShmupReplayV1`.

### 3. Versionado e invalidación

- Si `formatVersion`, `contentVersion`, `rulesVersion`, `stageId` o `shipId` no
  coinciden, el ghost/replay se marca `INCOMPATIBLE` y no se reproduce.
- v1.0 **no migra** formatos. Un cambio de stage o de reglas invalida el ghost y
  se muestra un mensaje claro; no se intenta “arreglar” en playback.
- Cualquier cambio de formato requiere bump de `formatVersion` y este ADR.

### 4. Persistencia

| Artefacto | Clave | Retención |
|---|---|---|
| Ghost | `tinyaster:shmup:ghost:v1:stage-1:type-a` | 1 por stage/nave; se sobrescribe con la mejor score |
| Replay de debug | `tinyaster:shmup:replay:v1:last` | 1 último run; solo en dev/settings |

- El ghost se guarda al terminar una run de Arcade o Practice — Arcade rules.
- Training no guarda ghost.
- `sourceScore` permite mostrar “Ghost: 1.216.150” y decidir si reemplazar.
- Tamaño estimado: 14.400 ticks × ~12 B ≈ 170 KB JSON; aceptable para v1.0.
  Se puede comprimir en 1.x sin cambiar el contrato lógico.

### 5. Reproducción y verificación

- **Ghost:** capa de render; no crea entidades de colisión; no altera el RNG.
- **Replay de verificación:** instanciar un `VerticalShmupGame` headless,
  `restore(initialSnapshot)`, aplicar `inputs` tick a tick con
  `DeterministicReplayPlayer`, comparar `checkpoints` y `finalHash`.
- Un mismatch de hash se reporta como `REPLAY_DESYNC` con el tick exacto; no se
  corrige silenciosamente.

### 6. Input táctil

- `ReplayRecorder` actual no se usa para el shmup.
- Se añade `ShmupReplayRecorder` que lee el frame resuelto de
  `ShmupInputSystem`/`TouchInputState` y lo cuantiza.
- El mismo cuantizador se usa en vivo y en playback; un test de round-trip
  garantiza que `quantize(dequantize(q)) === q`.
- El foco se graba como botón, no como velocidad: la velocidad de focus se deriva
  de `rulesVersion`.

## Alternatives considered

| Alternativa | Veredicto |
|---|---|
| Reusar `RecordedReplay` | Rechazada: lee `InputSystem`, no touch; `Date.now()`; sin versión. |
| Ghost = simulación completa en paralelo | Rechazada para v1.0: duplica CPU y añade desync; el ghost solo necesita posición. |
| Ghost = replay de inputs sin snapshot | Rechazada: requiere el mismo estado inicial y contenido; frágil. |
| Guardar posiciones de todas las entidades | Rechazada: tamaño y acoplamiento; el ghost solo pinta al jugador. |
| Migrar ghosts entre versiones | Rechazada para v1.0: coste alto y riesgo de reproducir una run distinta. |

## Consequences

- **Positivas:** replay determinista verificable; ghost barato y robusto; el input
  táctil queda cubierto; versionado explícito.
- **Negativas:** dos formatos que mantener; el ghost no sirve para validar
  determinismo (es solo visual).
- **Riesgo:** si el frame resuelto no se captura antes de `step()`, el replay
  graba un tick desplazado. El test de 600 ticks con hash lo detecta.

## Test plan

1. **Replay round-trip:** grabar 600 ticks, restaurar snapshot, reproducir,
   comparar hash por checkpoint y final.
2. **Resolved input:** un test confirma que el frame grabado es el resuelto
   después de teclado + touch + gamepad y antes de `world.step()`.
3. **Input quantization:** `quantize(dequantize(q)) === q` para `-127..127`.
4. **Ghost round-trip:** guardar/cargar 14.400 samples; posiciones dentro de
   0.1 px; `focus` preservado.
5. **Version mismatch:** cambiar `rulesVersion` → `INCOMPATIBLE`, sin crash.
6. **No RNG:** reproducir ghost no altera `world.gameplayRandom` ni el hash del
   mundo activo.

## Rollout

- M5: `ShmupReplayRecorder`, `ShmupGhostV1`, persistencia y tests.
- M6: smoke de Practice + ghost en dispositivo.

## References

- `design/gdds/GDD-VERTICAL_SHMUP.md` §7, AC-02/AC-07.
- `packages/core/src/replay/DeterministicReplay.ts`
- `packages/core/src/replay/ReplayRecorder.ts`
- `packages/core/src/input/InputFrame.ts`
- `src/games/vertical-shmup/systems/ShmupInputSystem.ts`
