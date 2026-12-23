import { ShogunGame } from "../ShogunGame";
import { SHOGUN_INPUT_BITS } from "../types/ShogunTypes";

describe("ShogunGame snapshot round-trip (ST-033 AC-02)", () => {
  it("restores mid-race snapshot with identical hash and continues deterministically", async () => {
    const gameA = new ShogunGame({ seed: 1600, headless: true });
    await gameA.init();
    gameA.start();

    for (let t = 0; t < 120; t++) {
      const steer = t % 40 < 20 ? SHOGUN_INPUT_BITS.RIGHT : SHOGUN_INPUT_BITS.LEFT;
      const boost = t === 30 ? SHOGUN_INPUT_BITS.BOOST : 0;
      gameA.step({ t, b: SHOGUN_INPUT_BITS.ACCELERATE | steer | boost });
    }

    const snap = gameA.snapshot();
    const hashAtSnap = gameA.hash();

    const gameB = new ShogunGame({ seed: 1600, headless: true });
    await gameB.init();
    gameB.start();
    // Diverge gameB state before restoring snap
    for (let t = 0; t < 10; t++) {
      gameB.step({ t, b: SHOGUN_INPUT_BITS.BRAKE });
    }
    gameB.restore(snap);

    expect(gameB.hash()).toBe(hashAtSnap);

    for (let t = 120; t < 180; t++) {
      const input = { t, b: SHOGUN_INPUT_BITS.ACCELERATE };
      gameA.step(input);
      gameB.step(input);
    }

    expect(gameB.hash()).toBe(gameA.hash());
  });
});
