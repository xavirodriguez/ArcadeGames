/**
 * Walkable-depth rendering contract.
 *
 * The floor is world geometry: both floor drawers must read the SAME resolved
 * BeltMovementConfig band and pass identical world-space bounds to the theme,
 * with a horizontal span derived from the main camera (x, zoom) — never from
 * screen-space percentages. The screen-space backdrop no longer draws the band.
 */
import { drawHitRunProceduralBackdrop } from "../HitRunBackdropCanvas";
import { drawHitRunProceduralBackdropSkia } from "../HitRunBackdropSkia";
import {
  drawHitRunWalkableFloor,
  drawHitRunWalkableFloorSkia
} from "../HitRunWalkableFloor";
import { getHitRunTheme } from "../theme/HitRunPresentationSession";

jest.mock("../theme/HitRunPresentationSession", () => ({
  getHitRunTheme: jest.fn(),
  resizeHitRunPresentationSession: jest.fn()
}));

jest.mock("../../../shared/rendering/SkiaContext", () => ({
  Skia: {},
  getPaint: jest.fn()
}));

const getTheme = getHitRunTheme as jest.MockedFunction<typeof getHitRunTheme>;

describe("Hit & Run walkable depth rendering contract", () => {
  const walkableDepth = { min: 314, max: 472 };
  const movementConfig = {
    maxSpeedX: 160,
    maxSpeedY: 110,
    acceleration: 900,
    deceleration: 1100,
    hopImpulse: -220,
    hopGravity: 980,
    hopMaxAirSeconds: 0.45,
    depthMin: walkableDepth.min,
    depthMax: walkableDepth.max
  };

  const CAMERA_X = 300;

  function createWorld(cameraZoom = 1) {
    const cameraEntity = 1;
    return {
      query: jest.fn((type: string) => (type === "Camera2D" ? [cameraEntity] : [])),
      getComponent: jest.fn((entity: number, type: string) => {
        if (type === "Camera2D" && entity === cameraEntity) {
          return { isMain: true, x: CAMERA_X, y: 0, zoom: cameraZoom };
        }
        return undefined;
      }),
      getResource: jest.fn((key: string) => {
        if (key === "GameConfig") return { viewportWidth: 800, viewportHeight: 600 };
        if (key === "BeltMovementConfig") return movementConfig;
        return undefined;
      }),
      tick: 60
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("Canvas floor drawer passes the resolved band and camera-derived world span to the theme", () => {
    const renderWalkableFloor = jest.fn();
    getTheme.mockReturnValue({ renderWalkableFloor } as never);

    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, createWorld() as never);

    expect(renderWalkableFloor).toHaveBeenCalledTimes(1);
    const [, left, right, depth] = renderWalkableFloor.mock.calls[0];
    expect(depth).toEqual(walkableDepth);
    // Span covers the visible world width plus overdraw margin on both sides.
    expect(left).toBeLessThan(CAMERA_X);
    expect(right).toBeGreaterThan(CAMERA_X + 800);
    expect(right - left).toBeGreaterThan(800);
  });

  it("Skia floor drawer receives the identical resolved band and world span", () => {
    const renderWalkableFloor = jest.fn();
    const renderWalkableFloorSkia = jest.fn();
    getTheme.mockReturnValue({ renderWalkableFloor, renderWalkableFloorSkia } as never);

    const world = createWorld();
    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, world as never);
    const canvas = { drawRect: jest.fn() };
    drawHitRunWalkableFloorSkia.draw(canvas as never, world as never);

    expect(renderWalkableFloorSkia).toHaveBeenCalledTimes(1);
    expect(renderWalkableFloorSkia.mock.calls[0][1]).toBe(renderWalkableFloor.mock.calls[0][1]);
    expect(renderWalkableFloorSkia.mock.calls[0][2]).toBe(renderWalkableFloor.mock.calls[0][2]);
    expect(renderWalkableFloorSkia.mock.calls[0][3]).toEqual(walkableDepth);
  });

  it("widens the world span when the camera zooms out", () => {
    const renderWalkableFloor = jest.fn();
    getTheme.mockReturnValue({ renderWalkableFloor } as never);

    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, createWorld(1) as never);
    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, createWorld(0.5) as never);

    const spanZoom1 = renderWalkableFloor.mock.calls[0][2] - renderWalkableFloor.mock.calls[0][1];
    const spanZoomOut = renderWalkableFloor.mock.calls[1][2] - renderWalkableFloor.mock.calls[1][1];
    expect(spanZoomOut).toBeGreaterThan(spanZoom1);
  });

  it("screen-space backdrops no longer receive or draw the walkable band", () => {
    const renderBackdrop = jest.fn();
    const renderBackdropSkia = jest.fn();
    getTheme.mockReturnValue({ renderBackdrop, renderBackdropSkia } as never);

    const world = createWorld();
    drawHitRunProceduralBackdrop.draw({} as CanvasRenderingContext2D, world as never);
    expect(renderBackdrop).toHaveBeenCalledWith(
      expect.anything(),
      800,
      600,
      CAMERA_X,
      0,
      1
    );

    const canvas = { drawRect: jest.fn() };
    drawHitRunProceduralBackdropSkia.draw(canvas as never, world as never);
    expect(renderBackdropSkia).toHaveBeenCalledWith(canvas, 800, 600, CAMERA_X, 0, 1);
  });
});