import { AsteroidsGame } from "../AsteroidsGame";

describe("Asteroids Input Bridge (React Bridge)", () => {
  let game: AsteroidsGame;

  beforeEach(async () => {
    game = new AsteroidsGame({ headless: true });
    await game.init();
    game.getWorld().gameplayRandom.unlock();
  });

  afterEach(() => {
    game.destroy();
  });

  it("should successfully update the local player Input component in the ECS World via setInputState", () => {
    const world = game.getWorld();
    const localPlayers = world.query("LocalPlayer", "Input");
    expect(localPlayers.length).toBe(1);

    const playerEntity = localPlayers[0];
    const initialInput = world.getComponent(playerEntity, "Input") as any;
    expect(initialInput).toBeDefined();

    // Call setInputState to simulate React Bridge inputs
    game.setInputState({
      actions: ["rotateLeft", "thrust"],
      axes: {}
    });

    // C0 §4.2: `HumanInputSystem` (fase Input) es el único escritor del
    // componente `Input`; materializa el recurso adaptador en el tick.
    game.getWorld().update(1 / 60);

    // Verify component in ECS is updated
    const updatedInput = world.getComponent(playerEntity, "Input") as any;
    expect(updatedInput.actions).toContain("rotateLeft");
    expect(updatedInput.actions).toContain("thrust");
    expect(updatedInput.actions).not.toContain("shoot");
  });
});
