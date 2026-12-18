import { System, World } from "@tiny-aster/core";
import type { OutrunComponentRegistry, OutrunEventRegistry, RaceStateComponent } from "../types/OutrunTypes";
import { resolveOutrunSystemContext } from "./OutrunSystemUtils";
import { createRaceAudioState, updateRaceAudioPhase, updateRaceEngineAudio } from "../../shared/audio/RaceAudio";

/**
 * Manages audio playback for Out Run: continuous engine loop with pitch tied to speed,
 * skid loop during off-road driving, and one-shot SFX for race events.
 */
export class OutrunAudioSystem extends System<OutrunComponentRegistry, OutrunEventRegistry> {
  private audio: any;
  private readonly audioState = createRaceAudioState();
  private skidRunning = false;
  private checkpointCount = 0;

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
    const action = updateRaceAudioPhase(
      this.audioState,
      phase,
      this.audio,
      () => this.stopAllLoops(),
      () => this.audio.playSFX?.("race_countdown")
    );

    // Handle countdown phase - no engine
    if (action !== "racing") {
      return;
    }

    // Racing phase
    if (!this.audioState.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.audioState.engineRunning = true;
    }

    // Update engine pitch based on speed
    const speedRatio = (state.speed ?? 0) / 12000; // maxSpeed default
    updateRaceEngineAudio(this.audioState, this.audio, speedRatio);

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
    if (this.audioState.engineRunning) {
      this.audio.stopLoop?.("engine_idle");
      this.audioState.engineRunning = false;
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
    if (phase === "racing" && !this.audioState.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.audioState.engineRunning = true;
    }
  }

  public onRestart(): void {
    this.stopAllLoops();
    this.audioState.engineRunning = false;
    this.audioState.lastGearIndex = 0;
    this.audioState.countdownPlayed = false;
    this.audioState.goPlayed = false;
    this.skidRunning = false;
    this.checkpointCount = 0;
  }
}
