# Shogun (Senda del Samurái)

Variant of OutRun pseudo-3D horseback pursuit, migrated from `arcade-esteroids` (ArcadeKernel Studio) under **ADR-022 / EP-010**.

## Controls

- **Keyboard / Gamepad:** Left/Right (`A`/`D` or Arrow keys) to steer, Up (`W`/Up Arrow) to accelerate, Down (`S`/Down Arrow) to brake, Space/Action to slash/attack.
- **Touch (Web / Mobile):** Enabled automatically when `useShowTouchControls()` returns `true` (via `useTouchDevice`), rendering virtual directional + action controls bound to `TouchInputState`.

## Configuration

- Default config: `config/shogun.json` (includes `maxSpeed`, `trafficDensity`, and deterministic track parameters).
- Deterministic seed override: pass `?seed=<value>` in the web URL (`src/app/shogun/index.tsx` reads `window.location.search`).

## Architecture & Rendering Scope

- **Topology:** `src/games/shogun/` (single-player, no authoritative server room; ADR-022 §3).
- **Canvas-Only MVP (ADR-022 §4):** Uses `@arcadekernel/renderer-canvas` (`ShogunRenderer` + `shogunArtCache`) only. Skia backend parity (`SkiaRenderer` + `SkiaShapeDrawers` replicating `ShogunHudStrings`) is deferred to a dedicated native-rendering phase.
