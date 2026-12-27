import type { IAudioPlayer } from "@arcadekernel/core";

/**
 * Internal ownership bookkeeping for the audio player handed to a game
 * constructed by `useGame`.
 *
 * @remarks
 * Ownership contract (single disposer):
 * - The hook creates a fresh default player for every construction attempt
 *   (or reuses the externally supplied `options.audio`).
 * - If the constructed game adopts that exact instance as `game.audio`,
 *   ownership transfers to the `BaseGame` instance: `BaseGame.destroy()`
 *   becomes the sole disposer and the hook must never dispose it.
 * - If construction throws, ownership never transfers: the hook disposes
 *   only a player it created itself, and leaves an externally supplied
 *   player with its creator.
 * - If a subclass discards the candidate and creates its own player, the
 *   hook-created candidate was never used by the game, so the hook disposes
 *   it immediately to avoid leaking it; an externally supplied candidate
 *   stays with its creator.
 *
 * This module is intentionally not re-exported from the package index.
 */
export interface AudioAttempt {
  /** Player passed to the game constructor for this attempt. */
  player: IAudioPlayer;
  /** `true` when the hook created `player`; `false` for external audio. */
  createdByHook: boolean;
}

/**
 * Creates the audio candidate for one game-construction attempt.
 *
 * @param externalAudio - Caller-supplied player (`options.audio`), if any.
 * @param createDefaultAudio - Factory for the platform default player.
 * @returns The attempt to hand to the game constructor.
 */
export function createAudioAttempt(
  externalAudio: IAudioPlayer | undefined,
  createDefaultAudio: () => IAudioPlayer
): AudioAttempt {
  if (externalAudio) {
    return { player: externalAudio, createdByHook: false };
  }
  return { player: createDefaultAudio(), createdByHook: true };
}

function disposePlayer(player: IAudioPlayer): void {
  try {
    if (typeof player.dispose === "function") {
      player.dispose();
    } else if (typeof player.releaseAll === "function") {
      player.releaseAll();
    }
  } catch (err) {
    console.error("Failed to dispose audio player:", err);
  }
}

/**
 * Releases the attempt's player after a successful construction only when
 * the game did not adopt it and the hook created it.
 *
 * @param attempt - Attempt created by {@link createAudioAttempt}.
 * @param adoptedAudio - The constructed game's `audio` instance.
 */
export function releaseUnadoptedCreatedAudio(
  attempt: AudioAttempt,
  adoptedAudio: IAudioPlayer | undefined
): void {
  if (adoptedAudio === attempt.player) {
    // Transferred: BaseGame.destroy() is now the sole disposer.
    return;
  }
  if (!attempt.createdByHook) {
    // External player discarded by the subclass: still caller-owned.
    return;
  }
  // Hook-created player the subclass never used: dispose it here so it
  // cannot leak, exactly once.
  disposePlayer(attempt.player);
}

/**
 * Releases the attempt's player after the game constructor threw.
 *
 * @remarks
 * Ownership never transferred, so a hook-created player is disposed by the
 * hook; an externally supplied player is left untouched for its creator.
 *
 * @param attempt - Attempt created by {@link createAudioAttempt}.
 */
export function releaseAudioAfterFailedConstruction(attempt: AudioAttempt): void {
  if (!attempt.createdByHook) {
    return;
  }
  disposePlayer(attempt.player);
}
