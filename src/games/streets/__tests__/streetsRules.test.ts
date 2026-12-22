/**
 * Port of arcade-esteroids `src/engine/streetsRules.test.ts`
 * (@ ab1164a3589797e63b1309e0edab942dfd4e47ba) — ST-031 / ADR-022.
 *
 * Mechanical conversion node:test → Jest. Test names and expectations are
 * preserved verbatim from the source. The 7th source test
 * ("streets controller switches across all 10 stages and keeps stage state
 * in snapshots") exercises `createStreetsGame` — controller scope moved to
 * ST-034 (its AC-02/AC-05 cover stage flow + snapshot round-trip); it is
 * intentionally NOT ported here.
 */

import {
  LANE_MIN_Z,
  LANE_MAX_Z,
  clampLaneZ,
  checkBeatEmUpHit,
  getComboAttackSpec,
  nextComboStep,
  computeCameraTarget,
  computeSpecialHpCost,
  sortEntitiesByDepth,
} from '../streetsRules';
import {
  STREET_STAGES,
  clampStageIndex,
  getStreetStage,
  getTotalStreetStages,
} from '../streetsStages';

describe('streetsRules (ported from arcade-esteroids @ ab1164a3)', () => {
  it('clampLaneZ keeps fighters inside the playable street lane', () => {
    expect(clampLaneZ(100)).toBe(LANE_MIN_Z);
    expect(clampLaneZ(999)).toBe(LANE_MAX_Z);
    expect(clampLaneZ(380)).toBe(380);
  });

  it('checkBeatEmUpHit validates 2.5D facing, depth lane, and jump height', () => {
    const target = { x: 245, z: 360, y: 0, radiusX: 20, heightY: 74 };

    // Clean hit facing right
    expect(
      checkBeatEmUpHit({ x: 200, z: 350, y: 0, reachX: 54, depthZ: 28, heightY: 60, facing: 1 }, target),
    ).toBe(true);
    // Miss when facing left
    expect(
      checkBeatEmUpHit({ x: 200, z: 350, y: 0, reachX: 54, depthZ: 28, heightY: 60, facing: -1 }, target),
    ).toBe(false);
    // Miss when too far in Z depth lane
    expect(
      checkBeatEmUpHit({ x: 200, z: 420, y: 0, reachX: 54, depthZ: 28, heightY: 60, facing: 1 }, target),
    ).toBe(false);
    // Symmetric special hits behind the player
    expect(
      checkBeatEmUpHit({ x: 290, z: 360, y: 0, reachX: 88, depthZ: 56, heightY: 70, facing: 1 }, target, true),
    ).toBe(true);
  });

  it('combo progression and weapon bonus scale correctly', () => {
    expect(nextComboStep(0, false)).toBe(1);
    expect(nextComboStep(1, true)).toBe(2);
    expect(nextComboStep(2, true)).toBe(3);
    expect(nextComboStep(3, true)).toBe(1);
    expect(nextComboStep(2, false)).toBe(1);

    const bare = getComboAttackSpec('uppercut', 1, false);
    const pipe = getComboAttackSpec('uppercut', 1, true);
    expect(pipe.damage).toBeGreaterThan(bare.damage);
    expect(pipe.reachX).toBeGreaterThan(bare.reachX);
  });

  it('camera locks within zone bounds and special cost respects low HP floor', () => {
    const locked = computeCameraTarget(900, 400, 400, 400);
    expect(locked).toBe(400);
    const scrolled = computeCameraTarget(900, 200, 0, 1480);
    expect(scrolled).toBeGreaterThan(200);

    expect(computeSpecialHpCost(100)).toBe(8);
    expect(computeSpecialHpCost(12)).toBe(0);
  });

  it('sortEntitiesByDepth orders back-to-front by Z lane', () => {
    const sorted = sortEntitiesByDepth([
      { id: 1, z: 440 },
      { id: 2, z: 310 },
      { id: 3, z: 380 },
    ]);
    expect(
      sorted.map((s) => s.id),
    ).toEqual([2, 3, 1]);
  });

  it('all 10 Furia Urbana stages are complete, unique, and valid within street bounds', () => {
    expect(getTotalStreetStages()).toBe(10);
    expect(STREET_STAGES.length).toBe(10);

    const names = new Set<string>();
    const bosses = new Set<string>();
    const backdrops = new Set<string>();

    for (let i = 0; i < STREET_STAGES.length; i++) {
      const stage = getStreetStage(i);
      expect(stage.id).toBe(i + 1);
      expect(stage.name.length > 0).toBe(true);
      expect(stage.bossName.length > 0).toBe(true);
      expect(stage.zones.length).toBe(3);
      expect(stage.zones[2].enemies.some((e) => e.archetype === 'boss')).toBe(true);
      expect(stage.props.length >= 4).toBe(true);

      for (const p of stage.props) {
        expect(p.z >= LANE_MIN_Z && p.z <= LANE_MAX_Z).toBe(true);
      }
      for (const z of stage.zones) {
        for (const e of z.enemies) {
          expect(e.z >= LANE_MIN_Z && e.z <= LANE_MAX_Z).toBe(true);
        }
      }

      names.add(stage.name);
      bosses.add(stage.bossName);
      backdrops.add(stage.backdrop);
    }

    expect(names.size).toBe(10);
    expect(bosses.size).toBe(10);
    expect(backdrops.size).toBe(10);
    expect(STREET_STAGES[9].bossHp > STREET_STAGES[0].bossHp).toBe(true);
    expect(clampStageIndex(-5)).toBe(0);
    expect(clampStageIndex(99)).toBe(9);
  });
});