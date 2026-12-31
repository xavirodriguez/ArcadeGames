# 07 — Renderizado: Canvas vs Skia 🟡

## 1. Principio: presentación desacoplada

La simulación no sabe cómo se dibuja. Los sistemas de presentación emiten "instrucciones de dibujo" o el renderer lee componentes visuales (`Sprite`, `Shape`) y los dibuja.

## 2. IRenderSurface2D

Contrato backend-agnóstico:
```ts
interface IRenderSurface2D {
  drawRect(...); drawCircle(...); drawSprite(...);
  registerShape(name, drawer); registerBackgroundEffect(...);
}
```
Archivo: `packages/renderer-2d/src/`.

## 3. Dos backends

| Backend | Plataforma | Tecnología |
|---------|------------|------------|
| `renderer-canvas` | Web | `CanvasRenderingContext2D` |
| `renderer-skia` | Móvil (RN) | `@shopify/react-native-skia` |

Ambos implementan el mismo contrato → el juego es portable.

## 4. Drawers

- `CanvasShapeDrawers` / `SkiaShapeDrawers`: primitivas (rect, circle, polygon).
- `CanvasSpriteDrawer` / `SkiaSpriteDrawer`: sprites/texturas.

## 5. Shape registration

Los juegos registran formas custom:
```ts
surface.registerShape("asteroid", (ctx, e) => { ... });
```
Permite que el renderer sepa cómo dibujar entidades nuevas sin tocar el core.

## 6. VisualFXController

Controlador headless de efectos visuales (shake, flash) desacoplado del renderer.
Archivo: `packages/renderer-2d/src/VisualFXController.ts`.

## 7. Procedural art

ArcadeKernel incluye generación procedural de sprites (paletas, formas). Ver `docs/procedural-art-audit.md` y `packages/renderer-2d/src/procedural/`.

## Ejercicio 07

1. Lee `packages/renderer-2d/src/` (IRenderSurface2D).
2. Compara `CanvasShapeDrawers` vs `SkiaShapeDrawers`.
3. Añade una forma nueva registrada en un juego y dibújala.

## Siguiente

→ `08-input-y-controles.md`
