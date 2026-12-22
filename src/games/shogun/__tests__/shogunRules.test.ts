/**
 * Port of arcade-esteroids `src/engine/shogunRules.test.ts`
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba) — ST-030 / ADR-022.
 *
 * Mechanical conversion node:test → Jest. Test names and expectations are
 * preserved verbatim from the source; do not relax or "fix" assertions
 * without a documented parity investigation (ST-030 AC-02).
 */

import {
  SHOGUN_BIOMES,
  SHOGUN_SEG_LENGTH,
  SHOGUN_TOTAL_SEGMENTS,
  buildShogunTrack,
  checkRoadObstacleCollision,
  computeCentrifugalPush,
  computeHorseAccel,
  formatShogunTimer,
  getBiomeForSegment,
  projectSegmentPoint,
} from '../shogunRules';

describe('shogunRules (ported from arcade-esteroids @ ab1164a3)', () => {
  it('projectSegmentPoint shrinks scale monotonically with distance', () => {
    const near = projectSegmentPoint(0, 0, 400, 0, 1000, 0);
    const far = projectSegmentPoint(0, 0, 4000, 0, 1000, 0);
    expect(near.scale).toBeGreaterThan(far.scale);
    expect(near.sw).toBeGreaterThan(far.sw);
  });

  it('computeCentrifugalPush pulls rider outward opposite road curve', () => {
    const rightCurvePush = computeCentrifugalPush(1, 2.5, 0.1);
    const leftCurvePush = computeCentrifugalPush(1, -2.5, 0.1);
    expect(rightCurvePush).toBeLessThan(0);
    expect(leftCurvePush).toBeGreaterThan(0);
    expect(computeCentrifugalPush(0, 3, 0.1)).toBe(0);
  });

  it('computeHorseAccel accelerates, boosts past cap, brakes, and slows off-road', () => {
    const accel = computeHorseAccel(1000, 8000, true, false, false, false, 0.5);
    expect(accel).toBeGreaterThan(1000);

    const boosted = computeHorseAccel(8000, 8000, true, false, true, false, 0.5);
    expect(boosted).toBeGreaterThan(8000);

    const braked = computeHorseAccel(5000, 8000, false, true, false, false, 0.3);
    expect(braked).toBeLessThan(5000);

    const offRoad = computeHorseAccel(7500, 8000, true, false, false, true, 1.0);
    expect(offRoad).toBeLessThan(7500);
  });

  it('checkRoadObstacleCollision detects lane overlap within depth threshold', () => {
    expect(checkRoadObstacleCollision(0, 1000, 0.08, 1100, 0.16, 0.2)).toBe(true);
    expect(checkRoadObstacleCollision(-0.6, 1000, 0.4, 1050, 0.16, 0.2)).toBe(false);
    expect(checkRoadObstacleCollision(0, 1000, 0, 1800, 0.16, 0.2)).toBe(false);
  });

  it('formatShogunTimer formats classic arcade MM:SS:CC readout', () => {
    expect(formatShogunTimer(102.17)).toBe('01:42:17');
    expect(formatShogunTimer(-5)).toBe('00:00:00');
  });

  it('buildShogunTrack generates all 4 medieval biomes with torii checkpoints and finish', () => {
    const track = buildShogunTrack();
    expect(track.length).toBe(SHOGUN_TOTAL_SEGMENTS);
    expect(SHOGUN_BIOMES.length).toBe(4);
    expect(getBiomeForSegment(0).id).toBe('forest');
    expect(getBiomeForSegment(260).id).toBe('river');
    expect(getBiomeForSegment(520).id).toBe('cliff');
    expect(getBiomeForSegment(800).id).toBe('mountain');
    expect(track.some((s) => s.checkpoint)).toBe(true);
    expect(track.some((s) => s.finish)).toBe(true);
    expect(track[10].z).toBe(10 * SHOGUN_SEG_LENGTH);
  });
});