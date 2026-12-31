import { strict as assert } from "node:assert";
import { test } from "node:test";
import { checkGameplayFreezeOwnershipOnSource } from "./check-gameplayfreeze-ownership";

test("rejects direct setResource('GameplayFreeze') with single quotes, generics, or multiline args", () => {
  const sample = `
    world.setResource('GameplayFreeze', { remaining: 0.05 });
    world.setResource<GameplayFreeze>(
      "GameplayFreeze",
      { remaining: 0.05, source: "juice" }
    );
    world.setResource(\`GameplayFreeze\`, { remaining: 0.1 });
  `;
  const errors = checkGameplayFreezeOwnershipOnSource("src/games/demo/DemoSystem.ts", sample);
  assert.equal(errors.length, 3);
  assert.ok(errors.every((msg) => msg.includes('setResource("GameplayFreeze"')));
});

test("rejects direct deleteResource('GameplayFreeze') in production files", () => {
  const sample = `
    world.deleteResource('GameplayFreeze');
    world.deleteResource(
      "GameplayFreeze"
    );
  `;
  const errors = checkGameplayFreezeOwnershipOnSource("src/games/demo/DemoSystem.ts", sample);
  assert.equal(errors.length, 2);
  assert.ok(errors.every((msg) => msg.includes('deleteResource("GameplayFreeze")')));
});

test("rejects spoofing owner 'juice' through enterGameplayFreeze", () => {
  const sample = `
    enterGameplayFreeze(world, 0.05, "juice");
  `;
  const errors = checkGameplayFreezeOwnershipOnSource("src/games/demo/DemoSystem.ts", sample);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].includes('enterGameplayFreeze(..., "juice")'));
});

test("permits canonical requestHitStop, general enterGameplayFreeze, comments, and allowlisted core files", () => {
  const sample = `
    // world.setResource("GameplayFreeze", { remaining: 0.1 })
    requestHitStop(world, 40, HitStopPriority.NORMAL);
    enterGameplayFreeze(world, 0.2);
    enterGameplayFreeze(world, 0.2, "general");
  `;
  assert.deepEqual(
    checkGameplayFreezeOwnershipOnSource("src/games/demo/DemoSystem.ts", sample),
    []
  );

  const allowlistedSample = `
    world.setResource("GameplayFreeze", { remaining: 0.1, source: "juice" });
    world.deleteResource("GameplayFreeze");
  `;
  assert.deepEqual(
    checkGameplayFreezeOwnershipOnSource("packages/gameplay-kit/src/juice/HitStopSystem.ts", allowlistedSample),
    []
  );
  assert.deepEqual(
    checkGameplayFreezeOwnershipOnSource("packages/core/src/ecs/Schedule.ts", allowlistedSample),
    []
  );
});
