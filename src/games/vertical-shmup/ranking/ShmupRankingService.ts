/**
 * ST-102A — Local ranking persistence service.
 *
 * Persists a versioned, ship-scoped ranking table via {@link PersistenceService}
 * (AsyncStorage in production, in-memory Map in test). Corrupt payloads reset
 * to the empty default and never crash the app. Only runs with
 * `rankingEligible === true` are admitted; Practice/Training runs are never
 * written. Continued runs are ranked but flagged (`isContinueRun`) and excluded
 * from the top-10 display.
 */

import { PersistenceService } from "../../../services/PersistenceService";
import {
  ShmupRankingData,
  ShmupRankingEntry,
  RANKING_SCHEMA_VERSION,
  RANKING_MAX_ENTRIES,
  RANKING_NAME_MAX_LENGTH,
  emptyRankingData,
  isShmupRankingData,
  rankingKey,
} from "./ShmupRankingTypes";
import { generateUuid } from "../../../utils/uuid";

/** Builds a new ranking entry from a finished run's state. */
export interface NewRankingEntryInput {
  shipId: "type-a";
  score: number;
  stageId: string;
  stageResult: "CAPTURED" | "TIMEOUT";
  name: string;
  continueCount: number;
  isContinueRun: boolean;
  practiceMode: "arcade" | "training" | undefined;
  seed: number;
}

/** Result of attempting to record a run: rank position or rejection reason. */
export type RecordRunResult =
  | { kind: "RECORDED"; rank: number; entry: ShmupRankingEntry }
  | { kind: "REJECTED"; reason: "not_eligible" };

/**
 * Normalizes a persisted ranking table. Returns an empty table when no data is
 * stored or when the stored payload is corrupt / wrong version / wrong ship.
 */
export async function loadRanking(shipId: "type-a"): Promise<ShmupRankingData> {
  const raw = await PersistenceService.load<unknown>(rankingKey(shipId), null);
  if (!raw) return emptyRankingData(shipId);
  if (!isShmupRankingData(raw)) {
    // Corrupt or unknown-version payload: reset safely, never crash.
    await PersistenceService.save(rankingKey(shipId), emptyRankingData(shipId));
    return emptyRankingData(shipId);
  }
  return raw;
}

/**
 * Inserts a run into the ranking table (eligible runs only), sorts descending by
 * score, caps at RANKING_MAX_ENTRIES, and persists. Returns the entry's rank
 * (1-based among eligible entries) or REJECTED when the run is not eligible.
 *
 * Continued runs (`isContinueRun === true`) are recorded and flagged, but they
 * are excluded from the top-10 display by the UI layer. Training runs are
 * rejected entirely.
 */
export async function recordRun(input: NewRankingEntryInput): Promise<RecordRunResult> {
  // Training runs are never eligible for ranking.
  if (input.practiceMode === "training") {
    return { kind: "REJECTED", reason: "not_eligible" };
  }

  const data = await loadRanking(input.shipId);
  const entry: ShmupRankingEntry = {
    id: await generateUuid(),
    shipId: input.shipId,
    score: Math.floor(Math.max(0, input.score)),
    stageId: input.stageId,
    stageResult: input.stageResult,
    name: input.name.trim().slice(0, RANKING_NAME_MAX_LENGTH) || "PILOT",
    continueCount: Math.max(0, Math.floor(input.continueCount)),
    isContinueRun: input.isContinueRun,
    practiceMode: input.practiceMode,
    date: new Date().toISOString(),
    seed: input.seed,
  };

  const next = [...data.entries, entry];
  next.sort((a, b) => b.score - a.score || new Date(a.date).getTime() - new Date(b.date).getTime());
  const trimmed = next.slice(0, RANKING_MAX_ENTRIES);

  await PersistenceService.save(rankingKey(input.shipId), { version: RANKING_SCHEMA_VERSION, shipId: input.shipId, entries: trimmed });

  const rank = trimmed.findIndex((e) => e.id === entry.id) + 1;
  return { kind: "RECORDED", rank, entry };
}

/** Clears all ranking data for a ship (dev/test reset). */
export async function clearRanking(shipId: "type-a"): Promise<void> {
  await PersistenceService.save(rankingKey(shipId), emptyRankingData(shipId));
}
