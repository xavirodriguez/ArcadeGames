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

  it("works when the browser runtime does not provide Node's process global", () => {
    const processDescriptor = Object.getOwnPropertyDescriptor(globalThis, "process");
    if (!processDescriptor?.configurable) {
      throw new Error("The test runtime must expose a configurable process global.");
    }

    try {
      Object.defineProperty(globalThis, "process", {
        configurable: true,
        enumerable: processDescriptor.enumerable,
        writable: true,
        value: undefined
      });

      jest.isolateModules(() => {
        const simulation = jest.requireActual<typeof import("../src/simulation")>("../src/simulation");
        const world = new simulation.World();
        const entity = world.createEntity();

        expect(world.entities).toEqual([entity]);
        expect(() => new simulation.GameLoop({ manual: true })).not.toThrow();
      });
    } finally {
      Object.defineProperty(globalThis, "process", processDescriptor);
    }
  });

  it("exposes the platform-agnostic loop and deterministic RNG", () => {
    expect(GameLoop).toBeDefined();

    const random = new SeededRandom(42);
    const value = random.next();

    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });
});
