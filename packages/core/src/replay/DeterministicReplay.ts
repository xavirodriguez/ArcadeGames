import { WorldSnapshot } from "../snapshots/WorldSnapshot";
import { CompactInputFrame } from "../input/InputFrame";
import { Simulation, type SnapshotCapability } from "../runtime/Simulation";
import type { ConfigSchema } from "../config/ConfigService";
import { hashCanonicalValue64 } from "../snapshots/CanonicalHash64";
import { decodeBase64Url, decodeUtf8, encodeBase64Url, encodeUtf8 } from "../utils/encoding";

/**
 * Structure representing a fully recorded, pure deterministic game replay.
 * Generic parameters default to `WorldSnapshot` and `CompactInputFrame` for full backward compatibility.
 * @public
 */
export interface Replay<
  TSnapshot = WorldSnapshot,
  TFrame = CompactInputFrame
> {
  /**
   * Version of the replay format.
   */
  version: number;

  /**
   * The identifier of the game (e.g. "asteroids", "pong").
   */
  game: string;

  /**
   * The initial simulation seed used.
   */
  seed: number;

  /**
   * The initial snapshot of the world before the first replay tick.
   */
  initialSnapshot: TSnapshot;

  /**
   * Array of compact, bitmasked input frames.
   */
  inputs: TFrame[];
}

/**
 * Versioned replay envelope (v2) supporting content/rules versions, discrete
 * out-of-physics events, periodic state checkpoints, final hash, and integrity checksum.
 * @public
 */
export interface ReplayEnvelopeV2<
  TSnapshot = WorldSnapshot,
  TFrame = CompactInputFrame
> {
  readonly formatVersion: 2;
  readonly game: string;
  readonly rulesVersion: string;
  readonly contentVersion: string;
  readonly seed: number;
  readonly tickRate: number;
  readonly initialSnapshot: TSnapshot;
  readonly inputs: TFrame[];
  /** Explicit recorded tick count; when present on `"raw"` streams must equal `inputs.length`. */
  readonly totalTicks?: number;
  /** Declares whether `initialSnapshot` supports mid-run seek/checkpoints or bootstrap-only replay. */
  readonly snapshotMode?: SnapshotCapability;
  /** Input frame compression mode (`"raw"` tick-by-tick or `"delta"` RLE frames). */
  readonly inputEncoding?: "raw" | "delta";
  /**
   * Trust classification of the envelope checksum.
   * Client checksums detect corruption/desync only (`"checksum-only"`); leaderboard authority requires `"verified-server"`.
   */
  readonly integrity?: "checksum-only" | "verified-server";
  readonly discreteEvents?: Readonly<Record<string, Readonly<Record<string, number | string>>>>;
  readonly checkpoints?: ReadonlyArray<{ readonly tick: number; readonly hash: string }>;
  readonly finalHash: string;
  readonly checksum: string;
  readonly createdAt?: string;
}

/**
 * Migration callback transforming a decoded legacy replay object (format version `N`) to version 2.
 * @public
 */
export type ReplayMigration = (raw: unknown) => ReplayEnvelopeV2<unknown, unknown>;

/**
 * Registry mapping legacy replay format versions to migration functions producing {@link ReplayEnvelopeV2}.
 * @public
 */
export type ReplayMigrationRegistry = Readonly<Record<number, ReplayMigration>>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertNonEmptyString(value: unknown, fieldName: string): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid ReplayEnvelopeV2: "${fieldName}" must be a non-empty string.`);
  }
}

function assertValidReplayInputs(inputs: unknown, maxInputs: number): number | null {
  if (!Array.isArray(inputs)) {
    throw new Error('Invalid ReplayEnvelopeV2: "inputs" must be an array.');
  }
  if (inputs.length > maxInputs) {
    throw new Error(`Invalid ReplayEnvelopeV2: "inputs" length (${inputs.length}) exceeds maxInputs (${maxInputs}).`);
  }

  let prevTick = -Infinity;
  let lastTick: number | null = null;
  for (let i = 0; i < inputs.length; i++) {
    const frame = inputs[i];
    if (!isPlainRecord(frame)) {
      throw new Error(`Invalid ReplayEnvelopeV2: input frame at index ${i} must be an object.`);
    }
    if ("t" in frame && frame.t !== undefined) {
      if (typeof frame.t !== "number" || !Number.isFinite(frame.t) || frame.t < 0) {
        throw new Error(`Invalid ReplayEnvelopeV2: input frame tick at index ${i} must be a non-negative finite number.`);
      }
      if (frame.t <= prevTick) {
        throw new Error(`Replay input ticks are not strictly monotonic at index ${i}.`);
      }
      prevTick = frame.t;
      lastTick = frame.t;
    }
  }
  return lastTick;
}

function assertValidCheckpoints(checkpoints: unknown): void {
  if (checkpoints === undefined) return;
  if (!Array.isArray(checkpoints)) {
    throw new Error('Invalid ReplayEnvelopeV2: "checkpoints" must be an array.');
  }

  let prevTick = -1;
  for (let i = 0; i < checkpoints.length; i++) {
    const entry = checkpoints[i];
    if (!isPlainRecord(entry)) {
      throw new Error(`Invalid ReplayEnvelopeV2: checkpoint at index ${i} must be an object.`);
    }
    if (typeof entry.tick !== "number" || !Number.isInteger(entry.tick) || entry.tick < 0) {
      throw new Error(`Invalid ReplayEnvelopeV2: checkpoint tick at index ${i} must be a non-negative integer.`);
    }
    if (entry.tick <= prevTick) {
      throw new Error(`Invalid ReplayEnvelopeV2: checkpoint ticks must be strictly monotonic at index ${i}.`);
    }
    prevTick = entry.tick;
    assertNonEmptyString(entry.hash, `checkpoints[${i}].hash`);
  }
}

function assertValidDiscreteEvents(discreteEvents: unknown, maxDiscreteEvents: number): void {
  if (discreteEvents === undefined) return;
  if (!isPlainRecord(discreteEvents)) {
    throw new Error('Invalid ReplayEnvelopeV2: "discreteEvents" must be an object.');
  }

  const entries = Object.entries(discreteEvents);
  if (entries.length > maxDiscreteEvents) {
    throw new Error(
      `Invalid ReplayEnvelopeV2: "discreteEvents" bucket count (${entries.length}) exceeds maxDiscreteEvents (${maxDiscreteEvents}).`
    );
  }

  for (const [tickKey, bucket] of entries) {
    if (!isPlainRecord(bucket)) {
      throw new Error(`Invalid ReplayEnvelopeV2: discreteEvents["${tickKey}"] must be an object.`);
    }
    for (const [eventKey, eventVal] of Object.entries(bucket)) {
      const validNumber = typeof eventVal === "number" && Number.isFinite(eventVal);
      const validString = typeof eventVal === "string";
      if (!validNumber && !validString) {
        throw new Error(
          `Invalid ReplayEnvelopeV2: discreteEvents["${tickKey}"]["${eventKey}"] must be a finite number or string.`
        );
      }
    }
  }
}

interface EnvelopeValidationLimits {
  readonly maxInputs: number;
  readonly maxDiscreteEvents: number;
}

const DEFAULT_VALIDATION_LIMITS: EnvelopeValidationLimits = {
  maxInputs: 100_000,
  maxDiscreteEvents: 10_000,
};

function assertValidReplayEnvelopeStructure<TSnapshot, TFrame>(
  raw: unknown,
  requireChecksum: false,
  limits?: EnvelopeValidationLimits
): asserts raw is Omit<ReplayEnvelopeV2<TSnapshot, TFrame>, "checksum">;
function assertValidReplayEnvelopeStructure<TSnapshot, TFrame>(
  raw: unknown,
  requireChecksum: true,
  limits?: EnvelopeValidationLimits
): asserts raw is ReplayEnvelopeV2<TSnapshot, TFrame>;
function assertValidReplayEnvelopeStructure(
  raw: unknown,
  requireChecksum: boolean,
  limits: EnvelopeValidationLimits = DEFAULT_VALIDATION_LIMITS
): void {
  if (!isPlainRecord(raw) || raw.formatVersion !== 2) {
    throw new Error("Decoded replay does not match ReplayEnvelopeV2.");
  }

  assertNonEmptyString(raw.game, "game");
  assertNonEmptyString(raw.rulesVersion, "rulesVersion");
  assertNonEmptyString(raw.contentVersion, "contentVersion");

  if (typeof raw.seed !== "number" || !Number.isFinite(raw.seed)) {
    throw new Error('Invalid ReplayEnvelopeV2: "seed" must be a finite number.');
  }
  if (typeof raw.tickRate !== "number" || !Number.isFinite(raw.tickRate) || raw.tickRate <= 0) {
    throw new Error('Invalid ReplayEnvelopeV2: "tickRate" must be a positive finite number.');
  }
  if (raw.initialSnapshot === undefined || raw.initialSnapshot === null) {
    throw new Error('Invalid ReplayEnvelopeV2: "initialSnapshot" is required.');
  }
  if (
    raw.snapshotMode !== undefined &&
    raw.snapshotMode !== "bootstrap-only" &&
    raw.snapshotMode !== "full-checkpoint"
  ) {
    throw new Error('Invalid ReplayEnvelopeV2: "snapshotMode" must be "bootstrap-only" or "full-checkpoint".');
  }
  if (
    raw.inputEncoding !== undefined &&
    raw.inputEncoding !== "raw" &&
    raw.inputEncoding !== "delta"
  ) {
    throw new Error('Invalid ReplayEnvelopeV2: "inputEncoding" must be "raw" or "delta".');
  }
  if (
    raw.integrity !== undefined &&
    raw.integrity !== "checksum-only" &&
    raw.integrity !== "verified-server"
  ) {
    throw new Error('Invalid ReplayEnvelopeV2: "integrity" must be "checksum-only" or "verified-server".');
  }

  const lastTick = assertValidReplayInputs(raw.inputs, limits.maxInputs);
  if (raw.totalTicks !== undefined) {
    if (typeof raw.totalTicks !== "number" || !Number.isInteger(raw.totalTicks) || raw.totalTicks < 0) {
      throw new Error('Invalid ReplayEnvelopeV2: "totalTicks" must be a non-negative integer.');
    }
    if (raw.inputEncoding !== "delta" && raw.totalTicks !== (raw.inputs as unknown[]).length) {
      throw new Error(
        `Invalid ReplayEnvelopeV2: totalTicks (${raw.totalTicks}) must equal inputs.length (${(raw.inputs as unknown[]).length}).`
      );
    }
    if (raw.inputEncoding === "delta" && lastTick !== null && raw.totalTicks <= lastTick) {
      throw new Error(
        `Invalid ReplayEnvelopeV2: delta totalTicks (${raw.totalTicks}) must exceed final input tick (${lastTick}).`
      );
    }
  }

  assertValidCheckpoints(raw.checkpoints);
  assertValidDiscreteEvents(raw.discreteEvents, limits.maxDiscreteEvents);
  assertNonEmptyString(raw.finalHash, "finalHash");

  if (raw.createdAt !== undefined) {
    assertNonEmptyString(raw.createdAt, "createdAt");
  }
  if (requireChecksum) {
    assertNonEmptyString(raw.checksum, "checksum");
  }
}

/**
 * Computes the integrity checksum for a {@link ReplayEnvelopeV2} excluding the `checksum` field itself.
 * @public
 */
export function computeReplayChecksum<TSnapshot, TFrame>(
  envelope: Omit<ReplayEnvelopeV2<TSnapshot, TFrame>, "checksum">
): string {
  return hashCanonicalValue64(envelope);
}

/**
 * Encodes a {@link ReplayEnvelopeV2} into a portable prefixed Base64URL string safe across Browser, Node, and Hermes.
 * @public
 */
export function encodeReplayEnvelope<TSnapshot, TFrame>(
  envelope: Omit<ReplayEnvelopeV2<TSnapshot, TFrame>, "checksum">,
  prefix = "AKR2"
): string {
  assertValidReplayEnvelopeStructure(envelope, false);
  const checksum = computeReplayChecksum(envelope);
  const full: ReplayEnvelopeV2<TSnapshot, TFrame> = { ...envelope, checksum };
  const bytes = encodeUtf8(JSON.stringify(full));
  return `${prefix}-${encodeBase64Url(bytes)}-${checksum.slice(0, 8)}`;
}

/**
 * Decodes and validates a prefixed Base64URL replay envelope, enforcing checksum integrity,
 * optional migration from legacy format versions, strict tick monotonicity, and structural schema validation.
 * @public
 */
export function decodeReplayEnvelope<TSnapshot = WorldSnapshot, TFrame = CompactInputFrame>(
  encoded: string,
  options: {
    readonly prefix?: string;
    readonly maxLength?: number;
    readonly maxInputs?: number;
    readonly maxDiscreteEvents?: number;
    readonly migrations?: ReplayMigrationRegistry;
    readonly schema?: ConfigSchema<ReplayEnvelopeV2<TSnapshot, TFrame>>;
  } = {}
): ReplayEnvelopeV2<TSnapshot, TFrame> {
  if (typeof encoded !== "string" || encoded.length === 0) {
    throw new Error("Invalid replay envelope: input must be a non-empty string.");
  }

  const prefix = options.prefix ?? "AKR2";
  const maxLength = options.maxLength ?? 2_000_000;
  if (encoded.length > maxLength) {
    throw new Error(`Replay payload exceeds maximum allowed length (${maxLength}).`);
  }

  const parts = encoded.split("-");
  if (parts.length !== 3 || parts[0] !== prefix || parts[1].length === 0 || parts[2].length === 0) {
    throw new Error(`Invalid replay envelope header (expected "${prefix}-<payload>-<tag>").`);
  }

  const [, payloadB64, shortTag] = parts;
  const jsonText = decodeUtf8(decodeBase64Url(payloadB64));
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (cause) {
    throw new Error("Invalid replay JSON payload.", { cause });
  }

  if (isPlainRecord(parsed)) {
    const ver =
      typeof parsed.formatVersion === "number"
        ? parsed.formatVersion
        : (typeof parsed.version === "number" ? parsed.version : -1);
    if (ver !== 2) {
      const migrate = options.migrations?.[ver];
      if (!migrate) {
        throw new Error(`Unsupported replay format version: ${ver}.`);
      }
      parsed = migrate(parsed);
    }
  }

  assertValidReplayEnvelopeStructure<TSnapshot, TFrame>(parsed, true, {
    maxInputs: options.maxInputs ?? DEFAULT_VALIDATION_LIMITS.maxInputs,
    maxDiscreteEvents: options.maxDiscreteEvents ?? DEFAULT_VALIDATION_LIMITS.maxDiscreteEvents,
  });

  const { checksum, ...withoutChecksum } = parsed;
  const expectedChecksum = computeReplayChecksum(withoutChecksum);
  if (checksum !== expectedChecksum || !expectedChecksum.startsWith(shortTag)) {
    throw new Error("Replay integrity checksum mismatch.");
  }

  return options.schema ? options.schema.parse(parsed) : parsed;
}

/**
 * Handles recording of deterministic simulation steps.
 * @public
 */
export class DeterministicReplayRecorder<
  TSnapshot = WorldSnapshot,
  TFrame extends CompactInputFrame = CompactInputFrame
> {
  private inputs: TFrame[] = [];
  private gameName: string;
  private seed: number;
  private initialSnapshot: TSnapshot | null = null;

  constructor(gameName: string, seed: number) {
    this.gameName = gameName;
    this.seed = seed;
  }

  /**
   * Captures the initial state of the simulation before recording gameplay ticks.
   */
  public captureInitialState(simulation: Simulation<TSnapshot, TFrame>): void {
    this.initialSnapshot = simulation.snapshot();
    this.inputs = [];
  }

  /**
   * Records a single tick's compact input frame.
   */
  public recordFrame(input: TFrame): void {
    const copy = {
      ...input,
      a: input.a ? ([...input.a] as [number, number]) : undefined,
      a2: input.a2 ? ([...input.a2] as [number, number]) : undefined,
      d: input.d ? { ...input.d } : undefined,
      axes: input.axes ? [...input.axes] : undefined,
    } as TFrame;
    this.inputs.push(copy);
  }

  /**
   * Finalizes the recording and compiles the completed Replay object.
   */
  public compileReplay(): Replay<TSnapshot, TFrame> {
    if (this.initialSnapshot === null) {
      throw new Error("Cannot compile replay: Initial state was not captured.");
    }
    return {
      version: 1,
      game: this.gameName,
      seed: this.seed,
      initialSnapshot: this.initialSnapshot,
      inputs: [...this.inputs]
    };
  }
}

/**
 * Handles deterministic playback of completed replay files.
 * @public
 */
export class DeterministicReplayPlayer<
  TSnapshot = WorldSnapshot,
  TFrame = CompactInputFrame
> {
  private replay: Replay<TSnapshot, TFrame>;
  private currentInputIndex = 0;

  constructor(replay: Replay<TSnapshot, TFrame>) {
    this.replay = replay;
  }

  /**
   * Initializes the simulation by restoring its initial state snapshot.
   */
  public prepareSimulation(simulation: Simulation<TSnapshot, TFrame>): void {
    simulation.restore(this.replay.initialSnapshot);
    this.currentInputIndex = 0;
  }

  /**
   * Advances the playback by exactly one tick.
   * Returns true if a tick was successfully played, false if the replay has finished.
   */
  public playNextTick(simulation: Simulation<TSnapshot, TFrame>): boolean {
    if (this.currentInputIndex >= this.replay.inputs.length) {
      return false; // Replay complete
    }

    const input = this.replay.inputs[this.currentInputIndex];
    simulation.step(input);
    this.currentInputIndex++;
    return true;
  }

  /**
   * Checks if the replay playback has reached the end.
   */
  public isFinished(): boolean {
    return this.currentInputIndex >= this.replay.inputs.length;
  }

  /**
   * Returns the progress ratio of the playback (from 0.0 to 1.0).
   */
  public getProgress(): number {
    if (this.replay.inputs.length === 0) return 1.0;
    return this.currentInputIndex / this.replay.inputs.length;
  }
}
