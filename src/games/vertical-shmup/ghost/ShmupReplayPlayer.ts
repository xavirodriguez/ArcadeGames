/**
 * ST-098A / ADR-012 — ShmupReplayPlayer.
 *
 * Playback driver that feeds recorded resolved inputs back into the same input
 * path as live play (via `TouchInputState` + `ShmupInputSystem`). Detects
 * desync via checkpoint hash comparison every 600 ticks.
 *
 * The player restores the `initialSnapshot` into a headless `VerticalShmupGame`,
 * then re-arbitrates each recorded resolved frame through `ShmupInputSystem`
 * each tick, comparing the world hash against recorded checkpoints.
 */

import { VerticalShmupGame } from "../VerticalShmupGame";
import { World, hashWorldSnapshot } from "@arcadekernel/core";
import { RESOLVED_INPUT_FRAME_RESOURCE } from "../input/arbitration";
import {
  ShmupReplayV1
} from "./ShmupGhostV1";
import { touchStateFromResolved } from "./ShmupReplayRecorder";
import { dequantizeFrame } from "./ShmupInputQuantize";
import { validateGhostVersions } from "./ShmupGhostV1";

/** Current runtime versions for the version gate. */
export interface ShmupRuntimeVersions {
  contentVersion: string;
  rulesVersion: string;
  stageId: string;
}

/** Result of a playback run. */
export interface ShmupPlaybackResult {
  kind: "OK" | "DESYNC" | "INCOMPATIBLE";
  /** Tick at which desync was detected, or -1 if none. */
  desyncTick: number;
  /** Checkpoints that were verified (tick + match status). */
  verifiedCheckpoints: Array<{ tick: number; matched: boolean }>;
  finalHash?: string;
  finalScore?: number;
  incompatibleReason?: string;
}

/**
 * Validates a replay against runtime versions and plays it back.
 *
 * Returns INCOMPATIBLE immediately on version mismatch — no partial playback.
 * Otherwise restores the snapshot and replays inputs tick-by-tick, checking
 * hashes at each checkpoint. Returns DESYNC on the first hash mismatch.
 */
export async function playReplay(
  game: VerticalShmupGame,
  replay: ShmupReplayV1,
  versions: ShmupRuntimeVersions
): Promise<ShmupPlaybackResult> {
  // Version gate: explicit rejection on any mismatch, never silent divergence.
  const gate = validateGhostVersions(replay, versions);
  if (gate.kind === "INCOMPATIBLE") {
    return {
      kind: "INCOMPATIBLE",
      desyncTick: -1,
      verifiedCheckpoints: [],
      incompatibleReason: gate.reason
    };
  }

  const world = game.world;

  // Restore the initial snapshot so playback starts from identical state.
  game.restore(replay.initialSnapshot);

  const verifiedCheckpoints: Array<{ tick: number; matched: boolean }> = [];
  let desyncTick = -1;
  let inputIndex = 0;

  // Build a lookup of checkpoints by input index for O(1) verification.
  const checkpointsByInputIndex = new Map(replay.checkpoints.map((c) => [c.inputIndex, c]));

  // Verify the inputIndex 0 checkpoint (initial state right after restore).
  const cp0 = checkpointsByInputIndex.get(0);
  if (cp0) {
    const currentHash = hashWorldSnapshot(world.snapshot());
    const matched = currentHash === cp0.hash;
    verifiedCheckpoints.push({ tick: cp0.tick, matched });
    if (!matched && desyncTick === -1) {
      desyncTick = cp0.tick;
    }
  }

  const runTicks = (ticks: number): void => {
    for (let i = 0; i < ticks; i += 1) {
      if (inputIndex >= replay.inputs.length) break;

      const quantized = replay.inputs[inputIndex];
      const frame = dequantizeFrame(quantized, quantized.t);

      // Reconstruct TouchInputState and let ShmupInputSystem arbitrate identically.
      const touch = touchStateFromResolved(frame);
      world.setResource("TouchInputState", touch);

      game.update(1 / 60);

      // Advance to the next input index, then check if a checkpoint was recorded there.
      inputIndex += 1;
      const recorded = checkpointsByInputIndex.get(inputIndex);
      if (recorded) {
        const currentHash = hashWorldSnapshot(world.snapshot());
        const matched = currentHash === recorded.hash;
        verifiedCheckpoints.push({ tick: recorded.tick, matched });
        if (!matched && desyncTick === -1) {
          desyncTick = recorded.tick;
        }
      }
    }
  };

  // Play through all inputs.
  const batch = 120;
  while (inputIndex < replay.inputs.length && desyncTick === -1) {
    runTicks(batch);
  }

  return {
    kind: desyncTick === -1 ? "OK" : "DESYNC",
    desyncTick,
    verifiedCheckpoints,
    finalHash: hashWorldSnapshot(world.snapshot()),
    finalScore: ((world.getSingleton("ShmupGameState") as { score?: number } | undefined)?.score ?? 0)
  };
}
