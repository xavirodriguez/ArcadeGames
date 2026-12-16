import { System, World, IAudioPlayer } from "@tiny-aster/core";
import type { RacingComponentRegistry, RacingEventRegistry } from "../types/RacingRegistry";
import type { RacingConfig } from "../types/RacingConfigSchema";

export class RacingAudioSystem extends System<RacingComponentRegistry, RacingEventRegistry> {
  private audio: IAudioPlayer;
  private engineRunning = false;
  private skidRunning = false;
  private scrapeRunning = false;
  private offTrackRunning = false;
  private lastGearIndex = 0;
  private countdownPlayed = false;
  private goPlayed = false;
  private lastPhase: string | null = null;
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
    if (phase !== this.lastPhase) {
      if (phase === "countdown" && !this.countdownPlayed) {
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

    if (phase === "countdown") return;
    if (phase === "finished") {
      this.stopAllLoops();
      return;
    }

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

    if (!this.engineRunning) {
      this.audio.playLoop?.("engine_idle", { volume: 0.4, playbackRate: 1.0 });
      this.engineRunning = true;
    }
    const playbackRate = 0.8 + speedRatio * 1.2;
    this.audio.updateLoop?.("engine_idle", { playbackRate, volume: 0.3 + speedRatio * 0.2 });

    // Gear shift
    const gearIndex = Math.floor(speedRatio * 5);
    if (gearIndex > this.lastGearIndex && speedRatio > 0.1) {
      this.audio.playSFX?.("gear_shift");
      this.lastGearIndex = gearIndex;
    }
    if (speedRatio < 0.05) this.lastGearIndex = 0;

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
    if (this.engineRunning) {
      this.audio?.stopLoop?.("engine_idle");
      this.engineRunning = false;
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
