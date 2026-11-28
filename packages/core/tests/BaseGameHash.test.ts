import { BaseGame, hashAoS, hashSoA } from "../src";
import type { AoSWorldSnapshot, SoAWorldSnapshot } from "../src";

class HashTestGame extends BaseGame<{ score: number }, Record<string, unknown>> {
  constructor(useSoA: boolean) {
    super({ gameOptions: { seed: 12345 } });
    this.loop = {
      start: jest.fn(),
      stop: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
      subscribeUpdate: jest.fn(),
      subscribeRender: jest.fn()
    } as never;
    if (useSoA) this.world.setResource("UseSoASnapshots", true);
  }

  public override update(_dt: number): void {}

  public override getGameState(): { score: number } {
    return { score: 0 };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

describe.each([
  ["AoS", false],
  ["SoA", true]
] as const)("BaseGame.hash() snapshot resource metadata (%s)", (_format, useSoA) => {
  it("matches the direct layout hasher when a registered resource has a value", () => {
    const game = new HashTestGame(useSoA);
    game.world.setResource("GameplayFreeze", { remaining: 0.1, source: "juice" });

    const expected = useSoA
      ? hashSoA(game.snapshot() as SoAWorldSnapshot)
      : hashAoS(game.snapshot() as AoSWorldSnapshot);

    expect(game.hash()).toBe(expected);
  });

  it("changes when only a registered resource value changes", () => {
    const game = new HashTestGame(useSoA);
    game.world.setResource("GameplayFreeze", { remaining: 0.1, source: "juice" });
    const firstHash = game.hash();

    game.world.setResource("GameplayFreeze", { remaining: 0.2, source: "juice" });
    expect(game.hash()).not.toBe(firstHash);
  });

  it("distinguishes a registered resource with a value from an unregistered one", () => {
    const registered = new HashTestGame(useSoA);
    registered.world.registerSnapshotResource("JuiceHitStopPolicy");
    registered.world.setResource("JuiceHitStopPolicy", {
      priority: 10,
      cooldownRemaining: 0.05,
      active: true
    });
    const unregistered = new HashTestGame(useSoA);

    expect(registered.hash()).not.toBe(unregistered.hash());
  });

  it("distinguishes a registered-but-absent resource from an unregistered one", () => {
    const registeredButAbsent = new HashTestGame(useSoA);
    registeredButAbsent.world.registerSnapshotResource("JuiceHitStopPolicy");
    const unregistered = new HashTestGame(useSoA);

    expect(registeredButAbsent.hash()).not.toBe(unregistered.hash());
  });

  it("realigns the hash and registered key set when restoring an older snapshot", () => {
    const source = new HashTestGame(useSoA);
    const sourceSnapshot = source.snapshot();
    const sourceHash = source.hash();

    const target = new HashTestGame(useSoA);
    target.world.registerSnapshotResource("JuiceHitStopPolicy");
    target.world.setResource("JuiceHitStopPolicy", {
      priority: 10,
      cooldownRemaining: 0.05,
      active: true
    });
    expect(target.hash()).not.toBe(sourceHash);

    target.restore(sourceSnapshot);

    expect(target.snapshot().snapshotResourceKeys).toEqual(sourceSnapshot.snapshotResourceKeys);
    expect(target.hash()).toBe(sourceHash);
  });

  it("observes a predicted freeze and reproduces its hash after rollback replay", () => {
    const game = new HashTestGame(useSoA);
    const baseline = game.snapshot();
    const baselineHash = game.hash();
    const freeze = { remaining: 0.04, source: "juice" };

    game.world.setResource("GameplayFreeze", freeze);
    const impactedHash = game.hash();
    expect(impactedHash).not.toBe(baselineHash);

    game.restore(baseline);
    expect(game.hash()).toBe(baselineHash);

    game.world.setResource("GameplayFreeze", { ...freeze });
    expect(game.hash()).toBe(impactedHash);
  });
});
