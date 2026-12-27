import level02 from "../levels/level-02.json";
import level03 from "../levels/level-03.json";
import level04 from "../levels/level-04.json";
import {
  SegmentGenerator,
  validateSegmentTemplates,
  type SegmentTemplate
} from "@arcadekernel/core";

type AuthoredLevel = { name: string; grammar: string[]; templates: SegmentTemplate[] };
const fixtures: Array<{ id: string; data: AuthoredLevel; signatureTiles: number[] }> = [
  { id: "level-02", data: level02 as AuthoredLevel, signatureTiles: [2, 3] },
  { id: "level-03", data: level03 as AuthoredLevel, signatureTiles: [4, 5] },
  { id: "level-04", data: level04 as AuthoredLevel, signatureTiles: [5, 6, 3] }
];
const FIXED_SEED = 41873;
const VALID_TILES = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
const VALID_SPAWNS = new Set(["goal", "checkpoint_node", "collectible_fragment", "collectible_coin", "enemy_sentinel", "enemy_hopper"]);

describe("Platformer authored campaign levels 02–04", () => {
  it.each(fixtures)("$id validates schema, grammar and authored variants", ({ data }) => {
    expect(validateSegmentTemplates(data.templates, data.grammar)).toEqual([]);
    expect(data.grammar[data.grammar.length - 1]).toBe("goal");
    const templateIds = data.templates.map((template) => template.id);
    expect(new Set(templateIds).size).toBe(templateIds.length);
    for (const tag of data.grammar) {
      expect(data.templates.some((template) => template.tags.includes(tag))).toBe(true);
    }
    const repeatedTags = [...new Set(data.grammar.filter((tag, index) => data.grammar.indexOf(tag) !== index))];
    for (const tag of repeatedTags) {
      expect(data.templates.filter((template) => template.tags.includes(tag)).length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(fixtures)("$id keeps rectangular maps, valid tiles and solid seams", ({ data }) => {
    for (const template of data.templates) {
      expect(template.tileData).toHaveLength(template.bounds.height);
      for (const row of template.tileData) {
        expect(row).toHaveLength(template.bounds.width);
        for (const tile of row) expect(VALID_TILES.has(tile)).toBe(true);
      }
      expect(template.entry).toEqual({ x: 0, y: 11 });
      expect(template.exit).toEqual({ x: template.bounds.width - 1, y: 11 });
      expect(template.tileData[11][0]).toBe(1);
      expect(template.tileData[11][template.bounds.width - 1]).toBe(1);
      let gap = 0;
      let longestGap = 0;
      for (let x = 0; x < template.bounds.width; x++) {
        gap = template.tileData[11][x] === 0 && template.tileData[12][x] === 0 ? gap + 1 : 0;
        longestGap = Math.max(longestGap, gap);
      }
      expect(longestGap).toBeLessThanOrEqual(5);
      for (const spawn of template.spawnPoints) {
        expect(VALID_SPAWNS.has(spawn.type)).toBe(true);
        expect(spawn.x).toBeGreaterThanOrEqual(0);
        expect(spawn.x).toBeLessThan(template.bounds.width);
        expect(spawn.y).toBeGreaterThanOrEqual(0);
        expect(spawn.y).toBeLessThan(template.bounds.height);
      }
      for (let x = 0; x < template.bounds.width; x++) {
        if (template.tileData[11][x] === 4) {
          expect(template.tileData.slice(0, 11).some((row) => row[x] === 5)).toBe(true);
        }
      }
    }
  });

  it.each(fixtures)("$id contains its signature mechanics and optional elevated rewards", ({ data, signatureTiles }) => {
    const authoredTiles = new Set(data.templates.flatMap((template) => template.tileData.flat()));
    for (const tile of signatureTiles) expect(authoredTiles.has(tile)).toBe(true);
    const collectibleIds = data.templates.flatMap((template) =>
      template.spawnPoints.filter((spawn) => spawn.type === "collectible_coin" || spawn.type === "collectible_fragment")
        .map((spawn) => spawn.args?.id).filter((id): id is string => typeof id === "string")
    );
    expect(new Set(collectibleIds).size).toBe(collectibleIds.length);
    const authoredIds = data.templates.flatMap((template) =>
      template.spawnPoints.map((spawn) => spawn.args?.id).filter((id): id is string => typeof id === "string")
    );
    expect(new Set(authoredIds).size).toBe(authoredIds.length);
    const combatArenas = data.templates.filter((template) =>
      template.tags.some((tag) => tag.includes("combat-arena"))
    );
    for (const arena of combatArenas) {
      expect(arena.spawnPoints.filter((spawn) => spawn.type === "enemy_sentinel" || spawn.type === "enemy_hopper").length)
        .toBeGreaterThanOrEqual(2);
    }
    const elevatedRewards = data.templates.flatMap((template) =>
      template.spawnPoints.filter((spawn) =>
        (spawn.type === "collectible_coin" || spawn.type === "collectible_fragment") &&
        spawn.y <= 7 && template.tileData[spawn.y + 1]?.[spawn.x] === 5
      )
    );
    expect(elevatedRewards.length).toBeGreaterThan(0);
  });

  it.each(fixtures)("$id generates a deterministic stitched plan with one supported goal", ({ data }) => {
    const first = SegmentGenerator.generatePlan(data.templates, data.grammar, FIXED_SEED);
    const second = SegmentGenerator.generatePlan(data.templates, data.grammar, FIXED_SEED);
    expect(second).toEqual(first);
    const goals = first.segments.flatMap((segment) => segment.spawnPoints.filter((spawn) => spawn.type === "goal"));
    expect(goals).toHaveLength(1);
    expect(first.segments[first.segments.length - 1].spawnPoints.some((spawn) => spawn.type === "goal")).toBe(true);
    for (let index = 1; index < first.segments.length; index++) {
      const previous = first.segments[index - 1];
      const current = first.segments[index];
      const seamX = previous.offsetX + previous.exit.x;
      const seamY = previous.offsetY + previous.exit.y;
      expect(current.offsetX + current.entry.x).toBe(seamX);
      expect(current.offsetY + current.entry.y).toBe(seamY);
      expect(first.globalTilemap[seamY][seamX]).toBe(1);
    }
    const goalTemplate = data.templates.find((template) => template.tags.includes("goal"));
    const goal = goalTemplate?.spawnPoints.find((spawn) => spawn.type === "goal");
    expect(goal).toBeDefined();
    if (goalTemplate && goal) expect(goalTemplate.tileData[goal.y + 1]?.[goal.x]).toBe(1);
  });
});
