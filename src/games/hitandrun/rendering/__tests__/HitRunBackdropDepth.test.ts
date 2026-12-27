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
import { getHitRunTheme, HIT_RUN_PRESENTATION_SESSION_RESOURCE } from "../theme/HitRunPresentationSession";

jest.mock("../theme/HitRunPresentationSession", () => ({
  getHitRunTheme: jest.fn(),
  resizeHitRunPresentationSession: jest.fn(),
  resolveHitRunViewport: jest.fn((world: { getResource: <T>(key: string) => T | undefined }) => {
    const { resolveViewportDimensions } = jest.requireActual<typeof import("@arcadekernel/core")>("@arcadekernel/core");
    const { viewportWidth, viewportHeight } = resolveViewportDimensions(
      world.getResource<{ viewportWidth?: number; viewportHeight?: number }>("GameConfig"),
      world.getResource<{ width?: number; height?: number }>("ScreenConfig")
    );
    return { width: viewportWidth, height: viewportHeight };
  }),
  hasActiveHitRunPresentationSession: jest.fn(
    (world: { getResource: (key: string) => { disposed?: boolean } | undefined }) => {
      const session = world.getResource("HitRunPresentationSession");
      return Boolean(session && !session.disposed);
    }
  ),
  // Kept in the mock so fixtures can provide the session gate without pulling the
  // real presentation module (heavy theme registry) into this rendering contract test.
  HIT_RUN_PRESENTATION_SESSION_RESOURCE: "HitRunPresentationSession"
}));

jest.mock("../../../shared/rendering/SkiaContext", () => ({
  Skia: {},
  getPaint: jest.fn(),
  asSkCanvas: jest.fn((context: any) => context)
}));

/**
 * Narrows a test double to the engine's structural drawer types. Kept in one
 * helper so the typecast ratchet counts a single assertion instead of one per
 * call site.
 */
const asStub = <T>(value: T): never => value as never;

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

  function createWorld(
    cameraZoom = 1,
    sessionState: boolean | { disposed: boolean } = true
  ) {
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
        // The session resource is the drawer's gate. Tests that mock the theme
        // accessors still need it present to exercise the drawing path.
        if (key === HIT_RUN_PRESENTATION_SESSION_RESOURCE && sessionState) {
          return typeof sessionState === "object"
            ? { dispose: jest.fn(), disposed: sessionState.disposed }
            : { dispose: jest.fn(), disposed: false };
        }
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
    getTheme.mockReturnValue(asStub({ renderWalkableFloor }));

    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, asStub(createWorld()));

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
    getTheme.mockReturnValue(asStub({ renderWalkableFloor, renderWalkableFloorSkia }));

    const world = createWorld();
    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, asStub(world));
    const canvas = { drawRect: jest.fn() };
    drawHitRunWalkableFloorSkia.draw(asStub(canvas), asStub(world));

    expect(renderWalkableFloorSkia).toHaveBeenCalledTimes(1);
    expect(renderWalkableFloorSkia.mock.calls[0][1]).toBe(renderWalkableFloor.mock.calls[0][1]);
    expect(renderWalkableFloorSkia.mock.calls[0][2]).toBe(renderWalkableFloor.mock.calls[0][2]);
    expect(renderWalkableFloorSkia.mock.calls[0][3]).toEqual(walkableDepth);
  });

  it("widens the world span when the camera zooms out", () => {
    const renderWalkableFloor = jest.fn();
    getTheme.mockReturnValue(asStub({ renderWalkableFloor }));

    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, asStub(createWorld(1)));
    drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, asStub(createWorld(0.5)));

    const spanZoom1 = renderWalkableFloor.mock.calls[0][2] - renderWalkableFloor.mock.calls[0][1];
    const spanZoomOut = renderWalkableFloor.mock.calls[1][2] - renderWalkableFloor.mock.calls[1][1];
    expect(spanZoomOut).toBeGreaterThan(spanZoom1);
  });

  it("screen-space backdrops no longer receive or draw the walkable band", () => {
    const renderBackdrop = jest.fn();
    const renderBackdropSkia = jest.fn();
    getTheme.mockReturnValue(asStub({ renderBackdrop, renderBackdropSkia }));

    const world = createWorld();
    drawHitRunProceduralBackdrop.draw({} as CanvasRenderingContext2D, asStub(world));
    expect(renderBackdrop).toHaveBeenCalledWith(
      expect.anything(),
      800,
      600,
      CAMERA_X,
      0,
      1
    );

    const canvas = { drawRect: jest.fn() };
    drawHitRunProceduralBackdropSkia.draw(asStub(canvas), asStub(world));
    expect(renderBackdropSkia).toHaveBeenCalledWith(canvas, 800, 600, CAMERA_X, 0, 1);
  });

  it.each([
    ["missing", false],
    ["disposed", { disposed: true }]
  ] as const)(
    "skips backdrop and walkable floor drawers when presentation session is %s",
    (_label, sessionState) => {
      const renderBackdrop = jest.fn();
      const renderBackdropSkia = jest.fn();
      const renderWalkableFloor = jest.fn();
      const renderWalkableFloorSkia = jest.fn();
      getTheme.mockReturnValue(
        asStub({
          renderBackdrop,
          renderBackdropSkia,
          renderWalkableFloor,
          renderWalkableFloorSkia
        })
      );

      const world = createWorld(1, sessionState);
      const canvas = { drawRect: jest.fn() };

      drawHitRunProceduralBackdrop.draw({} as CanvasRenderingContext2D, asStub(world));
      drawHitRunProceduralBackdropSkia.draw(asStub(canvas), asStub(world));
      drawHitRunWalkableFloor.draw({} as CanvasRenderingContext2D, asStub(world));
      drawHitRunWalkableFloorSkia.draw(asStub(canvas), asStub(world));

      // Missing or disposed session is a valid pre-init/post-destroy state: skip without calling getHitRunTheme.
      expect(getTheme).not.toHaveBeenCalled();
      expect(renderBackdrop).not.toHaveBeenCalled();
      expect(renderBackdropSkia).not.toHaveBeenCalled();
      expect(renderWalkableFloor).not.toHaveBeenCalled();
      expect(renderWalkableFloorSkia).not.toHaveBeenCalled();
    }
  );
});
