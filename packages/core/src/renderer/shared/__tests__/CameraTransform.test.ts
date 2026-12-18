import {
  applyCameraTransform,
  extractCameraState,
  projectWorldToViewport,
  unwindCameraTransform,
  type CameraTransformAdapter
} from "../CameraTransform";

type Operation = readonly ["translate" | "scale", number, number];

function createAdapter(): { operations: Operation[]; adapter: CameraTransformAdapter<null> } {
  const operations: Operation[] = [];
  return {
    operations,
    adapter: {
      translate: (_context, x, y) => operations.push(["translate", x, y]),
      scale: (_context, x, y) => operations.push(["scale", x, y])
    }
  };
}

describe("CameraTransform", () => {
  it("projects world coordinates through viewport fit, camera origin, and world-space VisualOffset", () => {
    const camera = extractCameraState({
      x: 10,
      y: 20,
      zoom: 2,
      visualOffsetX: 5,
      visualOffsetY: -6
    });

    expect(projectWorldToViewport(40, 50, { scale: 1.5, scaleX: 1.5, scaleY: 1.5, offsetX: 100, offsetY: 20 }, camera)).toEqual({
      x: 175,
      y: 128
    });
  });

  it("projects without a camera using only the viewport fit", () => {
    expect(
      projectWorldToViewport(40, 50, { scale: 1.5, scaleX: 1.5, scaleY: 1.5, offsetX: 100, offsetY: 20 }, extractCameraState(null))
    ).toEqual({ x: 160, y: 95 });
  });

  it("rejects non-finite points and invalid viewport transforms", () => {
    const camera = extractCameraState(null);
    expect(projectWorldToViewport(Number.NaN, 50, { scale: 1, scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 }, camera)).toBeNull();
    expect(projectWorldToViewport(40, 50, { scale: 0, scaleX: 0, scaleY: 0, offsetX: 0, offsetY: 0 }, camera)).toBeNull();
  });

  it("treats cameras with non-positive zoom or non-finite values as absent", () => {
    expect(extractCameraState({
      x: 10, y: 20, zoom: 0, visualOffsetX: 0, visualOffsetY: 0
    }).hasMainCamera).toBe(false);
    expect(extractCameraState({
      x: Number.POSITIVE_INFINITY, y: 20, zoom: 1, visualOffsetX: 0, visualOffsetY: 0
    }).hasMainCamera).toBe(false);
    expect(extractCameraState({
      x: 10, y: 20, zoom: 1, visualOffsetX: 0, visualOffsetY: Number.NaN
    }).hasMainCamera).toBe(false);
  });

  it("applies zoom before translating by the camera's top-left world-space origin", () => {
    const camera = extractCameraState({
      x: 10, y: 20, zoom: 2, visualOffsetX: 5, visualOffsetY: -6
    });
    const recorder = createAdapter();

    applyCameraTransform(null, camera, recorder.adapter);

    expect(recorder.operations).toEqual([
      ["scale", 2, 2],
      ["translate", -15, -14]
    ]);
  });

  it("unwinds the exact inverse for ignoreCamera entities", () => {
    const camera = extractCameraState({
      x: 10, y: 20, zoom: 2, visualOffsetX: 5, visualOffsetY: -6
    });
    const recorder = createAdapter();

    applyCameraTransform(null, camera, recorder.adapter);
    unwindCameraTransform(null, camera, true, recorder.adapter);

    expect(recorder.operations).toEqual([
      ["scale", 2, 2],
      ["translate", -15, -14],
      ["translate", 15, 14],
      ["scale", 0.5, 0.5]
    ]);
  });

  it("does not partially apply or unwind an invalid camera", () => {
    const camera = {
      hasMainCamera: true,
      camX: 0,
      camY: 0,
      camZoom: 0,
      camVoX: 0,
      camVoY: 0
    };
    const recorder = createAdapter();

    applyCameraTransform(null, camera, recorder.adapter);
    unwindCameraTransform(null, camera, true, recorder.adapter);

    expect(recorder.operations).toEqual([]);
  });
});
