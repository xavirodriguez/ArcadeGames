import { World } from "@tiny-aster/core";
import {
  createAsteroidsHudDebugApi,
  createTowerDefenseHudDebugApi,
  resolveHudDebugWorld,
} from "../HudE2EDebug";
import type {
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry,
} from "../../games/asteroids/types/AsteroidRegistry";
import type {
  TowerDefenseComponentRegistry,
  TowerDefenseEventRegistry,
} from "../../games/tower-defense/types/TowerDefenseTypes";

/**
 * ST-012 (AC-03): HUD debug factories accept a world value or a lazy getter.
 * After `BaseGame.restart()` swaps the World instance, getter-based APIs
 * must read the new world; value-based APIs stay on the captured one (the
 * defect the getter fixes).
 */
describe("ST-012 HudE2EDebug world resolution", () => {
  function asteroidsWorld(shipX: number): World<AsteroidsComponentRegistry, AsteroidsEventRegistry> {
    const world = new World<AsteroidsComponentRegistry, AsteroidsEventRegistry>();
    world.setResource("GameConfig", { worldWidth: 800, worldHeight: 600 });
    const ship = world.createEntity();
    world.addComponent(ship, {
      type: "Ship",
      sessionId: "test-player",
      shootCooldownRemaining: 0,
    });
    world.addComponent(ship, {
      type: "Transform",
      x: shipX,
      y: 10,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: shipX,
      worldY: 10,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    return world;
  }

  function towerDefenseWorld(selectedCol: number): World<TowerDefenseComponentRegistry, TowerDefenseEventRegistry> {
    const world = new World<TowerDefenseComponentRegistry, TowerDefenseEventRegistry>();
    const player = world.createEntity();
    world.addComponent(player, { type: "LocalPlayer" });
    world.addComponent(player, {
      type: "Player",
      selectedTowerType: null,
      selectedCell: { col: selectedCol, row: 2 },
    });
    return world;
  }

  it("resolveHudDebugWorld passes values through and invokes getters", () => {
    const world = { id: "w" };
    expect(resolveHudDebugWorld(world)).toBe(world);
    expect(resolveHudDebugWorld(() => world)).toBe(world);
  });

  it("asteroids debug API follows the getter swap after restart", () => {
    let current = asteroidsWorld(100);
    const api = createAsteroidsHudDebugApi(() => current);

    expect(api.getShipPosition()?.x).toBe(100);

    current = asteroidsWorld(200); // BaseGame.restart() swap
    expect(api.getShipPosition()?.x).toBe(200);
  });

  it("asteroids debug API with a captured value stays on the old world", () => {
    const before = asteroidsWorld(100);
    const after = asteroidsWorld(200);
    const api = createAsteroidsHudDebugApi(before);

    expect(api.getShipPosition()?.x).toBe(100);
    expect(after).not.toBe(before);
    expect(api.getShipPosition()?.x).toBe(100);
  });

  it("tower defense debug API follows the getter swap after restart", () => {
    let current = towerDefenseWorld(3);
    const api = createTowerDefenseHudDebugApi(
      () => current,
      () => ({ col: 1, row: 1, localX: 10, localY: 20 }),
    );

    expect(api.getLastTapCell()?.selectedCell).toEqual({ col: 3, row: 2 });

    current = towerDefenseWorld(7); // BaseGame.restart() swap
    expect(api.getLastTapCell()?.selectedCell).toEqual({ col: 7, row: 2 });
  });
});
