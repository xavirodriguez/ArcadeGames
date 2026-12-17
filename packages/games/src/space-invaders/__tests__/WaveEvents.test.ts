import { World } from "@tiny-aster/core";
import { SpaceInvadersGame } from "../SpaceInvadersGame";
import { SpaceInvadersComponentRegistry } from "../types/SpaceInvadersTypes";

/**
 * Structural lens over the scene this test probes. `SceneManager.currentScene`
 * is private and the scene's stored wave definitions carry an `eventType`
 * field beyond the exported `WaveDefinition` shape, so the test reads them
 * through this narrow local view instead of `any`.
 */
interface WaveDefinitionsScene {
  onEnter(): void;
  world: World<SpaceInvadersComponentRegistry>;
}

interface WaveEventsTestGame {
  sceneManager?: { currentScene?: WaveDefinitionsScene | null };
}

interface WaveDefinitionEntry {
  id: string;
  eventType?: string;
}

describe("WaveEvents and Timeline", () => {
  it("should generate procedural wave definitions with event types across 50 levels", () => {
    const game = new SpaceInvadersGame({ headless: true });
    const scene = (game as unknown as WaveEventsTestGame).sceneManager?.currentScene;
    if (scene) {
      scene.onEnter();
      const waveDefs = scene.world.getResource<WaveDefinitionEntry[]>("WaveDefinitions");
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