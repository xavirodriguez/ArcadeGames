/**
 * Jest stub for @shopify/react-native-skia (Node test environment has no native Skia).
 * Mirrors the surface imported by @tiny-aster/renderer-skia and the Flappy Skia visuals.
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
  close() {}
});

const PaintStyle = { Fill: 0, Stroke: 1 };
const TileMode = { Clamp: 0, Repeat: 1, Mirror: 2 };
const StrokeCap = { Butt: 0, Round: 1, Square: 2 };
const BlendMode = { SrcIn: 0 };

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
    ColorFilter: { MakeBlend: () => ({}) },
    Data: { fromURI: () => Promise.reject(new Error("skia stub: no data")) },
    Image: { MakeImageFromEncoded: () => null },
    BlurMode: { Normal: 0 },
    MaskFilter: { MakeBlur: () => ({}) }
  },
  PaintStyle,
  ClipOp: { Intersect: 0, Difference: 1 },
  StrokeCap,
  StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
  TileMode,
  BlendMode
};
