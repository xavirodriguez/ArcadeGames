import {
  BaseGame,
  ComponentRegistry,
  GameLoop,
  GameplayFreeze,
  System,
  SystemPhase,
  TimeScaleState,
  World
} from "../src";

class SimulationProbe extends System<ComponentRegistry> {
  public readonly deltas: number[] = [];
  public update(_world: World, deltaTime: number): void {
    this.deltas.push(deltaTime);
  }
}

class PresentationProbe extends System<ComponentRegistry> {
  public readonly deltas: number[] = [];
  public update(_world: World, deltaTime: number): void {
    this.deltas.push(deltaTime);
  }
}

function createTemporalWorld(): {
  world: World;
  simulation: SimulationProbe;
  presentation: PresentationProbe;
} {
  const world = new World();
  const simulation = new SimulationProbe();
  const presentation = new PresentationProbe();
  world.addSystem(simulation, { phase: SystemPhase.Simulation });
  world.addSystem(presentation, { phase: SystemPhase.Presentation });
  return { world, simulation, presentation };
}

class TemporalTestGame extends BaseGame<Record<string, never>, Record<string, never>, ComponentRegistry> {
  constructor() {
    super({ manualLoop: true, headless: true, gameOptions: { seed: 7 } });
  }

  public update(dt: number): void {
    this.world.update(dt);
  }

  public getGameState(): Record<string, never> {
    return {};
  }

  public isGameOver(): boolean {
    return false;
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.world.addSystem(new SimulationProbe(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new PresentationProbe(), { phase: SystemPhase.Presentation });
  }
}

describe("authoritative temporal contract", () => {
  it("advances one simulation tick and one presentation tick per normal update", () => {
    const { world, simulation } = createTemporalWorld();
    world.update(1 / 60);
    expect(world.tick).toBe(1);
    expect(world.presentationTick).toBe(1);
    expect(simulation.deltas).toEqual([1 / 60]);
  });

  it("does not advance simulation tick during GameplayFreeze, including the expiry tick", () => {
    const { world, simulation, presentation } = createTemporalWorld();
    world.setResource<GameplayFreeze>("GameplayFreeze", { remaining: 2 / 60, source: "general" });

    world.update(1 / 60);
    expect(world.tick).toBe(0);
    expect(world.presentationTick).toBe(1);
    expect(simulation.deltas).toHaveLength(0);
    expect(presentation.deltas).toEqual([1 / 60]);

    world.update(1 / 60);
    expect(world.tick).toBe(0);
    expect(world.presentationTick).toBe(2);

    world.update(1 / 60);
    expect(world.tick).toBe(1);
    expect(world.presentationTick).toBe(3);
    expect(simulation.deltas).toEqual([1 / 60]);
  });

  it("TimeScale=0 suspends simulation but not presentation", () => {
    const { world, simulation, presentation } = createTemporalWorld();
    world.setResource<TimeScaleState>("TimeScale", { scale: 0 });
    world.update(0.1);
    expect(world.tick).toBe(0);
    expect(world.presentationTick).toBe(1);
    expect(simulation.deltas).toHaveLength(0);
    expect(presentation.deltas).toEqual([0.1]);
  });

  it("TimeScale=0.5 scales simulation delta without changing tick count or presentation delta", () => {
    const { world, simulation, presentation } = createTemporalWorld();
    world.setResource<TimeScaleState>("TimeScale", { scale: 0.5 });
    world.update(0.1);
    expect(world.tick).toBe(1);
    expect(simulation.deltas).toEqual([0.05]);
    expect(presentation.deltas).toEqual([0.1]);
  });

  it("explicit pause suspends simulation and freeze countdown; resume restores progression", () => {
    const { world, simulation, presentation } = createTemporalWorld();
    world.setResource<GameplayFreeze>("GameplayFreeze", { remaining: 0.2, source: "general" });
    world.setResource("IsPaused", true);

    world.update(0.1);
    world.update(0.1);
    expect(world.tick).toBe(0);
    expect(world.presentationTick).toBe(2);
    expect(world.getResource<GameplayFreeze>("GameplayFreeze")?.remaining).toBe(0.2);
    expect(simulation.deltas).toHaveLength(0);
    expect(presentation.deltas).toEqual([0.1, 0.1]);

    world.deleteResource("IsPaused");
    world.update(0.1);
    expect(world.getResource<GameplayFreeze>("GameplayFreeze")?.remaining).toBeCloseTo(0.1, 8);
    expect(world.tick).toBe(0);
    world.update(0.1);
    expect(world.tick).toBe(0);
    world.update(1 / 60);
    expect(world.tick).toBe(1);
  });

  it("registers TimeScale as rollback state and replays identical temporal progression", () => {
    const { world } = createTemporalWorld();
    expect(world.isSnapshotResourceRegistered("TimeScale")).toBe(true);
    expect(() => world.unregisterSnapshotResource("TimeScale")).toThrow();

    world.setResource<TimeScaleState>("TimeScale", { scale: 0.5, remainingDuration: 0.05 });
    const saved = world.snapshot();
    expect(world.presentationTick).toBe(0);

    world.update(0.02);
    expect(world.tick).toBe(1);
    expect(world.getResource<TimeScaleState>("TimeScale")?.remainingDuration).toBeCloseTo(0.03, 8);
    const firstRun = world.snapshot();

    world.update(0.02);
    expect(world.tick).toBe(2);
    expect(world.presentationTick).toBe(2);

    world.restore(saved);
    expect(world.tick).toBe(0);
    // Presentation time is intentionally not rewound with authoritative state.
    expect(world.presentationTick).toBe(2);
    expect(world.getResource<TimeScaleState>("TimeScale")?.remainingDuration).toBeCloseTo(0.05, 8);

    world.update(0.02);
    expect(world.tick).toBe(1);
    expect(world.presentationTick).toBe(3);
    expect(world.getResource<TimeScaleState>("TimeScale")?.remainingDuration).toBeCloseTo(0.03, 8);
    expect(world.snapshot()).toEqual(firstRun);
  });
});

describe("GameLoop temporal drivers", () => {
  it("produces correct callback counts for zero, one and multiple fixed updates", () => {
    const loop = new GameLoop({ manual: true });
    const update = jest.fn();
    const render = jest.fn();
    loop.subscribeUpdate(update);
    loop.subscribeRender(render);
    loop.start();
    const now = performance.now();

    loop.tick(now);
    expect(update).toHaveBeenCalledTimes(0);
    loop.tick(now + 8);
    expect(update).toHaveBeenCalledTimes(0);
    loop.tick(now + 17);
    expect(update).toHaveBeenCalledTimes(1);
    loop.tick(now + 67);
    expect(update).toHaveBeenCalledTimes(4);
    expect(render).toHaveBeenCalledTimes(4);

    loop.stop();
    loop.tick(now + 84);
    expect(update).toHaveBeenCalledTimes(4);
    expect(render).toHaveBeenCalledTimes(4);
  });

  it("BaseGame.pause preserves presentation, resume restores ticks, and stop suspends all callbacks", async () => {
    const game = new TemporalTestGame();
    await game.init();
    const render = jest.fn();
    game.getGameLoop().subscribeRender(render);
    game.start();
    const now = performance.now();
    const loop = game.getGameLoop();

    loop.tick(now);
    loop.tick(now + 17);
    expect(game.world.tick).toBe(1);
    expect(game.world.presentationTick).toBe(1);
    expect(render).toHaveBeenCalledTimes(2);

    game.pause();
    loop.tick(now + 34);
    expect(game.world.tick).toBe(1);
    expect(game.world.presentationTick).toBe(2);
    expect(render).toHaveBeenCalledTimes(3);

    game.resume();
    loop.tick(now + 51);
    expect(game.world.tick).toBe(2);
    expect(game.world.presentationTick).toBe(3);
    expect(render).toHaveBeenCalledTimes(4);

    game.stop();
    loop.tick(now + 68);
    expect(game.world.tick).toBe(2);
    expect(game.world.presentationTick).toBe(3);
    expect(render).toHaveBeenCalledTimes(4);
  });
});
