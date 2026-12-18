import { ShapeDrawer, EffectDrawer, RenderContext, World } from "@tiny-aster/core";
import type { SkCanvas, SkPaint, SkPath, SkShader } from "@shopify/react-native-skia";
import { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";
import { computeFlappyThrusterFlame } from "../../shared/rendering/ProceduralShapeUtils";
import {
  calculateScreenVignetteGeometry,
  calculateStarTrailLength
} from "../../shared/rendering/geometry";
import { createFlappyStarfieldCache } from "./FlappyStarfieldCache";
import { BoundedLruCache, FLAPPY_VISUAL_CACHE_MAX_ENTRIES } from "./FlappyLruCache";
import {
  calculateWarpFactor,
  calculateMegastructureData,
  calculateGroundHazardFlicker,
  calculateScenarioTransitionOverlay,
  MegastructureData
} from "./FlappyBirdBackgroundData";
import {
  FLAPPY_PARTICLE_POOL,
  spawnVisualParticle,
  updateVisualParticles,
  resolveFlappyParticleData,
} from "./FlappyBirdParticles";
import {
  resolveFlappyBirdDrawContext,
  resolveFlappyPipeDrawContext,
  maybeSpawnBackgroundDebris,
  resolveGlideEnergyState,
  resolveSectorEventInfo,
  resolveBackgroundWarpState,
  resolveFlappyBackgroundSetup,
  maybeSpawnLaserGateSparks,
  computeWarpLines,
  computeFlappyNebulaPos,
  resolveFlappyVfxColors
} from "./FlappyBirdRenderUtils";

import { Skia, getPaint } from "../../shared/rendering/SkiaContext";
import { colors } from "../../../theme/colors";
import { hexToRgba } from "../../shared/rendering/CosmicPalette";
import {
  drawSpriteSkia,
  getSkiaImage,
  getSkiaSpriteLoadState,
  preloadSpriteSheetSkia,
  reportSpriteDrawFailure
} from "../../shared/sprites";
import {
  createFlappyStaticAnimator,
  type FlappySpriteId,
  resolvePipeSpriteSheetId
} from "./FlappyBirdSpriteAssets";

function resolveSkiaCanvas(canvas: RenderContext): SkCanvas {
  return canvas as unknown as SkCanvas;
}

function drawSkiaStretchedSprite(
  skCanvas: SkCanvas,
  paint: SkPaint,
  sheetId: FlappySpriteId,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  opacity = 1,
  flipY = false
): boolean {
  const image = getSkiaImage(sheetId);
  if (!image) {
    const loadState = getSkiaSpriteLoadState(sheetId);
    if (loadState === "failed") {
      if (reportSpriteDrawFailure(sheetId, "skia")) {
        paint.reset();
        paint.setColor(Skia.Color("#FF00FF"));
        skCanvas.drawRect(Skia.XYWHRect(dstX, dstY, dstW, dstH), paint);
        return false;
      }
    } else if (loadState === "not-loaded") {
      void preloadSpriteSheetSkia(sheetId);
    }
    return false;
  }

  const src = { x: 0, y: 0, width: image.width(), height: image.height() };
  paint.reset();
  paint.setAlphaf(opacity);

  if (flipY) {
    skCanvas.save();
    skCanvas.translate(0, dstY + dstH / 2);
    skCanvas.scale(1, -1);
    skCanvas.drawImageRect(
      image,
      src,
      { x: dstX, y: -dstH / 2, width: dstW, height: dstH },
      paint
    );
    skCanvas.restore();
  } else {
    skCanvas.drawImageRect(
      image,
      src,
      { x: dstX, y: dstY, width: dstW, height: dstH },
      paint
    );
  }
  return true;
}

export { FLAPPY_PARTICLE_POOL as FLAPPY_SKIA_PARTICLE_POOL, spawnVisualParticle };

function resolvePipeGradientColors(variant: string) {
  if (variant === "rusted") {
    return [
      Skia.Color(colors.surface),
      Skia.Color(colors.borderDark),
      Skia.Color(colors.orange),
      Skia.Color(colors.borderDark),
      Skia.Color(colors.surface)
    ];
  }
  return [
    Skia.Color(colors.surface),
    Skia.Color(colors.borderDark),
    Skia.Color(colors.slate),
    Skia.Color(colors.borderDark),
    Skia.Color(colors.backgroundDark)
  ];
}

// Zero-allocation shader cache for React Native Skia bridge
const skiaShaderCache = new BoundedLruCache<SkShader>(FLAPPY_VISUAL_CACHE_MAX_ENTRIES);
const getStaticStars = createFlappyStarfieldCache();

export function getCachedSkiaShader(key: string, factory: () => SkShader | null): SkShader | null {
  let shader = skiaShaderCache.get(key);
  if (!shader) {
    const created = factory();
    if (created) {
      shader = created;
      skiaShaderCache.set(key, shader);
    }
  }
  return shader || null;
}

/** Clears the Skia shader cache (test isolation / teardown). */
export function resetFlappySkiaShaderCache(): void {
  skiaShaderCache.clear();
}

let diamondSparkPath: SkPath | null = null;
function getDiamondSparkPath(): SkPath | null {
  if (!diamondSparkPath && Skia) {
    const p = Skia.Path.Make();
    if (p) {
      p.moveTo(2.5, 0);
      p.lineTo(0, -0.6);
      p.lineTo(-2.5, 0);
      p.lineTo(0, 0.6);
      p.close();
      diamondSparkPath = p;
    }
  }
  return diamondSparkPath;
}

let shardPolyPath: SkPath | null = null;
function getShardPolyPath(): SkPath | null {
  if (!shardPolyPath && Skia) {
    const p = Skia.Path.Make();
    if (p) {
      p.moveTo(1.2, -0.8);
      p.lineTo(0.4, 1.1);
      p.lineTo(-1.1, 0.3);
      p.lineTo(-0.6, -1.0);
      p.close();
      shardPolyPath = p;
    }
  }
  return shardPolyPath;
}

export function drawSkiaGlideEnergyBar(
  skCanvas: SkCanvas,
  paint: SkPaint,
  world: World<FlappyBirdComponentRegistry>,
  width: number,
  height: number
): void {
  const glideState = resolveGlideEnergyState(world, width, height);
  if (!glideState) return;

  const { isOverheated, ratio, barW, barH, bx, by, fillColor } = glideState;
  paint.reset();
  paint.setStyle(Skia.PaintStyle.Fill);
  paint.setColor(Skia.Color(hexToRgba(colors.surface, 0.75)));
  skCanvas.drawRect(Skia.XYWHRect(bx, by, barW, barH), paint);

  paint.setColor(Skia.Color(fillColor));
  skCanvas.drawRect(Skia.XYWHRect(bx, by, barW * ratio, barH), paint);

  paint.setStyle(Skia.PaintStyle.Stroke);
  paint.setColor(Skia.Color(isOverheated ? colors.red : colors.slate));
  paint.setStrokeWidth(1.0);
  skCanvas.drawRect(Skia.XYWHRect(bx, by, barW, barH), paint);
}

export function drawSkiaVisualParticles(canvas: SkCanvas, paint: SkPaint): void {
  const particles = FLAPPY_PARTICLE_POOL.getActiveParticles();
  for (let i = 0; i < particles.length; i++) {
    const data = resolveFlappyParticleData(particles[i]);
    if (!data) continue;

    const { type, x, y, size, color, skColor, angle, ratio } = data;

    canvas.save();
    canvas.translate(x, y);
    if (angle !== undefined && angle !== 0) {
      canvas.rotate((angle * 180) / Math.PI, 0, 0);
    }

    paint.reset();
    paint.setAntiAlias(true);
    paint.setAlphaf(ratio);

    if (type === "spark") {
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(skColor || Skia.Color(color));
      const sparkPath = getDiamondSparkPath();
      if (sparkPath) {
        canvas.save();
        canvas.scale(size, size);
        canvas.drawPath(sparkPath, paint);
        canvas.restore();
      }
    } else if (type === "shard") {
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(Skia.Color(colors.slate));
      const shardPath = getShardPolyPath();
      if (shardPath) {
        canvas.save();
        canvas.scale(size, size);
        canvas.drawPath(shardPath, paint);

        paint.setStyle(Skia.PaintStyle.Stroke);
        paint.setColor(Skia.Color(colors.red));
        paint.setStrokeWidth(0.6);
        canvas.drawPath(shardPath, paint);
        canvas.restore();
      }
    } else if (type === "star") {
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(skColor || Skia.Color(color));
      canvas.drawRect(Skia.XYWHRect(-size / 2, -size / 2, size, size), paint);
    }

    canvas.restore();
  }
}

let cachedArrowheadPath: SkPath | null = null;
function getArrowheadPath(size: number): SkPath | null {
  if (!cachedArrowheadPath && Skia) {
    const p = Skia.Path.Make();
    if (p) {
      p.moveTo(size * 1.2, 0);
      p.lineTo(-size * 0.7, -size * 0.85);
      p.lineTo(-size * 0.4, -size * 0.35);
      p.lineTo(-size * 0.55, 0);
      p.lineTo(-size * 0.4, size * 0.35);
      p.lineTo(-size * 0.7, size * 0.85);
      p.close();
      cachedArrowheadPath = p;
    }
  }
  return cachedArrowheadPath;
}

export const drawSkiaFlappyBird: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry> = {
  draw(canvas, world, entity) {
    if (!Skia) return;
    const skCanvas = resolveSkiaCanvas(canvas);
    const drawCtx = resolveFlappyBirdDrawContext(world, entity, FLAPPY_PARTICLE_POOL);
    if (!drawCtx) return;

    const {
      render,
      size,
      vy,
      isAlive,
      globalOpacity,
      angleDeg,
      scaleX,
      scaleY,
      speed,
    } = drawCtx;

    const paint = getPaint();

    skCanvas.save();

    skCanvas.rotate(angleDeg, 0, 0);
    skCanvas.scale(scaleX, scaleY);

    if (isAlive) {
      const warpFactor = calculateWarpFactor(world);
      const trailConfig = world.getResource<{ enabled?: boolean; color?: string; width?: number; lengthMultiplier?: number }>("CosmeticTrailConfig");
      const trailColor = trailConfig?.color || hexToRgba(colors.cyan, 0.35);
      const trailWidth = (trailConfig?.width || 2.0) * warpFactor;
      const lengthMult = (trailConfig?.lengthMultiplier || 1.0) * warpFactor;

      paint.reset();
      paint.setStyle(Skia.PaintStyle.Stroke);
      paint.setColor(Skia.Color(trailColor));
      paint.setStrokeWidth(trailWidth);
      skCanvas.drawLine(-size * 0.55, 0, -size * (1.8 * lengthMult) - Math.min(speed * 0.1 * lengthMult, 25), 0, paint);
    }

    if (isAlive) {
      const { flameLength, flameWidth } = computeFlappyThrusterFlame(size, vy, world.presentationTick);

      const flameShader = getCachedSkiaShader(`flame_${size}`, () =>
        Skia.Shader.MakeLinearGradient(
          Skia.Point(-size * 0.55, 0),
          Skia.Point(-size * 2.2, 0),
          [Skia.Color(colors.white), Skia.Color(colors.amber), Skia.Color(colors.red)],
          [0, 0.35, 1.0],
          Skia.TileMode.Clamp
        )
      );
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      if (flameShader) paint.setShader(flameShader);
      paint.setAlphaf(globalOpacity);

      const flamePath = Skia.Path.Make();
      flamePath.moveTo(-size * 0.55, -flameWidth * 0.5);
      flamePath.lineTo(-size * 0.55 - flameLength, 0);
      flamePath.lineTo(-size * 0.55, flameWidth * 0.5);
      flamePath.close();
      skCanvas.drawPath(flamePath, paint);
    }

    const drewBirdSprite = drawSpriteSkia(
      skCanvas,
      createFlappyStaticAnimator("flappybird_bird", (size * 2) / 32),
      0,
      0,
      paint,
      { anchor: "center", opacity: globalOpacity }
    );

    if (!drewBirdSprite) {
      const hullShader = getCachedSkiaShader(`hull_${size}_${isAlive}`, () => {
        let hullColors = [Skia.Color(colors.slate), Skia.Color(colors.borderLight), Skia.Color(colors.neutral)];
        if (!isAlive) {
          hullColors = [Skia.Color(colors.borderDark), Skia.Color(colors.slate), Skia.Color(colors.surface)];
        }
        return Skia.Shader.MakeLinearGradient(
          Skia.Point(-size * 0.7, 0),
          Skia.Point(size * 1.2, 0),
          hullColors,
          [0, 0.5, 1.0],
          Skia.TileMode.Clamp
        );
      });

      paint.reset();
      paint.setAntiAlias(true);
      paint.setStyle(Skia.PaintStyle.Fill);
      if (hullShader) paint.setShader(hullShader);
      paint.setAlphaf(globalOpacity);

      const arrowheadPath = getArrowheadPath(size);
      if (arrowheadPath) {
        skCanvas.drawPath(arrowheadPath, paint);

        paint.reset();
        paint.setStyle(Skia.PaintStyle.Stroke);
        paint.setColor(Skia.Color(colors.surface));
        paint.setStrokeWidth(1.2);
        paint.setAlphaf(globalOpacity);
        skCanvas.drawPath(arrowheadPath, paint);
      }

      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(Skia.Color(colors.cyan));
      paint.setAlphaf(globalOpacity);
      skCanvas.drawOval(Skia.XYWHRect(-size * 0.2, -size * 0.23, size * 0.7, size * 0.36), paint);

      paint.setStyle(Skia.PaintStyle.Stroke);
      paint.setColor(Skia.Color(hexToRgba(colors.surface, 0.7)));
      paint.setStrokeWidth(0.8);
      skCanvas.drawOval(Skia.XYWHRect(-size * 0.2, -size * 0.23, size * 0.36, size * 0.36), paint);

      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(Skia.Color(colors.white));
      skCanvas.drawCircle(size * 0.25, -size * 0.09, size * 0.06, paint);
    }

    if (render.dangerPulseIntensity && render.dangerPulseIntensity > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(world.presentationTick * 0.4);
      const alpha = render.dangerPulseIntensity * pulse;
      const dangerPath = getArrowheadPath(size + 2);
      if (dangerPath) {
        paint.reset();
        paint.setStyle(Skia.PaintStyle.Stroke);
        paint.setColor(Skia.Color(colors.red));
        paint.setStrokeWidth(2.2);
        paint.setAlphaf(alpha);
        skCanvas.drawPath(dangerPath, paint);
      }
    }

    skCanvas.restore();
  }
};

export const drawSkiaFlappyPipe: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry> = {
  draw(canvas, world, entity) {
    if (!Skia) return;
    const skCanvas = resolveSkiaCanvas(canvas);
    const pipeCtx = resolveFlappyPipeDrawContext(world, entity);
    if (!pipeCtx) return;

    const { pos, pipe, width, halfWidth, variant, capHeight, capWidth, capHalfWidth, beaconPulse, isTopPipe, pipeY, pipeHeight, capYOffset, beaconY } = pipeCtx;

    const paint = getPaint();

    const drewPipeSprite = drawSkiaStretchedSprite(
      skCanvas,
      paint,
      resolvePipeSpriteSheetId(variant),
      -halfWidth,
      pipeY,
      width,
      pipeHeight,
      1,
      isTopPipe
    );

    if (!drewPipeSprite) {
      const pillarShader = getCachedSkiaShader(`pillar_${halfWidth}_${variant}`, () => {
        const colorsList = resolvePipeGradientColors(variant);
        return Skia.Shader.MakeLinearGradient(
          Skia.Point(-halfWidth, 0),
          Skia.Point(halfWidth, 0),
          colorsList,
          [0, 0.25, 0.5, 0.75, 1.0],
          Skia.TileMode.Clamp
        );
      });
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      if (pillarShader) paint.setShader(pillarShader);
      skCanvas.drawRect(Skia.XYWHRect(-halfWidth, pipeY, width, pipeHeight), paint);

      paint.reset();
      paint.setStyle(Skia.PaintStyle.Stroke);
      paint.setColor(Skia.Color(colors.surface));
      paint.setStrokeWidth(1.5);
      skCanvas.drawRect(Skia.XYWHRect(-halfWidth, pipeY, width, pipeHeight), paint);

      if (variant === "damaged") {
        paint.reset();
        paint.setStyle(Skia.PaintStyle.Stroke);
        paint.setColor(Skia.Color(colors.backgroundDark));
        paint.setStrokeWidth(1.2);
        const crackPath = Skia.Path.Make();
        crackPath.moveTo(-halfWidth + width * 0.2, pipeY + pipeHeight * 0.2);
        crackPath.lineTo(-halfWidth + width * 0.4, pipeY + pipeHeight * 0.28);
        crackPath.lineTo(-halfWidth + width * 0.3, pipeY + pipeHeight * 0.38);
        skCanvas.drawPath(crackPath, paint);
      } else if (variant === "rusted") {
        paint.reset();
        paint.setStyle(Skia.PaintStyle.Fill);
        paint.setColor(Skia.Color(hexToRgba(colors.orange, 0.3)));
        skCanvas.drawRect(Skia.XYWHRect(-halfWidth + 4, pipeY + pipeHeight * 0.1, width * 0.4, pipeHeight * 0.3), paint);
      }
    }

    const collarShader = getCachedSkiaShader(`collar_${capHalfWidth}_${variant}`, () => {
      const colorsList = resolvePipeGradientColors(variant);
      return Skia.Shader.MakeLinearGradient(
        Skia.Point(-capHalfWidth, 0),
        Skia.Point(capHalfWidth, 0),
        colorsList,
        [0, 0.3, 0.55, 0.8, 1.0],
        Skia.TileMode.Clamp
      );
    });
    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    if (collarShader) paint.setShader(collarShader);
    skCanvas.drawRect(Skia.XYWHRect(-capHalfWidth, capYOffset, capWidth, capHeight), paint);

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Stroke);
    paint.setColor(Skia.Color(pipe.isNarrowGap ? colors.gold : colors.surface));
    paint.setStrokeWidth(pipe.isNarrowGap ? 2.0 : 1.5);
    skCanvas.drawRect(Skia.XYWHRect(-capHalfWidth, capYOffset, capWidth, capHeight), paint);

    const beaconHaloShader = getCachedSkiaShader(`beacon_halo_${beaconPulse.toFixed(2)}`, () =>
      Skia.Shader.MakeTwoPointConicalGradient(
        Skia.Point(0, beaconY),
        4,
        Skia.Point(0, beaconY),
        45,
        [Skia.Color(hexToRgba(colors.red, 0.25)), Skia.Color(hexToRgba(colors.red, 0.08)), Skia.Color(hexToRgba(colors.red, 0))],
        [0, 0.5, 1.0],
        Skia.TileMode.Clamp
      )
    );

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    if (beaconHaloShader) paint.setShader(beaconHaloShader);
    skCanvas.drawCircle(0, beaconY, 45, paint);

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconPulse);
    skCanvas.drawCircle(-capHalfWidth + 8, beaconY, 3.5, paint);
    skCanvas.drawCircle(capHalfWidth - 8, beaconY, 3.5, paint);

    paint.setColor(Skia.Color(colors.white));
    paint.setAlphaf(beaconPulse);
    skCanvas.drawCircle(-capHalfWidth + 8, beaconY, 1.2, paint);
    skCanvas.drawCircle(capHalfWidth - 8, beaconY, 1.2, paint);

    if (pipe.movementType === "laser_gate" && isTopPipe) {
      const laserActive = pipe.laserActive ?? true;
      const laserPulse = 0.5 + 0.5 * Math.sin(world.presentationTick * 0.3);
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Stroke);
      if (laserActive) {
        paint.setColor(Skia.Color(colors.cyan));
        paint.setAlphaf(0.7 + 0.3 * laserPulse);
        paint.setStrokeWidth(3.0);
        skCanvas.drawLine(0, capYOffset + capHeight, 0, capYOffset + capHeight + pipe.gapSize, paint);

        maybeSpawnLaserGateSparks(world, capYOffset, capHeight, pipe.gapSize, pos.x, spawnVisualParticle);
      } else {
        paint.setColor(Skia.Color(colors.red));
        paint.setAlphaf(0.25);
        paint.setStrokeWidth(1.0);
        skCanvas.drawLine(0, capYOffset + capHeight, 0, capYOffset + capHeight + pipe.gapSize, paint);
      }
    }
  }
};

export const drawSkiaFlappyGround: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry> = {
  draw(canvas, world, entity) {
    if (!Skia) return;
    const skCanvas = resolveSkiaCanvas(canvas);
    const render = world.getComponent(entity, "Render");
    if (!render) return;

    const { size = 400 } = render;
    const width = size;
    const height = 40;

    const paint = getPaint();

    const drewGroundSprite = drawSkiaStretchedSprite(
      skCanvas,
      paint,
      "flappybird_ground",
      -width / 2,
      -height / 2,
      width,
      height
    );

    if (!drewGroundSprite) {
      const baseShader = getCachedSkiaShader(`base_${height}`, () =>
        Skia.Shader.MakeLinearGradient(
          Skia.Point(0, -height / 2),
          Skia.Point(0, height / 2),
          [Skia.Color(colors.surface), Skia.Color(colors.backgroundDark)],
          [0, 1.0],
          Skia.TileMode.Clamp
        )
      );
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      if (baseShader) paint.setShader(baseShader);
      skCanvas.drawRect(Skia.XYWHRect(-width / 2, -height / 2, width, height), paint);
    }

    const hazardFlicker = calculateGroundHazardFlicker(world.presentationTick);

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    paint.setColor(Skia.Color(colors.yellow));
    paint.setAlphaf(hazardFlicker);
    skCanvas.drawRect(Skia.XYWHRect(-width / 2, -height / 2, width, 8), paint);

    paint.setStyle(Skia.PaintStyle.Stroke);
    paint.setColor(Skia.Color(colors.surface));
    paint.setAlphaf(hazardFlicker);
    paint.setStrokeWidth(4);
    const stripeOffset = (world.presentationTick * 3) % 24;

    for (let sx = -width / 2 - 24; sx < width / 2 + 24; sx += 20) {
      skCanvas.drawLine(sx + stripeOffset, -height / 2, sx + stripeOffset - 10, -height / 2 + 8, paint);
    }

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Stroke);
    paint.setColor(Skia.Color(colors.slate));
    paint.setStrokeWidth(1.0);
    skCanvas.drawLine(-width / 2, -height / 2, width / 2, -height / 2, paint);
  }
};

function drawSkiaMegastructure(canvas: SkCanvas, paint: SkPaint, data: MegastructureData): void {
  if (!Skia) return;
  const { megaIndex, megaX, megaY, beaconAlpha, structureOpacity } = data;
  canvas.save();

  paint.reset();
  paint.setStyle(Skia.PaintStyle.Fill);
  paint.setColor(Skia.Color(hexToRgba(colors.surface, 0.65)));
  paint.setAlphaf(structureOpacity * 0.65);

  if (megaIndex === 0) {
    canvas.drawCircle(megaX, megaY, 36, paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 85, megaY - 4, 170, 8), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 4, megaY - 85, 8, 170), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 80, megaY - 25, 6, 50), paint);
    canvas.drawRect(Skia.XYWHRect(megaX + 74, megaY - 25, 6, 50), paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX, megaY - 85, 2.5, paint);
  } else if (megaIndex === 1) {
    const path = Skia.Path.Make();
    path.moveTo(megaX - 60, megaY - 30);
    path.lineTo(megaX + 70, megaY - 10);
    path.lineTo(megaX + 40, megaY + 35);
    path.lineTo(megaX - 50, megaY + 20);
    path.close();
    canvas.drawPath(path, paint);

    canvas.drawRect(Skia.XYWHRect(megaX - 90, megaY - 45, 12, 90), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 90, megaY - 3, 100, 6), paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX + 70, megaY - 10, 2.5, paint);
  } else if (megaIndex === 2) {
    paint.setStyle(Skia.PaintStyle.Stroke);
    paint.setStrokeWidth(14);
    const ringPath = Skia.Path.Make();
    ringPath.addArc(
      Skia.XYWHRect(megaX - 55, megaY - 55, 110, 110),
      -126,
      216
    );
    canvas.drawPath(ringPath, paint);

    paint.setStyle(Skia.PaintStyle.Fill);
    canvas.drawRect(Skia.XYWHRect(megaX - 10, megaY - 60, 20, 10), paint);
    canvas.drawRect(Skia.XYWHRect(megaX + 48, megaY - 10, 10, 20), paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX - 10, megaY - 60, 2.5, paint);
  } else if (megaIndex === 3) {
    canvas.drawRect(Skia.XYWHRect(megaX - 6, megaY - 90, 12, 180), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 25, megaY - 40, 50, 6), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 35, megaY + 10, 70, 8), paint);

    const dishPath = Skia.Path.Make();
    dishPath.addArc(
      Skia.XYWHRect(megaX - 22, megaY - 92, 44, 44),
      36,
      108
    );
    canvas.drawPath(dishPath, paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX, megaY - 90, 2.5, paint);
  } else if (megaIndex === 4) {
    canvas.drawRect(Skia.XYWHRect(megaX - 80, megaY - 10, 160, 8), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 70, megaY - 50, 30, 40), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 20, megaY - 50, 30, 40), paint);
    canvas.drawRect(Skia.XYWHRect(megaX + 30, megaY - 50, 30, 40), paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX + 75, megaY - 10, 2.5, paint);
  } else if (megaIndex === 5) {
    canvas.drawRect(Skia.XYWHRect(megaX - 50, megaY - 40, 100, 80), paint);
    canvas.drawRect(Skia.XYWHRect(megaX - 80, megaY - 15, 30, 30), paint);
    canvas.drawRect(Skia.XYWHRect(megaX + 50, megaY - 25, 40, 50), paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX - 80, megaY - 15, 2.5, paint);
  } else if (megaIndex === 6) {
    canvas.drawRect(Skia.XYWHRect(megaX - 45, megaY - 80, 10, 160), paint);
    canvas.drawRect(Skia.XYWHRect(megaX + 35, megaY - 80, 10, 160), paint);
    canvas.drawCircle(megaX, megaY, 20, paint);

    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX - 40, megaY - 80, 2.5, paint);
    canvas.drawCircle(megaX + 40, megaY - 80, 2.5, paint);
  } else {
    paint.setStyle(Skia.PaintStyle.Stroke);
    paint.setStrokeWidth(10);
    const ringPath1 = Skia.Path.Make();
    ringPath1.addArc(Skia.XYWHRect(megaX - 65, megaY - 65, 130, 130), 0, 216);
    canvas.drawPath(ringPath1, paint);

    paint.setStrokeWidth(6);
    const ringPath2 = Skia.Path.Make();
    ringPath2.addArc(Skia.XYWHRect(megaX - 40, megaY - 40, 80, 80), 90, 234);
    canvas.drawPath(ringPath2, paint);

    paint.setStyle(Skia.PaintStyle.Fill);
    paint.setColor(Skia.Color(colors.red));
    paint.setAlphaf(beaconAlpha * structureOpacity);
    canvas.drawCircle(megaX + 65, megaY, 2.5, paint);
  }

  canvas.restore();
}

export const scrollingSkiaScreenBackgroundEffect: EffectDrawer<RenderContext, FlappyBirdComponentRegistry> = {
  draw(canvas, world) {
    if (!Skia) return;
    const bgSetup = resolveFlappyBackgroundSetup(world);
    if (!bgSetup) return;

    const { gameState, screenWidth: width, screenHeight: height, scenarioTheme, nebulae } = bgSetup;
    const skCanvas = resolveSkiaCanvas(canvas);
    const paint = getPaint();

    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    paint.setColor(Skia.Color(colors.backgroundDark));
    skCanvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);

    drawSkiaStretchedSprite(skCanvas, paint, "flappybird_bg_nebula_set", 0, 0, width, height, 0.25);

    for (let n = 0; n < nebulae.length; n++) {
      const neb = nebulae[n];
      const { nx, ny } = computeFlappyNebulaPos(neb, world.presentationTick, width, height, n);
      const nebShader = getCachedSkiaShader(`neb_${n}_${Math.round(nx)}_${Math.round(ny)}_${width}_${height}_${scenarioTheme.megaIndex}`, () =>
        Skia.Shader.MakeTwoPointConicalGradient(
          Skia.Point(nx, ny),
          10,
          Skia.Point(nx, ny),
          neb.radius,
          [Skia.Color(neb.colorHex), Skia.Color(neb.colorHex), Skia.Color(colors.backgroundDark)],
          [0, 0.6, 1.0],
          Skia.TileMode.Clamp
        )
      );
      if (nebShader) {
        paint.reset();
        paint.setStyle(Skia.PaintStyle.Fill);
        paint.setShader(nebShader);
        paint.setAlphaf(0.35);
        skCanvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
      }
    }

    const warpState = resolveBackgroundWarpState(world, width, height);
    const { warpFactor, showWarpLines, intensity, cx, cy, lineCount, maxR } = warpState;
    const staticStars = getStaticStars(width, height);

    const tick = world.presentationTick;
    paint.reset();
    paint.setStyle(Skia.PaintStyle.Fill);
    for (let i = 0; i < staticStars.length; i++) {
      const star = staticStars[i];
      const speed = star.layer === 2 ? 0.08 : star.layer === 0 ? 0.2 : 0.8 * warpFactor;
      let sx = (star.x - tick * speed) % width;
      if (sx < 0) sx += width;
      paint.setAlphaf(star.alpha);
      if (star.layer === 2) {
        paint.setColor(Skia.Color(colors.slate));
        skCanvas.drawRect(Skia.XYWHRect(sx, star.y, star.size, star.size), paint);
      } else if (star.layer === 0) {
        paint.setColor(Skia.Color(colors.white));
        skCanvas.drawRect(Skia.XYWHRect(sx, star.y, star.size, star.size), paint);
      } else {
        paint.setColor(Skia.Color(colors.blueLight));
        const trailLength = calculateStarTrailLength(star.size, warpFactor);
        skCanvas.drawRect(Skia.XYWHRect(sx, star.y, trailLength, star.size), paint);
      }
    }

    if (showWarpLines) {
      skCanvas.save();
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Stroke);
      paint.setColor(Skia.Color(colors.cyan));
      paint.setAlphaf(0.15 * intensity);
      paint.setStrokeWidth(1.2);
      const lines = computeWarpLines(lineCount, tick, cx, cy, maxR, warpFactor);
      for (let l = 0; l < lines.length; l++) {
        const line = lines[l];
        skCanvas.drawLine(line.x1, line.y1, line.x2, line.y2, paint);
      }
      skCanvas.restore();
    }

    const megaData = calculateMegastructureData(tick, width, height, 1600, scenarioTheme.megaIndex);
    if (megaData.visible && bgSetup.showScenarioElements) {
      drawSkiaMegastructure(skCanvas, paint, megaData);
    }

    const transitionAlpha = calculateScenarioTransitionOverlay(gameState.scenarioTransitionTicks ?? 0);
    if (transitionAlpha > 0) {
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(Skia.Color(scenarioTheme.palette?.primaryGlow || colors.cyan));
      paint.setAlphaf(transitionAlpha * 0.25);
      skCanvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
    }

    const { scanlineColor, vignetteOuter } = resolveFlappyVfxColors(world);
    paint.reset();
    paint.setColor(Skia.Color(scanlineColor));
    for (let ly = 0; ly < height; ly += 3) {
      skCanvas.drawRect(Skia.XYWHRect(0, ly, width, 1), paint);
    }

    const vignette = calculateScreenVignetteGeometry(width, height);
    const vignShader = getCachedSkiaShader(`vign_${width}_${height}`, () =>
      Skia.Shader.MakeTwoPointConicalGradient(
        Skia.Point(vignette.centerX, vignette.centerY),
        vignette.innerRadius,
        Skia.Point(vignette.centerX, vignette.centerY),
        vignette.outerRadius,
        [Skia.Color("rgba" + "(" + 0 + ", " + 0 + ", " + 0 + ", " + 0 + ")"), Skia.Color(vignetteOuter)],
        [0, 1.0],
        Skia.TileMode.Clamp
      )
    );
    if (vignShader) {
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setShader(vignShader);
      skCanvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
    }
  },
};

export const scrollingSkiaViewportBackgroundEffect: EffectDrawer<RenderContext, FlappyBirdComponentRegistry> = {
  draw(canvas, world) {
    if (!Skia) return;
    const bgSetup = resolveFlappyBackgroundSetup(world);
    if (!bgSetup) return;

    const { gameState, viewportWidth: width, viewportHeight: height } = bgSetup;
    const skCanvas = resolveSkiaCanvas(canvas);
    const paint = getPaint();

    updateVisualParticles();
    maybeSpawnBackgroundDebris(world, width, height, spawnVisualParticle);
    drawSkiaVisualParticles(skCanvas, paint);
    drawSkiaGlideEnergyBar(skCanvas, paint, world, width, height);

    const sectorInfo = resolveSectorEventInfo(gameState.currentSectorEvent ?? "none");
    if (sectorInfo) {
      paint.reset();
      paint.setStyle(Skia.PaintStyle.Fill);
      paint.setColor(Skia.Color(hexToRgba(colors.cyan, 0.15)));
      skCanvas.drawRect(Skia.XYWHRect(0, 10, width, 22), paint);
    }
  },
};
