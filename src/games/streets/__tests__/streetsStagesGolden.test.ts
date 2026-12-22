/**
 * Golden determinism pin for the Furia Urbana stage data (ST-031 AC-04).
 *
 * The golden hash below was computed from the ported `STREET_STAGES` and
 * verified field-by-field against the arcade-esteroids archive source
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba, `src/engine/streetsStages.ts`)
 * with a throwaway harness: all 10 stage specs (identity, boss stats,
 * palettes, signs, props, zones) matched exactly, plus every exported rule
 * function on sampled inputs (parity report recorded in the ST-031 story
 * evidence).
 *
 * If this test fails, stage content changed. That is a migration regression
 * unless intentionally re-pinned after a documented parity investigation —
 * never relax it silently.
 */

import { createHash } from 'node:crypto';

import { STREET_STAGES, getTotalStreetStages } from '../streetsStages';

const GOLDEN_STAGES_SHA256 =
  '18c40f07a2489451eb800bbd0df4ea7a8ad440c1c43fc14a98bc8274bfe19964';

describe('streets stages golden (@ ab1164a3 parity)', () => {
  it('exactly 10 stages', () => {
    expect(getTotalStreetStages()).toBe(10);
    expect(STREET_STAGES).toHaveLength(10);
  });

  it('STREET_STAGES serializes to the pinned golden hash (repeatable)', () => {
    const first = createHash('sha256').update(JSON.stringify(STREET_STAGES)).digest('hex');
    const second = createHash('sha256').update(JSON.stringify(STREET_STAGES)).digest('hex');
    expect(first).toBe(GOLDEN_STAGES_SHA256);
    expect(second).toBe(first);
  });

  it('stage identity chain is stable (ids 1..10, unique bosses and backdrops)', () => {
    expect(STREET_STAGES.map((s) => s.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(STREET_STAGES.map((s) => s.bossName)).size).toBe(10);
    expect(new Set(STREET_STAGES.map((s) => s.backdrop)).size).toBe(10);
    expect(STREET_STAGES[9].bossName).toBe('Sr. X');
    expect(STREET_STAGES[0].bossName).toBe('El Carnicero');
  });
});