# Sprite System

Scalable sprite-sheet system for ArcadeGames (Canvas + Skia).

## Quick start

1. Place your sprite sheet PNG under:

   ```
   assets/sprites/enemies/oni_red.png
   ```

2. Register it in `SpriteRegistry.ts` (already done for `oni_red`).

3. Call once at boot:

   ```ts
   import { SpriteRegistry } from "../shared/sprites";
   SpriteRegistry.init();
   ```

4. On an entity, add a `SpriteAnimator` component:

   ```ts
   import { createSpriteAnimator } from "../shared/sprites";

   const animator = createSpriteAnimator("oni_red", "idle");
   // attach to entity
   ```

5. Every frame:

   ```ts
   updateSpriteAnimator(animator, dt);
   ```

6. Draw:

   - Canvas: `drawSpriteCanvas(ctx, animator, x, y)`
   - Skia:   `drawSpriteSkia(canvas, animator, x, y)`

## Adding a new character or static prop

1. Drop the PNG into `assets/sprites/...`
2. Add a new `SpriteSheetDef` in `SpriteRegistry.ts`
3. For a regular sheet, define measured source rectangles per animation row.
4. For a single-image prop, set `sourceMode: "full-image"`, provide its logical fit box in `frameWidth/frameHeight`, and use `animations.idle.frames: []`. The drawer reads the source dimensions at runtime and preserves aspect ratio.
5. Set `anchor: { x: 0.5, y: 0.5 }` for cell-centered props; character sheets default to bottom-center.
6. Register it in `SpriteRegistry.init()` and use `createSpriteAnimator("your_id")` in the game's drawer or entity blueprint.

Canvas and Skia use independent `SpriteAssetLoader<TImage>` instances over the shared registry. Each loader owns its decoded images, pending requests, failure states and request generations. Both drawers return `false` while the asset is loading, allowing the ShapeDrawer fallback to remain visible.

## Registered sheets

Total registered sheets: **18** in `SPRITE_SHEET_CATALOG` (`SpriteRegistry.ts`) + **3** in `HIT_RUN_CHARACTER_SPRITE_SHEETS` (`HitRunSpriteAtlas.ts`) = **21** sprite sheets validated in CI.

- `oni_red` — Red Oni / Ashigaru Infernal. Measured from `enemy2.png` (924×539).
- `sea_dragon` — Sea dragon ("dragón marino") for the Space Invaders *Aquí hay dragones* mod
  (art bible §12.2). Procedurally built outline atlas: 640×192 PNG, 80×64 px cells, logical
  frame 40×32 world units, rows `fly` (6, loop) / `hit` (3, one-shot) / `death` (6, one-shot).
  Regenerate with `node scripts/sprites/build-sea-dragon-atlas.cjs`. Drawers for Canvas/Skia
  live in `src/games/space-invaders/rendering/SeaDragonVisuals.ts`, registered through the
  NauticalMod so entities with `render.shape = "sea_dragon"` render on both backends.
- `ghost_galleon` — Ghost galleon bonus ship for Space Invaders Nautical mod.
- `lancero` — Lancero character sheet template in `LanceroSpriteVisuals.ts`.
- `echorunner_kuchisake_onna` — Kuchisake-onna player character for Echo Runner (`kichisake-onna.png`).
- `tower_basic_art` & `tower_sniper_art` — Full-image static props for Tower Defense towers.
- 11 static urban environment props (`urban_big_house`, `urban_house_01`, `urban_house_03`, `urban_house_04`, `urban_large_house`, `urban_small_houses`, `urban_casita_01`, `urban_casita_02`, `urban_casita_04`, `urban_casita_05`, `urban_casita_07`).
- Hit&Run character atlases (`hitrun_samurai_enemy`, `hitrun_sumi_e_player`, `hitrun_sumi_e_samurai`).

## Notes

- Frame rects for `oni_red` were measured from the original sheet (924×539).
- Adjust `startX / startY / spacing` in `makeRowFrames` if frames look offset.
- The system is intentionally renderer-agnostic so the same animator works on web (Canvas) and native (Skia).

## Atlas validation

Run `pnpm run sprites:validate` before opening a game or submitting sprite work. The command validates the shared sprite catalogue and the bundled Hit&Run atlases. It checks that each referenced PNG exists, verifies the PNG signature/IHDR dimensions, confirms frame rectangles remain inside the image, detects duplicate ids, and validates animation timing, source mode and anchors. CI runs the same command before the build.

All shared-pipeline sheet definitions use the canonical `SpriteSheetDefinition` contract exported by `@tiny-aster/core`. Keep the repository-relative `assetPath` alongside the runtime `imageSource`: the former is for tooling and validation; the latter is for Metro/platform loading. Add new shared-pipeline sheets to `SPRITE_SHEET_CATALOG` so runtime registration and CI inspect the same definitions.


## ECS `SpriteAnimator` playback

Hit&Run uses the core `SpriteAnimator` component with the canonical `SpriteAnimatorSystem` from `@tiny-aster/core`. The state-selection systems choose a clip from combat/movement state, `SpriteAnimatorSystem` advances all world animators using elapsed seconds and pure timing calculations, and the frame sync copies the canonical source rectangle into the existing ECS `Sprite` component. Canvas and Skia therefore keep their current renderer path, while animation timing and atlas metadata come from the shared contract.

The `createSpriteAnimator` factory returns the shared runtime state with `type: "SpriteAnimator"` for ECS storage and an optional `finished` flag. The `SpriteAnimatorComponent` interface extends `Component` with `type: "SpriteAnimator"`, and is also usable as an in-memory animation state object. The core ECS registry declares the canonical tagged component shape.

### Legacy index-based animation deprecation

The index-based `AnimatorComponent` and `AnimationSystem` are marked as `@deprecated`. All new sprite animations must use `SpriteSheetDefinition` with canonical source rects, `SpriteAnimatorComponent`, and `SpriteAnimatorSystem`. Existing legacy games can continue using the deprecated classes during the deprecation period without breakage.

## Animation timing

`updateSpriteAnimator(animator, dt)` consumes elapsed seconds and advances across every frame boundary covered by `dt`, including after a slow frame. A completed non-looping clip sets `animator.finished` and reports completion once; call `playAnimation(animator, name, true)` to restart that same clip. Invalid or non-positive `dt` values and non-positive frame durations do not advance playback.

## Animation frame events (`events`)

Animation clips can declare opt-in frame events in their `SpriteAnimationDefinition`:

```ts
import type { SpriteAnimationDefinition } from "@tiny-aster/core";

const attackAnimation: SpriteAnimationDefinition = {
  name: "attack",
  frames: [...],
  frameDuration: 0.1,
  loop: false,
  events: [
    {
      frame: 2,                        // 0-based index (0 <= frame < frames.length)
      type: "sfx",                     // "sfx" | "vfx" | "hit" | custom string
      payload: { cue: "slash_sfx" }    // optional metadata
    }
  ]
};
```

Events are validated automatically via `pnpm run sprites:validate`. The validator ensures that `events` is an array when provided, each `type` is a non-empty string, and `frame` is a valid integer within the bounds of `frames` (`0 .. frames.length - 1`).

## Shared destination geometry

The ECS Canvas drawer, ECS Skia drawer and shared sprite-sheet drawer use `calculateSpriteDestinationRect` from `@tiny-aster/core` for destination sizing and anchor offsets. This keeps center, feet and custom normalized anchors consistent across both render backends. Run the core test `packages/core/tests/SpriteSheetDefinition.test.ts` when changing this contract.

## Loading and retrying assets

The shared source resolver resolves each numeric Expo module id once and reuses that downloaded asset handle across Canvas and Skia. Each backend owns an independent `SpriteAssetLoader<TImage>`: one in-flight decode per sheet/backend, explicit `not-loaded → loading → ready|failed` transitions, and backend-scoped retry. If a sheet fails to load temporarily, call `retrySpriteSheetLoad(sheetId)` to retry both backends, or pass `"canvas"` / `"skia"` to retry only one. Per-sheet preload rejects on decode failure; the convenience `preloadAllSpriteSheets()` intentionally absorbs per-sheet errors, so callers needing confirmation must inspect load state or use the presentation provider. Registry replacement and test reset invalidate both decoded caches. `setSkiaImage()` publishes an authoritative external image and prevents older pending decodes from overwriting it. Invalidated decoders may finish, but their results are ignored.

## Bridging ECS asset loading

Games that already preload a sprite through the ECS `AssetLoader` can call `loadSpriteSheetWithAssetLoader(loader, sheetDefinition, runtimeAssetId, resolvedSource)`. It preserves legacy component keys while registering the same resolved URI against the canonical sheet id in `SpriteRegistry`. Registration happens only after the ECS loader succeeds; if preload fails, the caller should keep its existing procedural fallback and ready flag disabled.


## Explicit loading contract

Sprite draw functions are synchronous and perform no I/O:

- `drawSpriteCanvas()` reads only the Canvas cache.
- `drawSpriteSkia()` reads only the Skia cache.
- Both return `false` when the definition or decoded image is unavailable. The caller must keep its procedural fallback visible.

Start loading during the owning game's or scene's initialization, not from a drawer:

```ts
SpriteRegistry.init();
void preloadAllSpriteSheets(["ship", "asteroid"], "canvas");
```

Choose the backend required by the active renderer. Canvas and Skia retain independent decoded images and load states; their Metro/Expo source resolution remains shared. A load failure for one sheet must not block scene initialization or other sheets.

## Manual sprite source manifests

A source directory can declare an existing repository PNG without copying it into the generated asset directory. Use `definitionSource: "manual"` for this definition format; keep `sourceMode` as the rendering mode (`"frames"` or `"full-image"`).

Frame animations use one of two mutually exclusive definitions:

- `{ "type": "row", "x": 0, "y": 0, "w": 32, "h": 32, "count": 4, "spacing": 32 }`
- `{ "type": "rectangles", "rects": [{ "x": 0, "y": 0, "w": 32, "h": 32 }] }`

For row definitions, `spacing` is the horizontal X step between frame origins, matching the legacy `makeRowFrames` behavior; it is not an extra gap added to frame width. Omitted spacing retains the legacy default of 96. Full-image definitions use an empty rectangle list. Every rectangle is checked against the real PNG dimensions.
