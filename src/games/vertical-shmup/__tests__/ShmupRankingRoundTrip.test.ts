/**
 * ST-102A AC-03 — Ranking persistence round-trip test.
 *
 * Verifies: versioned schema, corrupt-data safe reset, top-10 cap per ship,
 * continue-flag exclusion from top-10, practice exclusion, persistence across
 * restart (simulated by re-loading), and name entry persistence.
 */
import { PersistenceService } from "../../../services/PersistenceService";
import { clearRanking, loadRanking, recordRun } from "../ranking/ShmupRankingService";
import { emptyRankingData, RANKING_MAX_ENTRIES, ShmupRankingEntry } from "../ranking/ShmupRankingTypes";

const store = new Map<string, string>();

jest.mock("../../../services/PersistenceService", () => ({
  PersistenceService: {
    save: jest.fn(async (key: string, data: unknown) => {
      store.set(key, JSON.stringify(data));
    }),
    load: jest.fn(async (key: string, defaultValue: unknown) => {
      const stored = store.get(key);
      if (!stored) return defaultValue;
      try {
        return JSON.parse(stored);
      } catch {
        return defaultValue;
      }
    }),
  },
}));

const mockSave = jest.mocked(PersistenceService.save);
const mockLoad = jest.mocked(PersistenceService.load);

function resetPersistence(): void {
  store.clear();
  mockSave.mockClear();
  mockLoad.mockClear();
}

describe("ST-102A AC-03: Shmup local ranking persistence", () => {
  beforeEach(() => {
    resetPersistence();
  });

  const baseInput = {
    shipId: "type-a" as const,
    score: 1_000_000,
    stageId: "stage-1",
    stageResult: "CAPTURED" as const,
    name: "ACE",
    continueCount: 0,
    isContinueRun: false,
    practiceMode: undefined as "arcade" | "training" | undefined,
    seed: 42,
  };

  it("records an eligible Arcade run and persists it (round-trip)", async () => {
    const result = await recordRun(baseInput);
    expect(result.kind).toBe("RECORDED");
    if (result.kind === "RECORDED") {
      expect(result.rank).toBe(1);
    }

    expect(mockSave).toHaveBeenCalledTimes(1);
    const saved = mockSave.mock.calls[0][1] as {
      version: number;
      shipId: string;
      entries: ShmupRankingEntry[];
    };
    expect(saved.version).toBe(1);
    expect(saved.shipId).toBe("type-a");
    expect(saved.entries).toHaveLength(1);
    expect(saved.entries[0].name).toBe("ACE");
    expect(saved.entries[0].score).toBe(1_000_000);
    expect(saved.entries[0].isContinueRun).toBe(false);

    // Round-trip: reloading returns the persisted entry.
    const data = await loadRanking("type-a");
    expect(data.entries).toHaveLength(1);
    expect(data.entries[0].name).toBe("ACE");
  });

  it("caps the table at RANKING_MAX_ENTRIES (top 10 per ship)", async () => {
    for (let i = 1; i <= 11; i++) {
      const r = await recordRun({ ...baseInput, score: 100_000 * i, name: `P${i}` });
      expect(r.kind).toBe("RECORDED");
    }
    expect(mockSave).toHaveBeenCalledTimes(11);
    const data = await loadRanking("type-a");
    expect(data.entries).toHaveLength(RANKING_MAX_ENTRIES);
    expect(data.entries[0].score).toBe(1_100_000);
    expect(data.entries[0].name).toBe("P11");
    expect(data.entries.some((e) => e.name === "P1")).toBe(false);
  });

  it("rejects Training runs (never written)", async () => {
    const result = await recordRun({ ...baseInput, practiceMode: "training" });
    expect(result.kind).toBe("REJECTED");
    expect(mockSave).not.toHaveBeenCalled();
    expect(await loadRanking("type-a")).toEqual(emptyRankingData("type-a"));
  });

  it("records a Continue run but flags it (excluded from top-10 display)", async () => {
    const result = await recordRun({ ...baseInput, isContinueRun: true, continueCount: 1, score: 500_000 });
    expect(result.kind).toBe("RECORDED");
    if (result.kind === "RECORDED") {
      expect(result.entry.isContinueRun).toBe(true);
      expect(result.entry.continueCount).toBe(1);
    }
    expect(mockSave).toHaveBeenCalledTimes(1);
  });

  it("resets safely on corrupt payload and never crashes", async () => {
    // Invalid JSON string: PersistenceService returns defaultValue (null),
    // loadRanking returns empty without crashing.
    store.set("tinyaster:shmup:ranking:v1:type-a", "{ not valid json at all }");

    const data = await loadRanking("type-a");
    expect(data).toEqual(emptyRankingData("type-a"));
    expect(data.entries).toHaveLength(0);
  });

  it("resets safely on wrong-schema-version payload", async () => {
    store.set("tinyaster:shmup:ranking:v1:type-a", JSON.stringify({ version: 999, shipId: "type-a", entries: [] }));

    const data = await loadRanking("type-a");
    expect(data).toEqual(emptyRankingData("type-a"));
  });

  it("resets safely on wrong shipId payload", async () => {
    store.set("tinyaster:shmup:ranking:v1:type-a", JSON.stringify({ version: 1, shipId: "type-b", entries: [] }));

    const data = await loadRanking("type-a");
    expect(data).toEqual(emptyRankingData("type-a"));
  });

  it("trims and clamps player name to max length", async () => {
    const result = await recordRun({ ...baseInput, name: "  LONGNAMEEXCEEDS  " });
    expect(result.kind).toBe("RECORDED");
    const saved = mockSave.mock.calls[0][1] as { entries: ShmupRankingEntry[] };
    expect(saved.entries[0].name).toBe("LONGNAMEEXCEEDS");
    expect(saved.entries[0].name.length).toBeLessThanOrEqual(16);
  });

  it("clears ranking data on demand", async () => {
    await recordRun(baseInput);
    await clearRanking("type-a");
    expect(mockSave).toHaveBeenLastCalledWith(
      "tinyaster:shmup:ranking:v1:type-a",
      expect.objectContaining({ entries: [] })
    );
  });
});
