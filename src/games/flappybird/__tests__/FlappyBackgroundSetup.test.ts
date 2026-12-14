import { FlappyBirdGame } from "../FlappyBirdGame";
import { resolveFlappyBackgroundSetup } from "../rendering/FlappyBirdRenderUtils";

describe("Flappy Bird background coordinate spaces", () => {
  async function createInitializedGame() {
    const game = new FlappyBirdGame({ gameOptions: { seed: 42 } });
    await game.init();
    return { game, world: game.getWorld() };
  }

  it.each([
    { viewportWidth: 800, viewportHeight: 600, screenWidth: 1920, screenHeight: 1080 },
    { viewportWidth: 800, viewportHeight: 600, screenWidth: 1280, screenHeight: 720 },
    { viewportWidth: 1024, viewportHeight: 768, screenWidth: 1920, screenHeight: 1080 }
  ])("keeps ScreenConfig independent from the logical viewport (%o)", async dimensions => {
    const { game, world } = await createInitializedGame();
    try {
      world.setResource("GameConfig", {
        worldWidth: dimensions.viewportWidth,
        worldHeight: dimensions.viewportHeight,
        viewportWidth: dimensions.viewportWidth,
        viewportHeight: dimensions.viewportHeight
      });
      world.setResource("ScreenConfig", {
        width: dimensions.screenWidth,
        height: dimensions.screenHeight
      });

      expect(resolveFlappyBackgroundSetup(world)).toMatchObject({
        screenWidth: dimensions.screenWidth,
        screenHeight: dimensions.screenHeight,
        viewportWidth: dimensions.viewportWidth,
        viewportHeight: dimensions.viewportHeight
      });
    } finally {
      game.destroy();
    }
  });

  it("falls back to the logical viewport when ScreenConfig is absent", async () => {
    const { game, world } = await createInitializedGame();
    try {
      world.setResource("GameConfig", {
        worldWidth: 800,
        worldHeight: 600,
        viewportWidth: 800,
        viewportHeight: 600
      });
      world.deleteResource("ScreenConfig");

      expect(resolveFlappyBackgroundSetup(world)).toMatchObject({
        screenWidth: 800,
        screenHeight: 600,
        viewportWidth: 800,
        viewportHeight: 600
      });
    } finally {
      game.destroy();
    }
  });
});
