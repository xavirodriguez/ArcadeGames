import {
  EventBus,
  StoryRuntime,
  MidGameNarrativeDirector,
  BaseGame,
  MiniGameRunContext,
  MiniGameResult
} from "@arcadekernel/core";
import { setupStoryEventBridge } from "../useStoryEventBridge";

describe("useStoryEventBridge isolated unit test", () => {
  let eventBus: EventBus;
  let runtime: StoryRuntime;
  let midGameDirector: MidGameNarrativeDirector;

  beforeEach(() => {
    eventBus = new EventBus();
    runtime = new StoryRuntime();
    midGameDirector = new MidGameNarrativeDirector();
  });

  it("subscribes to story:scene_change and game:over and triggers callbacks correctly", () => {
    const onSceneChange = jest.fn();
    const onGameOver = jest.fn();

    const activeGameIdRef = { current: "asteroids" };
    const activeRunContextRef = { current: { runId: "test_run_1" } as MiniGameRunContext };
    const sessionStartTimeRef = { current: Date.now() - 5000 };

    const mockGetMiniGameResult = jest.fn().mockReturnValue({
      runId: "test_run_1",
      gameId: "asteroids",
      score: 1500,
      completed: true,
      durationMs: 5000,
      metrics: {},
      secretsFound: []
    } as MiniGameResult);

    const mockGame: Partial<BaseGame> = {
      getMiniGameResult: mockGetMiniGameResult
    };

    const currentGameRef = { current: mockGame as BaseGame };

    const cleanup = setupStoryEventBridge({
      eventBus,
      runtime,
      midGameDirector,
      activeGameIdRef,
      activeRunContextRef,
      sessionStartTimeRef,
      currentGameRef,
      onSceneChange,
      onGameOver
    });

    // 1. Emit story:scene_change
    eventBus.emit("story:scene_change", { sceneToLoad: "space-invaders" });
    expect(onSceneChange).toHaveBeenCalledTimes(1);
    expect(onSceneChange).toHaveBeenCalledWith("space-invaders");

    // 2. Emit game:over
    eventBus.emit("game:over", {});
    expect(mockGetMiniGameResult).toHaveBeenCalledWith({
      runId: "test_run_1",
      gameId: "asteroids"
    });
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith({
      runId: "test_run_1",
      gameId: "asteroids",
      score: 1500,
      completed: true,
      durationMs: 5000,
      metrics: {},
      secretsFound: []
    });

    // 3. Test cleanup unsubscription
    cleanup();
    eventBus.emit("story:scene_change", { sceneToLoad: "flappybird" });
    expect(onSceneChange).toHaveBeenCalledTimes(1);
  });

  it("bridges game:over and objective events from game's private EventBus to campaign EventBus", () => {
    const onSceneChange = jest.fn();
    const onGameOver = jest.fn();

    const activeGameIdRef = { current: "asteroids" };
    const activeRunContextRef = { current: { runId: "test_run_2" } as MiniGameRunContext };
    const sessionStartTimeRef = { current: Date.now() - 3000 };

    const privateGameBus = new EventBus();

    const mockGetMiniGameResult = jest.fn().mockReturnValue({
      runId: "test_run_2",
      gameId: "asteroids",
      score: 2000,
      completed: true,
      durationMs: 3000,
      metrics: {},
      secretsFound: []
    } as MiniGameResult);

    const mockGame: Partial<BaseGame> = {
      getEventBus: () => privateGameBus as EventBus,
      getMiniGameResult: mockGetMiniGameResult
    };

    const currentGameRef = { current: mockGame as BaseGame };

    const cleanup = setupStoryEventBridge({
      eventBus,
      runtime,
      midGameDirector,
      activeGameIdRef,
      activeRunContextRef,
      sessionStartTimeRef,
      currentGameRef,
      onSceneChange,
      onGameOver
    });

    // Emit game:over on the GAME'S PRIVATE EventBus
    privateGameBus.emit("game:over", { score: 2000, level: 1 });

    // Verify onGameOver was triggered via campaign EventBus bridge
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: "asteroids",
        score: 2000
      })
    );

    cleanup();
  });
});
