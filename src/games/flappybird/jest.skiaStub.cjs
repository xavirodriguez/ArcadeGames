/**
 * Jest stub for @shopify/react-native-skia.
 *
 * The Node test environment has no native Skia. Mapping every Flappy Bird test
 * file to this single stub keeps `src/games/shared/rendering/SkiaContext.ts`
 * initialized identically no matter which test file runs first in a worker;
 * per-file `jest.mock` factories cannot do that because module instances are
 * shared across files in this ESM setup.
 *
 * The surface mirrors what `@arcadekernel/renderer-skia` and the Flappy Bird Skia
 * visuals read from the Skia namespace. Actual drawing is observed through the
 * canvas doubles used by the composition tests.
 */
const makePaint = () => ({
  reset() {},
  setStyle() {},
  setColor() {},
  setAlphaf() {},
  setAntiAlias() {},
  setStrokeWidth() {},
  setStrokeCap() {},
  setStrokeJoin() {},
  setShader() {},
  setColorFilter() {}
});

const makePath = () => ({
  moveTo() {},
  lineTo() {},
  quadTo() {},
  cubicTo() {},
  addArc() {},
  addOval() {},
  close() {}
});

const PaintStyle = { Fill: 0, Stroke: 1 };
const TileMode = { Clamp: 0, Repeat: 1, Mirror: 2 };
const StrokeCap = { Butt: 0, Round: 1, Square: 2 };
const StrokeJoin = { Miter: 0, Round: 1, Bevel: 2 };
const BlendMode = { SrcIn: 0, SrcOver: 1, Plus: 2, Screen: 3 };
const ClipOp = { Intersect: 0, Difference: 1 };

module.exports = {
  Skia: {
    Paint: makePaint,
    Color: (value) => value,
    XYWHRect: (x, y, w, h) => ({ x, y, width: w, height: h }),
    Path: { Make: makePath },
    Point: (x, y) => [x, y],
    Font: (_typeface, size) => ({
      measureText: (text) => ({ width: text.length * size * 0.5 }),
      getMetrics: () => ({ ascent: -size * 0.8, descent: size * 0.2 })
    }),
    Shader: {
      MakeLinearGradient: () => ({}),
      MakeTwoPointConicalGradient: () => ({}),
      MakeRadialGradient: () => ({})
    },
    TileMode,
    PaintStyle,
    StrokeCap,
    StrokeJoin,
    ColorFilter: { MakeBlend: () => ({}) },
    Data: { fromURI: () => Promise.reject(new Error("skia stub: no data")) },
    Image: { MakeImageFromEncoded: () => null },
    BlurMode: { Normal: 0 },
    MaskFilter: { MakeBlur: () => ({}) }
  },
  PaintStyle,
  ClipOp,
  StrokeCap,
  StrokeJoin,
  TileMode,
  BlendMode
};
