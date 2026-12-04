/**
 * Minimal seeded PRNG (LCG) for bot decision-making.
 * Does NOT touch world.gameplayRandom or world.renderRandom.
 */
export class BotPRNG {
  private state: number;

  constructor(seed: number) {
    // 32-bit LCG: X_{n+1} = (a * X_n + c) mod 2^32
    // a = 1664525, c = 1013904223 (common constants)
    this.state = seed >>> 0;
  }

  /** Returns next random float in [0, 1). */
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }

  /** Returns next random integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Returns next random float in [min, max). */
  nextRange(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns true with given probability. */
  nextBool(prob: number): boolean {
    return this.next() < prob;
  }

  /** Returns a new independent PRNG derived from this one. */
  fork(): BotPRNG {
    return new BotPRNG(this.state);
  }

  /** Get current internal state (for debugging/reproducibility). */
  getState(): number {
    return this.state;
  }
}

/**
 * Creates a deterministic PRNG for a given bot+seed combination.
 * The label ensures different bot types get different streams even with same seed.
 */
export function createBotPRNG(seed: number, label: string): BotPRNG {
  let hash = 0x9e3779b9 + seed + label.length;
  for (let i = 0; i < label.length; i++) {
    hash = Math.imul(hash ^ label.charCodeAt(i), 0x85ebca6b);
    hash ^= hash >>> 13;
    hash = Math.imul(hash, 0xc2b2ae35);
    hash ^= hash >>> 16;
  }
  return new BotPRNG(hash >>> 0);
}