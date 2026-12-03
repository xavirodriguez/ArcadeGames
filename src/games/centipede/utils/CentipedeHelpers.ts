import { GridLayout } from "../../shared/grid/GridTypes";
import { cellCenterToWorld, cellToWorld } from "../../shared/grid/GridGeometry";
import { CentipedeConfig } from "../types/CentipedeConfigSchema";

export function getCentipedeGridLayout(config: CentipedeConfig): GridLayout {
  return {
    stepX: config.CELL_SIZE,
    stepY: config.CELL_SIZE,
    offsetX: 0,
    offsetY: 0,
  };
}

export function gridToWorldCenter(config: CentipedeConfig, row: number, col: number) {
  const layout = getCentipedeGridLayout(config);
  return cellCenterToWorld(layout, { row, col });
}

export function gridToWorldCorner(config: CentipedeConfig, row: number, col: number) {
  const layout = getCentipedeGridLayout(config);
  return cellToWorld(layout, { row, col });
}

export function hashCellSeed(row: number, col: number, levelSeed: number): number {
  let h = (row * 31 + col * 97 + levelSeed * 1013) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

/**
 * Destination column of a world x position — the arcade masks the horizontal
 * position with 0xF8 on 8 px tiles, i.e. floor(x / cellSize).
 */
export function cellColOf(x: number, config: CentipedeConfig): number {
  return Math.min(config.GRID_COLS - 1, Math.max(0, Math.floor(x / config.CELL_SIZE)));
}

/**
 * Destination row of a world y position — the arcade masks the vertical
 * position with 0xF8 on 8 px tiles, i.e. floor(y / cellSize).
 * This matches the ROM's (V+4)>>3 when V is measured from the bottom.
 */
export function cellRowOf(y: number, config: CentipedeConfig): number {
  return Math.min(
    config.GRID_ROWS - 1,
    Math.max(0, Math.floor(y / config.CELL_SIZE))
  );
}

/** "row_col" key used for per-tick occupancy maps. */
export function cellKey(row: number, col: number): string {
  return `${row}_${col}`;
}
