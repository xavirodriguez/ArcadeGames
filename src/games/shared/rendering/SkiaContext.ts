import type { SkCanvas, SkPaint } from "@shopify/react-native-skia";

interface SkiaEnumValues {
  PaintStyle?: unknown;
  StrokeCap?: unknown;
  StrokeJoin?: unknown;
  TileMode?: unknown;
  BlendMode?: unknown;
  ClipOp?: unknown;
  BlurStyle?: unknown;
  BlurMode?: unknown;
  VertexMode?: unknown;
  PointMode?: unknown;
}

interface SkiaModuleLike extends SkiaEnumValues {
  Skia?: unknown;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resolveDefaultTypeface(raw: Record<string, unknown>): unknown {
  try {
    const fontMgrFactory = raw.FontMgr;
    if (!isObjectRecord(fontMgrFactory) || typeof fontMgrFactory.System !== "function") {
      return undefined;
    }
    const fontMgr = fontMgrFactory.System();
    if (isObjectRecord(fontMgr) && typeof fontMgr.matchFamilyStyle === "function") {
      return fontMgr.matchFamilyStyle("sans-serif", {});
    }
  } catch {
    // Fall back to default SkFont() constructor if system FontMgr is unavailable
  }
  return undefined;
}

/**
 * Wraps the native Skia JSI `SkiaApi` HostObject in a non-mutating facade so:
 * 1. Top-level enums (`PaintStyle`, `StrokeCap`, `TileMode`, `BlurStyle`, etc.)
 *    from `@shopify/react-native-skia` are reachable on `Skia.<Enum>`, matching
 *    what callers and Jest stubs expect without mutating the C++ HostObject.
 * 2. `Skia.BlurMode` aliases `BlurStyle` (`GlowSystem.ts` compatibility).
 * 3. `Skia.Font(null, size)` never invokes `JsiSkTypeface::fromValue(null)` on C++ JSI.
 */
export function createSkiaFacade(skiaModule: SkiaModuleLike): any {
  const raw = skiaModule?.Skia;
  if (!isObjectRecord(raw)) {
    return raw ?? null;
  }

  const blurStyle = skiaModule.BlurStyle ?? raw.BlurStyle ?? skiaModule.BlurMode ?? raw.BlurMode;
  const fallbackProps: Record<string, unknown> = {
    PaintStyle: skiaModule.PaintStyle ?? raw.PaintStyle,
    StrokeCap: skiaModule.StrokeCap ?? raw.StrokeCap,
    StrokeJoin: skiaModule.StrokeJoin ?? raw.StrokeJoin,
    TileMode: skiaModule.TileMode ?? raw.TileMode,
    BlendMode: skiaModule.BlendMode ?? raw.BlendMode,
    ClipOp: skiaModule.ClipOp ?? raw.ClipOp,
    BlurStyle: blurStyle,
    BlurMode: skiaModule.BlurMode ?? raw.BlurMode ?? blurStyle,
    VertexMode: skiaModule.VertexMode ?? raw.VertexMode,
    PointMode: skiaModule.PointMode ?? raw.PointMode,
  };

  let cachedDefaultTypeface: unknown;
  let resolvedDefaultTypeface = false;

  const safeFont = (typeface?: unknown, size?: number): unknown => {
    const rawFont = raw.Font;
    if (typeof rawFont !== "function") {
      return null;
    }
    if (typeface !== null && typeface !== undefined) {
      return size !== undefined ? rawFont.call(raw, typeface, size) : rawFont.call(raw, typeface);
    }
    if (!resolvedDefaultTypeface) {
      cachedDefaultTypeface = resolveDefaultTypeface(raw);
      resolvedDefaultTypeface = true;
    }
    if (cachedDefaultTypeface !== null && cachedDefaultTypeface !== undefined) {
      return size !== undefined
        ? rawFont.call(raw, cachedDefaultTypeface, size)
        : rawFont.call(raw, cachedDefaultTypeface);
    }
    const font = rawFont.call(raw);
    if (isObjectRecord(font) && typeof size === "number" && typeof font.setSize === "function") {
      font.setSize(size);
    }
    return font;
  };

  const boundMethods = new Map<PropertyKey, unknown>();

  return new Proxy<Record<string, unknown>>(
    {},
    {
      get(_target, prop) {
        if (prop === "Font" && typeof raw.Font === "function") {
          return safeFont;
        }
        if (typeof prop === "string" && prop in fallbackProps && fallbackProps[prop] !== undefined) {
          return fallbackProps[prop];
        }
        const value = Reflect.get(raw, prop);
        if (typeof value === "function") {
          let bound = boundMethods.get(prop);
          if (!bound) {
            bound = value.bind(raw);
            boundMethods.set(prop, bound);
          }
          return bound;
        }
        return value;
      },
      has(_target, prop) {
        return (typeof prop === "string" && prop in fallbackProps) || prop in raw;
      },
    }
  );
}

/**
 * Shared Skia context initialization for Node / React Native environments.
 */
let Skia: any = null;
let BlendMode: { SrcOver?: unknown; Plus?: unknown; Screen?: unknown } | null = null;
try {
  const skiaModule: SkiaModuleLike = require("@shopify/react-native-skia");
  Skia = createSkiaFacade(skiaModule);
  const rawBlend = skiaModule.BlendMode;
  BlendMode = isObjectRecord(rawBlend) ? rawBlend : null;
} catch {
  // Silent fallback in test environments
}

export { Skia, BlendMode };
export type { SkCanvas, SkPaint, SkImage } from "@shopify/react-native-skia";

let cachedPaint: SkPaint | null = null;

/**
 * Returns a cached Skia Paint instance if Skia is available.
 */
export function getPaint(): SkPaint {
  if (!cachedPaint && Skia) {
    cachedPaint = Skia.Paint();
  }
  return cachedPaint!;
}
