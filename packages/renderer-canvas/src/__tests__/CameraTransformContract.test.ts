import {
  applyCameraTransform,
  extractCameraState,
  unwindCameraTransform
} from "@arcadekernel/core";
import { canvasCameraAdapter } from "../CanvasAdapter";

interface TransformRecorder {
  calls: string[];
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
}

function createRecorder(): TransformRecorder {
  const calls: string[] = [];
  return {
    calls,
    translate: (x, y) => calls.push(`translate:${x},${y}`),
    scale: (x, y) => calls.push(`scale:${x},${y}`)
  };
}

describe("Canvas camera transform contract", () => {
  it("uses the shared zoom-then-world-origin order and its exact inverse", () => {
    const camera = extractCameraState({
      x: 10, y: 20, zoom: 2, visualOffsetX: 5, visualOffsetY: -6
    });
    const context = createRecorder();

    applyCameraTransform(context, camera, canvasCameraAdapter);
    unwindCameraTransform(context, camera, true, canvasCameraAdapter);

    expect(context.calls).toEqual([
      "scale:2,2",
      "translate:-15,-14",
      "translate:15,14",
      "scale:0.5,0.5"
    ]);
  });
});
