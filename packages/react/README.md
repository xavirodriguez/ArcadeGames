# @arcadekernel/react

Web/DOM React bindings, unified input controller, and unstyled arcade HUD/touch UI primitives for **ArcadeKernel** games rendered with `@arcadekernel/renderer-canvas`.

## Installation

```bash
pnpm add @arcadekernel/react @arcadekernel/core @arcadekernel/renderer-2d @arcadekernel/renderer-canvas react react-dom
```

## What lives here

- **Game mounting & hook**:
  - `useArcadeGame` — React hook mounting a `BaseGame` into a `<canvas>` ref via `GamePresentationShell`, wiring `WebInputController`, optional `ManifestAudioController`, `RenderLayerToggleRegistry`, and `TestHarness`, and publishing throttled HUD state.
  - `mountArcadeCanvasGame` — imperative mount controller shared by `useArcadeGame`.
- **Unified Web input (`WebInputController`)**:
  - Fuses keyboard (`DEFAULT_WEB_KEY_BINDINGS`), Gamepad API, and `TouchInputState` with deterministic edge detection (`held`, `justPressed`, `justReleased`, `isBuffered`).
- **HUD & UI primitives (`ui/`, `theme/`)**:
  - `ArcadeHealthBar`, `ArcadeBossBar`, `ArcadeComboBadge`, `ArcadeGoIndicator`
  - `ArcadePauseOverlay` (with `ArcadePauseOverlayLabels` for app-owned localization)
  - `WebTouchControls` (`WebTouchButtonSpec`)
  - `DEFAULT_WEB_ARCADE_THEME`

## Peer dependencies

Requires `react` (`>=18`) and `react-dom` (`>=18`) provided by the consuming application.

## Design constraints

Pure Web/DOM React bindings only: no React Native, Expo, Skia, or `src/games` imports. Enforced by `scripts/check-react-web-boundaries.sh`.

## Scripts

```bash
pnpm --filter=@arcadekernel/react build
pnpm --filter=@arcadekernel/react typecheck
pnpm --filter=@arcadekernel/react test
pnpm --filter=@arcadekernel/react lint
```
