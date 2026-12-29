import type { ConfigSchema } from "../config/ConfigService";

/**
 * Discriminated failure reason returned by {@link VersionedStore} operations.
 * @public
 */
export type StorageFailureReason =
  | "missing"
  | "corrupt"
  | "unsupported-version"
  | "storage-unavailable"
  | "quota-exceeded";

/**
 * Discriminated result returned by typed storage reads and writes.
 * @public
 */
export type StorageResult<T> =
  | { readonly ok: true; readonly value: T; readonly migratedFromVersion?: number }
  | {
      readonly ok: false;
      readonly reason: StorageFailureReason;
      readonly message?: string;
      readonly cause?: unknown;
    };

/**
 * Synchronous key/value storage backend (e.g. Web `localStorage`, MMKV, in-memory).
 * @public
 */
export interface SyncKeyValueStorageAdapter {
  readonly kind: "sync";
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Asynchronous key/value storage backend (e.g. React Native `AsyncStorage`, IndexedDB).
 * @public
 */
export interface AsyncKeyValueStorageAdapter {
  readonly kind: "async";
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Unified sync or async key/value storage contract.
 * @public
 */
export type KeyValueStorageAdapter = SyncKeyValueStorageAdapter | AsyncKeyValueStorageAdapter;

/**
 * Versioned serialization envelope persisted by {@link VersionedStore}.
 * @public
 */
export interface VersionedEnvelope {
  readonly version: number;
  readonly payload: unknown;
}

/**
 * Migration function mapping a payload from version `N` to version `N + 1` (or target version).
 * @public
 */
export type StorageMigration = (payload: unknown, fromVersion: number) => unknown;

/**
 * Options configuring a {@link VersionedStore}.
 * @public
 */
export interface VersionedStoreOptions<T> {
  /** Storage key under which the versioned envelope is persisted. */
  readonly key: string;
  /** Current schema version integer (must be a finite integer >= 1). */
  readonly version: number;
  /** Structural schema validator (e.g. a Zod schema exposing `parse`). */
  readonly schema: ConfigSchema<T>;
  /** Key/value backend (sync or async). */
  readonly adapter: KeyValueStorageAdapter;
  /**
   * Optional ordered migration handlers keyed by source version `fromVersion`.
   * Each handler returns the payload for `fromVersion + 1`.
   */
  readonly migrations?: Readonly<Record<number, StorageMigration>>;
  /**
   * Optional compaction hook invoked once when a write fails with `quota-exceeded`.
   * Return a smaller replacement value (e.g. stripped ghost/replay data) to retry saving.
   */
  readonly compactOnQuotaExceeded?: (value: T) => T | null;
}

/**
 * Instance-scoped in-memory synchronous key/value adapter for tests and headless runtimes.
 * @public
 */
export class InMemoryKeyValueStorage implements SyncKeyValueStorageAdapter {
  public readonly kind = "sync" as const;
  private readonly store = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  public removeItem(key: string): void {
    this.store.delete(key);
  }

  public clear(): void {
    this.store.clear();
  }
}

/**
 * Detects browser/runtime quota-exceeded errors without relying on DOM global constructors.
 * @public
 */
export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; code?: unknown; message?: unknown };
  if (
    record.name === "QuotaExceededError" ||
    record.name === "NS_ERROR_DOM_QUOTA_REACHED"
  ) {
    return true;
  }
  if (record.code === 22 || record.code === 1014) {
    return true;
  }
  if (typeof record.message === "string" && /quota/i.test(record.message)) {
    return true;
  }
  return false;
}

function classifyWriteError(error: unknown): StorageFailureReason {
  return isQuotaExceededError(error) ? "quota-exceeded" : "storage-unavailable";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function isEnvelope(value: unknown): value is VersionedEnvelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const rec = value as Record<string, unknown>;
  return typeof rec.version === "number" && Number.isInteger(rec.version) && "payload" in rec;
}

function decodeAndValidate<T>(
  raw: string | null,
  targetVersion: number,
  schema: ConfigSchema<T>,
  migrations?: Readonly<Record<number, StorageMigration>>
): StorageResult<T> {
  if (raw === null) {
    return { ok: false, reason: "missing" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return {
      ok: false,
      reason: "corrupt",
      message: "Stored value is not valid JSON.",
      cause,
    };
  }

  if (!isEnvelope(parsed)) {
    return {
      ok: false,
      reason: "corrupt",
      message: "Stored value does not match the versioned envelope shape.",
    };
  }

  const storedVersion = parsed.version;
  if (storedVersion > targetVersion) {
    return {
      ok: false,
      reason: "unsupported-version",
      message: `Stored version ${storedVersion} is newer than supported version ${targetVersion}.`,
    };
  }

  let payload = parsed.payload;
  let currentVersion = storedVersion;
  const migratedFromVersion = storedVersion < targetVersion ? storedVersion : undefined;

  while (currentVersion < targetVersion) {
    const migrate = migrations?.[currentVersion];
    if (!migrate) {
      return {
        ok: false,
        reason: "unsupported-version",
        message: `No migration registered from version ${currentVersion} to ${currentVersion + 1}.`,
      };
    }
    try {
      payload = migrate(payload, currentVersion);
    } catch (cause) {
      return {
        ok: false,
        reason: "corrupt",
        message: `Migration from version ${currentVersion} failed.`,
        cause,
      };
    }
    currentVersion++;
  }

  try {
    const value = schema.parse(payload);
    return migratedFromVersion !== undefined
      ? { ok: true, value, migratedFromVersion }
      : { ok: true, value };
  } catch (cause) {
    return {
      ok: false,
      reason: "corrupt",
      message: `Schema validation failed: ${errorMessage(cause)}`,
      cause,
    };
  }
}

function serializeEnvelope<T>(version: number, value: T): string {
  const envelope: VersionedEnvelope = { version, payload: value };
  return JSON.stringify(envelope);
}

/**
 * Versioned, schema-validated persistence store returning explicit discriminated errors.
 * Works with both synchronous and asynchronous {@link KeyValueStorageAdapter} backends.
 * @public
 */
export class VersionedStore<T> {
  private readonly key: string;
  private readonly version: number;
  private readonly schema: ConfigSchema<T>;
  private readonly adapter: KeyValueStorageAdapter;
  private readonly migrations?: Readonly<Record<number, StorageMigration>>;
  private readonly compactOnQuotaExceeded?: (value: T) => T | null;

  constructor(options: VersionedStoreOptions<T>) {
    if (!Number.isInteger(options.version) || options.version < 1) {
      throw new RangeError(`VersionedStore version must be an integer >= 1 (received ${options.version}).`);
    }
    this.key = options.key;
    this.version = options.version;
    this.schema = options.schema;
    this.adapter = options.adapter;
    this.migrations = options.migrations;
    this.compactOnQuotaExceeded = options.compactOnQuotaExceeded;
  }

  /** Reads and validates the persisted value asynchronously (works with sync and async adapters). */
  public async load(): Promise<StorageResult<T>> {
    let raw: string | null;
    try {
      raw = await this.adapter.getItem(this.key);
    } catch (cause) {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: errorMessage(cause),
        cause,
      };
    }
    return decodeAndValidate(raw, this.version, this.schema, this.migrations);
  }

  /** Reads and validates the persisted value synchronously (requires a sync adapter). */
  public loadSync(): StorageResult<T> {
    if (this.adapter.kind !== "sync") {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: "loadSync() requires a synchronous storage adapter.",
      };
    }
    let raw: string | null;
    try {
      raw = this.adapter.getItem(this.key);
    } catch (cause) {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: errorMessage(cause),
        cause,
      };
    }
    return decodeAndValidate(raw, this.version, this.schema, this.migrations);
  }

  /** Validates and writes the versioned value asynchronously, retrying compacted payload on quota error. */
  public async save(value: T): Promise<StorageResult<T>> {
    let validated: T;
    try {
      validated = this.schema.parse(value);
    } catch (cause) {
      return {
        ok: false,
        reason: "corrupt",
        message: `Refusing to save invalid value: ${errorMessage(cause)}`,
        cause,
      };
    }

    try {
      await this.adapter.setItem(this.key, serializeEnvelope(this.version, validated));
      return { ok: true, value: validated };
    } catch (cause) {
      const reason = classifyWriteError(cause);
      if (reason === "quota-exceeded" && this.compactOnQuotaExceeded) {
        const compacted = this.compactOnQuotaExceeded(validated);
        if (compacted !== null) {
          try {
            const validatedCompact = this.schema.parse(compacted);
            await this.adapter.setItem(
              this.key,
              serializeEnvelope(this.version, validatedCompact)
            );
            return { ok: true, value: validatedCompact };
          } catch (retryCause) {
            return {
              ok: false,
              reason: classifyWriteError(retryCause),
              message: errorMessage(retryCause),
              cause: retryCause,
            };
          }
        }
      }
      return { ok: false, reason, message: errorMessage(cause), cause };
    }
  }

  /** Validates and writes the versioned value synchronously (requires a sync adapter). */
  public saveSync(value: T): StorageResult<T> {
    if (this.adapter.kind !== "sync") {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: "saveSync() requires a synchronous storage adapter.",
      };
    }
    let validated: T;
    try {
      validated = this.schema.parse(value);
    } catch (cause) {
      return {
        ok: false,
        reason: "corrupt",
        message: `Refusing to save invalid value: ${errorMessage(cause)}`,
        cause,
      };
    }

    try {
      this.adapter.setItem(this.key, serializeEnvelope(this.version, validated));
      return { ok: true, value: validated };
    } catch (cause) {
      const reason = classifyWriteError(cause);
      if (reason === "quota-exceeded" && this.compactOnQuotaExceeded) {
        const compacted = this.compactOnQuotaExceeded(validated);
        if (compacted !== null) {
          try {
            const validatedCompact = this.schema.parse(compacted);
            this.adapter.setItem(
              this.key,
              serializeEnvelope(this.version, validatedCompact)
            );
            return { ok: true, value: validatedCompact };
          } catch (retryCause) {
            return {
              ok: false,
              reason: classifyWriteError(retryCause),
              message: errorMessage(retryCause),
              cause: retryCause,
            };
          }
        }
      }
      return { ok: false, reason, message: errorMessage(cause), cause };
    }
  }

  /** Removes the stored entry asynchronously. */
  public async remove(): Promise<StorageResult<void>> {
    try {
      await this.adapter.removeItem(this.key);
      return { ok: true, value: undefined };
    } catch (cause) {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: errorMessage(cause),
        cause,
      };
    }
  }

  /** Removes the stored entry synchronously (requires a sync adapter). */
  public removeSync(): StorageResult<void> {
    if (this.adapter.kind !== "sync") {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: "removeSync() requires a synchronous storage adapter.",
      };
    }
    try {
      this.adapter.removeItem(this.key);
      return { ok: true, value: undefined };
    } catch (cause) {
      return {
        ok: false,
        reason: "storage-unavailable",
        message: errorMessage(cause),
        cause,
      };
    }
  }
}
