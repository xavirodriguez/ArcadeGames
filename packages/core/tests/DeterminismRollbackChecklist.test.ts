/**
 * Determinism & Rollback safety checklist.
 *
 * These scenarios document the properties the engine must preserve after the
 * stabilization of `ComponentSetPool` / `TTLSystem` / `World.reclaimedThisTick`.
 *
 * Coverage status:
 *  - "Normal vs. resimulated final hash after rollback -> equal" is already
 *    exercised by `CombatRollbackResimulation.test.ts` (Case 2 & 4), which
 *    compares `hashResimulated` to `hashNormal`. Not duplicated here to avoid
 *    a second, fragile copy of that fixture.
 *  - The remaining items are pending concrete implementations and are kept as
 *    `it.todo` so they stay visible in CI output without breaking the suite.
 */
describe("Determinism & Rollback safety checklist", () => {
  it.todo("Two systems release the same entity during one tick -> a single effective release");
  it.todo("Rollback to a tick before a release -> the release re-executes during resimulation");
  it.todo("Rollback to a tick after a release -> the entity stays released");
  it.todo("Re-acquiring an entity from the pool -> its released-state is re-initialized");
  it.todo("Removing the same entity twice -> no second effective removal");
  it.todo("Normal vs. resimulated final hash after rollback -> equal (covered by CombatRollbackResimulation Case 2 & 4)");
});