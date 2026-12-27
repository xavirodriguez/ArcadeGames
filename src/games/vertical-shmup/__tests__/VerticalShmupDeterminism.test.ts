/**
 * ST-103A AC-02 — Stage 1 determinism evidence.
 *
 * Drives full Stage 1 headless for seeds 1..10, twice per seed, recording the
 * simulation hash (FNV-1a over the world snapshot, incl. gameplay RNG state)
 * after each run. Pairwise hashes must be identical (10/10).
 *
 * Deterministic driver only: no Date.now / Math.random / performance.now in
 * the drive loop. Input is a fixed, seed-independent touch stream so the same
 * seed + same input always yields the same final state.
 *
 * Writes tests/replay/stage1-10-seeds.json with {seed, finalHash, tickCount}
 * per seed (run 1; run 2 is the pairwise check).
 */

import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { TouchInputState } from "@arcadekernel/core";
import { VerticalShmupGame } from "../VerticalShmupGame";

const ROOT = join(__dirname, "../../../..");
const OUT_DIR = join(ROOT, "tests/replay");
const OUT_FILE = join(OUT_DIR, "stage1-10-seeds.json");

const TICK = 1 / 60;
const MAX_TICKS = 9000; // Stage 1 budget: A180 + B240 + C180 + WARN120 + BOSS3600 = 4320 worst case

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function makeGame(seed: number): VerticalShmupGame {
  return new VerticalShmupGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed, sliceMode: true },
  });
}

/** Fixed deterministic input stream: touch source active (auto-fire) + steady drift. */
function setDeterministicInput(game: VerticalShmupGame): void {
  const touch = new TouchInputState();
  touch.setPointer(100, 300, true); // touch source active -> player auto-fires
  touch.setMoveAxis(0.2, 0); // steady drift right (boundary-clamped)
  game.world.setResource("TouchInputState", touch);
}

interface Stage1Run {
  seed: number;
  run: number;
  finalHash: string;
  tickCount: number;
  section: string;
  isGameOver: boolean;
}

async function runStage1(seed: number, run: number): Promise<Stage1Run> {
  const game = makeGame(seed);
  await game.init();
  game.update(0);

  let section = "";
  let isGameOver = false;
  let tickCount = 0;
  for (let t = 0; t < MAX_TICKS; t += 1) {
    setDeterministicInput(game);
    game.update(TICK);
    tickCount = game.tick;
    const state = game.getGameState() as {
      stageSection?: string;
      isGameOver?: boolean;
    };
    section = state.stageSection ?? "";
    isGameOver = state.isGameOver === true;
    if (section === "CLEAR" || isGameOver) break;
  }

  const finalHash = game.hash();
  game.destroy();
  return { seed, run, finalHash, tickCount, section, isGameOver };
}

describe("ST-103A AC-02 — Stage 1 determinism (10 seeds x 2 runs)", () => {
  const results: Stage1Run[] = [];

  beforeAll(async () => {
    mkdirSync(OUT_DIR, { recursive: true });
    for (const seed of SEEDS) {
      for (const run of [1, 2]) {
        results.push(await runStage1(seed, run));
      }
    }
    // {seed, finalHash, tickCount} per seed (run 1 representative; run 2 is the check).
    const perSeed = results
      .filter((r) => r.run === 1)
      .map((r) => ({ seed: r.seed, finalHash: r.finalHash, tickCount: r.tickCount }));
    writeFileSync(OUT_FILE, JSON.stringify(perSeed, null, 2) + "\n");
  });

  it("every seed reaches a terminal stage result (CLEAR or GAME OVER)", () => {
    for (const r of results) {
      expect(r.section === "CLEAR" || r.isGameOver).toBe(true);
    }
  });

  it("pairwise hashes identical for every seed (10/10)", () => {
    for (const seed of SEEDS) {
      const a = results.find((r) => r.seed === seed && r.run === 1)!;
      const b = results.find((r) => r.seed === seed && r.run === 2)!;
      expect(b.finalHash).toBe(a.finalHash);
      expect(b.tickCount).toBe(a.tickCount);
    }
  });

  it("writes tests/replay/stage1-10-seeds.json with 10 entries", () => {
    expect(existsSync(OUT_FILE)).toBe(true);
    const content = JSON.parse(require("fs").readFileSync(OUT_FILE, "utf8"));
    expect(Array.isArray(content)).toBe(true);
    expect(content.length).toBe(10);
    for (const entry of content) {
      expect(typeof entry.seed).toBe("number");
      expect(typeof entry.finalHash).toBe("string");
      expect(entry.finalHash.length).toBe(8);
      expect(typeof entry.tickCount).toBe("number");
    }
  });
});
