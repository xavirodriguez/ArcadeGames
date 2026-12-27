import { screenToGame, type ViewportSnapshot } from "@arcadekernel/core";
import type { GridCoordinates, GridLayout, WorldPosition } from "../../shared/grid/GridTypes";
import { cellCenter, touchToCellCoords } from "../MapUtils";
import type { TowerDefenseConfig } from "../types/TowerDefenseConfigSchema";

export interface ResolvedTowerCell {
  readonly col: number;
  readonly row: number;
  readonly inBounds: boolean;
  readonly worldPosition: WorldPosition | null;
}

/**
 * Maps a point in GameLayoutShell `fieldRect`-local coordinates onto a Tower Defense
 * grid cell using the active `ViewportSnapshot` (`screenToGame` -> `touchToCellCoords`).
 * Returns `inBounds: false` when the snapshot is unavailable or the point falls in
 * letterbox margins / outside the grid.
 */
export function mapFieldPointToTowerCell(
  localX: number,
  localY: number,
  snapshot: ViewportSnapshot | undefined,
  config: TowerDefenseConfig,
  layout: GridLayout
): ResolvedTowerCell {
  if (!snapshot || !Number.isFinite(localX) || !Number.isFinite(localY)) {
    return { col: -1, row: -1, inBounds: false, worldPosition: null };
  }

  // `fieldRect`-local coordinates originate at `(snapshot.screen.x, snapshot.screen.y)`.
  const gamePoint = screenToGame(
    { x: snapshot.screen.x + localX, y: snapshot.screen.y + localY },
    snapshot
  );
  if (!gamePoint) {
    return { col: -1, row: -1, inBounds: false, worldPosition: null };
  }

  const cell: GridCoordinates = touchToCellCoords(
    gamePoint.x,
    gamePoint.y,
    snapshot.game.referenceWidth,
    snapshot.game.referenceHeight,
    config,
    layout
  );

  const cols = config.GRID_COLS ?? 16;
  const rows = config.GRID_ROWS ?? 12;
  const inBounds =
    Number.isInteger(cell.col) &&
    Number.isInteger(cell.row) &&
    cell.col >= 0 &&
    cell.col < cols &&
    cell.row >= 0 &&
    cell.row < rows;

  if (!inBounds) {
    return { col: -1, row: -1, inBounds: false, worldPosition: null };
  }

  return {
    col: cell.col,
    row: cell.row,
    inBounds: true,
    worldPosition: cellCenter(cell.col, cell.row, layout),
  };
}
