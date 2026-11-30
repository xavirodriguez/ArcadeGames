import { System, World } from "@tiny-aster/core";
import type { OutrunComponentRegistry, OutrunEventRegistry, RaceStateComponent } from "../types/OutrunTypes";
import { resolveOutrunSystemContext } from "./OutrunSystemUtils";

/**
 * Manages audio playback for Out Run: continuous engine loop with pitch tied to speed,
 * skid loop during off-road driving, and one-shot SFX for race events.
 */
export class OutrunAudioSystem extends System<OutrunComponentRegistry, OutrunEventRegistry> {
  private audio: any;
  private engineRunning = false;
  private skidRunning = false;
  private lastGearIndex = 0;
  private countdownPlayed = false;
  private goPlayed = false;
  private checkpointCount = 0;
  private lastPhase: string | null = null;

  constructor(audio: any) {
    super();
    this.audio = audio;
  }

  public override update(
    world: World<OutrunComponentRegistry, OutrunEventRegistry>,
    deltaTime: number
  ): void {
    if (!this.audio) return;

    const state = world.getSingleton("RaceState") as RaceStateComponent | undefined;
    if (!state) return;

    const phase = state.racePhase ?? "racing";

    // Phase transition handling
    if (phase !== this.lastPhase) {
      if (phase === "countdown" && !this.countdownPlayed) {
        this.audio.playSFX?.("race_countdown");
        this.countdownPlayed = true;
      }
      if (phase === "racing" && this.lastPhase === "countdown" && !this.goPlayed) {
        this.audio.playSFX?.("race_go");
        this.goPlayed = true;
      }
      if (phase === "finished" && this.engineRunning) {
        this.stopAllLoops();
      }
    }
    this.lastPhase = phase;

    // Handle countdown phase - no engine
    if (phase === "countdown") {
      return;
    }

    if (phase === "finished") {
      this.stopAllLoops();
      return;
    }

    // Racing phase
    if (!this.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.engineRunning = true;
    }

    // Update engine pitch based on speed
    const speedRatio = (state.speed ?? 0) / 12000; // maxSpeed default
    const playbackRate = 0.8 + speedRatio * 1.2; // 0.8x to 2.0x
    this.audio.updateLoop?.("engine_idle", { playbackRate, volume: 0.3 + speedRatio * 0.2 });

    // Gear shift detection (every ~20% speed increase)
    const gearIndex = Math.floor(speedRatio * 5);
    if (gearIndex > this.lastGearIndex && speedRatio > 0.1) {
      this.audio.playSFX?.("gear_shift");
      this.lastGearIndex = gearIndex;
    }
    if (speedRatio < 0.05) {
      this.lastGearIndex = 0;
    }

    // Skid detection (off-road or high lateral speed)
    const isSkidding = Math.abs(state.playerX ?? 0) > 1.0;
    if (isSkidding && !this.skidRunning) {
      this.audio.playLoop?.("skid_loop", { volume: 0.5 });
      this.skidRunning = true;
    } else if (!isSkidding && this.skidRunning) {
      this.audio.stopLoop?.("skid_loop");
      this.skidRunning = false;
    }

    // Scrape detection (off-road at high speed)
    if (isSkidding && (state.speed ?? 0) > 6000) {
      // Play scrape occasionally (cooldown handled by preset)
      this.audio.playSFX?.("car_scrape");
    }

    // Checkpoint detection
    const cp = state.checkpointsPassed ?? 0;
    if (cp > this.checkpointCount) {
      this.audio.playSFX?.("checkpoint");
      this.checkpointCount = cp;
    }
  }

  private stopAllLoops(): void {
    if (this.engineRunning) {
      this.audio.stopLoop?.("engine_idle");
      this.engineRunning = false;
    }
    if (this.skidRunning) {
      this.audio.stopLoop?.("skid_loop");
      this.skidRunning = false;
    }
  }

  // Lifecycle hooks called by OutrunGame
  public onPause(): void {
    this.stopAllLoops();
  }

  public onResume(state: RaceStateComponent): void {
    const phase = state?.racePhase ?? "racing";
    if (phase === "racing" && !this.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.engineRunning = true;
    }
  }

  public onRestart(): void {
    this.stopAllLoops();
    this.engineRunning = false;
    this.skidRunning = false;
    this.lastGearIndex = 0;
    this.countdownPlayed = false;
    this.goPlayed = false;
    this.checkpointCount = 0;
  }
}
