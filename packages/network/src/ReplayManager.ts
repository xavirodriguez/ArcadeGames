/**
 * System for playback and management of recorded game sessions.
 *
 * This module allows loading historical input streams and replaying them
 * through the simulation engine. It is designed to support approximately
 * reproducible behavior when the simulation is seeded consistently and
 * remains free of unmanaged side effects.
 *
 * @warning
 * **Replay Fidelity**: Absolute bit-for-bit identity across different sessions
 * or environments is generally not expected due to potential floating-point drift and
 * differences in JS engine execution. Replays are intended to support functional consistency.
 *
 * @packageDocumentation
 */

import { Entity, ReplayData, InputFrame } from "./NetTypes";

/**
 * Operation-specific contract a game must satisfy to be replayable.
 *
 * The ECS lookup is delegated to the game implementation so ReplayManager
 * never needs to know component names or world internals.
 */
export interface IReplayableGame {
  /**
   * Locate the entity owned by the given session (e.g. the player ship).
   * Implementations own the ECS lookup — ReplayManager must not know
   * component names or world internals. Return undefined when the entity
   * no longer exists (session disconnected or entity despawned).
   */
  findEntityBySessionId(sessionId: string): Entity | undefined;
  /** Apply one recorded input frame to an entity. Must be side-effect free. */
  applyInputToEntity(entity: Entity, inputFrame: InputFrame): void;
  /** Advance the simulation by one replay step. */
  runSimulationStep(deltaTime: number, isReconciliation: boolean): void;
}

/**
 * Manages the state and execution of a game replay.
 */
export class ReplayManager {
  private replayData: ReplayData | null = null;
  private currentFrameIndex: number = 0;
  private isPlaying: boolean = false;

  /**
   * Initializes the manager with a recorded replay dataset.
   */
  public loadReplay(data: ReplayData) {
    this.replayData = data;
    this.currentFrameIndex = 0;
    this.isPlaying = true;
  }

  public update(game: IReplayableGame, deltaTime: number) {
    if (!this.isPlaying || !this.replayData) return;

    if (this.currentFrameIndex >= this.replayData.frames.length) {
      this.isPlaying = false;
      return;
    }

    const frame = this.replayData.frames[this.currentFrameIndex];

    // Process all recorded inputs for this tick
    Object.entries(frame.inputs).forEach(([sessionId, frames]) => {
      // Delegate the entity lookup to the game implementation so this
      // manager stays free of component names and world internals.
      const entity = game.findEntityBySessionId(sessionId);

      // Entity 0 is a valid entity id: compare against undefined, never truthiness.
      if (entity !== undefined) {
        frames.forEach((inputFrame) => {
          // Replay should use side-effect free input application
          game.applyInputToEntity(entity, inputFrame);
        });
      }
    });

    game.runSimulationStep(deltaTime, false);

    this.currentFrameIndex++;
  }

  public stop() {
    this.isPlaying = false;
  }
}
