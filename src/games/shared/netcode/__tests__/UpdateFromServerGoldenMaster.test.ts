import { NullAudioPlayer } from "@arcadekernel/core";
import { GeometryWarsGame } from "@arcadekernel/games";
import { SpaceInvadersGame } from "@arcadekernel/games";
import { GeometryWarsComponentRegistry } from "@arcadekernel/games";
import { SpaceInvadersComponentRegistry } from "@arcadekernel/games";

describe("UpdateFromServer Golden Master Tests", () => {
  describe("GeometryWarsGame.updateFromServer", () => {
    it("matches golden master snapshot for entity state and components with localSessionId", async () => {
      const game = new GeometryWarsGame({ isMultiplayer: true, headless: true, audio: new NullAudioPlayer() });
      await game.init();

      const serverState = {
        tick: 100,
        players: {
          p1: { x: 10, y: 20, alive: true, angle: 1.57 },
          p2: { x: 30, y: 40, alive: false, angle: 0 },
        },
        enemies: {
          e1: { x: 100, y: 100, angle: 0.5, type: "gw_seeker" },
        },
        bullets: {
          b1: { x: 200, y: 200, angle: 3.14 },
        },
      };

      // p1 is local session ID, so in GW p1 should be skipped from Transform creation in updateFromServer
      game.updateFromServer(serverState, "p1");

      const world = game.getWorld();
      const entities = world.query("Transform");

      const compNames: Array<keyof GeometryWarsComponentRegistry & string> = ["Transform", "Render", "Player", "Health", "Enemy", "Bullet"];
      const entitySnapshots = entities.map((id: number) => {
        const components: Record<string, unknown> = {};
        for (const compName of compNames) {
          if (world.hasComponent(id, compName)) {
            components[compName] = world.getComponent(id, compName);
          }
        }
        return { id, components };
      });

      expect(entitySnapshots).toMatchSnapshot();
      game.destroy();
    });
  });

  describe("SpaceInvadersGame.updateFromServer", () => {
    it("matches golden master snapshot for entity state and components with localSessionId", async () => {
      const game = new SpaceInvadersGame({ isMultiplayer: true, headless: true, audio: new NullAudioPlayer() });
      await game.init();

      const world = game.getWorld();
      game.blueprints.get("state")?.spawn(world, world.createEntity(), {});

      const serverState = {
        tick: 88,
        score: 500,
        gameOver: false,
        players: {
          p1: { x: 50, y: 500, alive: true },
          p2: { x: 150, y: 500, alive: false },
        },
        invaders: {
          inv1: { x: 100, y: 100, alive: true, id: "inv1" },
          inv2: { x: 120, y: 100, alive: false, id: "inv2" },
        },
        bullets: {
          b1: { x: 50, y: 450, ownerId: "player" },
          b2: { x: 100, y: 150, ownerId: "enemy" },
        },
      };

      game.updateFromServer(serverState, "p1");

      const entities = world.query("Transform");

      const compNames: Array<keyof SpaceInvadersComponentRegistry & string> = ["Transform", "Render", "Player", "LocalPlayer", "Input", "Invader", "PlayerBullet", "EnemyBullet", "Health", "Faction", "Damage", "Boundary"];
      const entitySnapshots = entities.map((id: number) => {
        const components: Record<string, unknown> = {};
        for (const compName of compNames) {
          if (world.hasComponent(id, compName)) {
            components[compName] = world.getComponent(id, compName);
          }
        }
        return { id, components };
      });

      expect(entitySnapshots).toMatchSnapshot();

      const gameState = game.getGameState();
      expect(gameState.score).toBe(500);
      expect(gameState.isGameOver).toBe(false);
      game.destroy();
    });
  });
});
