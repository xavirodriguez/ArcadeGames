import { System, World, IAudioPlayer } from "@arcadekernel/core";
import type { RacingComponentRegistry, RacingEventRegistry } from "../types/RacingRegistry";
import type { RacingConfig } from "../types/RacingConfigSchema";
import { createRaceAudioState, updateRaceAudioPhase, updateRaceEngineAudio } from "../../shared/audio/RaceAudio";

export class RacingAudioSystem extends System<RacingComponentRegistry, RacingEventRegistry> {
  private audio: IAudioPlayer;
  private readonly audioState = createRaceAudioState();
  private skidRunning = false;
  private scrapeRunning = false;
  private offTrackRunning = false;
  private lastLap = 0;

  constructor(audio: IAudioPlayer) {
    super();
    this.audio = audio;
  }

  public override update(
    world: World<RacingComponentRegistry, RacingEventRegistry>,
    _deltaTime: number
  ): void {
    if (!this.audio) return;

    const state = world.getSingleton("RacingState");
    if (!state) return;

    const phase = state.phase ?? "countdown";

    // Phase transitions
    const action = updateRaceAudioPhase(this.audioState, phase, this.audio, () => this.stopAllLoops());
    if (action !== "racing") return;

    // Wall scrape loop
    const wallContact = world.getResource<boolean>("RacingWallContact") === true;
    if (wallContact && !this.scrapeRunning) {
      this.audio.playLoop?.("car_scrape_wall", { volume: 0.5 });
      this.scrapeRunning = true;
    } else if (!wallContact && this.scrapeRunning) {
      this.audio.stopLoop?.("car_scrape_wall");
      this.scrapeRunning = false;
    }
    const carEntity = world.query("LocalPlayer", "Transform", "Velocity")[0];
    const velocity = carEntity !== undefined ? world.getComponent(carEntity, "Velocity") : null;
    const vx = velocity?.vx ?? 0;
    const vy = velocity?.vy ?? 0;
    const speed = Math.sqrt(vx * vx + vy * vy);
    const maxSpeed = 2000;
    const speedRatio = Math.min(1, speed / maxSpeed);

    if (!this.audioState.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.audioState.engineRunning = true;
    }
    updateRaceEngineAudio(this.audioState, this.audio, speedRatio);

    // Skid detection (high steering at speed). Steering lives on the Input
    // component axes — the same source computeCarPhysics() consumes — since
    // CarComponent does not store a steering field.
    const inputComp = carEntity !== undefined ? world.getComponent(carEntity, "Input") : null;
    const steering = inputComp?.axes?.moveX ?? 0;
    const skidding = Math.abs(steering) > 0.6 && speedRatio > 0.4;
    if (skidding && !this.skidRunning) {
      this.audio.playLoop?.("skid_loop", { volume: 0.5 });
      this.skidRunning = true;
    } else if (!skidding && this.skidRunning) {
      this.audio.stopLoop?.("skid_loop");
      this.skidRunning = false;
    }
  }

  public override onRegister(world: World<RacingComponentRegistry, RacingEventRegistry>): void {
    const bus = world.getEventBus();
    if (!bus) return;

    bus.on("race:countdown", (event: { remaining: number }) => {
      if (event.remaining > 0) {
        this.audio?.playSFX?.("countdown_beep");
      }
    });

    bus.on("racing:checkpoint", () => {
      this.audio?.playSFX?.("checkpoint");
    });

    bus.on("lap:completed", (event: { lap: number; lapTime: number }) => {
      const state = world.getSingleton("RacingState");
      const totalLaps = state?.totalLaps ?? 3;
      if (event.lap >= totalLaps) {
        this.audio?.playSFX?.("final_lap");
      } else {
        this.audio?.playSFX?.("lap_complete");
      }
    });

    bus.on("race:finished", () => {
      this.audio?.playSFX?.("race_finished");
      this.stopAllLoops();
    });
  }

  private stopAllLoops(): void {
    if (this.audioState.engineRunning) {
      this.audio?.stopLoop?.("engine_idle");
      this.audioState.engineRunning = false;
    }
    if (this.skidRunning) {
      this.audio?.stopLoop?.("skid_loop");
      this.skidRunning = false;
    }
    if (this.scrapeRunning) {
      this.audio?.stopLoop?.("car_scrape_wall");
      this.scrapeRunning = false;
    }
    if (this.offTrackRunning) {
      this.audio?.stopLoop?.("off_track_grass");
      this.offTrackRunning = false;
    }
  }

  public dispose(): void {
    this.stopAllLoops();
  }
}
