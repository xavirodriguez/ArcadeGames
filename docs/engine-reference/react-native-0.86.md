# React Native 0.86 — Pinned Version Reference

> **Version:** `react-native@0.86.3` (pinned in `package.json`)
> **React:** 19.2.3
> **Architecture:** New Architecture (Fabric + TurboModules) enabled by default

---

## Key Changes in 0.86
| Feature | Status | Notes |
|---------|--------|-------|
| New Architecture | ✅ Default | Fabric (UI), TurboModules (Native) |
| React 19 | ✅ | Concurrent features, new hooks |
| Hermes | ✅ Default | `hermes-compiler@250829098.0.2` |
| Yoga 3.0 | ✅ | Layout engine |
| Bridgeless | ✅ | No JS bridge overhead |

## Required Polyfills/Setup
```json
// package.json
"react-native": "0.86.3",
"react": "19.2.3",
"react-dom": "19.2.3",
"react-native-reanimated": "4.5.1",
"react-native-gesture-handler": "~2.32.0",
"react-native-screens": "~4.26.2",
"react-native-safe-area-context": "~5.7.0",
"react-native-svg": "15.15.4",
"react-native-webview": "13.16.1"
```

## Metro Config (`metro.config.js`)
```javascript
module.exports = {
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    assetExts: [..., 'aseprite', 'wav'],
    sourceExts: [..., 'mjs', 'cjs'],
  },
};
```

## Reanimated 4 (v4.5.1)
```typescript
// Worklet-based animations
import { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

const progress = useSharedValue(0);
const style = useAnimatedStyle(() => ({
  opacity: progress.value,
  transform: [{ translateX: withTiming(100) }],
}));
```

## Gesture Handler 2 (v2.32.0)
```typescript
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

const pan = Gesture.Pan()
  .onUpdate(e => { /* e.translationX, e.velocityX */ })
  .onEnd(() => { /* ... */ });

<GestureDetector gesture={pan}>
  <Animated.View style={style} />
</GestureDetector>
```

## Skia Integration (react-native-skia 2.6.2)
```typescript
import { Canvas, useCanvasRef, Skia, Paint } from '@shopify/react-native-skia';

const canvasRef = useCanvasRef();
<Canvas ref={canvasRef} style={StyleSheet.absoluteFill}>
  {/* Skia draw calls */}
</Canvas>
```

## TypeScript Config
```json
// tsconfig.json
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "lib": ["ES2023", "DOM"],
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true
  }
}
```

## Debugging
- **Flipper** deprecated → Use **React Native DevTools** (Chrome/Edge)
- **Hermes debugger**: `chrome://inspect` → Open dedicated DevTools for Node
- **Metro logs**: Terminal running `pnpm start`

## Upgrade Notes
| From | To | Breaking Changes |
|------|-----|------------------|
| 0.85 | 0.86 | React 18 → 19, New Arch default |
| 0.84 | 0.85 | Hermes strict mode, TurboModules |

> Always create ADR before upgrading React Native version.
