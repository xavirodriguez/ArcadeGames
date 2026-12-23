import { ShogunGame } from "../ShogunGame";
import { SHOGUN_INPUT_BITS } from "../types/ShogunTypes";

function syntheticInput(tick: number): number {
  let b = SHOGUN_INPUT_BITS.ACCELERATE;
  if (tick % 90 < 25) b |= SHOGUN_INPUT_BITS.LEFT;
  else if (tick % 90 >= 45 && tick % 90 < 70) b |= SHOGUN_INPUT_BITS.RIGHT;
  if (tick % 120 === 15) b |= SHOGUN_INPUT_BITS.BOOST;
  if (tick % 180 >= 165 && tick % 180 < 172) b = SHOGUN_INPUT_BITS.BRAKE;
  return b;
}

async function runSeed(seed: number, ticks: number): Promise<string> {
  const game = new ShogunGame({ seed, headless: true });
  await game.init();
  game.start();
  for (let t = 0; t < ticks; t++) {
    game.step({ t, b: syntheticInput(t) });
  }
  return game.hash();
}

describe("ShogunGame golden determinism (ST-033 AC-03)", () => {
  it("produces bit-for-bit identical state hashes across 10 seeds x 600 ticks", async () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const run1: string[] = [];
    const run2: string[] = [];

    for (const seed of seeds) {
      run1.push(await runSeed(seed, 600));
      run2.push(await runSeed(seed, 600));
    }

    expect(run1).toEqual(run2);
    // Distinct seeds must produce distinct world states
    expect(new Set(run1).size).toBe(seeds.length);
  });
});
