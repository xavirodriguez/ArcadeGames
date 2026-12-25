import { createSkiaFacade } from "../SkiaContext";

/**
 * Simulates the real native C++ JSI surface of `@shopify/react-native-skia` v2.6.2:
 * - `Skia` HostObject has factories (`Paint`, `Path`, `Font`, `Shader`, `MaskFilter`, `FontMgr`)
 *   and is non-extensible (`Object.freeze`), with NO enum properties on `Skia` itself.
 * - Enums (`PaintStyle`, `StrokeCap`, `TileMode`, `BlendMode`, `BlurStyle`) live as
 *   top-level exports on the package module.
 * - `Skia.Font(null, size)` throws if called directly (matching `JsiSkTypeface::fromValue`).
 */
function createNativeLikeSkiaModule(options: { withSystemFontMgr?: boolean } = {}) {
  const mockFont = {
    size: 12,
    setSize: jest.fn((nextSize: number) => {
      mockFont.size = nextSize;
    }),
  };
  const mockTypeface = { __typeface: "sans-serif" };

  const rawSkia = Object.freeze({
    Paint: jest.fn(() => ({
      reset: jest.fn(),
      setStyle: jest.fn(),
      setColor: jest.fn(),
      setAlphaf: jest.fn(),
      setStrokeWidth: jest.fn(),
      setStrokeCap: jest.fn(),
      setBlendMode: jest.fn(),
      setMaskFilter: jest.fn(),
    })),
    Color: jest.fn((value: string) => value),
    XYWHRect: jest.fn((x: number, y: number, width: number, height: number) => ({ x, y, width, height })),
    Point: jest.fn((x: number, y: number) => ({ x, y })),
    Path: { Make: jest.fn(() => ({ moveTo: jest.fn(), lineTo: jest.fn(), close: jest.fn() })) },
    Shader: {
      MakeLinearGradient: jest.fn(() => ({})),
      MakeRadialGradient: jest.fn(() => ({})),
    },
    MaskFilter: { MakeBlur: jest.fn(() => ({})) },
    FontMgr: options.withSystemFontMgr
      ? {
          System: () => ({
            matchFamilyStyle: jest.fn(() => mockTypeface),
          }),
        }
      : undefined,
    Font: jest.fn((...args: unknown[]) => {
      if (args.length >= 1 && (args[0] === null || args[0] === undefined)) {
        throw new Error("jsi::JSError: Value is null, expected a Typeface HostObject");
      }
      if (args.length === 2 && typeof args[1] === "number") {
        mockFont.size = args[1];
      }
      return mockFont;
    }),
  });

  return {
    mockFont,
    mockTypeface,
    rawSkia,
    module: {
      Skia: rawSkia,
      PaintStyle: { Fill: 0, Stroke: 1 },
      StrokeCap: { Butt: 0, Round: 1, Square: 2 },
      StrokeJoin: { Miter: 0, Round: 1, Bevel: 2 },
      TileMode: { Clamp: 0, Repeat: 1, Mirror: 2, Decal: 3 },
      BlendMode: { SrcIn: 0, SrcOver: 1, Plus: 2, Screen: 3 },
      ClipOp: { Intersect: 0, Difference: 1 },
      BlurStyle: { Normal: 0, Solid: 1, Outer: 2, Inner: 3 },
    },
  };
}

describe("SkiaContext JSI compatibility facade", () => {
  test("bridges top-level package enums onto Skia without mutating the frozen HostObject", () => {
    const { module } = createNativeLikeSkiaModule();
    const Skia = createSkiaFacade(module);

    expect(Skia.PaintStyle.Fill).toBe(0);
    expect(Skia.PaintStyle.Stroke).toBe(1);
    expect(Skia.StrokeCap.Round).toBe(1);
    expect(Skia.TileMode.Clamp).toBe(0);
    expect(Skia.BlendMode.Plus).toBe(2);
    expect(Skia.BlurStyle.Normal).toBe(0);
    expect(Skia.BlurMode.Normal).toBe(0);
    expect(Skia.XYWHRect(1, 2, 3, 4)).toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });

  test("resolves Skia.Font(null, size) via system FontMgr when available without throwing in C++ JSI", () => {
    const { module, rawSkia, mockTypeface, mockFont } = createNativeLikeSkiaModule({
      withSystemFontMgr: true,
    });
    const Skia = createSkiaFacade(module);

    const font = Skia.Font(null, 16);
    expect(font).toBe(mockFont);
    expect(rawSkia.Font).toHaveBeenCalledWith(mockTypeface, 16);
    expect(font.size).toBe(16);
  });

  test("falls back to zero-arg Skia.Font() + setSize(size) when system FontMgr is absent", () => {
    const { module, rawSkia, mockFont } = createNativeLikeSkiaModule({
      withSystemFontMgr: false,
    });
    const Skia = createSkiaFacade(module);

    const font = Skia.Font(null, 18);
    expect(font).toBe(mockFont);
    expect(rawSkia.Font).toHaveBeenCalledWith();
    expect(mockFont.setSize).toHaveBeenCalledWith(18);
    expect(font.size).toBe(18);
  });
});
