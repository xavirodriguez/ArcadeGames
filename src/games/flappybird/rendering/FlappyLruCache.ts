/**
 * Bounded least-recently-used cache for Flappy Bird presentation caches (TD-008).
 *
 * Insertion order of the underlying Map doubles as recency order: a hit
 * re-inserts the entry at the end, and overflow evicts the first (oldest) key.
 * Presentation-only — never store serialized or gameplay state here.
 */

/** Default capacity for the Flappy Bird gradient/shader caches. */
export const FLAPPY_VISUAL_CACHE_MAX_ENTRIES = 40;

export class BoundedLruCache<V> {
  private readonly entries = new Map<string, V>();
  private readonly maxEntries: number;

  /** Creates a cache that never holds more than `maxEntries` entries. */
  constructor(maxEntries: number = FLAPPY_VISUAL_CACHE_MAX_ENTRIES) {
    if (!Number.isFinite(maxEntries) || maxEntries < 1) {
      throw new Error(`BoundedLruCache: maxEntries must be >= 1 (received ${maxEntries})`);
    }
    this.maxEntries = Math.floor(maxEntries);
  }

  /** Number of entries currently cached. */
  public get size(): number {
    return this.entries.size;
  }

  /** Returns the cached value and marks it as most recently used. */
  public get(key: string): V | undefined {
    if (!this.entries.has(key)) return undefined;
    const value = this.entries.get(key) as V;
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  /** Stores `value` as most recently used, evicting the least recently used entry when full. */
  public set(key: string, value: V): void {
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) this.entries.delete(oldestKey);
    }
    this.entries.set(key, value);
  }

  /** Drops every entry (context invalidation or test reset). */
  public clear(): void {
    this.entries.clear();
  }
}
