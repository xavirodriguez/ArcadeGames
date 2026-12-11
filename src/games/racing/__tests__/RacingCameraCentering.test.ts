import { RacingGame } from "../RacingGame";

describe("RacingGame camera centering", () => {
  it("centers Camera2D on the player spawn using ScreenConfig dimensions", async () => {
    const game = new RacingGame();
    const world = game.getWorld();
    world.setResource("ScreenConfig", { width: 390, height: 844 });

    await game.init();

    const car = world.query("LocalPlayer", "Transform")[0];
    const cam = world.query("Camera2D")[0];
    expect(car).toBeDefined();
    expect(cam).toBeDefined();

    const carTransform = world.getComponent(car!, "Transform")!;
    const camComponent = world.getComponent(cam!, "Camera2D")!;

    expect(camComponent.x).toBeCloseTo(carTransform.x - 390 / 2, 5);
    expect(camComponent.y).toBeCloseTo(carTransform.y - 844 / 2, 5);

    game.destroy();
  });
});
