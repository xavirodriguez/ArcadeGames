/**
 * ST-102A — Local ranking data model for Vertical Shmup.
 *
 * Versioned, ship-scoped ranking store. Only runs with `rankingEligible === true`
 * (Arcade rules) are admitted; Practice/Training runs (`rankingEligible === false`)
 * are never written. A run that used a continue (`isContinueRun === true`) is
 * ranked but flagged with `continueCount > 0` and excluded from the top-10.
 *
 * Schema is versioned so future shapes can be migrated; corrupt payloads reset
 * to the empty default and never crash the app.
 */

export type ShmupShipId = "type-a";
export type ShmupStageResult = "CAPTURED" | "TIMEOUT";

export interface ShmupRankingEntry {
  /** Stable entry id (UUID v4). */
  id: string;
  /** Ship variant the run used (v1.0: only "type-a"). */
  shipId: ShmupShipId;
  /** Final score of the run. */
  score: number;
  /** Stage reached at run end. */
  stageId: string;
  /** Terminal outcome of the stage. */
  stageResult: ShmupStageResult;
  /** Player-entered name (1-16 chars, trimmed). */
  name: string;
  /** Number of continues used during the run (0 = none). */
  continueCount: number;
  /** True when at least one continue was used; excludes from top-10. */
  isContinueRun: boolean;
  /** Practice sub-mode; undefined for Arcade. */
  practiceMode: "arcade" | "training" | undefined;
  /** ISO-8601 timestamp of when the run finished. */
  date: string;
  /** Simulation seed used for the run (determinism traceability). */
  seed: number;
}

export interface ShmupRankingData {
  /** Schema version for forward/backward compatibility. */
  version: number;
  /** Ship this ranking table belongs to. */
  shipId: ShmupShipId;
  /** Entries sorted descending by score, capped at RANKING_MAX_ENTRIES. */
  entries: ShmupRankingEntry[];
}

export const RANKING_SCHEMA_VERSION = 1;
export const RANKING_MAX_ENTRIES = 10;
export const RANKING_NAME_MAX_LENGTH = 16;
export const RANKING_NAME_MIN_LENGTH = 1;

/** Storage key for a single ship's ranking table. */
export function rankingKey(shipId: ShmupShipId): string {
  return `tinyaster:shmup:ranking:v1:${shipId}`;
}

/** Minimal raw payload persisted to storage (versioned envelope). */
export interface ShmupRankingRaw {
  version: number;
  shipId: ShmupShipId;
  entries: Array<Record<string, unknown>>;
}

/**
 * Type guard: narrows an unknown value to ShmupRankingData. Returns false when
 * the payload is missing, wrong-shaped, or has an unsupported version. Callers
 * treat false as "no data — start fresh".
 */
export function isShmupRankingData(value: unknown): value is ShmupRankingData {
  if (value === null || value === undefined || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (v.version !== RANKING_SCHEMA_VERSION) return false;
  if (v.shipId !== "type-a") return false;
  if (!Array.isArray(v.entries)) return false;
  const entries = v.entries as unknown[];
  for (const e of entries) {
    if (!isShmupRankingEntry(e)) return false;
  }
  return true;
}

function isShmupRankingEntry(value: unknown): value is ShmupRankingEntry {
  if (value === null || value === undefined || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  if (typeof e.id !== "string" || e.id.length === 0) return false;
  if (e.shipId !== "type-a") return false;
  if (typeof e.score !== "number" || !Number.isFinite(e.score) || e.score < 0) return false;
  if (typeof e.stageId !== "string" || e.stageId.length === 0) return false;
  if (e.stageResult !== "CAPTURED" && e.stageResult !== "TIMEOUT") return false;
  if (typeof e.name !== "string" || e.name.length < RANKING_NAME_MIN_LENGTH || e.name.length > RANKING_NAME_MAX_LENGTH) return false;
  if (typeof e.continueCount !== "number" || !Number.isInteger(e.continueCount) || e.continueCount < 0) return false;
  if (typeof e.isContinueRun !== "boolean") return false;
  if (e.practiceMode !== undefined && e.practiceMode !== "arcade" && e.practiceMode !== "training") return false;
  if (typeof e.date !== "string" || isNaN(Date.parse(e.date))) return false;
  if (typeof e.seed !== "number" || !Number.isInteger(e.seed)) return false;
  return true;
}

/** Produces a canonical empty ranking table for a ship. */
export function emptyRankingData(shipId: ShmupShipId): ShmupRankingData {
  return { version: RANKING_SCHEMA_VERSION, shipId, entries: [] };
}
