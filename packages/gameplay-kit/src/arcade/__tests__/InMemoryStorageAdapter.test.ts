import { InMemoryStorageAdapter } from "../systems/AchievementSystem";

describe("InMemoryStorageAdapter", () => {
  it("isolates storage state per instance", async () => {
    const storeA = new InMemoryStorageAdapter();
    const storeB = new InMemoryStorageAdapter();

    await storeA.setItem("progress", "level-5");

    expect(await storeA.getItem("progress")).toBe("level-5");
    expect(await storeB.getItem("progress")).toBeNull();
  });
});
