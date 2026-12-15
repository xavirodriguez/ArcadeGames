import { AsteroidsGame } from "../AsteroidsGame";
import { WorldSnapshot, ServerUpdatePayload } from "@tiny-aster/core";
import { createPowerUp } from "../EntityFactory";
import { colors } from "../../../../../src/theme/colors";

describe("AsteroidsGame Network & Prediction Tests", () => {
  let game: AsteroidsGame;

  beforeEach(async () => {
    game = new AsteroidsGame({ headless: true, isMultiplayer: true });
    await game.init();
  });

  afterEach(() => {
    game.destroy();
  });

  it("should update player input and advance simulation during predictLocalPlayer", () => {
    // Create a local player entity
    const world = game.getWorld();
    const localPlayer = world.createEntity();
    world.addComponent(localPlayer, { type: "LocalPlayer" } as any);
    world.addComponent(localPlayer, {
      type: "Transform",
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 0,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    } as any);
    world.addComponent(localPlayer, {
      type: "Input",
      actions: [],
      axes: {}
    } as any);

    // Call predictLocalPlayer with thrust action
    const inputFrame = {
      tick: 1,
      actions: ["thrust"],
      axes: { horizontal: 1.0 }
    };

    game.predictLocalPlayer(inputFrame, 0.016);

    // Verify player Input component is updated
    const inputComp = world.getComponent(localPlayer, "Input") as any;
    expect(inputComp.actions.includes("thrust")).toBe(true);
    expect(inputComp.axes.horizontal).toBe(1.0);
  });

  it("should process delta updates from server via handleDeltaServerUpdate", () => {
    const world = game.getWorld();
    const eventBus = world.getEventBus();
    const ackSpy = jest.fn();
    eventBus.on("net:ack_version", ackSpy);

    const payload: ServerUpdatePayload = {
      kind: "delta",
      tick: 42,
      delta: {
        stateVersion: 100
      } as any
    };

    game.updateFromServer(payload, "my-session-id");

    // Event bus should emit ack version event
    expect(ackSpy).toHaveBeenCalledWith({ version: 100, tick: 42 }, "net:ack_version");
  });

  it("should process full updates from server via handleFullServerUpdate", () => {
    const payload: ServerUpdatePayload = {
      kind: "full",
      serverTick: 100,
      fullWorldState: {
        stateVersion: 200,
        entities: [],
        componentData: {},
        nextEntityId: 1,
        freeEntities: [],
        structureVersion: 0,
        seed: 123,
        tick: 100
      }
    };

    // Spy on processServerUpdate to verify it gets called
    const networkManager = (game as any).networkManager;
    const processSpy = jest.spyOn(networkManager, "processServerUpdate");

    game.updateFromServer(payload, "my-session-id");

    expect(processSpy).toHaveBeenCalledWith(100, payload.fullWorldState, "my-session-id");
    expect((game as any).lastProcessedFullStateVersion).toBe(200);
  });
});

describe("AsteroidsGame PowerUp & Blueprint Tests", () => {
  let game: AsteroidsGame;

  beforeEach(async () => {
    game = new AsteroidsGame({ headless: true });
    await game.init();
  });

  afterEach(() => {
    game.destroy();
  });

  it("should spawn power-up entity via createPowerUp factory", () => {
    const world = game.getWorld();
    const powerUpEntity = createPowerUp({
      world,
      x: 100,
      y: 200,
      lootType: "shield"
    });

    expect(world.hasComponent(powerUpEntity, "Transform")).toBe(true);
    expect(world.hasComponent(powerUpEntity, "Render")).toBe(true);
    expect(world.hasComponent(powerUpEntity, "Collider")).toBe(true);
    expect(world.hasComponent(powerUpEntity, "CollisionEvents")).toBe(true);
    expect(world.hasComponent(powerUpEntity, "PowerUp")).toBe(true);
    expect(world.hasComponent(powerUpEntity, "TTL")).toBe(true);

    const transform = world.getComponent(powerUpEntity, "Transform");
    expect(transform?.x).toBe(100);
    expect(transform?.y).toBe(200);

    const render = world.getComponent(powerUpEntity, "Render");
    expect(render?.color).toBe(colors.cyan);
    expect(render?.shape).toBe("shield_bubble");

    const powerUp = world.getComponent(powerUpEntity, "PowerUp");
    expect(powerUp?.powerUpType).toBe("shield");

    const ttl = world.getComponent(powerUpEntity, "TTL");
    expect(ttl?.remaining).toBe(10.0);
  });

  it("should spawn power-up entity when loot:spawn event is emitted", () => {
    const world = game.getWorld();
    const eventBus = game.getEventBus();

    eventBus.emit("loot:spawn", { x: 300, y: 400, lootType: "speed_boost" });

    const powerUpEntities = world.query("PowerUp");
    expect(powerUpEntities.length).toBeGreaterThan(0);

    const entity = powerUpEntities[powerUpEntities.length - 1];
    const powerUp = world.getComponent(entity, "PowerUp");
    const transform = world.getComponent(entity, "Transform");
    const render = world.getComponent(entity, "Render");

    expect(powerUp?.powerUpType).toBe("speed_boost");
    expect(transform?.x).toBe(300);
    expect(transform?.y).toBe(400);
    expect(render?.color).toBe(colors.orange);
  });
});

describe("AsteroidsGame Visual Mod Options", () => {
  it("initializes the selected Iceberg theme and gameplay module from gameOptions.mod", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { mod: "iceberg" } });
    await game.init();
    try {
      const world = game.getWorld();
      expect(world.getResource<{ id: string }>("VisualMod")?.id).toBe("iceberg");
      expect(world.getResource<{ id: string }>("AsteroidsThemeModule")?.id).toBe("iceberg");
      expect(world.getResource<{ id: string }>("GameplayMod")?.id).toBe("iceberg");
    } finally {
      game.destroy();
    }
  });

  it("switches themes in-place without replacing the world or changing simulation state", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { mod: "classic", seed: 413 } });
    await game.init();
    try {
      const world = game.getWorld();
      const tickBeforeSwitch = world.tick;
      const stateBeforeSwitch = game.getGameState();

      game.setVisualMod("iceberg");

      expect(game.getWorld()).toBe(world);
      expect(world.tick).toBe(tickBeforeSwitch);
      expect(game.getGameState()).toEqual(stateBeforeSwitch);
      expect(world.getResource<{ id: string }>("AsteroidsThemeModule")?.id).toBe("iceberg");
      expect(world.getResource<{ id: string }>("GameplayMod")?.id).toBe("iceberg");
      expect(world.getResource<{ conceptPack?: { id?: string } }>("Theme")?.conceptPack?.id).toBe("iceberg");

      game.setVisualMod("classic");
      expect(game.getWorld()).toBe(world);
      expect(world.tick).toBe(tickBeforeSwitch);
      expect(game.getGameState()).toEqual(stateBeforeSwitch);
      expect(world.getResource<{ id: string }>("AsteroidsThemeModule")?.id).toBe("classic");
    } finally {
      game.destroy();
    }
  });
});
