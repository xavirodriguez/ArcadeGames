/**
 * ST-098A / ADR-012 — Local ghost persistence.
 *
 * Versioned local-storage keys for ghosts and replays. Uses `PersistenceService`
 * (AsyncStorage in production, in-memory Map in test) so tests can inspect
 * saved ghosts without native storage.
 */

import { PersistenceService } from "../../../services/PersistenceService";
import { ShmupGhostV1, ShmupReplayV1, ShmupLoadResult, validateGhostVersions } from "./ShmupGhostV1";

/** Storage key for the best ghost per stage/ship. */
export function ghostKey(stageId: string, shipId: string): string {
  return `tinyaster:shmup:ghost:v1:${stageId}:${shipId}`;
}

/** Storage key for the last debug replay (dev/settings only). */
export const DEBUG_REPLAY_KEY = "tinyaster:shmup:replay:v1:last";

/** Save a ghost (overwrites previous for the same stage/ship). */
export async function saveGhost(ghost: ShmupGhostV1): Promise<void> {
  await PersistenceService.save(ghostKey(ghost.stageId, ghost.shipId), ghost);
}

/** Load a ghost for a stage/ship. Returns INCOMPATIBLE if versions don't match. */
export async function loadGhost(
  stageId: string,
  shipId: string,
  current: { contentVersion: string; rulesVersion: string; stageId: string }
): Promise<ShmupLoadResult<ShmupGhostV1>> {
  const stored = await PersistenceService.load<ShmupGhostV1 | null>(ghostKey(stageId, shipId), null);
  if (!stored) return { kind: "INCOMPATIBLE", reason: "no ghost stored", expected: current, found: current };
  return validateGhostVersions(stored, current);
}

/** Save the last debug replay. */
export async function saveDebugReplay(replay: ShmupReplayV1): Promise<void> {
  await PersistenceService.save(DEBUG_REPLAY_KEY, replay);
}

/** Load the last debug replay. */
export async function loadDebugReplay(): Promise<ShmupReplayV1 | null> {
  return PersistenceService.load<ShmupReplayV1 | null>(DEBUG_REPLAY_KEY, null);
}
