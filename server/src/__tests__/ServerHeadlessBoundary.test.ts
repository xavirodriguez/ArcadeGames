describe("Server headless import boundary", () => {
  it("loads all server rooms and boots SpaceInvadersRoom without importing SpriteRegistry or NauticalTheme", async () => {
    let loadedSpaceInvadersRoom: typeof import("../SpaceInvadersRoom").SpaceInvadersRoom | undefined;

    jest.isolateModules(() => {
      jest.doMock("../../../src/games/space-invaders/mods/nautical/NauticalTheme", () => {
        throw new Error("Headless server must not import NauticalTheme");
      });
      jest.doMock("../../../src/games/shared/sprites/SpriteRegistry", () => {
        throw new Error("Headless server must not import SpriteRegistry");
      });

      const { AsteroidsRoom } = require("../AsteroidsRoom") as typeof import("../AsteroidsRoom");
      const { FlappyBirdRoom } = require("../FlappyBirdRoom") as typeof import("../FlappyBirdRoom");
      const { PongRoom } = require("../PongRoom") as typeof import("../PongRoom");
      const { SpaceInvadersRoom } = require("../SpaceInvadersRoom") as typeof import("../SpaceInvadersRoom");
      const { GeometryWarsRoom } = require("../GeometryWarsRoom") as typeof import("../GeometryWarsRoom");

      expect(AsteroidsRoom).toBeDefined();
      expect(FlappyBirdRoom).toBeDefined();
      expect(PongRoom).toBeDefined();
      expect(SpaceInvadersRoom).toBeDefined();
      expect(GeometryWarsRoom).toBeDefined();

      loadedSpaceInvadersRoom = SpaceInvadersRoom;
    });

    expect(loadedSpaceInvadersRoom).toBeDefined();
    const room = new loadedSpaceInvadersRoom!();
    const handlers = new Map<string, (...args: never[]) => void>();

    jest.spyOn(room, "setState").mockImplementation((state) => {
      room.state = state;
    });
    jest.spyOn(room, "setPatchRate").mockImplementation(() => {});
    jest.spyOn(room, "setSimulationInterval").mockImplementation(() => {});
    jest.spyOn(room, "onMessage").mockImplementation((type, callbackOrSchema, maybeCallback) => {
      const handler = typeof callbackOrSchema === "function" ? callbackOrSchema : maybeCallback;
      if (typeof handler === "function") {
        handlers.set(String(type), handler);
      }
      return () => {};
    });
    jest.spyOn(room, "broadcast").mockImplementation(() => {});

    await room.onCreate({ seed: 4242 });
    const startHandler = handlers.get("start_game");
    expect(startHandler).toBeDefined();
    Reflect.apply(startHandler!, undefined, [undefined, {}]);
    room.update(1 / 60);

    expect(room.state.gameStarted).toBe(true);
    room.onDispose();
  });
});
