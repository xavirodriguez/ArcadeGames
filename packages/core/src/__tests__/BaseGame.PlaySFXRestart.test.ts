import { BaseGame, BaseGameConfig, GameLifecycleState } from "../runtime/BaseGame";

class PlaySFXRestartGame extends BaseGame<any, any, any, any, any> {
  public update(_dt: number): void {}
  public getGameState(): any { return {}; }
  public isGameOver(): boolean { return false; }

  constructor(config: BaseGameConfig<any, any> = {}) {
    super({ ...config, manualLoop: true });
  }
}

describe("BaseGame PlaySFX listener after restart()", () => {
  test("PlaySFX listener is re-registered after restart() — exactly 1 call after two restarts", async () => {
    const playSFXMock = jest.fn();
    const audio = {
      loadSFX: jest.fn(),
      playSFX: playSFXMock,
      playBGM: jest.fn(),
      stopBGM: jest.fn(),
      pauseBGM: jest.fn(),
      setMasterVolume: jest.fn(),
      setSFXVolume: jest.fn(),
      setBGMVolume: jest.fn(),
      playSpatialSFX: jest.fn(),
      dispose: jest.fn(),
      releaseAll: jest.fn()
    };

    const game = new PlaySFXRestartGame({ audio, headless: true });
    await game.init();

    // First emit: 1 call
    game.getEventBus().emit("PlaySFX", { name: "hit" });
    expect(playSFXMock).toHaveBeenCalledTimes(1);

    // Restart twice
    await game.restart();
    await game.restart();

    // After restarts, emit PlaySFX again — should be exactly 1 call (not accumulating)
    game.getEventBus().emit("PlaySFX", { name: "hit" });
    expect(playSFXMock).toHaveBeenCalledTimes(2);
  });
});
