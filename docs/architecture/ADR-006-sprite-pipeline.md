# ADR-006: Sprite Pipeline (Aseprite → TypeScript Manifest)

## Status
Accepted

## Date
2026-12-03

## Context
Games need:
- Artist-friendly source format (layers, tags, animations)
- Type-safe runtime access (no stringly-typed frame lookups)
- Atlas packing + deduplication
- Cross-renderer compatibility (Canvas + Skia)
- CI validation (no broken assets in repo)

## Decision
**Aseprite-centric pipeline** with TypeScript manifest generation:

### Source Format
- **`.aseprite`** — single source of truth
- Layers: logical groups (outline, fill, shadow, glow)
- Frame tags: define animations (see Art Bible §5.2)
- Slices: define 9-slice, pivot, collision bounds
- User data: custom properties per frame/cel

### Build Pipeline (`scripts/sprites/`)
```
1. Aseprite CLI export → JSON (per file)
2. AsepriteJsonParser.ts → parsed frames, tags, slices, meta
3. AtlasPacker.ts → pack frames into 2048×2048 atlases
4. Deduplicator.ts → hash-based frame deduplication
5. ManifestGenerator.ts → TypeScript manifest per game
6. SpriteManifestValidator.ts → CI validation
```

### Generated Manifest (`src/games/<game>/sprites/<Game>SpriteManifest.ts`)
```typescript
// Fully typed, tree-shakeable
export const spriteManifest = {
  atlas: 'game-atlas.png',
  frames: {
    'ship-idle-0': { x: 0, y: 0, w: 32, h: 32, pivot: { x: 16, y: 28 } },
    'ship-thrust-0': { x: 32, y: 0, w: 32, h: 32, pivot: { x: 16, y: 28 } },
    // ...
  },
  animations: {
    idle: { frames: ['ship-idle-0'], fps: 12, loop: true },
    thrust: { frames: ['ship-thrust-0', 'ship-thrust-1'], fps: 24, loop: true },
    // ...
  },
  slices: {
    'ui-panel': { x: 100, y: 100, w: 48, h: 48, nineSlice: { left: 8, right: 8, top: 8, bottom: 8 } },
  },
} as const;

// Type-safe access
type SpriteFrameKey = keyof typeof spriteManifest.frames;
type AnimationKey = keyof typeof spriteManifest.animations;
```

### Runtime Usage
```typescript
// Zero string lookups
const frame = spriteManifest.frames['ship-idle-0']; // Typed
const anim = spriteManifest.animations.thrust;       // Typed
renderer.drawSprite(drawer, transform, frame);
```

### Validation (CI Gate)
```bash
pnpm run sprites:validate
```
Checks: pivot set, size limits, palette compliance, atlas efficiency, duplicate frames, tag naming convention.

## Consequences

### Positive
- Artists work in standard tool (Aseprite)
- TypeScript catches missing frames at compile time
- Single source for both renderers
- Deduplication saves VRAM
- CI prevents broken assets

### Negative
- Build step required (not hot-reload friendly for sprites)
- Aseprite CLI needed in CI (headless Linux)
- Manifest regeneration on every sprite change
- Large atlases may exceed mobile texture limits (mitigated by 2048 cap)

## Implementation References
- `scripts/sprites/cli.ts`
- `scripts/sprites/parsers/AsepriteJsonParser.ts`
- `scripts/sprites/AtlasPacker.ts`
- `scripts/sprites/SpriteManifestGenerator.ts`
- `src/games/shared/sprites/SpriteManifestValidator.ts`
- `src/games/<game>/sprites/*.ts` (generated)

## Related ADRs
- ADR-002: Dual Renderer (shared manifest)
- ADR-007: Module Boundaries (sprites in shared package)
