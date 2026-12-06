import {
  World,
  computeViewportFit,
  resolveViewportDimensions,
} from "@tiny-aster/core";
import type {
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry,
} from "../games/asteroids/types/AsteroidRegistry";
import type { ActiveMissionState } from "../games/shared/missions/MissionTypes";
import { DEFAULT_MISSION_HUD_OPTIONS } from "../games/shared/rendering/SharedMissionHUD";
import type {
  TowerDefenseComponentRegistry,
  TowerDefenseEventRegistry,
} from "../games/tower-defense/types/TowerDefenseTypes";

export interface HudDebugRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface HudBorderDebugInfo {
  drawnViewportRect: { x: number; y: number; width: number; height: number };
  clipViewportRect: { x: number; y: number; width: number; height: number };
  clippedViewportRect: { x: number; y: number; width: number; height: number };
  drawnScreenRect: HudDebugRect;
  clipScreenRect: HudDebugRect;
  clippedEdges: { left: boolean; top: boolean; right: boolean; bottom: boolean };
}

export interface HudWorldDebugInfo extends HudDebugRect {
  worldWidth: number;
  worldHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface HudShipPositionInfo {
  x: number;
  y: number;
  worldX: number;
  worldY: number;
  worldWidth: number;
  worldHeight: number;
  inBounds: boolean;
}

export interface HudTapInputSample {
  col: number;
  row: number;
  localX: number;
  localY: number;
}

export interface HudTapCellInfo extends HudTapInputSample {
  selectedCell: { col: number; row: number } | null;
}

export interface HudE2EDebugApi {
  getMissionHudRect: () => HudDebugRect | null;
  getBorderRect: () => HudBorderDebugInfo | null;
  getShipPosition: () => HudShipPositionInfo | null;
  getWorldRect: () => HudWorldDebugInfo | null;
  getLastTapCell: () => HudTapCellInfo | null;
}

declare global {
  interface Window {
    __hudDebug?: HudE2EDebugApi;
  }
}

interface ScreenConfigResource {
  width: number;
  height: number;
  pixelRatio?: number;
}

interface GameConfigSizeResource {
  worldWidth?: number;
  worldHeight?: number;
  viewportWidth?: number;
  viewportHeight?: number;
}

function getCanvasViewportMetrics(
  screenConfig: ScreenConfigResource | undefined,
  gameConfig: GameConfigSizeResource | undefined
): {
  canvasRect: DOMRect;
  screen: ScreenConfigResource;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
} | null {
  if (typeof document === "undefined") return null;
  const canvas = document.querySelector("canvas");
  if (!canvas) return null;

  const canvasRect = canvas.getBoundingClientRect();
  const screen: ScreenConfigResource = screenConfig ?? {
    width: canvasRect.width,
    height: canvasRect.height,
  };
  const { viewportWidth, viewportHeight } = resolveViewportDimensions(gameConfig);
  const { scale, offsetX, offsetY } = computeViewportFit(
    screen,
    viewportWidth,
    viewportHeight
  );

  return {
    canvasRect,
    screen,
    viewportWidth,
    viewportHeight,
    scale,
    offsetX,
    offsetY,
  };
}

function projectViewportRectToScreen(
  canvasRect: DOMRect,
  offsetX: number,
  offsetY: number,
  scale: number,
  rect: { x: number; y: number; width: number; height: number }
): HudDebugRect {
  const left = canvasRect.left + offsetX + rect.x * scale;
  const top = canvasRect.top + offsetY + rect.y * scale;
  const width = rect.width * scale;
  const height = rect.height * scale;
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
  };
}

function readWorldRectFromResources(
  screenConfig: ScreenConfigResource | undefined,
  gameConfig: GameConfigSizeResource | undefined
): HudWorldDebugInfo | null {
  const metrics = getCanvasViewportMetrics(screenConfig, gameConfig);
  if (!metrics) return null;

  const projected = projectViewportRectToScreen(
    metrics.canvasRect,
    metrics.offsetX,
    metrics.offsetY,
    metrics.scale,
    { x: 0, y: 0, width: metrics.viewportWidth, height: metrics.viewportHeight }
  );

  return {
    ...projected,
    worldWidth: gameConfig?.worldWidth ?? metrics.viewportWidth,
    worldHeight: gameConfig?.worldHeight ?? metrics.viewportHeight,
    viewportWidth: metrics.viewportWidth,
    viewportHeight: metrics.viewportHeight,
    scale: metrics.scale,
    offsetX: metrics.offsetX,
    offsetY: metrics.offsetY,
  };
}

export function createAsteroidsHudDebugApi(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>
): HudE2EDebugApi {
  const getWorldRect = (): HudWorldDebugInfo | null => {
    const screenConfig = world.getResource<ScreenConfigResource>("ScreenConfig");
    const gameConfig = world.getResource<GameConfigSizeResource>("GameConfig");
    return readWorldRectFromResources(screenConfig, gameConfig);
  };

  const getMissionHudRect = (): HudDebugRect | null => {
    if (typeof document !== "undefined") {
      const slotMission = document.querySelector('[data-testid="slot-mission"]');
      if (slotMission) {
        const rect = slotMission.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          return {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          };
        }
      }
    }

    const activeMission = world.getResource<ActiveMissionState>("ActiveMission");
    if (!activeMission) return null;

    const screenConfig = world.getResource<ScreenConfigResource>("ScreenConfig");
    const gameConfig = world.getResource<GameConfigSizeResource>("GameConfig");
    const metrics = getCanvasViewportMetrics(screenConfig, gameConfig);
    if (!metrics) return null;

    return projectViewportRectToScreen(
      metrics.canvasRect,
      metrics.offsetX,
      metrics.offsetY,
      metrics.scale,
      DEFAULT_MISSION_HUD_OPTIONS
    );
  };

  const getBorderRect = (): HudBorderDebugInfo | null => {
    const screenConfig = world.getResource<ScreenConfigResource>("ScreenConfig");
    const gameConfig = world.getResource<GameConfigSizeResource>("GameConfig");
    const metrics = getCanvasViewportMetrics(screenConfig, gameConfig);
    if (!metrics) return null;

    // Matches SharedVFX.drawScreenBorderGlow: strokeRect(7, 7, screen.width - 14, screen.height - 14)
    const drawnViewportRect = {
      x: 7,
      y: 7,
      width: metrics.screen.width - 14,
      height: metrics.screen.height - 14,
    };
    // Matches CanvasRenderer clipRect(0, 0, viewportWidth, viewportHeight)
    const clipViewportRect = {
      x: 0,
      y: 0,
      width: metrics.viewportWidth,
      height: metrics.viewportHeight,
    };

    const clippedLeft = Math.max(clipViewportRect.x, drawnViewportRect.x);
    const clippedTop = Math.max(clipViewportRect.y, drawnViewportRect.y);
    const clippedRight = Math.min(
      clipViewportRect.x + clipViewportRect.width,
      drawnViewportRect.x + drawnViewportRect.width
    );
    const clippedBottom = Math.min(
      clipViewportRect.y + clipViewportRect.height,
      drawnViewportRect.y + drawnViewportRect.height
    );

    const clippedViewportRect = {
      x: clippedLeft,
      y: clippedTop,
      width: Math.max(0, clippedRight - clippedLeft),
      height: Math.max(0, clippedBottom - clippedTop),
    };

    return {
      drawnViewportRect,
      clipViewportRect,
      clippedViewportRect,
      drawnScreenRect: projectViewportRectToScreen(
        metrics.canvasRect,
        metrics.offsetX,
        metrics.offsetY,
        metrics.scale,
        drawnViewportRect
      ),
      clipScreenRect: projectViewportRectToScreen(
        metrics.canvasRect,
        metrics.offsetX,
        metrics.offsetY,
        metrics.scale,
        clipViewportRect
      ),
      clippedEdges: {
        left: drawnViewportRect.x < clipViewportRect.x,
        top: drawnViewportRect.y < clipViewportRect.y,
        right: drawnViewportRect.x + drawnViewportRect.width > clipViewportRect.width,
        bottom: drawnViewportRect.y + drawnViewportRect.height > clipViewportRect.height,
      },
    };
  };

  const getShipPosition = (): HudShipPositionInfo | null => {
    const localShips = world.query("LocalPlayer", "Ship", "Transform");
    const ships = localShips.length > 0 ? localShips : world.query("Ship", "Transform");
    const shipEntity = ships[0];
    if (shipEntity === undefined) return null;

    const transform = world.getComponent(shipEntity, "Transform");
    if (!transform) return null;

    const gameConfig = world.getResource<GameConfigSizeResource>("GameConfig");
    const worldWidth = gameConfig?.worldWidth ?? 800;
    const worldHeight = gameConfig?.worldHeight ?? 600;

    return {
      x: transform.x,
      y: transform.y,
      worldX: transform.worldX ?? transform.x,
      worldY: transform.worldY ?? transform.y,
      worldWidth,
      worldHeight,
      inBounds:
        transform.x > 0 &&
        transform.x < worldWidth &&
        transform.y > 0 &&
        transform.y < worldHeight,
    };
  };

  return {
    getMissionHudRect,
    getBorderRect,
    getShipPosition,
    getWorldRect,
    getLastTapCell: () => null,
  };
}

export function createTowerDefenseHudDebugApi(
  world: World<TowerDefenseComponentRegistry, TowerDefenseEventRegistry>,
  getLastTapSample: () => HudTapInputSample | null
): HudE2EDebugApi {
  const getWorldRect = (): HudWorldDebugInfo | null => {
    const screenConfig = world.getResource<ScreenConfigResource>("ScreenConfig");
    const gameConfig = world.getResource<GameConfigSizeResource>("GameConfig");
    return readWorldRectFromResources(screenConfig, gameConfig);
  };

  const getLastTapCell = (): HudTapCellInfo | null => {
    const sample = getLastTapSample();
    if (!sample) return null;

    const players = world.query("LocalPlayer", "Player");
    const playerEntity = players[0] ?? world.query("Player")[0];
    const player = playerEntity !== undefined ? world.getComponent(playerEntity, "Player") : undefined;

    return {
      ...sample,
      selectedCell: player?.selectedCell ?? null,
    };
  };

  return {
    getMissionHudRect: () => null,
    getBorderRect: () => null,
    getShipPosition: () => null,
    getWorldRect,
    getLastTapCell,
  };
}
