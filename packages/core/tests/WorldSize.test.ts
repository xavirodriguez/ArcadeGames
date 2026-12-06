import { World, getWorldSize, WorldUtils } from "../src/index";

describe("getWorldSize", () => {
  it("defaults to 800x600 when GameConfig is absent", () => {
    const world = new World();
    expect(getWorldSize(world)).toEqual({ width: 800, height: 600 });
    expect(WorldUtils.getWorldSize(world)).toEqual({ width: 800, height: 600 });
  });

  it("reads GameConfig.worldWidth/worldHeight and ignores ScreenConfig", () => {
    const world = new World();
    world.setResource("ScreenConfig", { width: 1920, height: 1080 });
    world.setResource("GameConfig", { worldWidth: 800, worldHeight: 600 });

    expect(getWorldSize(world)).toEqual({ width: 800, height: 600 });
  });

  it("supports custom GameConfig arena sizes even when ScreenConfig differs", () => {
    const world = new World();
    world.setResource("ScreenConfig", { width: 844, height: 390 });
    world.setResource("GameConfig", { worldWidth: 1200, worldHeight: 900 });

    expect(getWorldSize(world)).toEqual({ width: 1200, height: 900 });
  });

  it("falls back per-axis when GameConfig dimensions are missing, non-positive, or non-finite", () => {
    const world = new World();
    world.setResource("GameConfig", { worldWidth: 0, worldHeight: Number.NaN });
    expect(getWorldSize(world)).toEqual({ width: 800, height: 600 });

    world.setResource("GameConfig", { worldWidth: 1024 });
    expect(getWorldSize(world)).toEqual({ width: 1024, height: 600 });
  });
});
