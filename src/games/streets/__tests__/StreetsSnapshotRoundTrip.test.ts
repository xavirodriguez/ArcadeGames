import { StreetsGame } from "../StreetsGame";
import { STREETS_INPUT_BITS } from "../types/StreetsTypes";

describe("StreetsGame snapshot round-trip (ST-034 AC-02)", () => {
  it("restores mid-fight snapshot with identical hash and continues deterministically", async () => {
    const gameA = new StreetsGame({ seed: 1992, headless: true });
    await gameA.init();
    gameA.start();

    for (let t = 0; t < 90; t++) {
      const b =
        (t % 20 < 10 ? STREETS_INPUT_BITS.RIGHT : STREETS_INPUT_BITS.LEFT) |
        (t % 15 === 0 ? STREETS_INPUT_BITS.ATTACK : 0);
      gameA.step({ t, b });
    }

    const snap = gameA.snapshot();
    const hashAtSnap = gameA.hash();

    const gameB = new StreetsGame({ seed: 1992, headless: true });
    await gameB.init();
    gameB.start();
    for (let t = 0; t < 5; t++) {
      gameB.step({ t, b: STREETS_INPUT_BITS.DOWN });
    }
    gameB.restore(snap);

    expect(gameB.hash()).toBe(hashAtSnap);

    for (let t = 90; t < 150; t++) {
      const input = { t, b: STREETS_INPUT_BITS.RIGHT };
      gameA.step(input);
      gameB.step(input);
    }

    expect(gameB.hash()).toBe(gameA.hash());
  });
});
