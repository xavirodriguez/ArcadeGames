import { World } from "@arcadekernel/core";
import { ShmupBulletBudget, ShmupBulletRejectedEvent } from "../types/ShmupTypes";

/** ADR-011 §1: hard cap on simultaneously active enemy bullets (GDD render/collision budget). */
export const ENEMY_BULLET_CAP = 512;
/** ADR-011 §1: hard cap on simultaneously active player bullets (Type-A L4 + 2 options). */
export const PLAYER_BULLET_CAP = 128;
/** ADR-011 §1/§6: idle retention cap (`maxSize`) of the enemy bullet pool. */
export const ENEMY_BULLET_POOL_IDLE = 640;
/** ADR-011 §1/§6: idle retention cap (`maxSize`) of the player bullet pool. */
export const PLAYER_BULLET_POOL_IDLE = 160;

/** World resource key holding the {@link ShmupBulletBudget} (ADR-011 §2). */
export const SHMUP_BULLET_BUDGET_RESOURCE = "ShmupBulletBudget";

/** ADR-011 §5: at most one `shmup:bullet_rejected` event per pattern per 60 ticks. */
export const BULLET_REJECTED_RATE_LIMIT_TICKS = 60;

/**
 * Creates the budget resource installed by ShmupGameScene at onEnter.
 * Counters start at 0 and are reconciled from entity queries on the first tick.
 */
export function createShmupBulletBudget(
  enemyCap: number = ENEMY_BULLET_CAP,
  playerCap: number = PLAYER_BULLET_CAP
): ShmupBulletBudget {
  return {
    enemyActive: 0,
    playerActive: 0,
    enemyCap,
    playerCap,
    lastRejectedTickByPattern: {}
  };
}

/**
 * Emits the rate-limited `shmup:bullet_rejected` telemetry event (ADR-011 §5).
 *
 * Determinism notes: the rate-limit key is derived only from `patternId` and the
 * tick comes from `world.tick`, so the emitted event sequence is identical for
 * identical seeds/inputs. Writes and emissions are skipped while the world is
 * resimulating (rollback), so a rewind never double-emits; the record is
 * telemetry-only and is not part of any snapshot, therefore it cannot affect
 * state hashes.
 */
export function emitBulletRejected(
  world: World,
  budget: ShmupBulletBudget,
  pool: "enemy" | "player",
  patternId: string | number | undefined,
  active: number,
  cap: number
): void {
  if (world.isReSimulating) return;
  const key = patternId === undefined
    ? pool
    : typeof patternId === "string"
      ? patternId
      : `p${patternId}`;
  const tick = world.tick;
  const last = budget.lastRejectedTickByPattern[key];
  if (last !== undefined && tick - last < BULLET_REJECTED_RATE_LIMIT_TICKS) return;
  budget.lastRejectedTickByPattern[key] = tick;
  const event: ShmupBulletRejectedEvent = { pool, patternId: key, tick, active, cap };
  world.getEventBus()?.emitDeferred("shmup:bullet_rejected", event);
}
