# Streets (Furia Urbana)

2.5D beat 'em up across 10 stages, migrated from `arcade-esteroids` (ArcadeKernel Studio) under **ADR-022 / EP-010**.

## Controls

- **Keyboard / Gamepad:** Movement (`WASD` / Arrow keys) in 2.5D lane space, Attack / Combo, Jump, and Special (consumes HP per `computeSpecialHpCost`).
- **Touch (Web / Mobile):** Enabled automatically when `useShowTouchControls()` returns `true` (via `useTouchDevice`), rendering virtual joystick + action buttons bound to `TouchInputState`.

## Configuration

- Default config: `config/streets.json` (includes `damageMult`, `enemySpeed`, `stage`, etc.).
- Deterministic seed override: pass `?seed=<value>` in the web URL (`src/app/streets/index.tsx` reads `window.location.search`).

## Architecture & Rendering Scope

- **Topology:** `src/games/streets/` (single-player, no authoritative server room; ADR-022 §3).
- **Canvas-Only MVP (ADR-022 §4):** Uses `@arcadekernel/renderer-canvas` (`StreetsRenderer`) only. Skia backend parity (`SkiaRenderer` + `SkiaShapeDrawers` replicating `StreetsHudStrings`) is deferred to a dedicated native-rendering phase.
