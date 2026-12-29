import { WorldSnapshot } from "../snapshots/WorldSnapshot";
import { CompactInputFrame } from "../input/InputFrame";
import { Simulation } from "../runtime/Simulation";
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
    readonly migrations?: ReplayMigrationRegistry;
    readonly schema?: ConfigSchema<ReplayEnvelopeV2<TSnapshot, TFrame>>;
  } = {}
): ReplayEnvelopeV2<TSnapshot, TFrame> {
  const prefix = options.prefix ?? "AKR2";
  const maxLength = options.maxLength ?? 2_000_000;
  if (encoded.length > maxLength) {
    throw new Error(`Replay payload exceeds maximum allowed length (${maxLength}).`);
  }

  const parts = encoded.split("-");
  if (parts.length !== 3 || parts[0] !== prefix) {
    throw new Error(`Invalid replay envelope header (expected "${prefix}-<payload>-<tag>").`);
  }

  const [, payloadB64, shortTag] = parts;
  const jsonText = decodeUtf8(decodeBase64Url(payloadB64));
  let parsed: unknown = JSON.parse(jsonText);

  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const rec = parsed as Record<string, unknown>;
    const ver = typeof rec.formatVersion === "number" ? rec.formatVersion : (typeof rec.version === "number" ? rec.version : -1);
    if (ver !== 2) {
      const migrate = options.migrations?.[ver];
      if (!migrate) {
        throw new Error(`Unsupported replay format version: ${ver}.`);
      }
      parsed = migrate(parsed);
    }
  }

  const envelope = parsed as ReplayEnvelopeV2<TSnapshot, TFrame>;
  if (!envelope || typeof envelope !== "object" || envelope.formatVersion !== 2) {
    throw new Error("Decoded replay does not match ReplayEnvelopeV2.");
  }

  const { checksum, ...withoutChecksum } = envelope;
  const expectedChecksum = computeReplayChecksum(withoutChecksum);
  if (checksum !== expectedChecksum || !expectedChecksum.startsWith(shortTag)) {
    throw new Error("Replay integrity checksum mismatch.");
  }

  // Enforce strict monotonic tick ordering when frames expose numeric `t`.
  let prevTick = -Infinity;
  for (let i = 0; i < envelope.inputs.length; i++) {
    const frame = envelope.inputs[i] as { t?: unknown };
    if (typeof frame?.t === "number") {
      if (frame.t <= prevTick) {
        throw new Error(`Replay input ticks are not strictly monotonic at index ${i}.`);
      }
      prevTick = frame.t;
    }
  }

  return options.schema ? options.schema.parse(envelope) : envelope;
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
