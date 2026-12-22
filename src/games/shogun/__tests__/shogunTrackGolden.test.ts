/**
 * Golden determinism pin for the shogun track (ST-030 AC-03 / ADR-022).
 *
 * The golden hash below was computed from the ported `buildShogunTrack()`
 * and verified field-by-field against the arcade-esteroids archive source
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba, `src/engine/shogunRules.ts`)
 * with a throwaway harness: all 960 segments, biomes, and rule functions
 * matched exactly (parity report recorded in the ST-030 story evidence).
 *
 * If this test fails, the track geometry changed. That is a migration
 * regression unless intentionally re-pinned after a documented parity
 * investigation — never relax it silently.
 */

import { createHash } from 'node:crypto';

import { SHOGUN_TOTAL_SEGMENTS, buildShogunTrack } from '../shogunRules';

const GOLDEN_TRACK_SHA256 =
  'ee290756adbc829b6f0bd599022eb260823109dcd5ac79685130d814e0df10cd';

describe('shogun track golden (@ ab1164a3 parity)', () => {
  it('buildShogunTrack produces exactly SHOGUN_TOTAL_SEGMENTS segments', () => {
    const track = buildShogunTrack();
    expect(track).toHaveLength(SHOGUN_TOTAL_SEGMENTS);
  });

  it('track serializes to the pinned golden hash (repeatable)', () => {
    const first = createHash('sha256').update(JSON.stringify(buildShogunTrack())).digest('hex');
    const second = createHash('sha256').update(JSON.stringify(buildShogunTrack())).digest('hex');
    expect(first).toBe(GOLDEN_TRACK_SHA256);
    expect(second).toBe(first);
  });

  it('checkpoints and finish are at the archived positions', () => {
    const track = buildShogunTrack();
    const checkpointIndexes = track.filter((s) => s.checkpoint).map((s) => s.index);
    const finishIndexes = track.filter((s) => s.finish).map((s) => s.index);
    expect(checkpointIndexes).toEqual([240, 480, 720]);
    expect(finishIndexes).toEqual([SHOGUN_TOTAL_SEGMENTS - 25]);
  });
});