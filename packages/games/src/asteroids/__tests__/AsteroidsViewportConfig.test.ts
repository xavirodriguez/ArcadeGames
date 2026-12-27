import { resolveViewportDimensions } from "@arcadekernel/core";
import { AsteroidConfigSchema } from "../types/AsteroidConfigSchema";

describe("Asteroids logical viewport configuration", () => {
  it("defaults the logical viewport to the configured world dimensions", () => {
    const config = AsteroidConfigSchema.parse({});

    expect(config.worldWidth).toBe(800);
    expect(config.worldHeight).toBe(600);
    expect(config.viewportWidth).toBe(800);
    expect(config.viewportHeight).toBe(600);
  });

  it("allows explicit viewport dimensions without changing world bounds", () => {
    const config = AsteroidConfigSchema.parse({
      worldWidth: 800,
      worldHeight: 600,
      viewportWidth: 1024,
      viewportHeight: 768,
    });

    expect(config.worldWidth).toBe(800);
    expect(config.worldHeight).toBe(600);
    expect(config.viewportWidth).toBe(1024);
    expect(config.viewportHeight).toBe(768);
  });

  it("keeps the renderer viewport independent from the surface dimensions", () => {
    const config = AsteroidConfigSchema.parse({});
    const resolved = resolveViewportDimensions(config, {
      width: 844,
      height: 390,
    });

    expect(resolved).toEqual({
      viewportWidth: 800,
      viewportHeight: 600,
    });
  });
});
