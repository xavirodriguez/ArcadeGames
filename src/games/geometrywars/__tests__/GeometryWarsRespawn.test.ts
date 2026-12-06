import { World, EventBus, createTransformComponent, type HealthComponent, type VelocityComponent } from "@tiny-aster/core";
import { GeometryWarsGameStateSystem } from "../systems/GeometryWarsGameStateSystem";
import type { GeometryWarsComponentRegistry, GeometryWarsEventRegistry } from "../types/GeometryWarsRegistry";

describe("GeometryWarsGameStateSystem respawn world-size isolation", () => {
  it("respawns dead player at GameConfig center (400, 300) when ScreenConfig is 1920x1080", () => {
    const world = new World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>();
    const eventBus = new EventBus<GeometryWarsEventRegistry>();
    world.setResource("EventBus", eventBus);
    world.setResource("ScreenConfig", { width: 1920, height: 1080 });
    world.setResource("GameConfig", { worldWidth: 800, worldHeight: 600 });

    const stateSystem = new GeometryWarsGameStateSystem();
    stateSystem.onRegister(world);

    const stateEntity = world.createEntity();
    world.addComponent(stateEntity, {
      type: "GeometryWarsState",
      score: 0,
      lives: 3,
      bombs: 2,
      wave: 1,
      isGameOver: false,
      gameTime: 0,
    });

    const player = world.createEntity();
    world.addComponent(player, {
      type: "Player",
      fireCooldownRemaining: 0,
      invulnRemaining: 0,
      moveX: 0,
      moveY: 0,
    });
    world.addComponent(player, createTransformComponent(120, 85));
    world.addComponent(player, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 } satisfies VelocityComponent);
    world.addComponent(player, { type: "Health", current: 0, max: 1 } satisfies HealthComponent);
    world.addComponent(player, { type: "Dead", timeOfDeath: 1.0 });

    eventBus.emit("combat:death", { entity: player });
    world.flush();

    const transform = world.getComponent(player, "Transform");
    expect(transform?.x).toBe(400);
    expect(transform?.y).toBe(300);
  });
});
