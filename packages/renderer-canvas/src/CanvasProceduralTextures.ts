import { generateProceduralTexturePixels } from "@arcadekernel/renderer-2d";

/**
 * Specification for a cached procedural Canvas 2D texture / `CanvasPattern`.
 * @public
 */
export interface ProceduralTextureSpec {
  readonly width: number;
  readonly height: number;
  readonly baseRgb: readonly [number, number, number];
  readonly accentRgb?: readonly [number, number, number];
  readonly pattern?: "stone" | "brick" | "sand";
  readonly seed?: number;
  readonly brickRows?: number;
  readonly brickCols?: number;
}

/**
 * LRU-like cache generating tileable offscreen Canvas textures and `CanvasPattern`s
 * from `@arcadekernel/renderer-2d` procedural noise helpers.
 * @public
 */
export class CanvasProceduralTextureCache {
  private readonly canvases = new Map<string, HTMLCanvasElement>();
  private readonly patterns = new Map<string, CanvasPattern>();

  public getTextureCanvas(
    key: string,
    spec: ProceduralTextureSpec
  ): HTMLCanvasElement | null {
    const existing = this.canvases.get(key);
    if (existing) return existing;
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(spec.width));
    canvas.height = Math.max(1, Math.floor(spec.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const pixels = generateProceduralTexturePixels(canvas.width, canvas.height, spec);
    if (typeof ctx.createImageData === "function" && typeof ctx.putImageData === "function") {
      const imgData = ctx.createImageData(canvas.width, canvas.height);
      imgData.data.set(pixels);
      ctx.putImageData(imgData, 0, 0);
    }

    this.canvases.set(key, canvas);
    return canvas;
  }

  public getPattern(
    ctx: CanvasRenderingContext2D,
    key: string,
    spec: ProceduralTextureSpec,
    repetition: "repeat" | "repeat-x" | "repeat-y" | "no-repeat" = "repeat"
  ): CanvasPattern | null {
    const cached = this.patterns.get(key);
    if (cached) return cached;

    const tex = this.getTextureCanvas(key, spec);
    if (!tex) return null;

    const pat = ctx.createPattern(tex, repetition);
    if (pat) {
      this.patterns.set(key, pat);
    }
    return pat;
  }

  public dispose(): void {
    this.patterns.clear();
    this.canvases.clear();
  }
}
