import { StreetsGame } from "../StreetsGame";
import { STREETS_INPUT_BITS } from "../types/StreetsTypes";

function syntheticInput(tick: number): number {
  let b = 0;
  if (tick % 80 < 30) b |= STREETS_INPUT_BITS.RIGHT;
  else if (tick % 80 >= 40 && tick % 80 < 60) b |= STREETS_INPUT_BITS.LEFT;
  if (tick % 50 < 15) b |= STREETS_INPUT_BITS.UP;
  else if (tick % 50 >= 25 && tick % 50 < 35) b |= STREETS_INPUT_BITS.DOWN;
  if (tick % 12 === 0) b |= STREETS_INPUT_BITS.ATTACK;
  if (tick % 75 === 5) b |= STREETS_INPUT_BITS.JUMP;
  return b;
}

async function runSeed(seed: number, ticks: number): Promise<string> {
  const game = new StreetsGame({ seed, headless: true });
  await game.init();
  game.start();
  for (let t = 0; t < ticks; t++) {
    game.step({ t, b: syntheticInput(t) });
  }
  return game.hash();
}

describe("StreetsGame golden determinism (ST-034 AC-03)", () => {
  it("produces bit-for-bit identical state hashes across 10 seeds x 600 ticks", async () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const run1: string[] = [];
    const run2: string[] = [];

    for (const seed of seeds) {
      run1.push(await runSeed(seed, 600));
      run2.push(await runSeed(seed, 600));
    }

    expect(run1).toEqual(run2);
    expect(new Set(run1).size).toBe(seeds.length);
  });
});
