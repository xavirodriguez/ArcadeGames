function wrapInt(n: number, period: number): number {
  const p = Math.max(1, Math.floor(period));
  return ((n % p) + p) % p;
}

/**
 * Deterministic 2D integer hash returning `[0, 1)`.
 * @public
 */
export function tileableHash2D(ix: number, iy: number, seed = 1337): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Seamless periodic 2D value noise repeating cleanly across `(periodX, periodY)`.
 * @public
 */
export function periodicValueNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed = 1337
): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);

  const ix0 = wrapInt(x0, periodX);
  const ix1 = wrapInt(x0 + 1, periodX);
  const iy0 = wrapInt(y0, periodY);
  const iy1 = wrapInt(y0 + 1, periodY);

  const n00 = tileableHash2D(ix0, iy0, seed);
  const n10 = tileableHash2D(ix1, iy0, seed);
  const n01 = tileableHash2D(ix0, iy1, seed);
  const n11 = tileableHash2D(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * fx;
  const nx1 = n01 + (n11 - n01) * fx;
  return nx0 + (nx1 - nx0) * fy;
}

/**
 * Seamless periodic Fractal Brownian Motion (FBM) noise in `[0, 1]`.
 * @public
 */
export function periodicFbm2D(
  u: number,
  v: number,
  basePeriod = 8,
  octaves = 3,
  seed = 1337
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;

  for (let o = 0; o < octaves; o++) {
    const p = basePeriod * freq;
    sum += amp * periodicValueNoise2D(u * p, v * p, p, p, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Generates a tileable RGBA pixel buffer (`Uint8ClampedArray`) for stone/brick/sand textures.
 * @public
 */
export function generateProceduralTexturePixels(
  width: number,
  height: number,
  options: {
    baseRgb: readonly [number, number, number];
    accentRgb?: readonly [number, number, number];
    pattern?: "stone" | "brick" | "sand";
    seed?: number;
    brickRows?: number;
    brickCols?: number;
  }
): Uint8ClampedArray {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const pixels = new Uint8ClampedArray(w * h * 4);
  const seed = options.seed ?? 42;
  const accent = options.accentRgb ?? [
    Math.max(0, options.baseRgb[0] - 28),
    Math.max(0, options.baseRgb[1] - 28),
    Math.max(0, options.baseRgb[2] - 28),
  ];
  const pattern = options.pattern ?? "stone";
  const rows = options.brickRows ?? 4;
  const cols = options.brickCols ?? 4;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let t = periodicFbm2D(u, v, pattern === "sand" ? 12 : 8, 3, seed);

      if (pattern === "brick") {
        const row = Math.floor(v * rows);
        const rowFrac = (v * rows) % 1;
        const offsetU = (u + (row % 2 === 1 ? 0.5 / cols : 0)) % 1;
        const colFrac = (offsetU * cols) % 1;
        const isMortar = rowFrac < 0.09 || colFrac < 0.06;
        if (isMortar) {
          t = 0.05;
        } else {
          // Subtle top bevel highlight
          const bevel = rowFrac < 0.18 ? 0.15 : 0;
          t = Math.min(1, t * 0.75 + 0.25 + bevel);
        }
      }

      const idx = (y * w + x) * 4;
      pixels[idx] = Math.round(accent[0] + (options.baseRgb[0] - accent[0]) * t);
      pixels[idx + 1] = Math.round(accent[1] + (options.baseRgb[1] - accent[1]) * t);
      pixels[idx + 2] = Math.round(accent[2] + (options.baseRgb[2] - accent[2]) * t);
      pixels[idx + 3] = 255;
    }
  }
  return pixels;
}
