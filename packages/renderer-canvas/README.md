# @arcadekernel/renderer-canvas

HTML5 `<canvas>` implementation of the `Renderer` contract defined in `@arcadekernel/core`. Used primarily for web builds (`pnpm web`).

## What lives here

- `CanvasRenderer` — implements the core `Renderer` interface (`type = "canvas"`), drives the render loop against a 2D canvas context, and supports registrable background effects (`registerBackgroundEffect`).
- `CanvasShapeDrawers` — default and per-game shape drawers keyed by collider/render shape type (e.g. `"Circle"`, `"Box"`, `"player_ship"`, `"invader"`), registered via `registerShape`.
- `CanvasSpriteDrawer` — sprite/image-based rendering support.

## Integration note

Shape and world-effect drawers must be registered explicitly (`registerShape`, `registerBackgroundEffect`, `registerWorldEffect`) and draw in **local coordinates** (the renderer applies entity/camera transforms before calling `draw`). Historical black-screen failures came from empty drawer registries or missing registration bridges — guarded now by `CanvasRendererDrawerContract.test.ts` and `CanvasRendererWorldEffects.test.ts`.

## Scripts

\`\`\`bash
pnpm --filter=@arcadekernel/renderer-canvas build
pnpm --filter=@arcadekernel/renderer-canvas typecheck
\`\`\`

```

```
