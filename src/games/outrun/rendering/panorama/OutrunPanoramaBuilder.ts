import type { OutrunLandscapeId } from "../../types/OutrunLandscapeTypes";
import type {
  OutrunHour,
  OutrunPaletteMode,
  OutrunPaletteTokens,
  OutrunSharedPaletteTokens,
  OutrunVisualPoint,
  OutrunVisualQuality,
} from "../../types/OutrunVisualTypes";
import { lerpColor } from "../../utils/palette";
import type {
  OutrunPanoramaPrimitive,
  OutrunPanoramaScene,
  OutrunPanoramaWrapSlice,
} from "./OutrunPanoramaTypes";

export interface OutrunPanoramaBuildInput {
  readonly landscapeId: OutrunLandscapeId;
  readonly hour: OutrunHour;
  readonly quality: OutrunVisualQuality;
  readonly paletteMode: OutrunPaletteMode;
  readonly tokens: OutrunPaletteTokens;
  readonly shared: OutrunSharedPaletteTokens;
}

const PANORAMA_DIM_HIGH = { width: 1024, height: 220 } as const;
const PANORAMA_DIM_LOW = { width: 512, height: 128 } as const;

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Pure horizontal wrap slice calculator shared by Canvas and Skia.
 * Produces 1 or 2 slices so a periodic panorama tiles seamlessly at any viewport width.
 */
export function computePanoramaWrapSlices(
  scrollOffsetX: number,
  panoramaWidth: number,
  viewportW: number
): OutrunPanoramaWrapSlice[] {
  if (panoramaWidth <= 0 || viewportW <= 0) return [];
  const wrapped = ((scrollOffsetX % panoramaWidth) + panoramaWidth) % panoramaWidth;
  const slices: OutrunPanoramaWrapSlice[] = [];
  let destCursor = 0;
  let srcCursor = wrapped;
  while (destCursor < viewportW) {
    const availSrc = panoramaWidth - srcCursor;
    const take = Math.min(availSrc, viewportW - destCursor);
    if (take <= 0) break;
    slices.push({ srcX: srcCursor, srcW: take, destX: destCursor, destW: take });
    destCursor += take;
    srcCursor = 0;
  }
  return slices;
}

export function resolvePanoramaDrawPlan(
  layer: import("./OutrunPanoramaTypes").OutrunPanoramaLayerRef | null,
  horizonY: number,
  screenW: number
): {
  scene: OutrunPanoramaScene;
  alpha: number;
  destY: number;
  destH: number;
  slices: OutrunPanoramaWrapSlice[];
} | null {
  if (!layer || layer.alpha <= 0.01) return null;
  const destH = Math.min(horizonY, layer.scene.height);
  const destY = horizonY - destH;
  const slices = computePanoramaWrapSlices(layer.scrollOffsetX, layer.scene.width, screenW);
  if (slices.length === 0) return null;
  return { scene: layer.scene, alpha: layer.alpha, destY, destH, slices };
}

function pushWrappedRect(
  out: OutrunPanoramaPrimitive[],
  w: number,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  alpha = 1
): void {
  const normX = ((x % w) + w) % w;
  out.push({ kind: "rect", x: normX, y, width, height, color, alpha });
  if (normX + width > w) {
    out.push({ kind: "rect", x: normX - w, y, width, height, color, alpha });
  }
}

function pushWrappedOval(
  out: OutrunPanoramaPrimitive[],
  w: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  alpha = 1
): void {
  const normX = ((cx % w) + w) % w;
  out.push({ kind: "oval", cx: normX, cy, rx, ry, color, alpha });
  if (normX - rx < 0) {
    out.push({ kind: "oval", cx: normX + w, cy, rx, ry, color, alpha });
  }
  if (normX + rx > w) {
    out.push({ kind: "oval", cx: normX - w, cy, rx, ry, color, alpha });
  }
}

function evaluatePeriodicPeakHeight(
  x: number,
  w: number,
  p: { x: number; peakH: number; width: number; skew?: number },
  seed: number,
  roughness: number
): number {
  const halfW = w * 0.5;
  const wrappedDx = ((((x - p.x) % w) + w + halfW) % w) - halfW;
  const skew = p.skew ?? 0;
  const skewedDx = wrappedDx < 0 ? wrappedDx * (1 - skew) : wrappedDx * (1 + skew);
  const ratio = Math.abs(skewedDx) / Math.max(1, p.width);
  if (ratio >= 1) return 0;
  const ridge = Math.pow(1 - ratio, 1.32);
  const detail =
    roughness *
    (Math.sin((x / w) * Math.PI * 16 + seed) * 0.6 +
      Math.cos((x / w) * Math.PI * 30 + seed * 1.7) * 0.4);
  return Math.max(2, p.peakH * ridge + detail * (1 - ratio * 0.45));
}

function buildPeriodicRidgePolygon(
  w: number,
  h: number,
  peaks: ReadonlyArray<{ x: number; peakH: number; width: number; skew?: number }>,
  stepPx: number,
  seed: number,
  roughness: number,
  color: string,
  alpha = 1
): OutrunPanoramaPrimitive {
  const points: OutrunVisualPoint[] = [{ x: 0, height: 0 }];
  for (let x = 0; x <= w; x += stepPx) {
    let bestH = h * 0.04;
    for (const p of peaks) {
      const py = evaluatePeriodicPeakHeight(x, w, p, seed, roughness);
      if (py > bestH) bestH = py;
    }
    points.push({ x, height: bestH });
  }
  points.push({ x: w, height: 0 });
  return { kind: "polygon", points, color, alpha };
}

function addCoastBayPrimitives(
  out: OutrunPanoramaPrimitive[],
  w: number,
  h: number,
  tokens: OutrunPaletteTokens,
  shared: OutrunSharedPaletteTokens,
  variant: "default" | "mediterranean" | "tropical",
  rng: () => number
): void {
  const waterTop = h * 0.72;
  out.push({ kind: "band", y: waterTop, height: h - waterTop, color: tokens.skyLow, alpha: 0.55 });
  out.push({ kind: "band", y: h * 0.84, height: h * 0.16, color: tokens.skyMid, alpha: 0.48 });

  if (variant === "mediterranean") {
    out.push(
      buildPeriodicRidgePolygon(
        w,
        h,
        [
          { x: w * 0.16, peakH: h * 0.44, width: w * 0.24, skew: 0.15 },
          { x: w * 0.52, peakH: h * 0.36, width: w * 0.22, skew: -0.1 },
          { x: w * 0.84, peakH: h * 0.48, width: w * 0.25, skew: 0.12 },
        ],
        16,
        31,
        h * 0.015,
        tokens.mtnFar,
        0.78
      )
    );
    // Hillside village blocks + cypress columns
    const villageColor = lerpColor(shared.cream, tokens.horizon, 0.35);
    for (const vx of [w * 0.18, w * 0.76]) {
      for (let i = 0; i < 6; i++) {
        const bw = w * (0.016 + (i % 2) * 0.008);
        const bh = h * (0.07 + (i % 3) * 0.028);
        pushWrappedRect(out, w, vx + i * bw * 1.15, waterTop - bh * 0.9, bw, bh, villageColor, 0.85);
      }
    }
    for (let i = 0; i < 8; i++) {
      const cx = (i / 8) * w + rng() * (w * 0.06);
      pushWrappedOval(out, w, cx, waterTop - h * 0.08, w * 0.007, h * 0.09, tokens.foliage, 0.85);
    }
    return;
  }

  if (variant === "tropical") {
    out.push(
      buildPeriodicRidgePolygon(
        w,
        h,
        [
          { x: w * 0.2, peakH: h * 0.56, width: w * 0.16, skew: -0.18 },
          { x: w * 0.65, peakH: h * 0.48, width: w * 0.14, skew: 0.22 },
          { x: w * 0.9, peakH: h * 0.38, width: w * 0.12, skew: 0.05 },
        ],
        14,
        47,
        h * 0.025,
        tokens.mtnMid,
        0.82
      )
    );
    // Lush offshore islets
    for (const ix of [w * 0.38, w * 0.78]) {
      pushWrappedOval(out, w, ix, waterTop + h * 0.04, w * 0.055, h * 0.06, tokens.foliage, 0.82);
    }
    return;
  }

  // coast.default: bay peninsulas + distant lighthouse + 4 geometric sailboats
  out.push(
    buildPeriodicRidgePolygon(
      w,
      h,
      [
        { x: w * 0.15, peakH: h * 0.34, width: w * 0.2, skew: 0.1 },
        { x: w * 0.55, peakH: h * 0.38, width: w * 0.22, skew: -0.12 },
        { x: w * 0.88, peakH: h * 0.28, width: w * 0.18, skew: 0.08 },
      ],
      16,
      19,
      h * 0.015,
      tokens.mtnFar,
      0.75
    )
  );
  // Distant lighthouse on headland
  pushWrappedRect(out, w, w * 0.15, waterTop - h * 0.16, w * 0.01, h * 0.16, shared.cream, 0.88);
  pushWrappedOval(out, w, w * 0.155, waterTop - h * 0.17, w * 0.012, h * 0.025, tokens.sun, 0.75);

  const boats = [0.28, 0.44, 0.67, 0.92];
  for (let i = 0; i < boats.length; i++) {
    const bx = w * boats[i]!;
    const by = waterTop + h * (0.07 + (i % 2) * 0.06);
    const scale = 0.75 + (i % 2) * 0.35;
    const sailH = h * 0.12 * scale;
    const sailW = w * 0.016 * scale;
    // Hull + sail + subtle reflection
    pushWrappedRect(out, w, bx - sailW * 0.7, by, sailW * 1.4, h * 0.02, tokens.mtnNear, 0.85);
    out.push({
      kind: "polygon",
      points: [
        { x: bx, height: h - (by - sailH) },
        { x: bx + sailW, height: h - by },
        { x: bx - sailW * 0.35, height: h - by },
      ],
      color: shared.cream,
      alpha: 0.9,
    });
    pushWrappedRect(out, w, bx - sailW * 0.4, by + h * 0.025, sailW * 0.9, h * 0.03, shared.cream, 0.25);
  }
}

function addDesertPrimitives(
  out: OutrunPanoramaPrimitive[],
  w: number,
  h: number,
  tokens: OutrunPaletteTokens,
  variant: "default" | "canyon"
): void {
  if (variant === "canyon") {
    const mesaColor = lerpColor(tokens.mtnMid, tokens.horizon, 0.25);
    const rimColor = lerpColor(tokens.mtnNear, tokens.sun, 0.2);
    const mesas = [
      { x: w * 0.08, mw: w * 0.16, mh: h * 0.56 },
      { x: w * 0.36, mw: w * 0.12, mh: h * 0.64 },
      { x: w * 0.62, mw: w * 0.19, mh: h * 0.52 },
      { x: w * 0.86, mw: w * 0.11, mh: h * 0.6 },
    ];
    for (const m of mesas) {
      out.push({
        kind: "polygon",
        points: [
          { x: m.x, height: 0 },
          { x: m.x + m.mw * 0.18, height: m.mh },
          { x: m.x + m.mw * 0.82, height: m.mh },
          { x: m.x + m.mw, height: 0 },
        ],
        color: mesaColor,
        alpha: 0.85,
      });
      pushWrappedRect(out, w, m.x + m.mw * 0.2, h - m.mh, m.mw * 0.6, h * 0.035, rimColor, 0.65);
    }
    // Canyon valley cleft glow
    out.push({ kind: "band", y: h * 0.78, height: h * 0.22, color: tokens.horizon, alpha: 0.34 });
    return;
  }

  out.push(
    buildPeriodicRidgePolygon(
      w,
      h,
      [
        { x: w * 0.22, peakH: h * 0.3, width: w * 0.3 },
        { x: w * 0.72, peakH: h * 0.26, width: w * 0.28 },
      ],
      20,
      53,
      0,
      tokens.mtnFar,
      0.72
    )
  );
}

function addSierraPrimitives(
  out: OutrunPanoramaPrimitive[],
  w: number,
  h: number,
  tokens: OutrunPaletteTokens,
  shared: OutrunSharedPaletteTokens,
  variant: "default" | "alpine"
): void {
  if (variant === "alpine") {
    const peaks = [
      { x: w * 0.12, peakH: h * 0.74, width: w * 0.16, skew: -0.18 },
      { x: w * 0.38, peakH: h * 0.62, width: w * 0.15, skew: 0.16 },
      { x: w * 0.6, peakH: h * 0.8, width: w * 0.18, skew: -0.1 },
      { x: w * 0.86, peakH: h * 0.68, width: w * 0.16, skew: 0.14 },
    ];
    out.push(buildPeriodicRidgePolygon(w, h, peaks, 12, 71, h * 0.035, tokens.mtnFar, 0.88));
    for (const p of peaks) {
      out.push({
        kind: "polygon",
        points: [
          { x: p.x - p.width * 0.22, height: p.peakH * 0.78 },
          { x: p.x, height: p.peakH },
          { x: p.x + p.width * 0.22, height: p.peakH * 0.78 },
        ],
        color: shared.cream,
        alpha: 0.78,
      });
    }
    // Distant arched viaduct across valley
    pushWrappedRect(out, w, w * 0.42, h * 0.82, w * 0.16, h * 0.04, tokens.mtnNear, 0.78);
    // Bright misty valley cleft at base
    out.push({ kind: "band", y: h * 0.78, height: h * 0.22, color: tokens.horizon, alpha: 0.32 });
    return;
  }

  out.push(
    buildPeriodicRidgePolygon(
      w,
      h,
      [
        { x: w * 0.18, peakH: h * 0.56, width: w * 0.2 },
        { x: w * 0.5, peakH: h * 0.64, width: w * 0.22 },
        { x: w * 0.82, peakH: h * 0.5, width: w * 0.19 },
      ],
      16,
      61,
      h * 0.018,
      tokens.mtnFar,
      0.8
    )
  );
}

function addForestPrimitives(
  out: OutrunPanoramaPrimitive[],
  w: number,
  h: number,
  tokens: OutrunPaletteTokens,
  shared: OutrunSharedPaletteTokens,
  variant: "humid" | "autumn",
  rng: () => number
): void {
  const canopyBase =
    variant === "autumn"
      ? lerpColor(tokens.foliageLight, tokens.horizon, 0.52)
      : tokens.foliage;
  const canopyAccent =
    variant === "autumn"
      ? lerpColor(tokens.sun, tokens.horizon, 0.45)
      : tokens.foliageLight;

  out.push(
    buildPeriodicRidgePolygon(
      w,
      h,
      [
        { x: w * 0.24, peakH: h * 0.52, width: w * 0.26 },
        { x: w * 0.74, peakH: h * 0.48, width: w * 0.26 },
      ],
      18,
      83,
      h * 0.012,
      tokens.mtnFar,
      0.7
    )
  );

  if (variant === "humid") {
    // Distant waterfall ribbon + tall misty cedar shafts (clean OutRun flat blocks)
    pushWrappedRect(out, w, w * 0.68, h * 0.48, w * 0.014, h * 0.52, shared.cream, 0.42);
    for (let i = 0; i < 12; i++) {
      const tx = (i / 12) * w + rng() * (w * 0.04);
      const tw = w * (0.012 + rng() * 0.014);
      pushWrappedRect(out, w, tx, h * 0.12, tw, h * 0.88, tokens.mtnNear, 0.36);
    }
  }

  // Multi-lobe forest canopy crowns
  for (let i = 0; i < 14; i++) {
    const cx = (i / 14) * w + rng() * (w * 0.04);
    const rx = w * (0.045 + rng() * 0.03);
    const ry = h * (0.14 + rng() * 0.1);
    pushWrappedOval(out, w, cx, h * 0.84, rx, ry, i % 3 === 0 ? canopyAccent : canopyBase, 0.86);
  }
  out.push({ kind: "band", y: h * 0.76, height: h * 0.24, color: tokens.horizon, alpha: 0.38 });
}

function addUrbanPrimitives(
  out: OutrunPanoramaPrimitive[],
  w: number,
  h: number,
  tokens: OutrunPaletteTokens,
  shared: OutrunSharedPaletteTokens,
  hour: OutrunHour,
  rng: () => number
): void {
  const showLitWindows = hour === "night" || hour === "twilight" || hour === "dawn";
  out.push({ kind: "band", y: h * 0.7, height: h * 0.3, color: tokens.horizon, alpha: 0.28 });

  // Far & mid skyline blocks
  for (let x = 0; x < w; x += Math.round(w * 0.048)) {
    const bw = w * (0.034 + rng() * 0.02);
    const bh = h * (0.24 + rng() * 0.44);
    const by = h - bh;
    const isNear = rng() > 0.45;
    pushWrappedRect(out, w, x, by, bw, bh, isNear ? tokens.mtnNear : tokens.mtnMid, 0.9);
    if (showLitWindows && bh > h * 0.32) {
      const cols = 2;
      const rows = Math.min(5, Math.floor(bh / (h * 0.1)));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() > 0.4) {
            pushWrappedRect(
              out,
              w,
              x + bw * (0.22 + c * 0.42),
              by + h * (0.05 + r * 0.075),
              bw * 0.2,
              h * 0.032,
              r % 2 === 0 ? tokens.sun : shared.cream,
              0.72
            );
          }
        }
      }
    }
  }
  // Distant suspension bridge silhouette
  pushWrappedRect(out, w, w * 0.35, h * 0.78, w * 0.28, h * 0.025, tokens.mtnNear, 0.85);
  pushWrappedRect(out, w, w * 0.42, h * 0.5, w * 0.01, h * 0.32, tokens.mtnNear, 0.9);
  pushWrappedRect(out, w, w * 0.56, h * 0.5, w * 0.01, h * 0.32, tokens.mtnNear, 0.9);
}

/**
 * Deterministically builds a periodic, backend-neutral panorama scene for any of the 10
 * OutRun regional IDs. Zero `document` access, zero color literals, zero gameplay RNG.
 */
export function buildOutrunPanoramaScene(input: OutrunPanoramaBuildInput): OutrunPanoramaScene {
  const { landscapeId, hour, quality, paletteMode, tokens, shared } = input;
  const dim = quality === "low" ? PANORAMA_DIM_LOW : PANORAMA_DIM_HIGH;
  const w = dim.width;
  const h = dim.height;
  const rng = createSeededRng(hashSeed(`${landscapeId}:${hour}:${quality}`));
  const primitives: OutrunPanoramaPrimitive[] = [];

  switch (landscapeId) {
    case "coast.default":
      addCoastBayPrimitives(primitives, w, h, tokens, shared, "default", rng);
      break;
    case "coast.mediterranean":
      addCoastBayPrimitives(primitives, w, h, tokens, shared, "mediterranean", rng);
      break;
    case "coast.tropical":
      addCoastBayPrimitives(primitives, w, h, tokens, shared, "tropical", rng);
      break;
    case "desert.default":
      addDesertPrimitives(primitives, w, h, tokens, "default");
      break;
    case "desert.canyon":
      addDesertPrimitives(primitives, w, h, tokens, "canyon");
      break;
    case "sierra.default":
      addSierraPrimitives(primitives, w, h, tokens, shared, "default");
      break;
    case "sierra.alpine":
      addSierraPrimitives(primitives, w, h, tokens, shared, "alpine");
      break;
    case "forest.humid":
      addForestPrimitives(primitives, w, h, tokens, shared, "humid", rng);
      break;
    case "forest.autumn":
      addForestPrimitives(primitives, w, h, tokens, shared, "autumn", rng);
      break;
    case "urban.default":
      addUrbanPrimitives(primitives, w, h, tokens, shared, hour, rng);
      break;
  }

  return {
    cacheKey: `${landscapeId}|${hour}|${quality}|${paletteMode}|${w}x${h}`,
    landscapeId,
    hour,
    quality,
    paletteMode,
    width: w,
    height: h,
    primitives,
  };
}
