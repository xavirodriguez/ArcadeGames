/**
 * Port of arcade-esteroids `src/engine/asteroidsLevels.test.ts`
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba) — ST-032 / ADR-022.
 *
 * Mechanical conversion node:test → Jest. Tests 1–2 of the source are
 * ported verbatim (expectations preserved). Source tests 3–4 exercise the
 * studio's `sharedVisuals` module (theme packs, VFX math, clip animator,
 * drawer-parity audit) — that module is EXCLUDED from the migration by
 * ADR-022 §2, so those tests are intentionally not ported. If sharedVisuals
 * equivalents are ever migrated, port them then.
 */

import {
  ASTEROIDS_LEVELS,
  ASTEROIDS_SHAPES,
  computeAsteroidsComboMultiplier,
  computeAsteroidsStars,
  getAsteroidsLevelSpec,
  pickAsteroidVariant,
  recordAsteroidsLevelClear,
} from '../asteroidsLevels';

describe('asteroidsLevels (ported from arcade-esteroids @ ab1164a3)', () => {
  it('defines 10 unique escalating Asteroids sectors with bosses on 5 and 10', () => {
    expect(ASTEROIDS_LEVELS.length).toBe(10);
    const names = new Set(ASTEROIDS_LEVELS.map((l) => l.name));
    expect(names.size).toBe(10);
    expect(Boolean(getAsteroidsLevelSpec(5).bossName)).toBe(true);
    expect(Boolean(getAsteroidsLevelSpec(10).bossName)).toBe(true);
    expect(getAsteroidsLevelSpec(99).id).toBe(10);
    expect(getAsteroidsLevelSpec(-4).id).toBe(1);
  });

  it('variant selection, combo multiplier, star rating, and progress tracking behave accurately', () => {
    expect(pickAsteroidVariant({ rock: 0.4, crystal: 0.6 }, 0.1)).toBe('rock');
    expect(pickAsteroidVariant({ rock: 0.4, crystal: 0.6 }, 0.9)).toBe('crystal');
    expect(computeAsteroidsComboMultiplier(1)).toBe(1);
    expect(computeAsteroidsComboMultiplier(3)).toBe(2);
    expect(computeAsteroidsComboMultiplier(6)).toBe(3);
    expect(computeAsteroidsComboMultiplier(12)).toBe(5);
    expect(computeAsteroidsStars(0, 6)).toBe(3);
    expect(computeAsteroidsStars(2, 1)).toBe(1);

    const next = recordAsteroidsLevelClear(
      { highestUnlocked: 1, starsByLevel: { 1: 3 }, bestScore: 200 },
      1,
      1,
      500,
    );
    expect(next.starsByLevel[1]).toBe(3);
    expect(next.highestUnlocked).toBe(2);
    expect(next.bestScore).toBe(500);
  });

  it('shape catalog is intact (used by ST-037 drawer-parity integration)', () => {
    expect(ASTEROIDS_SHAPES).toEqual([
      'ship',
      'asteroid_rock',
      'asteroid_crystal',
      'asteroid_metal',
      'asteroid_volatile',
      'asteroid_swarm',
      'bullet_player',
      'bullet_enemy',
      'ufo',
      'mine',
      'boss',
      'powerup',
    ]);
  });
});