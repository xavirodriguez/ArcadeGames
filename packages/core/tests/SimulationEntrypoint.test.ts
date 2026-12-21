jest.mock("zod", () => {
  throw new Error("The simulation entrypoint must not load Zod.");
});

jest.mock("msgpackr", () => {
  throw new Error("The simulation entrypoint must not load msgpackr.");
});

import {
  GameLoop,
  SeededRandom,
  SnapshotSerializer,
  World,
  hashAoS
} from "../src/simulation";

describe("@tiny-aster/core/simulation", () => {
  it("creates a World and captures an AoS snapshot without optional integrations", () => {
    const world = new World();
    const entity = world.createEntity();
    const snapshot = SnapshotSerializer.snapshot(world);

    expect(world.hasEntity(entity)).toBe(true);
    expect(snapshot.entities).toEqual([entity]);
    expect(hashAoS(snapshot)).toBe(hashAoS(snapshot));
  });

  it("exposes the platform-agnostic loop and deterministic RNG", () => {
    expect(GameLoop).toBeDefined();

    const random = new SeededRandom(42);
    const value = random.next();

    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });
});
