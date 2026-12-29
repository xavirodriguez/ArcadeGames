import { AudioCueController } from "../AudioCueController";
import { NullAudioPlayer } from "../IAudioPlayer";
import type { AudioPlayOptions } from "../AudioTypes";

class RecordingAudioPlayer extends NullAudioPlayer {
  public readonly calls: Array<{ id: string; options?: AudioPlayOptions }> = [];

  public override playSFX(id: string, options?: AudioPlayOptions): void {
    this.calls.push({ id, options });
  }
}

function createMockPlayer(): RecordingAudioPlayer {
  return new RecordingAudioPlayer();
}

describe("AudioCueController", () => {
  it("throttles repeated cues within minIntervalMs and applies renderRandom pitch jitter", () => {
    let nowMs = 100;
    const player = createMockPlayer();
    const controller = new AudioCueController(player, {
      now: () => nowMs,
      random: { next: () => 0.75 }, // (0.75 * 2 - 1) = +0.5
      policies: {
        shoot: {
          minIntervalMs: 50,
          pitchRange: 0.1,
          volume: 0.8,
        },
      },
    });

    const first = controller.play("shoot");
    expect(first.played).toBe(true);
    expect(first.playbackRate).toBeCloseTo(1.05, 5);
    expect(first.volume).toBe(0.8);

    nowMs = 120;
    expect(controller.play("shoot")).toEqual({ played: false, reason: "throttled" });

    nowMs = 155;
    expect(controller.play("shoot").played).toBe(true);
    expect(player.calls).toHaveLength(2);
  });

  it("enforces global voice cap with priority-based stealing and drops lower-priority cues", () => {
    let nowMs = 0;
    const player = createMockPlayer();
    const controller = new AudioCueController(player, {
      maxConcurrentVoices: 2,
      defaultVoiceDurationMs: 500,
      now: () => nowMs,
      policies: {
        spark: { priority: 1 },
        explosion: { priority: 10 },
      },
    });

    expect(controller.play("explosion").played).toBe(true);
    nowMs = 10;
    expect(controller.play("explosion").played).toBe(true);
    expect(controller.getActiveVoiceCount()).toBe(2);

    // Lower-priority cue cannot steal higher-priority explosion voices.
    nowMs = 20;
    expect(controller.play("spark")).toEqual({ played: false, reason: "global-voice-limit" });

    // Equal-or-higher priority steals the oldest active voice.
    const stolen = controller.play("explosion");
    expect(stolen.played).toBe(true);
    expect(stolen.stolenVoice).toBe(true);
    expect(controller.getActiveVoiceCount()).toBe(2);

    // After expiration, voices clear automatically.
    nowMs = 600;
    expect(controller.getActiveVoiceCount()).toBe(0);
    expect(controller.play("spark").played).toBe(true);
  });
});
