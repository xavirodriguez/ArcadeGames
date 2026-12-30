import type { IAudioPlayer } from "./IAudioPlayer";
import type { AudioPlayOptions, AudioVoiceHandle } from "./AudioTypes";

/**
 * Minimal random source compatible with `world.renderRandom` (never use `gameplayRandom` for audio variation).
 * @public
 */
export interface AudioRandomSource {
  next(): number;
}

/**
 * Policy for a single audio cue managed by {@link AudioCueController}.
 * @public
 */
export interface AudioCuePolicy {
  /** Minimum interval in milliseconds before the same cue may re-trigger. */
  readonly minIntervalMs?: number;
  /** Maximum simultaneous active voices allowed for this cue. */
  readonly maxVoices?: number;
  /** Voice priority used when stealing or dropping voices at global capacity. */
  readonly priority?: number;
  /** Estimated voice duration in milliseconds used to expire finished voices. */
  readonly voiceDurationMs?: number;
  /** Default volume scalar (`0..1`). */
  readonly volume?: number;
  /** Base playback rate multiplier (defaults to `1.0`). */
  readonly basePlaybackRate?: number;
  /** Bounded playback-rate jitter (e.g. `0.06` => `[0.94, 1.06]`) driven by `renderRandom`. */
  readonly pitchRange?: number;
}

/**
 * Explicit outcome returned by {@link AudioCueController.play}.
 * @public
 */
export interface AudioCuePlayResult {
  readonly played: boolean;
  readonly reason?: "throttled" | "cue-voice-limit" | "global-voice-limit";
  readonly playbackRate?: number;
  readonly volume?: number;
  readonly stolenVoice?: boolean;
}

/**
 * Configuration options for {@link AudioCueController}.
 * @public
 */
export interface AudioCueControllerConfig {
  /** Maximum total active voices across all cues (defaults to `12`). */
  readonly maxConcurrentVoices?: number;
  /** Default per-cue voice duration in milliseconds (defaults to `400`). */
  readonly defaultVoiceDurationMs?: number;
  /** Default per-cue policy definitions. */
  readonly policies?: Readonly<Record<string, AudioCuePolicy>>;
  /**
   * Presentation-only RNG used for bounded `playbackRate` variation (pass `world.renderRandom`).
   * Intentionally never falls back to `Math.random()` to keep behavior deterministic and isolated.
   */
  readonly random?: AudioRandomSource;
  /** Injectable millisecond clock (defaults to `performance.now` or `Date.now`). */
  readonly now?: () => number;
}

interface ManagedVoice {
  readonly cueId: string;
  readonly priority: number;
  readonly startedAt: number;
  readonly expiresAt: number;
  readonly voiceHandle?: AudioVoiceHandle;
}

function defaultNow(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

/**
 * Lightweight concurrency, throttling, and pitch-variation controller sitting over any {@link IAudioPlayer}.
 * Designed so Web Audio and Expo Audio backends share the exact same cue arbitration policy
 * without touching authoritative `gameplayRandom`.
 * @public
 */
export class AudioCueController {
  private readonly player: IAudioPlayer;
  private readonly maxConcurrentVoices: number;
  private readonly defaultVoiceDurationMs: number;
  private readonly policies = new Map<string, AudioCuePolicy>();
  private readonly lastPlayedAt = new Map<string, number>();
  private readonly random?: AudioRandomSource;
  private readonly now: () => number;
  private activeVoices: ManagedVoice[] = [];

  constructor(player: IAudioPlayer, config: AudioCueControllerConfig = {}) {
    this.player = player;
    this.maxConcurrentVoices = config.maxConcurrentVoices ?? 12;
    this.defaultVoiceDurationMs = config.defaultVoiceDurationMs ?? 400;
    this.random = config.random;
    this.now = config.now ?? defaultNow;

    if (config.policies) {
      for (const [cueId, policy] of Object.entries(config.policies)) {
        this.policies.set(cueId, policy);
      }
    }
  }

  /** Registers or overrides the arbitration policy for a cue identifier. */
  public setPolicy(cueId: string, policy: AudioCuePolicy): void {
    this.policies.set(cueId, policy);
  }

  /** Returns the current number of non-expired active voices tracked by the controller. */
  public getActiveVoiceCount(cueId?: string): number {
    this.pruneExpired(this.now());
    if (cueId === undefined) return this.activeVoices.length;
    let count = 0;
    for (let i = 0; i < this.activeVoices.length; i++) {
      if (this.activeVoices[i].cueId === cueId) count++;
    }
    return count;
  }

  /** Clears tracked cooldowns and stops any active tracked voices (e.g. on pause/scene teardown). */
  public reset(): void {
    this.pruneExpired(this.now());
    for (let i = 0; i < this.activeVoices.length; i++) {
      const voice = this.activeVoices[i];
      this.player.stopSFX?.(voice.cueId, voice.voiceHandle);
    }
    this.activeVoices = [];
    this.lastPlayedAt.clear();
  }

  /**
   * Attempts to play `cueId` according to its throttling, voice-cap, and priority policy.
   */
  public play(cueId: string, overrides?: AudioPlayOptions): AudioCuePlayResult {
    const timestamp = this.now();
    this.pruneExpired(timestamp);

    const policy = this.policies.get(cueId);
    const minIntervalMs = overrides?.cooldownMs ?? policy?.minIntervalMs ?? 0;
    const lastTime = this.lastPlayedAt.get(cueId);
    if (minIntervalMs > 0 && lastTime !== undefined && timestamp - lastTime < minIntervalMs) {
      return { played: false, reason: "throttled" };
    }

    const priority = policy?.priority ?? 0;
    let stolenVoice = false;

    // Enforce per-cue voice cap (steal oldest voice of the same cue).
    if (policy?.maxVoices !== undefined) {
      if (policy.maxVoices <= 0) {
        return { played: false, reason: "cue-voice-limit" };
      }
      let cueCount = 0;
      let oldestIndex = -1;
      for (let i = 0; i < this.activeVoices.length; i++) {
        const voice = this.activeVoices[i];
        if (voice.cueId === cueId) {
          cueCount++;
          if (oldestIndex === -1 || voice.startedAt < this.activeVoices[oldestIndex].startedAt) {
            oldestIndex = i;
          }
        }
      }
      if (cueCount >= policy.maxVoices) {
        if (oldestIndex === -1) {
          return { played: false, reason: "cue-voice-limit" };
        }
        this.stealVoiceAt(oldestIndex);
        stolenVoice = true;
      }
    }

    // Enforce global voice cap (steal lowest-priority, then oldest; drop if all higher priority).
    if (this.maxConcurrentVoices <= 0) {
      return { played: false, reason: "global-voice-limit" };
    }
    if (this.activeVoices.length >= this.maxConcurrentVoices) {
      let victimIndex = -1;
      for (let i = 0; i < this.activeVoices.length; i++) {
        const candidate = this.activeVoices[i];
        if (victimIndex === -1) {
          victimIndex = i;
          continue;
        }
        const victim = this.activeVoices[victimIndex];
        if (
          candidate.priority < victim.priority ||
          (candidate.priority === victim.priority && candidate.startedAt < victim.startedAt)
        ) {
          victimIndex = i;
        }
      }

      if (victimIndex === -1 || this.activeVoices[victimIndex].priority > priority) {
        return { played: false, reason: "global-voice-limit" };
      }
      this.stealVoiceAt(victimIndex);
      stolenVoice = true;
    }

    const baseRate = overrides?.playbackRate ?? policy?.basePlaybackRate ?? 1.0;
    const pitchRange = overrides?.pitchRange ?? policy?.pitchRange ?? 0;
    let playbackRate = baseRate;
    if (pitchRange > 0 && this.random) {
      const jitter = (this.random.next() * 2 - 1) * pitchRange;
      playbackRate = Math.max(0.25, Math.min(4.0, baseRate + jitter));
    }

    const volume = overrides?.volume ?? policy?.volume;
    const playOptions: AudioPlayOptions = {
      ...overrides,
      playbackRate,
      ...(volume !== undefined ? { volume } : {}),
    };

    const durationMs = policy?.voiceDurationMs ?? this.defaultVoiceDurationMs;
    const voiceHandle = this.player.playSFX(cueId, playOptions);
    this.lastPlayedAt.set(cueId, timestamp);
    this.activeVoices.push({
      cueId,
      priority,
      startedAt: timestamp,
      expiresAt: timestamp + durationMs,
      ...(typeof voiceHandle === "number" ? { voiceHandle } : {}),
    });

    return {
      played: true,
      playbackRate,
      volume,
      ...(stolenVoice ? { stolenVoice: true } : {}),
    };
  }

  private stealVoiceAt(index: number): void {
    const [victim] = this.activeVoices.splice(index, 1);
    if (victim) {
      this.player.stopSFX?.(victim.cueId, victim.voiceHandle);
    }
  }

  private pruneExpired(nowMs: number): void {
    if (this.activeVoices.length === 0) return;
    this.activeVoices = this.activeVoices.filter((voice) => voice.expiresAt > nowMs);
  }
}
