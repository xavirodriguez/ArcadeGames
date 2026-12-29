import type { IAudioPlayer } from "./IAudioPlayer";

/**
 * Runtime modulation state fed into {@link ContinuousAudioLoopController.update}.
 * @public
 */
export interface ContinuousLoopModulationState {
  /** Normalized speed ratio in `[0, 1]`. */
  readonly speedRatio: number;
  /** Whether the entity/vehicle is actively drifting/skidding. */
  readonly isDrifting?: boolean;
  /** Whether turbo/boost is currently engaged. */
  readonly isTurbo?: boolean;
  /** When `true`, mutes/pauses modulation cleanly without stopping the underlying cue reference. */
  readonly isPaused?: boolean;
}

/**
 * Tuning config mapping {@link ContinuousLoopModulationState} to smoothed `volume` and `playbackRate`.
 * @public
 */
export interface ContinuousAudioLoopConfig {
  /** Loop cue ID registered on the underlying `IAudioPlayer`. */
  readonly cueId: string;
  /** Base volume when idle (`speedRatio === 0`). Defaults to `0.15`. */
  readonly baseVolume?: number;
  /** Volume added at full speed (`speedRatio === 1`). Defaults to `0.55`. */
  readonly speedVolumeGain?: number;
  /** Additional volume bonus while turbo is active. Defaults to `0.15`. */
  readonly turboVolumeBonus?: number;
  /** Additional volume bonus while drifting. Defaults to `0.08`. */
  readonly driftVolumeBonus?: number;
  /** Base playback rate when idle. Defaults to `0.85`. */
  readonly basePlaybackRate?: number;
  /** Playback rate added at full speed. Defaults to `0.85`. */
  readonly speedRateGain?: number;
  /** Additional playback rate bonus while turbo is active. Defaults to `0.35`. */
  readonly turboRateBonus?: number;
  /** Additional playback rate bonus while drifting. Defaults to `0.1`. */
  readonly driftRateBonus?: number;
  /** Exponential smoothing rate (1/s). Defaults to `10`. */
  readonly smoothingRate?: number;
}

/**
 * Reactive continuous audio loop controller (e.g. engine hum, thruster, skid) sitting
 * over {@link IAudioPlayer.playLoop} / `updateLoop` / `stopLoop`.
 * Zero per-frame allocations.
 * @public
 */
export class ContinuousAudioLoopController {
  private readonly player: IAudioPlayer;
  private readonly config: Required<ContinuousAudioLoopConfig>;
  private isPlaying = false;
  private currentVolume: number;
  private currentPlaybackRate: number;

  constructor(player: IAudioPlayer, config: ContinuousAudioLoopConfig) {
    this.player = player;
    this.config = {
      cueId: config.cueId,
      baseVolume: config.baseVolume ?? 0.15,
      speedVolumeGain: config.speedVolumeGain ?? 0.55,
      turboVolumeBonus: config.turboVolumeBonus ?? 0.15,
      driftVolumeBonus: config.driftVolumeBonus ?? 0.08,
      basePlaybackRate: config.basePlaybackRate ?? 0.85,
      speedRateGain: config.speedRateGain ?? 0.85,
      turboRateBonus: config.turboRateBonus ?? 0.35,
      driftRateBonus: config.driftRateBonus ?? 0.1,
      smoothingRate: config.smoothingRate ?? 10,
    };
    this.currentVolume = this.config.baseVolume;
    this.currentPlaybackRate = this.config.basePlaybackRate;
  }

  /** Starts the underlying loop if supported by the audio player. */
  public start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.player.playLoop?.(this.config.cueId, {
      volume: this.currentVolume,
      playbackRate: this.currentPlaybackRate,
    });
  }

  /** Stops the underlying loop if active. */
  public stop(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.player.stopLoop?.(this.config.cueId);
  }

  /** Smoothly modulates `volume` and `playbackRate` from the latest gameplay state. */
  public update(state: ContinuousLoopModulationState, deltaSeconds: number): { volume: number; playbackRate: number } {
    const ratio = Math.max(0, Math.min(1, Number.isFinite(state.speedRatio) ? state.speedRatio : 0));
    const targetVolume = state.isPaused
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            this.config.baseVolume +
              ratio * this.config.speedVolumeGain +
              (state.isTurbo ? this.config.turboVolumeBonus : 0) +
              (state.isDrifting ? this.config.driftVolumeBonus : 0)
          )
        );
    const targetRate = Math.max(
      0.25,
      Math.min(
        4.0,
        this.config.basePlaybackRate +
          ratio * this.config.speedRateGain +
          (state.isTurbo ? this.config.turboRateBonus : 0) +
          (state.isDrifting ? this.config.driftRateBonus : 0)
      )
    );

    const alpha = deltaSeconds > 0 ? 1 - Math.exp(-this.config.smoothingRate * deltaSeconds) : 1;
    this.currentVolume += (targetVolume - this.currentVolume) * alpha;
    this.currentPlaybackRate += (targetRate - this.currentPlaybackRate) * alpha;

    if (this.isPlaying) {
      this.player.updateLoop?.(this.config.cueId, {
        volume: this.currentVolume,
        playbackRate: this.currentPlaybackRate,
      });
    }

    return { volume: this.currentVolume, playbackRate: this.currentPlaybackRate };
  }
}
