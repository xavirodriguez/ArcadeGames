/**
 * ST-098A / ADR-012 — Vertical Shmup local ghost & replay format.
 *
 * Two artefacts with distinct purposes:
 *  - `ShmupReplayV1` — deterministic verification artefact (snapshot + resolved
 *    inputs per tick + per-checkpoint hashes). Used to prove playback is
 *    bit-identical to the recorded run. Consumed by ST-102A for validation.
 *  - `ShmupGhostV1` — cheap visual playback artefact (per-tick player position
 *    samples only). Drawn as a visual layer; never simulates, never collides.
 *
 * Both share the same version gate: `contentVersion`/`rulesVersion`/`stageId`
 * mismatch ⇒ `INCOMPATIBLE`, never silent divergence.
 */

import { WorldSnapshot } from "@arcadekernel/core";
import type { ShmupQuantizedInputFrame } from "./ShmupInputQuantize";

/** Rejection result returned when a ghost/replay fails the version gate. */
export interface ShmupIncompatibleResult {
  kind: "INCOMPATIBLE";
  reason: string;
  expected: { contentVersion: string; rulesVersion: string; stageId: string };
  found: { contentVersion: string; rulesVersion: string; stageId: string };
}

/** Successful load result carrying the validated artefact. */
export interface ShmupLoadOk<T> {
  kind: "OK";
  artefact: T;
}

/** Union load result: either a valid artefact or an explicit rejection. */
export type ShmupLoadResult<T> = ShmupLoadOk<T> | ShmupIncompatibleResult;

/**
 * ShmupReplayV1 — deterministic verification artefact.
 *
 * Built on DeterministicReplay semantics (seed + initialSnapshot + inputs)
 * plus the version/content overlay and per-checkpoint hashes required by
 * ADR-012 §5. Checkpoint every 600 ticks and at the final tick.
 */
export interface ShmupReplayV1 {
  formatVersion: 1;
  game: "vertical-shmup";
  contentVersion: string; // e.g. "stage1-v1.0.0"
  rulesVersion: string; // e.g. "scoring-v2"
  stageId: string; // e.g. "stage-1"
  shipId: string; // e.g. "type-a"
  seed: number;
  tickRate: 60;
  initialSnapshot: WorldSnapshot;
  inputs: ShmupQuantizedInputFrame[];
  checkpoints: Array<{ tick: number; inputIndex: number; hash: string }>;
  finalHash: string;
  createdAt: string; // metadata only; never simulation input
}

/**
 * ShmupGhostV1 — cheap visual playback artefact.
 *
 * One sample per tick from the player transform. Playback interpolates positions
 * and draws the ghost as a visual layer without collision or RNG consumption.
 */
export interface ShmupGhostV1 {
  formatVersion: 1;
  stageId: string;
  shipId: string;
  rulesVersion: string;
  tickRate: 60;
  samples: Array<{
    t: number;
    /** X position quantized to 0.1 px. */
    x: number;
    /** Y position quantized to 0.1 px. */
    y: number;
    focus: boolean;
  }>;
  sourceScore: number;
  contentVersion: string;
}

/** Current on-disk format version. Bump only with an ADR revision. */
export const GHOST_FORMAT_VERSION = 1;

/** Number of ticks between checkpoint hashes (ADR-012 §1). */
export const GHOST_CHECKPOINT_INTERVAL_TICKS = 600;

/**
 * Version gate: compares an artefact's declared versions against the running
 * game's versions. Returns an explicit INCOMPATIBLE rejection on any mismatch,
 * never a silent pass-through.
 */
export function validateGhostVersions<T extends { contentVersion: string; rulesVersion: string; stageId: string }>(
  artefact: T,
  current: { contentVersion: string; rulesVersion: string; stageId: string }
): ShmupLoadResult<T> {
  if (
    artefact.contentVersion !== current.contentVersion ||
    artefact.rulesVersion !== current.rulesVersion ||
    artefact.stageId !== current.stageId
  ) {
    return {
      kind: "INCOMPATIBLE",
      reason: "ghost version mismatch — content/rules/stage drift",
      expected: current,
      found: { contentVersion: artefact.contentVersion, rulesVersion: artefact.rulesVersion, stageId: artefact.stageId }
    };
  }
  return { kind: "OK", artefact };
}
