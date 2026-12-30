# @arcadekernel/renderer-2d

Backend-agnostic immediate 2D drawing surface (`IRenderSurface2D`) and headless ephemeral VFX controller (`VisualFXController`) shared across `@arcadekernel/renderer-canvas` (Web) and `@arcadekernel/renderer-skia` (React Native / Skia).

## Module Contract (ADR-025 / ADR-027)

- **Owner:** Rendering Layer
- **Allowed dependencies:** `@arcadekernel/core` only
- **Forbidden dependencies:** DOM / HTML5 Canvas APIs, `@shopify/react-native-skia`, React Native, Expo, Colyseus, or `src/games`
- **Public API:** Nominal exports in `src/index.ts` (`IRenderSurface2D`, `VisualFXController`, `drawSurfaceTrailRibbon`, shared procedural helpers, and `MockRenderSurface2D` for headless tests)
