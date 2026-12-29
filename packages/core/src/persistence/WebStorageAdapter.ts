import type { SyncKeyValueStorageAdapter } from "./TypedStorage";

/** Minimal subset of Web `Storage` (`localStorage` / `sessionStorage`). */
export interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Resolves a {@link SyncKeyValueStorageAdapter} backed by Web `localStorage`
 * (or an injected `Storage`-like object). Returns `null` when unavailable (SSR,
 * Node headless runtimes, or privacy-restricted browser contexts).
 * @public
 */
export function createWebStorageAdapter(
  storage?: WebStorageLike | null
): SyncKeyValueStorageAdapter | null {
  let target: WebStorageLike | null = null;
  if (storage !== undefined) {
    target = storage;
  } else {
    try {
      if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
        target = (globalThis as { localStorage?: WebStorageLike }).localStorage ?? null;
      }
    } catch {
      return null;
    }
  }

  if (!target) return null;

  return {
    kind: "sync",
    getItem(key: string): string | null {
      return target.getItem(key);
    },
    setItem(key: string, value: string): void {
      target.setItem(key, value);
    },
    removeItem(key: string): void {
      target.removeItem(key);
    },
  };
}
