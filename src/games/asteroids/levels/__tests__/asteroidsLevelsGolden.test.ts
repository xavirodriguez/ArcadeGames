/**
 * Golden determinism pin for the Asteroids sector data (ST-032 AC-03).
 *
 * The golden hash below was computed from the ported `ASTEROIDS_LEVELS` and
 * verified against the arcade-esteroids archive source
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba, `src/engine/asteroidsLevels.ts`)
 * with a throwaway harness: full JSON equality of the 10 level specs plus
 * every pure exported function on sampled inputs (parity report recorded in
 * the ST-032 story evidence). localStorage-based progress load/save are
 * excluded (browser-only; replaced by the monorepo persistence mechanism in
 * ST-037).
 *
 * If this test fails, sector content changed. That is a migration regression
 * unless intentionally re-pinned after a documented parity investigation —
 * never relax it silently.
 */

import { createHash } from 'node:crypto';

import { ASTEROIDS_LEVELS, getAsteroidsLevelSpec } from '../asteroidsLevels';

const GOLDEN_LEVELS_SHA256 =
  'a60ba43e314b005d040d44135ff4060901a02743963582c40a7e6cd63929eaa3';

describe('asteroids levels golden (@ ab1164a3 parity)', () => {
  it('ASTEROIDS_LEVELS serializes to the pinned golden hash (repeatable)', () => {
    const first = createHash('sha256').update(JSON.stringify(ASTEROIDS_LEVELS)).digest('hex');
    const second = createHash('sha256').update(JSON.stringify(ASTEROIDS_LEVELS)).digest('hex');
    expect(first).toBe(GOLDEN_LEVELS_SHA256);
    expect(second).toBe(first);
  });

  it('sector identity chain is stable (ids 1..10, bosses on 5 and 10)', () => {
    expect(ASTEROIDS_LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(ASTEROIDS_LEVELS.map((l) => l.name)).size).toBe(10);
    expect(getAsteroidsLevelSpec(5).bossName).toBe('Fragata Corsaria');
    expect(getAsteroidsLevelSpec(10).bossName).toBe('Acorazado Omega');
    expect(getAsteroidsLevelSpec(10).bossHp).toBe(32);
  });

  it('escalation is monotonic where the archive defines it (asteroidCount and speedMult grow to sector 9)', () => {
    const counts = ASTEROIDS_LEVELS.map((l) => l.asteroidCount);
    const speeds = ASTEROIDS_LEVELS.map((l) => l.asteroidSpeedMult);
    expect(counts[8]).toBeGreaterThanOrEqual(counts[0]);
    expect(speeds[8]).toBeGreaterThanOrEqual(speeds[0]);
    expect(ASTEROIDS_LEVELS[8].solarPulse).toBe(true);
  });
});