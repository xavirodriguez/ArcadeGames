import type { OutrunLandscapeId } from "../../types/OutrunLandscapeTypes";
import type {
  OutrunHour,
  OutrunPaletteMode,
  OutrunVisualPoint,
  OutrunVisualQuality,
} from "../../types/OutrunVisualTypes";

export type OutrunPanoramaPrimitive =
  | {
      readonly kind: "band";
      readonly y: number;
      readonly height: number;
      readonly color: string;
      readonly alpha: number;
    }
  | {
      readonly kind: "polygon";
      readonly points: readonly OutrunVisualPoint[];
      readonly color: string;
      readonly alpha: number;
    }
  | {
      readonly kind: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly color: string;
      readonly alpha: number;
    }
  | {
      readonly kind: "oval";
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
      readonly color: string;
      readonly alpha: number;
    };

export interface OutrunPanoramaScene {
  readonly cacheKey: string;
  readonly landscapeId: OutrunLandscapeId;
  readonly hour: OutrunHour;
  readonly quality: OutrunVisualQuality;
  readonly paletteMode: OutrunPaletteMode;
  readonly width: number;
  readonly height: number;
  readonly primitives: readonly OutrunPanoramaPrimitive[];
}

export interface OutrunPanoramaLayerRef {
  readonly scene: OutrunPanoramaScene;
  readonly scrollOffsetX: number;
  readonly alpha: number;
}

export interface OutrunPanoramaWrapSlice {
  readonly srcX: number;
  readonly srcW: number;
  readonly destX: number;
  readonly destW: number;
}
