import {
  InMemoryKeyValueStorage,
  VersionedStore,
  isQuotaExceededError,
  type SyncKeyValueStorageAdapter,
} from "../TypedStorage";
import { createWebStorageAdapter } from "../WebStorageAdapter";

interface SaveData {
  bestScore: number;
  ghost?: string;
}

const saveSchema = {
  parse(input: unknown): SaveData {
    if (!input || typeof input !== "object") {
      throw new Error("Expected object");
    }
    const rec = input as Record<string, unknown>;
    if (typeof rec.bestScore !== "number" || !Number.isFinite(rec.bestScore)) {
      throw new Error("bestScore must be a finite number");
    }
    if (rec.ghost !== undefined && typeof rec.ghost !== "string") {
      throw new Error("ghost must be a string");
    }
    return {
      bestScore: rec.bestScore,
      ...(rec.ghost !== undefined ? { ghost: rec.ghost } : {}),
    };
  },
};

describe("TypedStorage & VersionedStore", () => {
  it("isolates InMemoryKeyValueStorage per instance", () => {
    const a = new InMemoryKeyValueStorage();
    const b = new InMemoryKeyValueStorage();
    a.setItem("k", "v");
    expect(a.getItem("k")).toBe("v");
    expect(b.getItem("k")).toBeNull();
  });

  it("handles missing, save, load, and remove symmetrically (sync & async)", async () => {
    const adapter = new InMemoryKeyValueStorage();
    const store = new VersionedStore({
      key: "save",
      version: 1,
      schema: saveSchema,
      adapter,
    });

    expect(store.loadSync()).toEqual({ ok: false, reason: "missing" });
    expect(await store.load()).toEqual({ ok: false, reason: "missing" });

    expect(store.saveSync({ bestScore: 1200, ghost: "FR5-abc" })).toEqual({
      ok: true,
      value: { bestScore: 1200, ghost: "FR5-abc" },
    });
    expect(store.loadSync()).toEqual({
      ok: true,
      value: { bestScore: 1200, ghost: "FR5-abc" },
    });
    expect(await store.load()).toEqual({
      ok: true,
      value: { bestScore: 1200, ghost: "FR5-abc" },
    });

    expect(store.removeSync()).toEqual({ ok: true, value: undefined });
    expect(store.loadSync()).toEqual({ ok: false, reason: "missing" });
  });

  it("classifies corrupt JSON, invalid envelope, and schema violations", () => {
    const adapter = new InMemoryKeyValueStorage();
    const store = new VersionedStore({
      key: "save",
      version: 1,
      schema: saveSchema,
      adapter,
    });

    adapter.setItem("save", "{not-json");
    expect(store.loadSync().ok).toBe(false);
    expect(store.loadSync()).toMatchObject({ ok: false, reason: "corrupt" });

    adapter.setItem("save", JSON.stringify({ hello: "world" }));
    expect(store.loadSync()).toMatchObject({ ok: false, reason: "corrupt" });

    adapter.setItem("save", JSON.stringify({ version: 1, payload: { bestScore: "bad" } }));
    expect(store.loadSync()).toMatchObject({ ok: false, reason: "corrupt" });
  });

  it("migrates older versions and rejects unsupported future or unmigrated versions", () => {
    const adapter = new InMemoryKeyValueStorage();
    const store = new VersionedStore({
      key: "save",
      version: 3,
      schema: saveSchema,
      adapter,
      migrations: {
        1: (payload) => ({ score: (payload as { points: number }).points }),
        2: (payload) => ({ bestScore: (payload as { score: number }).score }),
      },
    });

    adapter.setItem("save", JSON.stringify({ version: 1, payload: { points: 500 } }));
    expect(store.loadSync()).toEqual({
      ok: true,
      value: { bestScore: 500 },
      migratedFromVersion: 1,
    });

    adapter.setItem("save", JSON.stringify({ version: 4, payload: { bestScore: 999 } }));
    expect(store.loadSync()).toMatchObject({ ok: false, reason: "unsupported-version" });

    adapter.setItem("save", JSON.stringify({ version: 0, payload: { bestScore: 10 } }));
    expect(store.loadSync()).toMatchObject({ ok: false, reason: "unsupported-version" });
  });

  it("reports quota-exceeded and retries compacted payload when configured", async () => {
    let attempts = 0;
    const quotaAdapter: SyncKeyValueStorageAdapter = {
      kind: "sync",
      getItem: () => null,
      removeItem: () => undefined,
      setItem: (_key, value) => {
        attempts++;
        if (value.includes("HUGE")) {
          const err = new Error("QuotaExceededError");
          err.name = "QuotaExceededError";
          throw err;
        }
      },
    };

    const store = new VersionedStore({
      key: "save",
      version: 1,
      schema: saveSchema,
      adapter: quotaAdapter,
      compactOnQuotaExceeded: (value) => ({ bestScore: value.bestScore }),
    });

    const result = await store.save({ bestScore: 300, ghost: "HUGE_PAYLOAD" });
    expect(attempts).toBe(2);
    expect(result).toEqual({ ok: true, value: { bestScore: 300 } });
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError(new Error("boom"))).toBe(false);
  });

  it("reports storage-unavailable when backend throws or is missing", () => {
    expect(createWebStorageAdapter(null)).toBeNull();

    const failingAdapter: SyncKeyValueStorageAdapter = {
      kind: "sync",
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };

    const store = new VersionedStore({
      key: "save",
      version: 1,
      schema: saveSchema,
      adapter: failingAdapter,
    });

    expect(store.loadSync()).toMatchObject({ ok: false, reason: "storage-unavailable" });
    expect(store.saveSync({ bestScore: 10 })).toMatchObject({
      ok: false,
      reason: "storage-unavailable",
    });
  });
});
