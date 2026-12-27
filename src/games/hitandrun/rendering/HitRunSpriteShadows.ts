/**
 * World-space ground shadows for Hit & Run entities rendered with `"sprite"`.
 * Registered via `registerWorldEffect` so shadows share the exact camera and
 * screen-shake transform and render beneath all actors on both Canvas and Skia.
 */
import type {
  CoreComponentRegistry,
  EffectDrawer,
  RenderContext,
  World
} from "@arcadekernel/core";
import type { SkCanvas } from "@shopify/react-native-skia";
import type { PresentationPainter } from "../../shared/presentation/PresentationContracts";
import { SAMURAI_ASSET_KEY } from "../presentation/ThemeAssetIds";
import { resolveActiveHitRunSkiaCanvas } from "./HitRunBackdropSkia";
import {
  buildHitRunEntitySnapshot,
  createPresentationFrame,
  getCanvasPainter,
  getSkiaPainter
} from "./HitRunCanvasVisuals";
import {
  getHitRunPresentationSession,
  hasActiveHitRunPresentationSession
} from "./theme/HitRunPresentationSession";

function renderSpriteShadows(
  world: World<CoreComponentRegistry>,
  painter: PresentationPainter
): void {
  const session = getHitRunPresentationSession(world);
  const renderShadow = session.theme.renderGroundShadow;
  if (!renderShadow) return;

  const entities = world.query("Sprite", "Transform", "Render");
  if (entities.length === 0) return;

  const frame = createPresentationFrame(world);
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    const render = world.getComponent(entity, "Render");
    if (!render?.visible || render.opacity === 0 || render.shape !== "sprite") continue;

    const sprite = world.getComponent(entity, "Sprite");
    const key = sprite?.textureId || sprite?.assetKey;
    const isSamurai = key === SAMURAI_ASSET_KEY;
    const snapshot = buildHitRunEntitySnapshot(
      world,
      entity,
      isSamurai ? "samurai" : "player",
      isSamurai ? 32 : 26
    );
    if (!snapshot) continue;

    painter.save();
    try {
      painter.translate(snapshot.transform.x, snapshot.transform.y);
      renderShadow(painter, snapshot, frame);
    } finally {
      painter.restore();
    }
  }
}

export const drawHitRunSpriteShadows: EffectDrawer<
  RenderContext,
  CoreComponentRegistry
> = {
  draw(ctx, world) {
    if (!hasActiveHitRunPresentationSession(world)) return;
    renderSpriteShadows(world, getCanvasPainter(ctx as CanvasRenderingContext2D));
  }
};

export function renderHitRunSpriteShadowsSkia(
  canvas: SkCanvas,
  world: World<CoreComponentRegistry>
): void {
  renderSpriteShadows(world, getSkiaPainter(canvas));
}

export const drawHitRunSpriteShadowsSkia: EffectDrawer<
  RenderContext,
  CoreComponentRegistry
> = {
  draw(context, world) {
    const canvas = resolveActiveHitRunSkiaCanvas(context, world);
    if (!canvas) return;
    renderHitRunSpriteShadowsSkia(canvas, world);
  }
};
