# Animation Composition Contract

## Purpose

Define which runtime channel owns each visual value so locomotion, clip playback, Juice, camera shake and renderers can compose without competing writes. This is a channel-ownership contract, not a new animation runtime or ECS compositor.

## Channel ownership

| Channel | Authoritative owner | Allowed presentation contribution | Must not own |
|---|---|---|---|
| `Transform` position, world transform and physical scale | Simulation, locomotion and hierarchy systems | None by Juice or VFX | Squash/stretch, recoil offsets, camera shake |
| `Transform.scaleX` facing sign | Character/gameplay facing policy | None while attack, hurt or death owns facing | Residual knockback velocity overriding combat facing |
| `SpriteAnimator` clip/frame/time | State selector chooses the clip; `SpriteAnimatorSystem` advances playback | Non-looping clips may retain their final frame until `finished` | Juice, VFX or renderer restarting clips |
| `VisualOffset.offsetX/offsetY` | Presentation systems | Juice may animate entity recoil; `ScreenShakeSystem` owns the main camera displacement | Gameplay position, collider position |
| `VisualOffset.scaleX/scaleY` | Base visual-scale producer (e.g. belt depth perspective) | Composes with Juice multiplier | Physical collider or `Transform` scale |
| `VisualOffset.juiceScaleX/juiceScaleY` | `JuiceSystem` | Multiplicative squash/stretch contribution | Depth/perspective baseline |
| `Render.rotation`, `Render.opacity` | Explicit presentation effect/feedback owner for the entity | Juice may animate these properties where no competing writer exists | Authoritative movement or collision orientation |
| `ScreenShake` | `ScreenShakeSystem` consumes the request and writes camera `VisualOffset` | Camera-only displacement | Entity locomotion or direct renderer mutation |
| VFX entities | VFX systems and their own `Transform`/`TTL` lifecycle | Independent visual representation | Reimplementing hit-stop or gameplay motion |

## Clip-selection priority

The state selector is the only owner of the active clip choice. Priority is evaluated in this order:

1. Death.
2. Hurt while hitstun or stagger is active.
3. Active attack.
4. Retain an unfinished non-looping hurt/attack clip through its full final-frame duration.
5. Locomotion.
6. Idle.

Playback time and frame advancement remain owned by `SpriteAnimatorSystem`. A selector must not call `playAnimation` again when the selected clip has not changed.

## Scale composition

`VisualOffset.scaleX/scaleY` represent the base visual scale (for example, perspective from belt depth). `JuiceSystem` does not overwrite that baseline. A Juice animation requested through the public `scaleX/scaleY` properties writes `juiceScaleX/juiceScaleY`, whose default is 1.

Both render backends apply the same composition:

```ts
renderScaleX = transformScaleX * visualScaleX * juiceScaleX;
renderScaleY = transformScaleY * visualScaleY * juiceScaleY;
```

This keeps squash/stretch multiplicative and temporary while preserving the base scale producer. It does not alter physics, hitboxes, gameplay movement, or camera shake.

## Determinism and lifecycle

- Composition uses numeric ECS component data only; no wall clock, random source, closure state or system-owned animation clock is introduced.
- `JuiceSystem` continues to use the existing presentation update delta and rollback guard.
- Optional numeric fields remain plain snapshot-friendly component data.
- No new ECS component, animation component, scheduler phase, renderer pass or parallel runtime is introduced.
- Canvas and Skia must consume the same channel values and multiplication order.
- Structural ECS changes continue to use the world command buffer.

## B2 regression gates

- Juice scale starts from multiplier 1 when no multiplier has previously been written.
- Juice squash does not overwrite a base scale supplied by another presentation system.
- Canvas and Skia use the same composed scale.
- Existing hitstun/stagger/attack clip priority and terminal-frame retention remain unchanged.
- Fixed-delta replays produce identical component values for the same initial state and input sequence.
