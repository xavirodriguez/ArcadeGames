# @shopify/react-native-skia 2.6 — Pinned Version Reference

> **Version:** `2.6.2` (pinned in `package.json`)
> **Skia Version:** ~120 (Chromium Skia)
> **Repo:** https://github.com/Shopify/react-native-skia

---

## Core Exports
| Export | Purpose |
|--------|---------|
| `Canvas` | Root Skia drawing surface (React component) |
| `Skia` | Main namespace: `Skia.Paint()`, `Skia.Path()`, `Skia.Image()` |
| `Paint` | Draw style: color, stroke, shader, blend mode, mask filter |
| `Path` | Vector paths: moveTo, lineTo, cubicTo, arcTo, etc. |
| `Image` | Bitmap images: `Skia.Image.makeImageFromEncoded(bytes)` |
| `Font` | Text shaping: `Skia.Font(typeface, size)` |
| `Typeface` | Font loading: `Skia.Typeface.MakeFreeTypeFaceFromData(data)` |
| `Surface` | Offscreen render target: `surface.getCanvas()` |
| `PictureRecorder` | Record draw commands for replay |

## React Components
| Component | Purpose |
|-----------|---------|
| `<Canvas>` | Main drawing surface, children = draw calls |
| `<Group>` | Transform + opacity + blend mode group |
| `<Rect>`, `<Circle>`, `<Path>`, `<Image>`, `<Text>` | Declarative draw primitives |
| `<Picture>` | Replay recorded `PictureRecorder` |
| `<Surface>` | Offscreen surface for post-process |
| `<Mask>` | Clip content to path/shape |

## Hooks
| Hook | Purpose |
|------|---------|
| `useCanvasRef()` | Imperative canvas access: `canvasRef.current.draw(...)` |
| `useImage(url)` | Load image → `SkImage` |
| `useFont(data, size)` | Load font → `SkFont` |
| `useValue(initial)` | Mutable value (triggers redraw on change) |
| `useComputed(() => ...)` | Derived value (reactive) |
| `useTouchHandler({ onStart, onMove, onEnd })` | Touch input on canvas |

## Shaders (SkSL)
```typescript
// Register custom fragment shader
import { Skia, useShader } from '@shopify/react-native-skia';

const sksl = `
  uniform float2 resolution;
  uniform float time;
  half4 main(float2 xy) {
    float d = length(xy - resolution/2.0);
    return half4(sin(d * 0.1 + time), 0, 0, 1);
  }
`;

const shader = Skia.RuntimeEffect.Make(sksl);
const paint = Skia.Paint();
paint.setShader(shader.makeShader({ resolution: [w, h], time: 0 }));
```

## Performance Tips
| Tip | Impact |
|-----|--------|
| Reuse `Paint` objects | Avoid allocation per frame |
| Batch draws by shader/texture | Minimize GPU state changes |
| Use `Surface` for static backgrounds | Render once, replay cheap |
| `useValue` + `useComputed` for animation | Worklet-driven, no JS bridge |
| Profile with `Skia.Debugger` | Frame timing, draw calls |

## Limitations
- **No compute shaders** (fragment only)
- **No geometry shaders**
- **Text shaping** via HarfBuzz (included)
- **Font fallback** manual (no system font auto-fallback)
- **Web support** via `canvaskit-wasm` (separate package)

## Debugging
```typescript
// Enable Skia debug overlay
import { Skia } from '@shopify/react-native-skia';
Skia.Debugger.setEnabled(true); // Shows draw calls, FPS, memory
```

## Version Compatibility
| react-native-skia | React Native | Skia (Chromium) |
|-------------------|--------------|-----------------|
| 2.6.x | 0.86+ | ~120 |
| 2.5.x | 0.84-0.85 | ~118 |
| 2.4.x | 0.83 | ~116 |

> Pin both `react-native-skia` and `canvaskit-wasm` versions together.
