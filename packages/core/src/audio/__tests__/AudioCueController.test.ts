import { AudioCueController } from "../AudioCueController";
import { NullAudioPlayer } from "../IAudioPlayer";
import type { AudioPlayOptions, AudioVoiceHandle } from "../AudioTypes";

class RecordingAudioPlayer extends NullAudioPlayer {
  public readonly calls: Array<{ id: string; options?: AudioPlayOptions; handle: AudioVoiceHandle }> = [];
  public readonly stopCalls: Array<{ id: string; voiceHandle?: AudioVoiceHandle }> = [];
  private nextHandle = 1;

  public override playSFX(id: string, options?: AudioPlayOptions): AudioVoiceHandle {
    const handle = this.nextHandle++;
    this.calls.push({ id, options, handle });
    return handle;
  }

  public override stopSFX(id: string, voiceHandle?: AudioVoiceHandle): void {
    this.stopCalls.push({ id, voiceHandle });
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
    expect(player.stopCalls).toHaveLength(0);

    // Equal-or-higher priority steals and stops the oldest active voice (handle 1).
    const stolen = controller.play("explosion");
    expect(stolen.played).toBe(true);
    expect(stolen.stolenVoice).toBe(true);
    expect(controller.getActiveVoiceCount()).toBe(2);
    expect(player.stopCalls).toEqual([{ id: "explosion", voiceHandle: 1 }]);

    // After expiration, voices clear automatically without stealing or extra stops.
    nowMs = 600;
    expect(controller.getActiveVoiceCount()).toBe(0);
    expect(controller.play("spark").played).toBe(true);
    expect(player.stopCalls).toEqual([{ id: "explosion", voiceHandle: 1 }]);
  });

  it("stops the oldest voice of the same cue when per-cue maxVoices is reached", () => {
    let nowMs = 0;
    const player = createMockPlayer();
    const controller = new AudioCueController(player, {
      maxConcurrentVoices: 8,
      defaultVoiceDurationMs: 500,
      now: () => nowMs,
      policies: {
        laser: { maxVoices: 2, priority: 5 },
      },
    });

    expect(controller.play("laser").played).toBe(true); // handle 1
    nowMs = 10;
    expect(controller.play("laser").played).toBe(true); // handle 2
    nowMs = 20;
    const third = controller.play("laser"); // steals handle 1, starts handle 3
    expect(third.played).toBe(true);
    expect(third.stolenVoice).toBe(true);
    expect(controller.getActiveVoiceCount("laser")).toBe(2);
    expect(player.stopCalls).toEqual([{ id: "laser", voiceHandle: 1 }]);
  });

  it("steals lower-priority voices across mixed cues and stops active voices on reset", () => {
    let nowMs = 0;
    const player = createMockPlayer();
    const controller = new AudioCueController(player, {
      maxConcurrentVoices: 2,
      defaultVoiceDurationMs: 300,
      now: () => nowMs,
      policies: {
        ambience: { priority: 1, minIntervalMs: 100 },
        boss: { priority: 10 },
      },
    });

    controller.play("ambience"); // handle 1 (expires at 300)
    nowMs = 200;
    controller.play("ambience"); // handle 2 (expires at 500)
    nowMs = 250;
    const boss = controller.play("boss"); // steals handle 1 (expires at 550)
    expect(boss.stolenVoice).toBe(true);
    expect(player.stopCalls).toEqual([{ id: "ambience", voiceHandle: 1 }]);

    // Advance past handle 2 expiration (500), keeping handle 3 (boss) active.
    nowMs = 520;
    controller.reset();
    expect(controller.getActiveVoiceCount()).toBe(0);
    // Only handle 3 was still active at reset time; expired handle 2 is not stopped again.
    expect(player.stopCalls).toEqual([
      { id: "ambience", voiceHandle: 1 },
      { id: "boss", voiceHandle: 3 },
    ]);

    // Cooldowns were cleared by reset so ambience plays immediately.
    expect(controller.play("ambience").played).toBe(true);
  });

  it("rejects playback cleanly when maxVoices or maxConcurrentVoices is zero", () => {
    const player = createMockPlayer();
    const zeroCueController = new AudioCueController(player, {
      policies: { muted: { maxVoices: 0 } },
    });
    expect(zeroCueController.play("muted")).toEqual({ played: false, reason: "cue-voice-limit" });

    const zeroGlobalController = new AudioCueController(player, {
      maxConcurrentVoices: 0,
    });
    expect(zeroGlobalController.play("laser")).toEqual({ played: false, reason: "global-voice-limit" });
    expect(player.calls).toHaveLength(0);
  });
});
