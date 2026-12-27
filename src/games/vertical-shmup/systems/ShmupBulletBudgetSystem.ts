import { System, World } from "@arcadekernel/core";
import { ShmupBulletBudget, ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { SHMUP_BULLET_BUDGET_RESOURCE } from "../bullets/ShmupBulletBudget";

/**
 * ADR-011 §2 (ST-094A): reconciles the derived bullet-budget counters once per
 * tick in `SystemPhase.Input`, BEFORE any spawn system runs (registered with a
 * priority above the default 0 so it also precedes `ShmupInputSystem`).
 *
 * Exactly one `world.query` per pool per tick — never one per spawn. Stateless:
 * all state lives on the `ShmupBulletBudget` world resource, which is NOT a
 * snapshot resource; the counters are recomputed from entity queries every tick,
 * so a stale value never survives more than one tick and rollback cannot
 * diverge through it.
 */
export class ShmupBulletBudgetSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    const budget = world.getResource<ShmupBulletBudget>(SHMUP_BULLET_BUDGET_RESOURCE);
    if (!budget) return;
    budget.enemyActive = world.query("ShmupEnemyBullet").length;
    budget.playerActive = world.query("ShmupPlayerBullet").length;
  }
}
