jest.mock("zod", () => {
  throw new Error("The simulation entrypoint must not load Zod.");
});

jest.mock("msgpackr", () => {
  throw new Error("The simulation entrypoint must not load msgpackr.");
});

import {
  DeterministicReplayPlayer,
  DeterministicReplayRecorder,
  DivergenceDetector,
  GameLoop,
  SeededRandom,
  SnapshotSerializer,
  World,
  createTrailComponent,
  hashAoS,
  resetTrailComponent
} from "../src/simulation";

describe("@arcadekernel/core/simulation", () => {
  it("creates a World and captures an AoS snapshot without optional integrations", () => {
    const world = new World();
    const entity = world.createEntity();
    const snapshot = SnapshotSerializer.snapshot(world);

    expect(world.hasEntity(entity)).toBe(true);
    expect(snapshot.entities).toEqual([entity]);
    expect(hashAoS(snapshot)).toBe(hashAoS(snapshot));
  });

  it("works when the browser runtime has neither process nor a pre-defined __DEV__ global", () => {
    const processDescriptor = Object.getOwnPropertyDescriptor(globalThis, "process");
    const devDescriptor = Object.getOwnPropertyDescriptor(globalThis, "__DEV__");
    if (!processDescriptor?.configurable || (devDescriptor && !devDescriptor.configurable)) {
      throw new Error("The test runtime must expose configurable Node and __DEV__ globals.");
    }

    try {
      Object.defineProperty(globalThis, "process", {
        configurable: true,
        enumerable: processDescriptor.enumerable,
        writable: true,
        value: undefined
      });
      Reflect.deleteProperty(globalThis, "__DEV__");

      jest.isolateModules(() => {
        const simulation = jest.requireActual<typeof import("../src/simulation")>("../src/simulation");
        const world = new simulation.World();
        const entity = world.createEntity();

        expect(world.entities).toEqual([entity]);
        expect(() => new simulation.GameLoop({ manual: true })).not.toThrow();
      });
    } finally {
      Object.defineProperty(globalThis, "process", processDescriptor);
      if (devDescriptor) {
        Object.defineProperty(globalThis, "__DEV__", devDescriptor);
      } else {
        Reflect.deleteProperty(globalThis, "__DEV__");
      }
    }
  });

  it("exposes the platform-agnostic loop and deterministic RNG", () => {
    expect(GameLoop).toBeDefined();

    const random = new SeededRandom(42);
    const value = random.next();

    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });

  it("exposes trail primitives and deterministic replay helpers without optional integrations", () => {
    const trail = createTrailComponent({ maxLength: 4 });
    trail.count = 2;
    resetTrailComponent(trail);
    expect(trail.count).toBe(0);

    expect(DeterministicReplayRecorder).toBeDefined();
    expect(DeterministicReplayPlayer).toBeDefined();
    expect(DivergenceDetector).toBeDefined();
  });
});
