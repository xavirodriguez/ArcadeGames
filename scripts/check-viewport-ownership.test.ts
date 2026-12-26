import assert from "node:assert/strict";
import test from "node:test";
import { findViewportOwnershipViolations } from "./check-viewport-ownership";

test("allows authorized ViewportSnapshot and ScreenConfig writers", () => {
  const violations = findViewportOwnershipViolations([
    {
      file: "components/CanvasRenderer.tsx",
      text: `
        activeWorld.setResource("ScreenConfig", { width: 800, height: 600, pixelRatio: 1 });
        activeWorld.setResource("ViewportSnapshot", snapshot);
      `,
    },
    {
      file: "packages/core/src/runtime/GamePresentationShell.ts",
      text: `
        this.game.world.setResource("ScreenConfig", config);
        this.game.world.setResource("ViewportSnapshot", snapshot);
      `,
    },
    {
      file: "packages/core/src/runtime/BaseGame.ts",
      text: `this.world.setResource("ScreenConfig", config);`,
    },
  ]);
  assert.equal(violations.length, 0);
});

test("flags unauthorized ViewportSnapshot and ScreenConfig writes in app screens", () => {
  const violations = findViewportOwnershipViolations([
    {
      file: "src/app/tower-defense/index.tsx",
      text: `
        world.setResource("ViewportSnapshot", result.snapshot);
        world.setResource("ScreenConfig", { width: 800, height: 600 });
      `,
    },
  ]);
  assert.deepEqual(
    violations.map((v) => v.resource),
    ["ViewportSnapshot", "ScreenConfig"]
  );
});

test("allows legacy ScreenConfig allowlist entries but blocks ViewportSnapshot there", () => {
  const violations = findViewportOwnershipViolations([
    {
      file: "src/games/vertical-shmup/scenes/ShmupGameScene.ts",
      text: `
        this.world.setResource("ScreenConfig", { width: 480, height: 854 });
        this.world.setResource("ViewportSnapshot", fakeSnapshot);
      `,
    },
  ]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].resource, "ViewportSnapshot");
});


test("flags a regression if Asteroids campaign starts publishing the live ScreenConfig", () => {
  const violations = findViewportOwnershipViolations([
    {
      file: "src/games/asteroids/campaign20/AsteroidsCampaignGame.ts",
      text: `this.world.setResource("ScreenConfig", { width: 800, height: 540 });`,
    },
  ]);
  assert.deepEqual(
    violations.map((violation) => violation.resource),
    ["ScreenConfig"],
  );
});
