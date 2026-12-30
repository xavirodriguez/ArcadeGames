import { NullAudioPlayer, type IAudioPlayer } from "../IAudioPlayer";
import { WebAudioPlayer } from "../WebAudioPlayer";
import type { AudioAssetSource, AudioPlayOptions, LoopPlayOptions } from "../AudioTypes";

describe("IAudioPlayer typed contracts (ADR-008)", () => {
  test("NullAudioPlayer and WebAudioPlayer satisfy IAudioPlayer", () => {
    const players: IAudioPlayer[] = [new NullAudioPlayer(), new WebAudioPlayer()];
    expect(players).toHaveLength(2);
  });

  test("loadSFX and playBGM accept every AudioAssetSource shape", async () => {
    const player = new NullAudioPlayer();
    const sources: AudioAssetSource[] = [
      "assets/audio/laser.wav",
      42,
      { uri: "assets/audio/laser.wav" },
      { path: 42 },
      { source: "laser" },
    ];

    for (const source of sources) {
      await expect(player.loadSFX("laser", source)).resolves.toBeUndefined();
      expect(() => player.playBGM("laser", source)).not.toThrow();
    }
  });

  test("playSFX, playLoop and updateLoop accept their typed option subsets", () => {
    const player = new NullAudioPlayer();
    const options: AudioPlayOptions = {
      volume: 0.8,
      pitchRange: 0.05,
      cooldownMs: 60,
      detune: 10,
      playbackRate: 1.1,
    };
    const loopOptions: LoopPlayOptions = { volume: 0.4, playbackRate: 1.0 };

    const handle = player.playSFX("laser", options);
    expect(handle).toBeUndefined();
    expect(() => player.stopSFX?.("laser", handle ?? undefined)).not.toThrow();
    expect(() => player.playLoop?.("engine", loopOptions)).not.toThrow();
    expect(() => player.updateLoop?.("engine", { volume: 0.2 })).not.toThrow();
  });

  test("playback options are rejected where an asset source is required", () => {
    const player = new NullAudioPlayer();
    const options: AudioPlayOptions = { volume: 0.5 };

    // @ts-expect-error AudioPlayOptions is not an AudioAssetSource
    void player.loadSFX("laser", options);
    // @ts-expect-error Playback options object literal is not an AudioAssetSource
    void player.playBGM("bgm", { volume: 0.5 });
    // @ts-expect-error Source string is not AudioPlayOptions
    void player.playSFX("laser", "/assets/audio/laser.wav");
  });
});
