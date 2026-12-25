import {
  isStandaloneGameBuild,
  resolveStandaloneHardwareBackAction,
  shouldShowArcadeMenuButton,
} from "../standaloneNavigation";

describe("standaloneNavigation", () => {
  const originalGameId = process.env.EXPO_PUBLIC_GAME_ID;

  afterEach(() => {
    if (originalGameId === undefined) {
      delete process.env.EXPO_PUBLIC_GAME_ID;
    } else {
      process.env.EXPO_PUBLIC_GAME_ID = originalGameId;
    }
  });

  test("isStandaloneGameBuild detects non-empty EXPO_PUBLIC_GAME_ID", () => {
    delete process.env.EXPO_PUBLIC_GAME_ID;
    expect(isStandaloneGameBuild()).toBe(false);

    process.env.EXPO_PUBLIC_GAME_ID = "   ";
    expect(isStandaloneGameBuild()).toBe(false);

    process.env.EXPO_PUBLIC_GAME_ID = "asteroids";
    expect(isStandaloneGameBuild()).toBe(true);
  });

  test("shouldShowArcadeMenuButton hides hub navigation in standalone builds", () => {
    expect(shouldShowArcadeMenuButton(false)).toBe(true);
    expect(shouldShowArcadeMenuButton(true)).toBe(false);
  });

  test("resolveStandaloneHardwareBackAction delegates to router in arcade hub mode", () => {
    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: false,
        started: false,
        isReady: false,
        isPaused: false,
        isGameOver: false,
      })
    ).toBe("delegate-router");

    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: false,
        started: true,
        isReady: true,
        isPaused: false,
        isGameOver: false,
      })
    ).toBe("delegate-router");
  });

  test("resolveStandaloneHardwareBackAction allows Android exit on standalone title screen", () => {
    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started: false,
        isReady: false,
        isPaused: false,
        isGameOver: false,
      })
    ).toBe("allow-system-exit");
  });

  test("resolveStandaloneHardwareBackAction pauses active standalone run and exits to title otherwise", () => {
    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started: true,
        isReady: true,
        isPaused: false,
        isGameOver: false,
      })
    ).toBe("pause-game");

    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started: true,
        isReady: true,
        isPaused: true,
        isGameOver: false,
      })
    ).toBe("exit-to-title");

    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started: true,
        isReady: true,
        isPaused: false,
        isGameOver: true,
      })
    ).toBe("exit-to-title");

    expect(
      resolveStandaloneHardwareBackAction({
        isSingleGame: true,
        started: true,
        isReady: false,
        isPaused: false,
        isGameOver: false,
      })
    ).toBe("exit-to-title");
  });
});
