import { resolveViewport, type ViewportSnapshot } from "@arcadekernel/core";
import towerDefenseConfigRaw from "../config/tower-defense.json";
import { TowerDefenseConfigSchema, type TowerDefenseConfig } from "../types/TowerDefenseConfigSchema";
import { cellCenter } from "../MapUtils";
import { createIsoConfig, worldToIso } from "../rendering/IsoProjection";
import { mapFieldPointToTowerCell } from "../presentation/TowerDefensePointerMapping";

function makeSnapshot(
  fieldX: number,
  fieldY: number,
  fieldWidth: number,
  fieldHeight: number,
  pixelRatio = 1
): ViewportSnapshot {
  const result = resolveViewport({
    revision: 1,
    screen: {
      x: fieldX,
      y: fieldY,
      width: fieldWidth,
      height: fieldHeight,
      safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    surface: {
      pixelWidth: Math.round(fieldWidth * pixelRatio),
      pixelHeight: Math.round(fieldHeight * pixelRatio),
      pixelRatio,
    },
    availableRegion: { x: fieldX, y: fieldY, width: fieldWidth, height: fieldHeight },
    gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "contain" },
  });
  if (result.status !== "success") {
    throw new Error("fixture: expected valid viewport snapshot");
  }
  return result.snapshot;
}

describe("TowerDefensePointerMapping", () => {
  const config: TowerDefenseConfig = TowerDefenseConfigSchema.parse(towerDefenseConfigRaw);
  const layout = {
    stepX: config.CELL_SIZE,
    stepY: config.CELL_SIZE,
    offsetX: config.GRID_OFFSET_X,
    offsetY: config.GRID_OFFSET_Y,
  };
  const iso = createIsoConfig(config);

  it.each([
    { name: "desktop wide (1280x546)", fieldY: 44, width: 1280, height: 546, dpr: 2 },
    { name: "mobile landscape (844x224)", fieldY: 36, width: 844, height: 224, dpr: 3 },
  ])("maps all four isometric map corners accurately on $name", ({ fieldY, width, height, dpr }) => {
    const snapshot = makeSnapshot(0, fieldY, width, height, dpr);
    const corners = [
      { col: 0, row: 0 },
      { col: config.GRID_COLS - 1, row: 0 },
      { col: 0, row: config.GRID_ROWS - 1 },
      { col: config.GRID_COLS - 1, row: config.GRID_ROWS - 1 },
    ];

    for (const corner of corners) {
      const worldCenter = cellCenter(corner.col, corner.row, layout);
      const isoPoint = worldToIso(iso, worldCenter.x, worldCenter.y);
      const localX = snapshot.game.letterboxOffsetX + isoPoint.x * snapshot.game.scaleX;
      const localY = snapshot.game.letterboxOffsetY + isoPoint.y * snapshot.game.scaleY;

      const resolved = mapFieldPointToTowerCell(localX, localY, snapshot, config, layout);
      expect(resolved.inBounds).toBe(true);
      expect({ col: resolved.col, row: resolved.row }).toEqual(corner);
      expect(resolved.worldPosition).toEqual(worldCenter);
    }
  });

  it("rejects taps inside horizontal letterbox bands on wide screens", () => {
    const snapshot = makeSnapshot(0, 44, 1280, 546, 1);
    expect(snapshot.game.letterboxOffsetX).toBeGreaterThan(100);

    const leftBand = mapFieldPointToTowerCell(10, 200, snapshot, config, layout);
    const rightBand = mapFieldPointToTowerCell(1270, 200, snapshot, config, layout);

    expect(leftBand).toEqual({ col: -1, row: -1, inBounds: false, worldPosition: null });
    expect(rightBand).toEqual({ col: -1, row: -1, inBounds: false, worldPosition: null });
  });

  it("returns out-of-bounds safely when ViewportSnapshot is missing", () => {
    const resolved = mapFieldPointToTowerCell(100, 100, undefined, config, layout);
    expect(resolved).toEqual({ col: -1, row: -1, inBounds: false, worldPosition: null });
  });
});
