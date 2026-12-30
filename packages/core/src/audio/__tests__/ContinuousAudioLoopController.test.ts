import { ContinuousAudioLoopController } from "../ContinuousAudioLoopController";
import { NullAudioPlayer, type IAudioPlayer } from "../IAudioPlayer";
import type { LoopPlayOptions } from "../AudioTypes";

class LoopRecorderPlayer extends NullAudioPlayer {
  public readonly playCalls: Array<{ id: string; options?: LoopPlayOptions }> = [];
  public readonly updateCalls: Array<{ id: string; options?: LoopPlayOptions }> = [];
  public readonly stopCalls: string[] = [];

  public override playLoop(id: string, options?: LoopPlayOptions): void {
    this.playCalls.push({ id, options: options ? { ...options } : undefined });
  }

  public override updateLoop(id: string, options?: LoopPlayOptions): void {
    this.updateCalls.push({ id, options: options ? { ...options } : undefined });
  }

  public override stopLoop(id: string): void {
    this.stopCalls.push(id);
  }
}

describe("ContinuousAudioLoopController", () => {
  it("keeps start() and stop() idempotent and ignores updateLoop while stopped", () => {
    const player = new LoopRecorderPlayer();
    const ctrl = new ContinuousAudioLoopController(player, {
      cueId: "engine",
      baseVolume: 0.2,
      basePlaybackRate: 0.9,
    });

    // Updating while stopped still evolves internal state without calling updateLoop.
    const idleResult = ctrl.update({ speedRatio: 0.5 }, 0);
    expect(player.updateCalls).toHaveLength(0);
    expect(idleResult.volume).toBeGreaterThan(0.2);

    // Stopping before starting is a safe no-op.
    ctrl.stop();
    expect(player.stopCalls).toHaveLength(0);

    // Double start only triggers playLoop once.
    ctrl.start();
    ctrl.start();
    expect(player.playCalls).toHaveLength(1);
    expect(player.playCalls[0].id).toBe("engine");

    // Double stop only triggers stopLoop once.
    ctrl.stop();
    ctrl.stop();
    expect(player.stopCalls).toEqual(["engine"]);
  });

  it("clamps speedRatio (including NaN/Infinity/out-of-range) and output bounds", () => {
    const player = new LoopRecorderPlayer();
    const ctrl = new ContinuousAudioLoopController(player, {
      cueId: "thruster",
      baseVolume: 0.5,
      speedVolumeGain: 0.8,
      turboVolumeBonus: 0.4,
      basePlaybackRate: 0.5,
      speedRateGain: 4.0,
      turboRateBonus: 1.0,
    });
    ctrl.start();

    // Non-finite or negative speedRatio clamps to 0 -> base values.
    const nanState = ctrl.update({ speedRatio: Number.NaN }, 0);
    expect(nanState.volume).toBeCloseTo(0.5, 5);
    expect(nanState.playbackRate).toBeCloseTo(0.5, 5);

    const negState = ctrl.update({ speedRatio: -5 }, 0);
    expect(negState.volume).toBeCloseTo(0.5, 5);
    expect(negState.playbackRate).toBeCloseTo(0.5, 5);

    // Excessive speedRatio + turbo clamps volume <= 1.0 and playbackRate <= 4.0.
    const maxState = ctrl.update({ speedRatio: 99, isTurbo: true }, 0);
    expect(maxState.volume).toBe(1);
    expect(maxState.playbackRate).toBe(4.0);
  });

  it("smoothly ramps toward targets over positive deltaSeconds and mutes cleanly while paused", () => {
    const player = new LoopRecorderPlayer();
    const ctrl = new ContinuousAudioLoopController(player, {
      cueId: "skid",
      baseVolume: 0.1,
      speedVolumeGain: 0.7,
      basePlaybackRate: 0.8,
      speedRateGain: 0.8,
      smoothingRate: 10,
    });
    ctrl.start();

    const step1 = ctrl.update({ speedRatio: 1 }, 0.05);
    const step2 = ctrl.update({ speedRatio: 1 }, 0.05);
    expect(step1.volume).toBeGreaterThan(0.1);
    expect(step1.volume).toBeLessThan(step2.volume);
    expect(step2.volume).toBeLessThan(0.8);

    // Pausing drives volume toward 0 without calling stopLoop.
    const muted = ctrl.update({ speedRatio: 1, isPaused: true }, 0);
    expect(muted.volume).toBe(0);
    expect(player.stopCalls).toHaveLength(0);

    // Resuming from pause restores modulation smoothly.
    const resumed = ctrl.update({ speedRatio: 0.5, isPaused: false }, 0);
    expect(resumed.volume).toBeCloseTo(0.45, 5);
    expect(player.updateCalls.length).toBe(4);
  });

  it("operates safely on IAudioPlayer implementations without optional loop methods", () => {
    const minimalPlayer: IAudioPlayer = {
      loadSFX: async () => undefined,
      playSFX: () => undefined,
      playBGM: () => undefined,
      stopBGM: () => undefined,
      pauseBGM: () => undefined,
      setMasterVolume: () => undefined,
      setSFXVolume: () => undefined,
      setBGMVolume: () => undefined,
      playSpatialSFX: () => undefined,
    };

    const ctrl = new ContinuousAudioLoopController(minimalPlayer, { cueId: "engine" });
    expect(() => {
      ctrl.start();
      ctrl.update({ speedRatio: 0.75, isDrifting: true }, 0.016);
      ctrl.stop();
    }).not.toThrow();
  });
});
