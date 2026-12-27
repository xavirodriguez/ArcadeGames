/**
 * ST-098A / ADR-012 — ShmupReplayRecorder.
 *
 * Records the resolved per-tick input frame (from `ShmupInputSystem`) plus the
 * initial world snapshot, quantizing inputs to int8 axes + button bitmask for
 * compact storage. Produces a `ShmupReplayV1` artefact with per-600-tick
 * checkpoint hashes and a final hash.
 *
 * The recorder hooks into the simulation by observing the `ShmupResolvedInputFrame`
 * world resource published by `ShmupInputSystem` each tick, and by snapshotting
 * the world at the start of the run.
 */

import {
  World,
  WorldSnapshot,
  hashWorldSnapshot,
  type CompactInputFrame,
  TouchInputState
} from "@arcadekernel/core";
import {
  RESOLVED_INPUT_FRAME_RESOURCE,
  type ResolvedInputFrame
} from "../input/arbitration";
import type { ShmupGameStateComponent } from "../types/ShmupTypes";
import {
  ShmupReplayV1,
  GHOST_CHECKPOINT_INTERVAL_TICKS
} from "./ShmupGhostV1";
import { quantizeFrame, type ShmupQuantizedInputFrame } from "./ShmupInputQuantize";

/** Content version for the stage 1 slice. Bumped whenever content changes. */
export const SHMUP_CONTENT_VERSION = "stage1-v1.0.0";
/** Rules version for scoring / bomb / extend rules. */
export const SHMUP_RULES_VERSION = "scoring-v2";
/** Default ship id for the vertical shmup slice. */
export const SHMUP_SHIP_ID = "type-a";

/** Result of a recording session. */
export interface ShmupRecordingResult {
  replay: ShmupReplayV1;
  ghostSamples: Array<{ t: number; x: number; y: number; focus: boolean }>;
  finalScore: number;
}

/**
 * Records resolved input frames tick-by-tick during a live run.
 *
 * Call `begin()` at run start (captures initial snapshot), `tick(frame, world)`
 * each simulation tick, and `end()` at run end to compile the replay.
 */
export class ShmupReplayRecorder {
  private readonly stageId: string;
  private readonly seed: number;
  private readonly shipId: string;
  private readonly contentVersion: string;
  private readonly rulesVersion: string;

  private inputs: ShmupQuantizedInputFrame[] = [];
  private checkpoints: Array<{ tick: number; inputIndex: number; hash: string }> = [];
  private initialSnapshot: WorldSnapshot | null = null;
  private ghostSamples: Array<{ t: number; x: number; y: number; focus: boolean }> = [];
  private started = false;
  private finished = false;
  private inputCount = 0;

  /**
   * @param stageId - Stage identifier (must match on load for version gate).
   * @param seed - Gameplay seed used for the run.
   * @param shipId - Ship/player variant identifier.
   * @param contentVersion - Content version for the version gate.
   * @param rulesVersion - Rules version for the version gate.
   */
  constructor(
    stageId: string,
    seed: number,
    shipId: string = SHMUP_SHIP_ID,
    contentVersion: string = SHMUP_CONTENT_VERSION,
    rulesVersion: string = SHMUP_RULES_VERSION
  ) {
    this.stageId = stageId;
    this.seed = seed;
    this.shipId = shipId;
    this.contentVersion = contentVersion;
    this.rulesVersion = rulesVersion;
  }

  /** Begins recording: captures the initial world snapshot. Call once at run start. */
  public begin(world: World): void {
    if (this.started) throw new Error("ShmupReplayRecorder: recording already started");
    this.started = true;
    this.initialSnapshot = world.snapshot();
    this.inputs = [];
    this.checkpoints = [];
    this.ghostSamples = [];
    this.inputCount = 0;
    // Input-index 0 checkpoint: initial state, before any input is applied.
    this.checkpoints.push({ tick: world.tick, inputIndex: 0, hash: hashWorldSnapshot(this.initialSnapshot) });
  }

  /**
   * Records one tick. Call after `world.update()` / `ShmupInputSystem` has
   * published the resolved frame for this tick.
   *
   * @param world - The ECS world (to read the resolved frame resource and hash).
   * @param shoot - Whether a player shot fired this tick (derives shoot bit).
   */
  public tick(world: World, shoot: boolean): void {
    if (!this.started) throw new Error("ShmupReplayRecorder: recording not started");
    if (this.finished) throw new Error("ShmupReplayRecorder: recording already finished");

    const frame = world.getResource<ResolvedInputFrame>(RESOLVED_INPUT_FRAME_RESOURCE);
    if (!frame) {
      throw new Error(
        `ShmupReplayRecorder: no ${RESOLVED_INPUT_FRAME_RESOURCE} resource at tick ${world.tick}; ShmupInputSystem must run first`
      );
    }

    // Quantize the resolved frame for compact storage.
    const quantized = quantizeFrame(frame, shoot);
    this.inputs.push(quantized);

    // Ghost sample: player position from Transform component.
    const player = world.query("ShmupPlayer", "Transform")[0];
    if (player !== undefined) {
      const transform = world.getComponent(player, "Transform");
      if (transform) {
        this.ghostSamples.push({
          t: frame.tick,
          x: Math.round(transform.x * 10) / 10, // quantize to 0.1 px
          y: Math.round(transform.y * 10) / 10,
          focus: frame.focus
        });
      }
    }

    // Checkpoint hash every N inputs and at input index 0.
    this.inputCount += 1;
    if (this.inputCount % GHOST_CHECKPOINT_INTERVAL_TICKS === 0) {
      this.checkpoints.push({ tick: frame.tick, inputIndex: this.inputCount, hash: hashWorldSnapshot(world.snapshot()) });
    }
  }

  /** Finishes recording: captures the final hash. Returns the compiled replay. */
  public end(world: World): ShmupRecordingResult {
    if (!this.started) throw new Error("ShmupReplayRecorder: recording not started");
    if (this.finished) throw new Error("ShmupReplayRecorder: recording already finished");
    this.finished = true;

    const finalHash = hashWorldSnapshot(world.snapshot());
    // Ensure a final checkpoint at the last input if not already captured.
    const lastInputIndex = this.inputs.length;
    if (this.checkpoints.length === 0 || this.checkpoints[this.checkpoints.length - 1].inputIndex !== lastInputIndex) {
      const lastTick = this.inputs.length > 0 ? this.inputs[this.inputs.length - 1].t : 0;
      this.checkpoints.push({ tick: lastTick, inputIndex: lastInputIndex, hash: finalHash });
    }

    const gameState = world.getSingleton("ShmupGameState") as ShmupGameStateComponent | undefined;

    const replay: ShmupReplayV1 = {
      formatVersion: 1,
      game: "vertical-shmup",
      contentVersion: this.contentVersion,
      rulesVersion: this.rulesVersion,
      stageId: this.stageId,
      shipId: this.shipId,
      seed: this.seed,
      tickRate: 60,
      initialSnapshot: this.initialSnapshot!,
      inputs: [...this.inputs],
      checkpoints: [...this.checkpoints],
      finalHash,
      createdAt: new Date().toISOString()
    };

    return {
      replay,
      ghostSamples: [...this.ghostSamples],
      finalScore: gameState?.score ?? 0
    };
  }

  /** Returns the inputs recorded so far (for inspection/testing). */
  public getInputs(): ReadonlyArray<ShmupQuantizedInputFrame> {
    return this.inputs;
  }

  /** Returns the checkpoints recorded so far. */
  public getCheckpoints(): ReadonlyArray<{ tick: number; hash: string }> {
    return this.checkpoints;
  }
}

/**
 * Builds a `CompactInputFrame` from a dequantized resolved frame for feeding
 * into `game.step()` / `Simulation.step()` during playback.
 */
export function frameToCompactInput(frame: ResolvedInputFrame): CompactInputFrame {
  return {
    t: frame.tick,
    b: encodeButtonsFromResolved(frame),
    a: [frame.moveX, frame.moveY]
  };
}

function encodeButtonsFromResolved(frame: ResolvedInputFrame): number {
  let b = 0;
  if (frame.focus) b |= 1 << 2;
  if (frame.bomb) b |= 1 << 1;
  return b;
}

/**
 * Reconstructs a `TouchInputState` from a dequantized resolved frame so that
 * `ShmupInputSystem` re-arbitrates it identically during playback. This feeds
 * the same input path as live play.
 */
export function touchStateFromResolved(frame: ResolvedInputFrame): TouchInputState {
  const touch = new TouchInputState();
  touch.setMoveAxis(frame.moveX, frame.moveY);
  touch.setButton("focus", frame.focus);
  touch.setButton("bomb", frame.bomb);
  touch.setButton("pause", frame.pause);
  // Pointer inactive: resolved frame carries all needed input via axes/buttons.
  touch.setPointer(0, 0, false);
  return touch;
}
