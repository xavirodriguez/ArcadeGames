import { SpaceInvadersGame } from "../SpaceInvadersGame";
import { WaveDefinition } from "../types/SpaceInvadersTypes";

describe("WaveEvents and Timeline", () => {
  it("should generate procedural wave definitions with event types across 50 levels", () => {
    const game = new SpaceInvadersGame({ headless: true });
    const scene = game.sceneManager.getCurrentScene();
    if (scene) {
      scene.onEnter(scene.getWorld());
      const waveDefs = scene.getWorld().getResource<Array<WaveDefinition & { eventType?: string }>>("WaveDefinitions");
      expect(waveDefs).toBeDefined();
      expect(waveDefs!.length).toBe(50);

      // Verify event types
      expect(waveDefs![4].eventType).toBe("Boss"); // Level 5
      expect(waveDefs![2].eventType).toBe("Kamikaze Surge"); // Level 3
      expect(waveDefs![6].eventType).toBe("Obstacle"); // Level 7
      expect(waveDefs![1].eventType).toBe("Time Modifier"); // Level 2
    }
  });
});