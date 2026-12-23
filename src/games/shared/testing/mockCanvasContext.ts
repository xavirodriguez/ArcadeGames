export interface MockCanvasRecordedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MockCanvasHandle {
  ctx: CanvasRenderingContext2D;
  calls: string[];
  texts: string[];
  rects: MockCanvasRecordedRect[];
  origins: Array<{ x: number; y: number }>;
  resetMetrics: () => void;
}

/**
 * Creates a typed mock `CanvasRenderingContext2D` without `as unknown` or `as any` casts.
 * Tracks draw operations, text strings, and affine transform state for composed renderer tests.
 */
export function createMockCanvasContext(width = 800, height = 540): MockCanvasHandle {
  const calls: string[] = [];
  const texts: string[] = [];
  const rects: MockCanvasRecordedRect[] = [];
  const origins: Array<{ x: number; y: number }> = [];

  let a = 1;
  let b = 0;
  let c = 0;
  let d = 1;
  let e = 0;
  let f = 0;
  const stack: Array<[number, number, number, number, number, number]> = [];

  const mock = Object.assign(Object.create(null), {
    canvas: { width, height },
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    shadowColor: "transparent",
    shadowBlur: 0,
    save: () => {
      calls.push("save");
      stack.push([a, b, c, d, e, f]);
    },
    restore: () => {
      calls.push("restore");
      const prev = stack.pop();
      if (prev) [a, b, c, d, e, f] = prev;
    },
    setTransform: (na: number, nb: number, nc: number, nd: number, ne: number, nf: number) => {
      a = na;
      b = nb;
      c = nc;
      d = nd;
      e = ne;
      f = nf;
    },
    translate: (x: number, y: number) => {
      e += a * x + c * y;
      f += b * x + d * y;
    },
    scale: (sx: number, sy: number) => {
      a *= sx;
      b *= sx;
      c *= sy;
      d *= sy;
    },
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    clip: () => {},
    fill: () => {
      calls.push("fill");
      origins.push({ x: e, y: f });
    },
    stroke: () => {
      calls.push("stroke");
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      calls.push("fillRect");
      rects.push({
        x: e + a * x + c * y,
        y: f + b * x + d * y,
        w: a * w,
        h: d * h,
      });
    },
    strokeRect: () => {
      calls.push("strokeRect");
    },
    clearRect: () => {},
    fillText: (text: string) => {
      calls.push("fillText");
      texts.push(text);
    },
    strokeText: () => {},
    drawImage: () => {
      calls.push("drawImage");
    },
    setLineDash: () => {},
    measureText: (t: string) => ({ width: t.length * 7 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  });

  const ctx: CanvasRenderingContext2D = mock;

  return {
    ctx,
    calls,
    texts,
    rects,
    origins,
    resetMetrics: () => {
      calls.length = 0;
      texts.length = 0;
      rects.length = 0;
      origins.length = 0;
    },
  };
}
