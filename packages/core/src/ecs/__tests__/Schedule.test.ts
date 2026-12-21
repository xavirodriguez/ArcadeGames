import { World } from "../World";
import { Schedule } from "../Schedule";
import { System, SystemPhase } from "../System";
import { RandomService } from "../../utils/RandomService";
import { EventBus } from "../../events/EventBus";

describe("Schedule Unit Tests", () => {
  let world: World;

  beforeEach(() => {
    world = new World();
  });

  it("Test de Orden de Fases: should run systems in exact sequential order of configured phases", () => {
    const executed: string[] = [];

    class TestSystem extends System {
      constructor(private phaseName: string) {
        super();
      }
      update(world: World, deltaTime: number): void {
        executed.push(this.phaseName);
      }
    }

    const schedule = new Schedule();
    const customWorld = new World(schedule);

    // Register systems out of phase order to ensure schedule orders them correctly
    customWorld.addSystem(new TestSystem("Presentation"), { phase: SystemPhase.Presentation });
    customWorld.addSystem(new TestSystem("Collision"), { phase: SystemPhase.Collision });
    customWorld.addSystem(new TestSystem("Input"), { phase: SystemPhase.Input });
    customWorld.addSystem(new TestSystem("Simulation"), { phase: SystemPhase.Simulation });
    customWorld.addSystem(new TestSystem("GameRules"), { phase: SystemPhase.GameRules });
    customWorld.addSystem(new TestSystem("Transform"), { phase: SystemPhase.Transform });

    customWorld.update(1 / 60);

    expect(executed).toEqual([
      SystemPhase.Input,
      SystemPhase.Simulation,
      SystemPhase.Transform,
      SystemPhase.Collision,
      SystemPhase.GameRules,
      SystemPhase.Presentation
    ]);
  });

  it("Test de Robustez (Try...Finally): should reset world.isUpdating and RandomService lock state when a system throws an error", () => {
    class FaultySystem extends System {
      update(world: World, deltaTime: number): void {
        throw new Error("Simulated system failure");
      }
    }

    const schedule = new Schedule();
    const customWorld = new World(schedule);
    customWorld.addSystem(new FaultySystem(), { phase: SystemPhase.Simulation });

    expect(() => {
      customWorld.update(1 / 60);
    }).toThrow("Simulated system failure");

    expect(customWorld.isUpdating).toBe(false);
    expect(customWorld.gameplayRandom.isLocked()).toBe(true);
  });

  it("Test de Flush: should call world.flush() exactly once after all phases are finished", () => {
    const schedule = new Schedule();
    const customWorld = new World(schedule);

    // Spy on the flush method
    const flushSpy = jest.spyOn(customWorld, "flush");

    customWorld.update(1 / 60);

    expect(flushSpy).toHaveBeenCalledTimes(1);
    flushSpy.mockRestore();
  });

  it("locks gameplay RNG during Presentation while allowing renderRandom", () => {
    const schedule = new Schedule();
    const customWorld = new World(schedule);
    let visualRandomValue: number | undefined;

    class PresentationRandomSystem extends System {
      update(activeWorld: World): void {
        expect(activeWorld.gameplayRandom.isLocked()).toBe(true);
        expect(() => activeWorld.gameplayRandom.next()).toThrow(
          "Gameplay context is locked"
        );
        visualRandomValue = activeWorld.renderRandom.next();
      }
    }

    customWorld.addSystem(new PresentationRandomSystem(), { phase: SystemPhase.Presentation });
    customWorld.update(1 / 60);

    expect(visualRandomValue).toBeDefined();
    expect(customWorld.gameplayRandom.isLocked()).toBe(true);
  });

  it("runs a manual authoritative step inside the shared update context and flushes once", () => {
    const entity = world.createEntity();
    const flushSpy = jest.spyOn(world, "flush");
    let observedDeltaTime = 0;

    world.runManualUpdate(1 / 60, (activeWorld, deltaTime) => {
      expect(activeWorld.isUpdating).toBe(true);
      expect(activeWorld.gameplayRandom.isLocked()).toBe(false);
      observedDeltaTime = deltaTime;
      activeWorld.commands.removeEntity(entity);
    });

    expect(observedDeltaTime).toBe(1 / 60);
    expect(world.tick).toBe(1);
    expect(world.presentationTick).toBe(1);
    expect(world.hasEntity(entity)).toBe(false);
    expect(world.isUpdating).toBe(false);
    expect(world.gameplayRandom.isLocked()).toBe(true);
    expect(flushSpy).toHaveBeenCalledTimes(1);
    flushSpy.mockRestore();
  });

  it("flushes deferred events inside the manual authoritative context", () => {
    const eventBus = new EventBus();
    const observed: Array<{ tick: number; isUpdating: boolean }> = [];

    eventBus.on("engine:paused", (payload) => {
      observed.push({ tick: payload.tick, isUpdating: world.isUpdating });
    });
    world.setResource("EventBus", eventBus);

    world.runManualUpdate(1 / 60, (activeWorld) => {
      eventBus.emitDeferred("engine:paused", { tick: activeWorld.tick, timestamp: 123 });
      expect(observed).toEqual([]);
    });

    expect(observed).toEqual([{ tick: 1, isUpdating: true }]);
    expect(world.isUpdating).toBe(false);
  });

  it("discards only commands appended by a failed manual update and keeps pre-existing commands", () => {
    const preExistingEntity = world.createEntity();
    const callbackEntity = world.createEntity();
    world.commands.removeEntity(preExistingEntity);
    const failure = new Error("manual update failed");

    expect(() => world.runManualUpdate(1 / 60, (activeWorld) => {
      activeWorld.commands.removeEntity(callbackEntity);
      throw failure;
    })).toThrow(failure);

    expect(world.isUpdating).toBe(false);
    expect(world.gameplayRandom.isLocked()).toBe(true);
    expect(world.commands.pendingCount).toBe(1);
    expect(world.hasEntity(preExistingEntity)).toBe(true);
    expect(world.hasEntity(callbackEntity)).toBe(true);
    expect(world.tick).toBe(1);

    world.flush();

    expect(world.hasEntity(preExistingEntity)).toBe(false);
    expect(world.hasEntity(callbackEntity)).toBe(true);
    expect(world.commands.pendingCount).toBe(0);
  });

  it("rejects nested manual updates and flushes inside an update context", () => {
    expect(() => world.runManualUpdate(1 / 60, (activeWorld) => {
      expect(() => activeWorld.runManualUpdate(1 / 60, () => {}))
        .toThrow("Cannot start a manual update inside an active update context.");
      expect(() => activeWorld.flush())
        .toThrow("Commands are flushed automatically after the active update context.");
      expect(() => activeWorld.commands.flush(activeWorld))
        .toThrow("Cannot flush while a World update context is active.");
    })).not.toThrow();

    expect(world.tick).toBe(1);
    expect(world.gameplayRandom.isLocked()).toBe(true);
  });

  it("Test de Deduplicación: addSystem does NOT deduplicate - registering the same system instance twice adds two entries", () => {
    const executed: string[] = [];
    const schedule = new Schedule();
    const customWorld = new World(schedule);

    class CountingSystem extends System {
      update(world: World, deltaTime: number): void {
        executed.push("tick");
      }
    }

    const systemInstance = new CountingSystem();
    customWorld.addSystem(systemInstance, { phase: SystemPhase.Simulation });
    customWorld.addSystem(systemInstance, { phase: SystemPhase.Simulation });

    const systems = schedule.getSystems();
    expect(systems.length).toBe(2);
    expect(systems[0]).toBe(systemInstance);
    expect(systems[1]).toBe(systemInstance);

    // Both instances run on update
    customWorld.update(1 / 60);
    expect(executed.length).toBe(2);
  });

  it("Test de Deduplicación: addSystem does NOT deduplicate - registering two different instances of the same class adds two entries", () => {
    const executed: string[] = [];
    const schedule = new Schedule();
    const customWorld = new World(schedule);

    class CountingSystem extends System {
      private id: string;
      constructor(id: string) {
        super();
        this.id = id;
      }
      update(world: World, deltaTime: number): void {
        executed.push(this.id);
      }
    }

    customWorld.addSystem(new CountingSystem("A"), { phase: SystemPhase.Simulation });
    customWorld.addSystem(new CountingSystem("B"), { phase: SystemPhase.Simulation });

    const systems = schedule.getSystems();
    expect(systems.length).toBe(2);

    customWorld.update(1 / 60);
    expect(executed).toEqual(["A", "B"]);
  });
});
