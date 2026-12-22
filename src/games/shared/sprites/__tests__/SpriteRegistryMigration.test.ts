import { SPRITE_SHEET_CATALOG } from "../SpriteRegistry";
import { LEGACY_MANUAL_SPRITE_CATALOG } from "../fixtures/legacy-manual-sprite-catalog";

const DEFAULT_SOURCE_MODE = "frames" as const;
const DEFAULT_ANCHOR = { x: 0.5, y: 1 } as const;

describe("manual SpriteRegistry migration compatibility", () => {
  it("preserves all 18 ids, paths, logical geometry, anchors, frames and animations", () => {
    const migrated = SPRITE_SHEET_CATALOG.filter((sheet) =>
      LEGACY_MANUAL_SPRITE_CATALOG.some((legacy) => legacy.id === sheet.id)
    );
    expect(migrated).toHaveLength(18);
    expect(migrated.map((sheet) => sheet.id).sort()).toEqual(
      LEGACY_MANUAL_SPRITE_CATALOG.map((sheet) => sheet.id).sort()
    );

    const migratedById = new Map(migrated.map((sheet) => [sheet.id, sheet]));
    for (const legacy of LEGACY_MANUAL_SPRITE_CATALOG) {
      const current = migratedById.get(legacy.id);
      expect(current).toBeDefined();
      if (!current) {
        throw new Error("Migrated sprite definition is missing: " + legacy.id);
      }

      const currentAnimations = Object.fromEntries(
        Object.entries(current.animations).map(([name, animation]) => [
          name,
          {
            name: animation.name,
            frames: animation.frames,
            frameDuration: animation.frameDuration,
            loop: animation.loop
          }
        ])
      );

      expect({
        id: current.id,
        assetPath: current.assetPath,
        frameWidth: current.frameWidth,
        frameHeight: current.frameHeight,
        sourceMode: current.sourceMode ?? DEFAULT_SOURCE_MODE,
        anchor: current.anchor ?? DEFAULT_ANCHOR,
        animations: currentAnimations
      }).toEqual({
        id: legacy.id,
        assetPath: legacy.assetPath,
        frameWidth: legacy.frameWidth,
        frameHeight: legacy.frameHeight,
        sourceMode: legacy.sourceMode ?? DEFAULT_SOURCE_MODE,
        anchor: legacy.anchor ?? DEFAULT_ANCHOR,
        animations: legacy.animations
      });
    }
  });

  it("contains no duplicate ids after generated and existing sheets are combined", () => {
    const ids = SPRITE_SHEET_CATALOG.map((sheet) => sheet.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
