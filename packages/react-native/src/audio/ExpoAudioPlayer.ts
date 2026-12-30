import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from "expo-audio";
import { AppState, type AppStateStatus, type NativeEventSubscription } from "react-native";
import {
  SHARED_AUDIO_MANIFEST,
  type AudioAssetDefinition,
  type AudioAssetSource,
  type AudioPlayOptions,
  type AudioVoiceHandle,
  type IAudioPlayer,
  type LoopPlayOptions
} from "@arcadekernel/core";
import { resolveNativeAudioSource } from "./nativeAudioManifest";

interface AudioPlayerWithPan extends AudioPlayer {
  pan?: number;
}

const MAX_SFX_POOL_SIZE = 4;

/**
 * Normalizes an audio asset source into the source shape accepted by `expo-audio`.
 *
 * @param source - Unified asset source (URL/path string, module ID, or descriptor with `uri | localUri | path | src | source | default` locator).
 * @returns Module ID, `{ uri }` object, or `null` when no usable locator is present.
 */
function toExpoAudioSource(source: AudioAssetSource): AudioSource {
  if (typeof source === "number") {
    return source;
  }
  if (typeof source === "string") {
    return { uri: source };
  }
  const locator =
    source.uri ??
    source.localUri ??
    source.path ??
    source.src ??
    source.source ??
    source.default;
  if (typeof locator === "number") {
    return locator;
  }
  if (typeof locator === "string") {
    return { uri: locator };
  }
  return null;
}

/**
 * Configures the native audio mode settings for Expo audio.
 *
 * @remarks
 * Sets silent mode playback, restricts background playback, and sets interruption handling to `doNotMix`.
 * @public
 */
export async function configureNativeAudioMode(): Promise<void> {
  try {
    if (typeof setAudioModeAsync === "function") {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: "doNotMix"
      });
    }
  } catch (e) {
    console.warn("[ExpoAudioPlayer] Failed to configure native audio mode:", e);
  }
}

/**
 * Native implementation of {@link IAudioPlayer} powered by `expo-audio`.
 *
 * @remarks
 * Designed for native React Native/Expo environments (iOS, Android, Hermes) where
 * Web Audio API (`window.AudioContext`) is unavailable. Manages preloaded sound effect
 * player pools, background music playback, volume controls, cooldown rate-limiting,
 * spatial audio panning, AppState lifecycle pause/resume, and resource disposal.
 *
 * @public
 */
export class ExpoAudioPlayer implements IAudioPlayer {
  private sfxPools = new Map<string, AudioPlayer[]>();
  private sfxPoolIndices = new Map<string, number>();
  private sfxSources = new Map<string, AudioSource>();
  private sfxLastPlayTime = new Map<string, number>();
  private activeSfxVoices = new Map<
    AudioVoiceHandle,
    { id: string; player: AudioPlayer | null; cancelled: boolean }
  >();
  private nextVoiceHandle = 1;
  private loopPlayers = new Map<string, AudioPlayer>();

  private bgmPlayer: AudioPlayer | null = null;
  private currentBgmUrl: string | null = null;
  private isBgmPlaying = false;
  private wasBgmPlayingBeforeBackground = false;
  private pausedLoopIdsOnBackground = new Set<string>();

  private masterVolume = 1.0;
  private sfxVolume = 0.85;
  private bgmVolume = 0.35;

  private appStateSubscription: NativeEventSubscription | null = null;

  constructor() {
    configureNativeAudioMode().catch(() => {});

    if (typeof AppState?.addEventListener === "function") {
      try {
        this.appStateSubscription = AppState.addEventListener("change", this.handleAppStateChange);
      } catch (_e) {
        // Safe fallback when AppState listener cannot be registered
      }
    }
  }

  /**
   * Handles React Native AppState changes to pause active BGM/loops on background and resume on active.
   */
  private handleAppStateChange = (nextAppState: AppStateStatus): void => {
    if (nextAppState === "background" || nextAppState === "inactive") {
      if (this.bgmPlayer && this.isBgmPlaying) {
        try {
          this.wasBgmPlayingBeforeBackground = true;
          this.isBgmPlaying = false;
          this.bgmPlayer.pause();
        } catch (_e) {
          // Defensive safe catch
        }
      }
      for (const [id, loopPlayer] of this.loopPlayers.entries()) {
        if (!this.pausedLoopIdsOnBackground.has(id)) {
          try {
            loopPlayer.pause();
            this.pausedLoopIdsOnBackground.add(id);
          } catch (_e) {
            // Defensive safe catch
          }
        }
      }
    } else if (nextAppState === "active") {
      configureNativeAudioMode().catch(() => {});
      if (this.wasBgmPlayingBeforeBackground && this.bgmPlayer) {
        try {
          this.bgmPlayer.play();
          this.isBgmPlaying = true;
        } catch (_e) {
          // Defensive safe catch
        }
      }
      this.wasBgmPlayingBeforeBackground = false;

      for (const id of this.pausedLoopIdsOnBackground) {
        const loopPlayer = this.loopPlayers.get(id);
        if (loopPlayer) {
          try {
            loopPlayer.play();
          } catch (_e) {
            // Defensive safe catch
          }
        }
      }
      this.pausedLoopIdsOnBackground.clear();
    }
  };

  /**
   * Preloads a sound effect using `expo-audio` and registers it in the sound player pool.
   *
   * @param id - Sound effect identifier.
   * @param source - Audio asset source: path/URI string, module ID, or `{ uri | path | source }` descriptor.
   *
   * @example
   * ```ts
   * await player.loadSFX("shoot", "/assets/audio/combat/shoot.wav");
   * ```
   */
  public async loadSFX(id: string, source: AudioAssetSource): Promise<void> {
    try {
      let sourcePathOrUri: AudioAssetSource = source;

      if (!sourcePathOrUri || sourcePathOrUri === id) {
        const manifestEntry = SHARED_AUDIO_MANIFEST.find((a: AudioAssetDefinition) => a.id === id);
        if (manifestEntry) {
          sourcePathOrUri = manifestEntry.path;
        } else {
          sourcePathOrUri = id;
        }
      }

      const sourceToLoad = toExpoAudioSource(resolveNativeAudioSource(sourcePathOrUri));
      this.sfxSources.set(id, sourceToLoad);

      const player = createAudioPlayer(sourceToLoad);
      if (player) {
        const pool = this.sfxPools.get(id) || [];
        pool.push(player);
        this.sfxPools.set(id, pool);
      }
    } catch (e) {
      console.warn(`[ExpoAudioPlayer] Failed to load/create AudioPlayer for SFX "${id}":`, e);
    }
  }

  /**
   * Triggers playback for a preloaded sound effect with cooldowns, volume scaling, pitch, and pooling.
   *
   * @param id - Sound effect identifier.
   * @param options - Playback options like volume, pitchRange, or cooldownMs.
   */
  public playSFX(id: string, options?: AudioPlayOptions): AudioVoiceHandle | void {
    const opts: AudioPlayOptions = options ?? {};

    const now = performance.now();
    if (opts.cooldownMs && opts.cooldownMs > 0) {
      const last = this.sfxLastPlayTime.get(id) || 0;
      if (now - last < opts.cooldownMs) {
        return;
      }
    }
    this.sfxLastPlayTime.set(id, now);

    const handle = this.nextVoiceHandle++;
    const pool = this.sfxPools.get(id);
    if (!pool || pool.length === 0) {
      const pendingVoice: { id: string; player: AudioPlayer | null; cancelled: boolean } = {
        id,
        player: null,
        cancelled: false,
      };
      this.activeSfxVoices.set(handle, pendingVoice);

      // Lazy attempt to load/create if sound was requested without prior loadSFX.
      // Load from the asset id (manifest lookup), never from playback options.
      this.loadSFX(id, id)
        .then(() => {
          const entry = this.activeSfxVoices.get(handle);
          if (!entry || entry.cancelled) {
            this.activeSfxVoices.delete(handle);
            return;
          }
          const loadedPool = this.sfxPools.get(id);
          if (loadedPool && loadedPool.length > 0) {
            const player = this.selectPlayerFromPool(id, loadedPool);
            entry.player = player;
            this.triggerPlayerSFX(id, player, opts);
          } else {
            this.activeSfxVoices.delete(handle);
          }
        })
        .catch((e) => {
          this.activeSfxVoices.delete(handle);
          console.warn(`[ExpoAudioPlayer] Failed lazy load for SFX "${id}":`, e);
        });
      return handle;
    }

    const player = this.selectPlayerFromPool(id, pool);
    this.activeSfxVoices.set(handle, { id, player, cancelled: false });
    this.triggerPlayerSFX(id, player, opts);
    return handle;
  }

  /**
   * Stops a specific SFX voice handle, or all active voices for `id` when no handle is given.
   */
  public stopSFX(id: string, voiceHandle?: AudioVoiceHandle): void {
    if (voiceHandle !== undefined) {
      const entry = this.activeSfxVoices.get(voiceHandle);
      if (!entry || entry.id !== id) return;
      entry.cancelled = true;
      this.activeSfxVoices.delete(voiceHandle);
      if (entry.player && !this.isPlayerHeldByOtherVoice(entry.player)) {
        this.pauseNativePlayer(entry.player);
      }
      return;
    }

    for (const [handle, entry] of Array.from(this.activeSfxVoices.entries())) {
      if (entry.id !== id) continue;
      entry.cancelled = true;
      this.activeSfxVoices.delete(handle);
      if (entry.player) {
        this.pauseNativePlayer(entry.player);
      }
    }

    const pool = this.sfxPools.get(id);
    if (pool) {
      for (const player of pool) {
        this.pauseNativePlayer(player);
      }
    }
  }

  private isPlayerHeldByOtherVoice(player: AudioPlayer): boolean {
    for (const entry of this.activeSfxVoices.values()) {
      if (!entry.cancelled && entry.player === player) {
        return true;
      }
    }
    return false;
  }

  private pauseNativePlayer(player: AudioPlayer): void {
    try {
      player.pause();
    } catch {
      // Defensive safe catch
    }
  }

  /**
   * Selects an available player from the pool, expanding the pool up to `MAX_SFX_POOL_SIZE` if needed.
   */
  private selectPlayerFromPool(id: string, pool: AudioPlayer[]): AudioPlayer {
    const currentIndex = this.sfxPoolIndices.get(id) || 0;
    let selectedPlayer = pool[currentIndex % pool.length];

    // Check if we can allocate a new player instance up to max pool size
    if (pool.length < MAX_SFX_POOL_SIZE) {
      const sourceToLoad = this.sfxSources.get(id);
      if (sourceToLoad !== undefined) {
        try {
          const newPlayer = createAudioPlayer(sourceToLoad);
          if (newPlayer) {
            pool.push(newPlayer);
            selectedPlayer = newPlayer;
          }
        } catch (_e) {
          // Fall back to round-robin selected player if allocation fails
        }
      }
    }

    this.sfxPoolIndices.set(id, currentIndex + 1);
    return selectedPlayer;
  }

  /**
   * Helper method to trigger playback on an `AudioPlayer` instance with applied options.
   */
  private triggerPlayerSFX(_id: string, player: AudioPlayer, opts: AudioPlayOptions): void {
    try {
      const targetVol = Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume * (opts.volume ?? 1.0)));
      player.volume = targetVol;

      let rate = opts.playbackRate ?? 1.0;
      if (opts.pitchRange && opts.pitchRange > 0) {
        const delta = (Math.random() * 2 - 1) * opts.pitchRange;
        rate *= 1.0 + delta;
      }

      if (typeof player.setPlaybackRate === "function") {
        player.setPlaybackRate(rate);
      } else {
        player.playbackRate = rate;
      }

      if (typeof player.seekTo === "function") {
        player.seekTo(0).catch(() => {});
      }
      player.play();
    } catch (e) {
      console.warn(`[ExpoAudioPlayer] Error playing SFX "${_id}":`, e);
    }
  }

  /**
   * Starts background music playback.
   *
   * @param id - Track identifier.
   * @param source - Optional audio asset source: URL/path string, module ID, or `{ uri | path | source }` descriptor.
   * Defaults to `id` (resolved through the native audio manifest).
   */
  public playBGM(id: string, source?: AudioAssetSource): void {
    const rawSource: AudioAssetSource = source ?? id;
    const url = typeof rawSource === "string" ? rawSource : String(id);

    if (this.currentBgmUrl === url && this.bgmPlayer) {
      try {
        this.bgmPlayer.play();
        this.isBgmPlaying = true;
      } catch (e) {
        console.warn(`[ExpoAudioPlayer] Error resuming BGM "${url}":`, e);
      }
      return;
    }

    this.stopBGM();

    try {
      this.currentBgmUrl = url;
      const sourceToLoad = toExpoAudioSource(resolveNativeAudioSource(rawSource));

      this.bgmPlayer = createAudioPlayer(sourceToLoad);
      if (this.bgmPlayer) {
        this.bgmPlayer.loop = true;
        this.bgmPlayer.volume = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume));
        this.bgmPlayer.play();
        this.isBgmPlaying = true;
      }
    } catch (e) {
      console.warn(`[ExpoAudioPlayer] Failed to play BGM "${url}":`, e);
    }
  }

  /**
   * Stops active background music and releases native resources.
   */
  public stopBGM(): void {
    if (this.bgmPlayer) {
      try {
        this.bgmPlayer.pause();
        if (typeof this.bgmPlayer.remove === "function") {
          this.bgmPlayer.remove();
        }
      } catch (_e) {
        // Defensive safe catch
      }
    }
    this.currentBgmUrl = null;
    this.bgmPlayer = null;
    this.isBgmPlaying = false;
    this.wasBgmPlayingBeforeBackground = false;
  }

  /**
   * Pauses active background music.
   */
  public pauseBGM(): void {
    this.isBgmPlaying = false;
    this.wasBgmPlayingBeforeBackground = false;
    if (this.bgmPlayer) {
      try {
        this.bgmPlayer.pause();
      } catch (_e) {
        // Defensive safe catch
      }
    }
  }

  /**
   * Sets the global master volume.
   *
   * @param v - Volume ratio between 0.0 and 1.0.
   */
  public setMasterVolume(v: number): void {
    this.masterVolume = Math.max(0, Math.min(1, v));
    if (this.bgmPlayer) {
      try {
        this.bgmPlayer.volume = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume));
      } catch (_e) {
        // Defensive safe catch
      }
    }
  }

  /**
   * Sets the sound effects (SFX) bus volume.
   *
   * @param v - Volume ratio between 0.0 and 1.0.
   */
  public setSFXVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
  }

  /**
   * Sets the background music (BGM) bus volume.
   *
   * @param v - Volume ratio between 0.0 and 1.0.
   */
  public setBGMVolume(v: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    if (this.bgmPlayer) {
      try {
        this.bgmPlayer.volume = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume));
      } catch (_e) {
        // Defensive safe catch
      }
    }
  }

  /**
   * Triggers a sound effect with 2D spatial distance attenuation and panning.
   *
   * @param id - Sound effect identifier.
   * @param x - Sound emitter X coordinate.
   * @param y - Sound emitter Y coordinate.
   * @param listenerX - Listener X coordinate.
   * @param listenerY - Listener Y coordinate.
   * @param maxDistance - Distance at which sound becomes silent.
   */
  public playSpatialSFX(
    id: string,
    x: number,
    y: number,
    listenerX: number,
    listenerY: number,
    maxDistance: number
  ): void {
    const dx = x - listenerX;
    const dy = y - listenerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > maxDistance) return;

    const volumeScale = 1.0 - distance / maxDistance;
    const pan = maxDistance > 0 ? Math.max(-1, Math.min(1, dx / maxDistance)) : 0;

    const pool = this.sfxPools.get(id);
    if (!pool || pool.length === 0) {
      this.playSFX(id, { volume: volumeScale });
      return;
    }

    try {
      const player = this.selectPlayerFromPool(id, pool);
      const targetVol = Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume * volumeScale));
      player.volume = targetVol;
      const panPlayer = player as AudioPlayerWithPan;
      if (typeof panPlayer.pan === "number" || "pan" in panPlayer) {
        panPlayer.pan = pan;
      }
      if (typeof player.seekTo === "function") {
        player.seekTo(0).catch(() => {});
      }
      player.play();
    } catch (e) {
      console.warn(`[ExpoAudioPlayer] Error playing spatial SFX "${id}":`, e);
    }
  }

  /**
   * Starts a looping sound effect using a dedicated AudioPlayer with loop enabled.
   */
  public playLoop(id: string, options?: LoopPlayOptions): void {
    if (this.loopPlayers.has(id)) return;

    const opts: LoopPlayOptions = options ?? {};

    try {
      let sourceToLoad = this.sfxSources.get(id);
      if (sourceToLoad === undefined) {
        // Try to resolve from manifest
        const manifestEntry = SHARED_AUDIO_MANIFEST.find((a) => a.id === id);
        if (manifestEntry) {
          sourceToLoad = toExpoAudioSource(resolveNativeAudioSource(manifestEntry.path));
        }
      }

      const player = createAudioPlayer(sourceToLoad ?? null);
      if (player) {
        player.loop = true;
        const vol = opts.volume !== undefined ? Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume * opts.volume)) : Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume));
        player.volume = vol;
        if (opts.playbackRate !== undefined) {
          if (typeof player.setPlaybackRate === "function") {
            player.setPlaybackRate(opts.playbackRate);
          } else {
            player.playbackRate = opts.playbackRate;
          }
        }
        player.play();
        this.loopPlayers.set(id, player);
      }
    } catch (e) {
      console.warn(`[ExpoAudioPlayer] Failed to start loop "${id}":`, e);
    }
  }

  /**
   * Stops a looping sound effect.
   */
  public stopLoop(id: string): void {
    this.pausedLoopIdsOnBackground.delete(id);
    const player = this.loopPlayers.get(id);
    if (player) {
      try {
        player.pause();
        if (typeof player.remove === "function") {
          player.remove();
        }
      } catch (_e) {
        // Defensive
      }
      this.loopPlayers.delete(id);
    }
  }

  /**
   * Updates a running loop's playback rate and/or volume.
   */
  public updateLoop(id: string, options?: LoopPlayOptions): void {
    const player = this.loopPlayers.get(id);
    if (!player) return;

    const opts: LoopPlayOptions = options ?? {};

    try {
      if (opts.volume !== undefined) {
        player.volume = Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume * opts.volume));
      }
      if (opts.playbackRate !== undefined) {
        if (typeof player.setPlaybackRate === "function") {
          player.setPlaybackRate(opts.playbackRate);
        } else {
          player.playbackRate = opts.playbackRate;
        }
      }
    } catch (_e) {
      // Defensive
    }
  }

  /**
   * Disposes all active audio players (SFX pools and BGM) and cleans up native resources.
   *
   * @public
   */
  public dispose(): void {
    this.appStateSubscription?.remove();
    this.appStateSubscription = null;

    this.stopBGM();

    for (const id of this.loopPlayers.keys()) {
      this.stopLoop(id);
    }

    for (const pool of this.sfxPools.values()) {
      for (const player of pool) {
        try {
          player.pause();
          if (typeof player.remove === "function") {
            player.remove();
          }
        } catch (_e) {
          // Defensive safe catch
        }
      }
    }

    for (const entry of this.activeSfxVoices.values()) {
      entry.cancelled = true;
    }
    this.activeSfxVoices.clear();

    this.sfxPools.clear();
    this.sfxPoolIndices.clear();
    this.sfxSources.clear();
    this.sfxLastPlayTime.clear();
    this.pausedLoopIdsOnBackground.clear();
  }

  /**
   * Alias for {@link dispose} to release all native audio resources.
   *
   * @public
   */
  public releaseAll(): void {
    this.dispose();
  }
}
