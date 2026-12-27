# Epic: EP-002 — Dual Renderer (Canvas + Skia)

> **Status:** PLANNING
> **Priority:** P0 (blocks all visual output)
> **Estimated:** 20 dev-days
> **Sprint Target:** sprint-001-foundation → sprint-002-renderer
> **Owner:** engine-programmer + technical-artist
> **Created:** 2026-12-03

---

## Scope

Implement **platform-agnostic renderer abstraction** with two backends:

| Package | Backend | Platform | Status |
|---------|---------|----------|--------|
| `@arcadekernel/renderer-canvas` | `CanvasRenderingContext2D` | Web (Expo Web) | PLANNING |
| `@arcadekernel/renderer-skia` | `@shopify/react-native-skia` | Native iOS/Android | PLANNING |
| `@arcadekernel/core` | `IRenderer` interface | Shared contract | DONE (ADR-002) |

### Renderer Interface (`IRenderer`)
```typescript
interface IRenderer {
  beginFrame(): void;
  endFrame(): void;
  clear(color: Color): void;
  // Shapes
  drawRect(transform: Transform, rect: Rect, paint: Paint): void;
  drawCircle(transform: Transform, radius: number, paint: Paint): void;
  drawPath(transform: Transform, path: Path, paint: Paint): void;
  // Sprites
  drawSprite(drawer: SpriteDrawer, transform: Transform, frame: SpriteFrame): void;
  drawSpriteBatch(drawer: SpriteDrawer, instances: SpriteInstance[]): void;
  // Text
  drawText(font: Font, text: string, transform: Transform, paint: Paint): void;
  // Camera
  setCamera(camera: Camera): void;
  // Post-process (Skia only, no-op on Canvas)
  applyShader(shaderId: string, uniforms: Record<string, number>): void;
}
```

### Shared Draw Commands (ECS Components)
| Component | Fields | Consumed By |
|-----------|--------|-------------|
| `DrawRect` | `rect`, `color`, `layer`, `shader?` | Both |
| `DrawCircle` | `radius`, `color`, `layer` | Both |
| `DrawSprite` | `spriteId`, `frame`, `tint`, `layer`, `shader?` | Both |
| `DrawText` | `fontId`, `text`, `color`, `layer` | Both |

---

## Governing ADRs

| ADR | Title | Compliance Required |
|-----|-------|---------------------|
| **ADR-002** | Dual Renderer Architecture | Feature parity, shared `DrawCommand` components |
| **ADR-006** | Sprite Pipeline (Aseprite → TS) | Both renderers consume identical `SpriteManifest` |
| **ADR-007** | Module Boundaries | Renderers implement `IRenderer`, no cross-deps |
| **ADR-001** | Determinism | Visual-only randomness via `world.renderRandom` |

---

## GDD Requirements Traced

| GDD | Requirements | Trace IDs |
|-----|--------------|-----------|
| **Asteroids** | REQ-ASTEROIDS-04.3 | Ink brush VFX, pixel-perfect parity |
| **Outrun** | REQ-OUTRUN-04.2 | Sprite scaling, palette cycling, scanlines (Skia shader) |
| **Hit & Run** | REQ-HITANDRUN-04.2 | Sumi-e ink animation, brush stroke shaders |
| **EchoRunner** | REQ-ECHORUNNER-04.2 | Ink render texture, brush stroke shaders, fade |
| **Vertical Shmup** | REQ-VSHMUP-04.2 | 512 bullet batch draw, layers, hitbox viz (focus shader) |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Canvas/Skia visual parity gaps | High | High | Pixel-perfect test suite: 100 frames × 5 games, diff < 1px |
| Skia shader not portable to Canvas | Medium | Medium | Document Skia-only features (ADR-002), graceful degradation |
| Sprite atlas memory on mobile | Medium | High | 2048×2048 max, deduplication, LOD variants |
| Text rendering divergence | High | Medium | Use bitmap fonts (pixel) for gameplay, Skia-only for UI |
| Performance: 512 bullets @ 60fps mobile | High | Critical | Batch draw calls, spatial culling, object pooling |

---

## Stories (to be created via `/create-stories EP-002`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-010 | Canvas Renderer: Core Implementation | 3d | All |
| ST-011 | Canvas Shape Drawers (rect, circle, path) | 2d | All |
| ST-012 | Canvas Sprite Drawer (atlas, pivot, rotation) | 3d | All (ADR-006) |
| ST-013 | Skia Renderer: Core Implementation | 5d | All |
| ST-014 | Skia Shape Drawers + Path Ops | 3d | Hit & Run, EchoRunner |
| ST-015 | Skia Sprite Drawer + Batch | 3d | Vertical Shmup, Outrun |
| ST-016 | Skia Shader Manager + Custom Shaders | 4d | Outrun (scanlines), Hit & Run (ink), EchoRunner (brush), VSHMUP (hitbox) |
| ST-017 | Sprite Pipeline Integration (both renderers) | 2d | ADR-006 |
| ST-018 | Visual Parity Test Suite | 3d | All (CI gate) |
| ST-019 | Camera + Layer System | 2d | All |

---

## Untraced Requirements

| Requirement | Source | Status |
|-------------|--------|--------|
| **Render texture / offscreen surface** | EchoRunner (ink accumulation), Outrun (road) | ❌ Needs `IRenderer.createRenderTarget()` — Skia only |
| **Palette swap at runtime** | Outrun (stage palettes), Hit & Run (honor color) | ❌ Needs `DrawCommand.paletteOverride` |
| **Scanline / CRT shader** | Outrun (optional) | ❌ Skia-only, documented limitation |
| **Bitmap font rendering** | All (gameplay text) | ❌ Needs `FontAtlas` in sprite pipeline |
| **Debug draw overlay** | Dev tools (collision, hitbox) | ❌ Needs `DrawCommand.debug` layer |

---

## Definition of Done (Epic Level)

- [ ] Both renderers implement 100% of `IRenderer` interface
- [ ] All 10 stories `DONE`
- [ ] Visual parity test: `pnpm run visual-diff` passes (5 games × 100 frames)
- [ ] Performance: 512 bullets @ 60fps on iPhone 12 / Pixel 5
- [ ] Sprite pipeline: `pnpm run sprites:validate` passes for all games
- [ ] Skia shaders compile on iOS + Android (metal/vulkan)
- [ ] Documentation: `docs/engine-reference/arcadekernel-renderer-*.md` complete
- [ ] Architecture review: `/architecture-review` PASS

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 (Core ECS) | `IRenderer`, `DrawCommand`, `World`, `gameplayRandom` |
| EP-006 (Sprite Pipeline) | `SpriteManifest`, `AtlasPacker`, `AsepriteJsonParser` |

| Blocks | Epic |
|--------|------|
| EP-005 (Game Epics) | All games need renderer to display anything |
| EP-007 (UI Bridge) | `@arcadekernel/react-native` needs both renderers |

---

## Notes

> **Technical-artist** owns visual parity. **Engine-programmer** owns renderer internals.
>
> **Critical:** The sprite pipeline (ADR-006) must be complete before ST-012/ST-015 — both renderers consume the **exact same manifest**.
>
> **Skia-only features** (shaders, render targets, advanced text) are documented in ADR-002 as known limitations. Games must degrade gracefully on Canvas (e.g., Outrun scanlines = no-op on web).