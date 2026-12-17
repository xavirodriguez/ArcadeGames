import { World } from "@tiny-aster/core";
import { GeometryWarsGame } from "../GeometryWarsGame";
import {
  GeometryWarsComponentRegistry,
  GeometryWarsEventRegistry
} from "../types/GeometryWarsRegistry";

/**
 * Test-only view of GeometryWarsGame internals.
 *
 * `onRegisterSystems`/`onInitializeEntities` are protected lifecycle hooks and
 * `currentScene` is a private field, so tests widen the class through this
 * structural type. The Omit is required because intersecting the class with an
 * object literal redeclaring its own protected/private members collapses to
 * `never`. Never cast to `any` here.
 */
type TestableGeometryWarsGame = Omit<
  GeometryWarsGame,
  "onRegisterSystems" | "onInitializeEntities" | "currentScene"
> & {
  onRegisterSystems(): Promise<void>;
  onInitializeEntities(): Promise<void>;
  currentScene: { getWorld(): World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry> };
};

function testable(game: GeometryWarsGame): TestableGeometryWarsGame {
  return game as unknown as TestableGeometryWarsGame;
}

describe("GeometryWarsGame Headless Smoke Test", () => {
  it("should initialize the game world, register systems, and handle snapshot/restore", async () => {
    // 1. Instantiate game
    const game = new GeometryWarsGame();
    const g = testable(game);

    // 2. Initialize and register systems
    await g.onRegisterSystems();
    await g.onInitializeEntities();

    // 3. Verify player and game state are initialized and getWorld() delegates to currentScene
    const sceneWorld = g.currentScene.getWorld();
    expect(sceneWorld).toBeDefined();
    expect(game.getWorld()).toBe(sceneWorld);

    const playerEntities = sceneWorld.query("Player");
    expect(playerEntities.length).toBe(1);

    const player = playerEntities[0];
    expect(sceneWorld.hasComponent(player, "Transform")).toBe(true);
    expect(sceneWorld.hasComponent(player, "Velocity")).toBe(true);
    expect(sceneWorld.hasComponent(player, "Health")).toBe(true);
    expect(sceneWorld.hasComponent(player, "Aim")).toBe(true);

    const gameState = game.getGameState();
    expect(gameState).toBeDefined();
    expect(gameState.score).toBe(0);
    expect(gameState.lives).toBe(3);
    expect(gameState.isGameOver).toBe(false);

    // 4. Test Snapshot and Restore
    // Modify some properties to test snapshot capture
    sceneWorld.mutateComponent(player, "Transform", (t) => {
      t.x = 420;
      t.y = 240;
    });

    const snapshot = sceneWorld.snapshot();

    // Apply more changes
    sceneWorld.mutateComponent(player, "Transform", (t) => {
      t.x = 500;
      t.y = 500;
    });

    // Run a update tick
    game.update(0.016);
    expect(sceneWorld.getComponent(player, "Transform")!.x).not.toBe(420);

    // Restore the snapshot
    sceneWorld.restore(snapshot);

    // Verify it returned back to snapshot state
    const restoredTransform = sceneWorld.getComponent(player, "Transform")!;
    expect(restoredTransform.x).toBe(420);
    expect(restoredTransform.y).toBe(240);

    // 5. Test Game Over check
    expect(game.isGameOver()).toBe(false);
  });

  it("should handle twin-stick input routing and update physics velocities and aim values", async () => {
    const game = new GeometryWarsGame();
    const g = testable(game);
    await g.onRegisterSystems();
    await g.onInitializeEntities();

    const sceneWorld = g.currentScene.getWorld();
    const player = sceneWorld.query("Player")[0];

    // Verify player is initialized with zero movement and aim
    let playerComp = sceneWorld.getComponent(player, "Player")!;
    let aimComp = sceneWorld.getComponent(player, "Aim")!;
    let velComp = sceneWorld.getComponent(player, "Velocity")!;

    expect(playerComp.moveX).toBe(0);
    expect(playerComp.moveY).toBe(0);
    expect(aimComp.aimX).toBe(0);
    expect(aimComp.aimY).toBe(0);
    expect(aimComp.isFiring).toBe(false);
    expect(velComp.vx).toBe(0);
    expect(velComp.vy).toBe(0);

    // Simulate move right/down and aiming left/up with fire button pressed
    game.setInputState({
      moveX: 1.0,
      moveY: 0.5,
      aimX: -0.8,
      aimY: -0.6,
      fire: true
    });

    // Verify components have mutated correctly in setInputState
    playerComp = sceneWorld.getComponent(player, "Player")!;
    aimComp = sceneWorld.getComponent(player, "Aim")!;
    expect(playerComp.moveX).toBe(1.0);
    expect(playerComp.moveY).toBe(0.5);
    expect(aimComp.aimX).toBe(-0.8);
    expect(aimComp.aimY).toBe(-0.6);
    expect(aimComp.isFiring).toBe(true);

    // Update simulation and verify velocities are applied deterministically based on PLAYER_SPEED (default 220)
    game.update(0.016);

    velComp = sceneWorld.getComponent(player, "Velocity")!;
    // Magnitude of (1.0, 0.5) is Math.sqrt(1.25) ~ 1.118, which is > 1.0, so it will be normalized to (0.894, 0.447)
    // 0.8944 * 220 ~ 196.77
    // 0.4472 * 220 ~ 98.38
    expect(velComp.vx).toBeCloseTo(196.77, 1);
    expect(velComp.vy).toBeCloseTo(98.38, 1);
  });

  it("should initialize the main Camera2D entity and smoothly follow the player with bounds clamping", async () => {
    const game = new GeometryWarsGame();
    const g = testable(game);
    await g.onRegisterSystems();
    await g.onInitializeEntities();

    const sceneWorld = g.currentScene.getWorld();
    const cameras = sceneWorld.query("Camera2D");
    expect(cameras.length).toBe(1);

    const camEntity = cameras[0];
    const camera = sceneWorld.getComponent(camEntity, "Camera2D")!;
    expect(camera).toBeDefined();
    expect(camera.isMain).toBe(true);
    expect(camera.zoom).toBe(1.0);

    // Get initial position of camera
    const initialCamX = camera.x;
    const initialCamY = camera.y;

    // Teleport the player
    const player = sceneWorld.query("Player")[0];
    sceneWorld.mutateComponent(player, "Transform", (t) => {
      t.x = 100;
      t.y = 100;
    });

    // Run camera update
    game.update(0.016);

    const updatedCamera = sceneWorld.getComponent(camEntity, "Camera2D")!;
    // Camera should have smoothly moved towards the new target position
    expect(updatedCamera.x).not.toBe(initialCamX);
    expect(updatedCamera.y).not.toBe(initialCamY);

    // Test mouse absolute aiming input with screenToWorld
    game.setInputState({
      aimX: 300,
      aimY: 300,
      fire: true,
      mouseAbsolute: true
    });

    const aimComp = sceneWorld.getComponent(player, "Aim")!;
    expect(aimComp.isFiring).toBe(true);
    // aimX and aimY should be computed relative to player's position
    expect(aimComp.aimX).not.toBe(300);
    expect(aimComp.aimY).not.toBe(300);
  });

  it("should retrieve Combo component fields on-the-fly inside getGameState()", async () => {
    const game = new GeometryWarsGame();
    const g = testable(game);
    await g.onRegisterSystems();
    await g.onInitializeEntities();

    const sceneWorld = g.currentScene.getWorld();

    // 1. Verify initial combo values
    let state = game.getGameState();
    expect(state.combo).toBe(0);
    expect(state.multiplier).toBe(1);
    expect(state.comboTimerRemaining).toBe(0);

    // 2. Mock some combo values inside the Combo component singleton
    const comboEntities = sceneWorld.query("Combo");
    expect(comboEntities.length).toBeGreaterThan(0);
    const comboEntity = comboEntities[0];

    sceneWorld.mutateComponent(comboEntity, "Combo", (c) => {
      c.combo = 15;
      c.multiplier = 2;
      c.timerRemaining = 4.5;
    });

    // 3. Verify getGameState merges these values dynamically on-the-fly
    state = game.getGameState();
    expect(state.combo).toBe(15);
    expect(state.multiplier).toBe(2);
    expect(state.comboTimerRemaining).toBe(4.5);
  });
});