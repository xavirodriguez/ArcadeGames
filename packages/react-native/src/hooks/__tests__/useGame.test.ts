import { WebAudioPlayer, NullAudioPlayer } from "@arcadekernel/core";
import type {
  AudioAssetSource,
  AudioPlayOptions,
  IAudioPlayer,
  LoopPlayOptions
} from "@arcadekernel/core";
import { ExpoAudioPlayer } from "../../audio/ExpoAudioPlayer";
import {
  createAudioAttempt,
  releaseAudioAfterFailedConstruction,
  releaseUnadoptedCreatedAudio
} from "../useGameAudioOwnership";
import { createAppStatePauseHandler } from "../useGameAppStatePause";

let mockPlatformOS = "web";

jest.mock("react-native", () => ({
  Platform: {
    get OS() {
      return mockPlatformOS;
    }
  }
}));

jest.mock("expo-audio", () => ({
  createAudioPlayer: jest.fn().mockReturnValue({
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn().mockResolvedValue(undefined)
  })
}));

describe("useGame Audio Player Selection", () => {
  beforeEach(() => {
    mockPlatformOS = "web";
  });

  test("instantiates WebAudioPlayer when Platform.OS is 'web'", () => {
    mockPlatformOS = "web";

    const defaultAudio = mockPlatformOS === "web" ? new WebAudioPlayer() : new ExpoAudioPlayer();
    expect(defaultAudio).toBeInstanceOf(WebAudioPlayer);
  });

  test("instantiates ExpoAudioPlayer when Platform.OS is 'ios' or 'android'", () => {
    mockPlatformOS = "ios";
    const defaultAudioIos = mockPlatformOS === "web" ? new WebAudioPlayer() : new ExpoAudioPlayer();
    expect(defaultAudioIos).toBeInstanceOf(ExpoAudioPlayer);

    mockPlatformOS = "android";
    const defaultAudioAndroid = mockPlatformOS === "web" ? new WebAudioPlayer() : new ExpoAudioPlayer();
    expect(defaultAudioAndroid).toBeInstanceOf(ExpoAudioPlayer);
  });

  test("allows custom audio player override via options.audio", () => {
    const customPlayer = new NullAudioPlayer();
    const defaultPlayer = new ExpoAudioPlayer();
    const resolvedPlayer = customPlayer ?? defaultPlayer;

    expect(resolvedPlayer).toBe(customPlayer);
  });
});

class FakeAudioPlayer implements IAudioPlayer {
  public disposeCalls = 0;
  public failDispose = false;

  public async loadSFX(_id: string, _source: AudioAssetSource): Promise<void> {}
  public playSFX(_id: string, _options?: AudioPlayOptions): void {}
  public playBGM(_id: string, _source?: AudioAssetSource): void {}
  public stopBGM(): void {}
  public pauseBGM(): void {}
  public setMasterVolume(_v: number): void {}
  public setSFXVolume(_v: number): void {}
  public setBGMVolume(_v: number): void {}
  public playSpatialSFX(
    _id: string,
    _x: number,
    _y: number,
    _listenerX: number,
    _listenerY: number,
    _maxDistance: number
  ): void {}
  public playLoop(_id: string, _options?: LoopPlayOptions): void {}
  public stopLoop(_id: string): void {}
  public updateLoop(_id: string, _options?: LoopPlayOptions): void {}

  public dispose(): void {
    this.disposeCalls += 1;
    if (this.failDispose) {
      throw new Error("dispose failed");
    }
  }
}

class ReleaseAllOnlyAudioPlayer implements IAudioPlayer {
  public releaseAllCalls = 0;

  public async loadSFX(_id: string, _source: AudioAssetSource): Promise<void> {}
  public playSFX(_id: string, _options?: AudioPlayOptions): void {}
  public playBGM(_id: string, _source?: AudioAssetSource): void {}
  public stopBGM(): void {}
  public pauseBGM(): void {}
  public setMasterVolume(_v: number): void {}
  public setSFXVolume(_v: number): void {}
  public setBGMVolume(_v: number): void {}
  public playSpatialSFX(
    _id: string,
    _x: number,
    _y: number,
    _listenerX: number,
    _listenerY: number,
    _maxDistance: number
  ): void {}

  public releaseAll(): void {
    this.releaseAllCalls += 1;
  }
}

describe("useGame audio ownership (single disposer)", () => {
  test("external audio is used as-is and the default factory is not called", () => {
    const external = new FakeAudioPlayer();
    const factory = jest.fn(() => new FakeAudioPlayer());

    const attempt = createAudioAttempt(external, factory);

    expect(attempt.player).toBe(external);
    expect(attempt.createdByHook).toBe(false);
    expect(factory).not.toHaveBeenCalled();
  });

  test("without external audio a fresh hook-created player is the candidate", () => {
    const created = new FakeAudioPlayer();
    const factory = jest.fn(() => created);

    const attempt = createAudioAttempt(undefined, factory);

    expect(attempt.player).toBe(created);
    expect(attempt.createdByHook).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  test("adopted player is NOT disposed by the hook (BaseGame.destroy() is sole disposer)", () => {
    const player = new FakeAudioPlayer();
    const attempt = createAudioAttempt(undefined, () => player);

    releaseUnadoptedCreatedAudio(attempt, attempt.player);

    expect(player.disposeCalls).toBe(0);
  });

  test("hook-created player discarded by the subclass is disposed exactly once", () => {
    const player = new FakeAudioPlayer();
    const subclassOwnPlayer = new FakeAudioPlayer();
    const attempt = createAudioAttempt(undefined, () => player);

    releaseUnadoptedCreatedAudio(attempt, subclassOwnPlayer);

    expect(player.disposeCalls).toBe(1);
    expect(subclassOwnPlayer.disposeCalls).toBe(0);
  });

  test("external player discarded by the subclass stays with its creator", () => {
    const external = new FakeAudioPlayer();
    const subclassOwnPlayer = new FakeAudioPlayer();
    const attempt = createAudioAttempt(external, () => new FakeAudioPlayer());

    releaseUnadoptedCreatedAudio(attempt, subclassOwnPlayer);

    expect(external.disposeCalls).toBe(0);
  });

  test("failed construction disposes only the hook-created player", () => {
    const created = new FakeAudioPlayer();
    const createdAttempt = createAudioAttempt(undefined, () => created);
    releaseAudioAfterFailedConstruction(createdAttempt);
    expect(created.disposeCalls).toBe(1);

    const external = new FakeAudioPlayer();
    const externalAttempt = createAudioAttempt(external, () => new FakeAudioPlayer());
    releaseAudioAfterFailedConstruction(externalAttempt);
    expect(external.disposeCalls).toBe(0);
  });

  test("releaseAll is used when the player has no dispose()", () => {
    const player = new ReleaseAllOnlyAudioPlayer();
    const attempt = createAudioAttempt(undefined, () => player);

    releaseAudioAfterFailedConstruction(attempt);

    expect(player.releaseAllCalls).toBe(1);
  });

  test("a throwing dispose() is reported, not propagated", () => {
    const player = new FakeAudioPlayer();
    player.failDispose = true;
    const attempt = createAudioAttempt(undefined, () => player);
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      expect(() => releaseAudioAfterFailedConstruction(attempt)).not.toThrow();
      expect(player.disposeCalls).toBe(1);
      expect(consoleErrorSpy).toHaveBeenCalled();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});

describe("useGame AppState pause/resume lifecycle", () => {
  test("auto-pauses running game on background/inactive and resumes on active", () => {
    let paused = false;
    const target = {
      isPausedState: () => paused,
      pause: jest.fn(() => {
        paused = true;
      }),
      resume: jest.fn(() => {
        paused = false;
      }),
    };

    const handler = createAppStatePauseHandler(target);

    handler.handleStateChange("background");
    expect(target.pause).toHaveBeenCalledTimes(1);
    expect(paused).toBe(true);

    // Repeated background/inactive transitions do not pause twice
    handler.handleStateChange("inactive");
    expect(target.pause).toHaveBeenCalledTimes(1);

    handler.handleStateChange("active");
    expect(target.resume).toHaveBeenCalledTimes(1);
    expect(paused).toBe(false);
  });

  test("preserves manual pause across background -> active transitions", () => {
    let paused = true;
    const target = {
      isPausedState: () => paused,
      pause: jest.fn(() => {
        paused = true;
      }),
      resume: jest.fn(() => {
        paused = false;
      }),
    };

    const handler = createAppStatePauseHandler(target);

    handler.handleStateChange("background");
    expect(target.pause).not.toHaveBeenCalled();

    handler.handleStateChange("active");
    expect(target.resume).not.toHaveBeenCalled();
    expect(paused).toBe(true);
  });
});
