import level02 from "../levels/level-02.json";
import level03 from "../levels/level-03.json";
import level04 from "../levels/level-04.json";
import {
  SegmentGenerator,
  validateSegmentTemplates,
  type SegmentTemplate
} from "@tiny-aster/core";

type AuthoredLevel = {
  name: string;
  grammar: string[];
  templates: SegmentTemplate[];
};

const fixtures: Array<{ id: string; data: AuthoredLevel; expectedTiles: number[] }> = [
  { id: "level-02", data: level02 as AuthoredLevel, expectedTiles: [2, 3] },
  { id: "level-03", data: level03 as AuthoredLevel, expectedTiles: [4] },
  { id: "level-04", data: level04 as AuthoredLevel, expectedTiles: [5, 6] }
];

const FIXED_SEED = 41873;
const VALID_TILE_IDS = new Set([0, 1, 2, 3, 4, 5, 6, 7]);

describe("Platformer authored levels 02–04", () => {
  it.each(fixtures)("$id validates its segment schema and grammar", ({ data }) => {
    expect(validateSegmentTemplates(data.templates, data.grammar)).toEqual([]);
    expect(data.grammar[data.grammar.length - 1]).toBe("goal");

    const templateIds = data.templates.map((template) => template.id);
    expect(new Set(templateIds).size).toBe(templateIds.length);

    for (const tag of data.grammar) {
      expect(data.templates.some((template) => template.tags.includes(tag))).toBe(true);
    }

    const goalTemplate = data.templates.find((template) => template.tags.includes("goal"));
    expect(goalTemplate).toBeDefined();
    const goalSpawn = goalTemplate?.spawnPoints.find((spawn) => spawn.type === "goal");
    expect(goalSpawn).toBeDefined();
    if (goalTemplate && goalSpawn) {
      expect(goalTemplate.tileData[goalSpawn.y + 1]?.[goalSpawn.x]).toBe(1);
    }
  });

  it.each(fixtures)("$id keeps rectangular tilemaps, supported tiles and walkable seams", ({ data }) => {
    for (const template of data.templates) {
      expect(template.tileData).toHaveLength(template.bounds.height);
      for (const row of template.tileData) {
        expect(row).toHaveLength(template.bounds.width);
        for (const tile of row) expect(VALID_TILE_IDS.has(tile)).toBe(true);
      }

      expect(template.entry).toEqual({ x: 0, y: 11 });
      expect(template.exit).toEqual({ x: template.bounds.width - 1, y: 11 });
      expect(template.tileData[11][0]).toBe(1);
      expect(template.tileData[11][template.bounds.width - 1]).toBe(1);

      let currentGap = 0;
      let longestGap = 0;
      for (let x = 0; x < template.bounds.width; x++) {
        const isGap = template.tileData[11][x] === 0 && template.tileData[12][x] === 0;
        currentGap = isGap ? currentGap + 1 : 0;
        longestGap = Math.max(longestGap, currentGap);
      }
      expect(longestGap).toBeLessThanOrEqual(5);
    }
  });

  it.each(fixtures)("$id uses its authored gameplay surfaces and unique collectible IDs", ({ data, expectedTiles }) => {
    const authoredTiles = new Set(data.templates.flatMap((template) => template.tileData.flat()));
    for (const tile of expectedTiles) expect(authoredTiles.has(tile)).toBe(true);

    const spawnIds = data.templates.flatMap((template) =>
      template.spawnPoints
        .map((spawn) => spawn.args?.id)
        .filter((id): id is string => typeof id === "string")
    );
    expect(new Set(spawnIds).size).toBe(spawnIds.length);
  });

  it.each(fixtures)("$id generates a deterministic plan with exactly one goal spawn", ({ data }) => {
    const firstPlan = SegmentGenerator.generatePlan(data.templates, data.grammar, FIXED_SEED);
    const secondPlan = SegmentGenerator.generatePlan(data.templates, data.grammar, FIXED_SEED);

    expect(secondPlan).toEqual(firstPlan);

    const goalSpawns = firstPlan.segments.flatMap((segment) =>
      segment.spawnPoints.filter((spawn) => spawn.type === "goal")
    );
    expect(goalSpawns).toHaveLength(1);
    expect(firstPlan.segments[firstPlan.segments.length - 1].spawnPoints.some(
      (spawn) => spawn.type === "goal"
    )).toBe(true);

    for (let index = 1; index < firstPlan.segments.length; index++) {
      const previous = firstPlan.segments[index - 1];
      const current = firstPlan.segments[index];
      const seamX = previous.offsetX + previous.exit.x;
      const seamY = previous.offsetY + previous.exit.y;

      expect(current.offsetX + current.entry.x).toBe(seamX);
      expect(current.offsetY + current.entry.y).toBe(seamY);
      expect(firstPlan.globalTilemap[seamY][seamX]).toBe(1);
    }
  });
});
