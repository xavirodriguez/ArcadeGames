/**
 * ScreenShake ownership contract for Hit & Run.
 *
 * Regression: registerHitRunFeedback used to register a ScreenShakeSystem
 * (Presentation, priority 5) AND HitAndRunGame called registerPresentationSystems
 * (another instance, priority 0). Both ran every frame: shake.remaining decayed
 * twice per tick and the second VisualOffset overwrote the first, altering the
 * perceived intensity/duration of camera shake.
 */
import { World, CoreComponentRegistry, ScreenShakeSystem } from "@arcadekernel/core";
import { HitAndRunGame } from "../HitAndRunGame";
import { registerPresentationSystems } from "../../shared/componentBuilders";

describe("Hit & Run ScreenShake registration", () => {
  it("initializes the game with exactly one ScreenShakeSystem", async () => {
    const game = new HitAndRunGame({ seed: 12345 });
    await game.init();
    try {
      const systems = game.getWorld().schedule.getSystems();
      const shakeSystems = systems.filter((s) => s instanceof ScreenShakeSystem);
      expect(shakeSystems).toHaveLength(1);
    } finally {
      game.destroy();
    }
  });

  it("decays shake remaining exactly once per tick", () => {
    const world = new World<CoreComponentRegistry>();
    registerPresentationSystems(world);

    const camera = world.createEntity();
    world.addComponent(camera, {
      type: "Camera2D",
      x: 0,
      y: 0,
      zoom: 1,
      isMain: true,
      targetX: 0,
      targetY: 0
    });
    world.addComponent(camera, {
      type: "ScreenShake",
      intensity: 8,
      duration: 0.5,
      remaining: 0.5
    });

    const dt = 1 / 60;
    world.update(dt);

    const shake = world.getComponent(camera, "ScreenShake");
    expect(shake?.remaining).toBeCloseTo(0.5 - dt, 10);
  });
});