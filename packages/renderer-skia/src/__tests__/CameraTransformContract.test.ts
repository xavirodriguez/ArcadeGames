jest.mock("@shopify/react-native-skia", () => ({
  ClipOp: { Intersect: 1 },
  PaintStyle: { Fill: 0, Stroke: 1 },
  Skia: {},
}));

import {
  applyCameraTransform,
  extractCameraState,
  unwindCameraTransform
} from "@arcadekernel/core";
import { skiaCameraAdapter } from "../SkiaAdapter";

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

describe("Skia camera transform contract", () => {
  it("uses the same shared zoom-then-world-origin order and exact inverse as Canvas", () => {
    const camera = extractCameraState({
      x: 10, y: 20, zoom: 2, visualOffsetX: 5, visualOffsetY: -6
    });
    const canvas = createRecorder();

    applyCameraTransform(canvas, camera, skiaCameraAdapter);
    unwindCameraTransform(canvas, camera, true, skiaCameraAdapter);

    expect(canvas.calls).toEqual([
      "scale:2,2",
      "translate:-15,-14",
      "translate:15,14",
      "scale:0.5,0.5"
    ]);
  });
});
