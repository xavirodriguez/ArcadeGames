import type { EffectDrawer, Renderer, ShapeDrawer } from '@arcadekernel/core';
import { Skia, getPaint, type SkCanvas, type SkPaint } from '../../../shared/rendering/SkiaContext';
import { unitFromSeed } from '../EntityFactory';
import type { AsteroidsComponentRegistry } from '../types/components';
import type { AsteroidsConfig } from '../types/config';
import { ASTEROIDS_BIOMES, ASTEROIDS_TOKENS } from '../presentation/AsteroidsVisualTokens';

function setupPaint(
  style: 'fill' | 'stroke',
  color: string,
  strokeWidth = 2,
  alpha = 1,
): SkPaint {
  const paint = getPaint();
  paint.reset();
  paint.setAntiAlias(true);
  paint.setStyle(style === 'fill' ? Skia.PaintStyle.Fill : Skia.PaintStyle.Stroke);
  paint.setColor(Skia.Color(color));
  if (style === 'stroke') {
    paint.setStrokeWidth(strokeWidth);
  }
  paint.setAlphaf(Math.max(0, Math.min(1, alpha)));
  return paint;
}

function buildPolygonPath(
  radius: number,
  seed: number,
  vertices = 10,
  minJitter = 0.76,
  spread = 0.36,
) {
  const path = Skia.Path.Make();
  for (let i = 0; i < vertices; i++) {
    const angle = (i / vertices) * Math.PI * 2;
    const jitter = minJitter + unitFromSeed(seed, i * 17 + 3) * spread;
    const px = Math.cos(angle) * radius * jitter;
    const py = Math.sin(angle) * radius * jitter;
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.close();
  return path;
}

function drawSkiaHpBar(
  canvas: SkCanvas,
  width: number,
  offsetY: number,
  hp: number,
  maxHp: number,
): void {
  if (hp >= maxHp || maxHp <= 0) return;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  const x = -width / 2;
  const bg = setupPaint('fill', ASTEROIDS_TOKENS.hpTrack);
  canvas.drawRect(Skia.XYWHRect(x, offsetY, width, 4), bg);
  const fillColor = ratio > 0.45 ? ASTEROIDS_TOKENS.hpGood : ASTEROIDS_TOKENS.hpLow;
  const fg = setupPaint('fill', fillColor);
  canvas.drawRect(Skia.XYWHRect(x, offsetY, width * ratio, 4), fg);
}

const skiaBackgroundDrawer: EffectDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world) {
    const config = world.getResource<AsteroidsConfig>('AsteroidsConfig');
    const width = config?.arena.width ?? 800;
    const height = config?.arena.height ?? 540;
    const states = world.query('AsteroidsGameState');
    const gs = states.length > 0 ? world.getComponent(states[0], 'AsteroidsGameState') : undefined;
    const biome = ASTEROIDS_BIOMES[gs?.biome ?? 'deep-indigo'];

    const bgPaint = setupPaint('fill', biome.bgTop);
    canvas.drawRect(Skia.XYWHRect(0, 0, width, height), bgPaint);

    const lowerBand = setupPaint('fill', biome.bgBottom, 1, 0.72);
    canvas.drawRect(Skia.XYWHRect(0, height * 0.45, width, height * 0.55), lowerBand);

    const nebA = setupPaint('fill', biome.nebulaA);
    canvas.drawCircle(width * 0.24, height * 0.28, Math.min(width, height) * 0.34, nebA);
    const nebB = setupPaint('fill', biome.nebulaB);
    canvas.drawCircle(width * 0.76, height * 0.68, Math.min(width, height) * 0.32, nebB);

    const planetPaint = setupPaint('fill', biome.planetBody, 1, 0.85);
    const planetRim = setupPaint('stroke', biome.planetRim, 1.5);
    const px = width * 0.8;
    const py = height * 0.24;
    const pr = Math.min(width, height) * 0.12;
    canvas.drawCircle(px, py, pr, planetPaint);
    canvas.drawCircle(px, py, pr, planetRim);

    const gridPaint = setupPaint('stroke', biome.gridLine, 1);
    const step = 64;
    for (let gx = step; gx < width; gx += step) {
      canvas.drawLine(gx, 0, gx, height, gridPaint);
    }
    for (let gy = step; gy < height; gy += step) {
      canvas.drawLine(0, gy, width, gy, gridPaint);
    }

    const starPaint = setupPaint('fill', biome.starTint);
    for (let i = 0; i < 42; i++) {
      const sx = unitFromSeed(i + 11, 1) * width;
      const sy = unitFromSeed(i + 11, 2) * height;
      const twinkle = 0.45 + 0.45 * Math.sin(world.tick * 0.04 + i);
      starPaint.setAlphaf(twinkle);
      canvas.drawCircle(sx, sy, i % 5 === 0 ? 1.6 : 1.0, starPaint);
    }
  },
};

const skiaForegroundDrawer: EffectDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world) {
    const config = world.getResource<AsteroidsConfig>('AsteroidsConfig');
    const width = config?.arena.width ?? 800;
    const height = config?.arena.height ?? 540;
    const states = world.query('AsteroidsGameState');
    const gs = states.length > 0 ? world.getComponent(states[0], 'AsteroidsGameState') : undefined;
    if (!gs) return;

    if (gs.solarPhase === 'warn') {
      const warnFill = setupPaint('fill', ASTEROIDS_TOKENS.solarWarnFill);
      canvas.drawRect(Skia.XYWHRect(0, 0, width, height), warnFill);
      const warnStroke = setupPaint('stroke', ASTEROIDS_TOKENS.solarWarnStroke, 3);
      canvas.drawRect(Skia.XYWHRect(2, 2, width - 4, height - 4), warnStroke);
    } else if (gs.solarPhase === 'flare') {
      const flareOuter = setupPaint('fill', ASTEROIDS_TOKENS.solarFlareOuter);
      canvas.drawRect(Skia.XYWHRect(gs.solarX - 95, 0, 190, height), flareOuter);
      const flareCore = setupPaint('fill', ASTEROIDS_TOKENS.solarFlareCore);
      canvas.drawRect(Skia.XYWHRect(gs.solarX - 36, 0, 72, height), flareCore);
    }
  },
};

const skiaFieldDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const field = world.getComponent(entity, 'AsteroidsField');
    if (!field) return;

    if (field.kind === 'gravity') {
      canvas.drawCircle(0, 0, field.radius, setupPaint('fill', ASTEROIDS_TOKENS.gravityGlow));
      canvas.drawCircle(0, 0, field.radius * 0.65, setupPaint('stroke', ASTEROIDS_TOKENS.gravityRing, 1.5));
      canvas.drawCircle(0, 0, Math.max(10, field.radius * 0.24), setupPaint('fill', ASTEROIDS_TOKENS.gravityCore));
      canvas.drawCircle(0, 0, Math.max(10, field.radius * 0.24), setupPaint('stroke', ASTEROIDS_TOKENS.gravityRim, 2));
      return;
    }

    if (field.kind === 'magnet') {
      const pos = field.polarity >= 0;
      canvas.drawCircle(
        0,
        0,
        field.radius,
        setupPaint('fill', pos ? ASTEROIDS_TOKENS.magnetPosFill : ASTEROIDS_TOKENS.magnetNegFill),
      );
      canvas.drawCircle(
        0,
        0,
        field.radius,
        setupPaint('stroke', pos ? ASTEROIDS_TOKENS.magnetPosStroke : ASTEROIDS_TOKENS.magnetNegStroke, 1.8),
      );
      canvas.drawCircle(
        0,
        0,
        12,
        setupPaint('fill', pos ? ASTEROIDS_TOKENS.magnetPosStroke : ASTEROIDS_TOKENS.magnetNegStroke),
      );
      return;
    }

    if (field.kind === 'time_zone') {
      const slow = field.dtScale < 1;
      canvas.drawCircle(
        0,
        0,
        field.radius,
        setupPaint('fill', slow ? ASTEROIDS_TOKENS.timeSlowFill : ASTEROIDS_TOKENS.timeFastFill),
      );
      canvas.drawCircle(
        0,
        0,
        field.radius,
        setupPaint('stroke', slow ? ASTEROIDS_TOKENS.timeSlowStroke : ASTEROIDS_TOKENS.timeFastStroke, 2),
      );
      return;
    }

    if (field.kind === 'current') {
      canvas.drawCircle(0, 0, field.radius, setupPaint('fill', ASTEROIDS_TOKENS.currentFill));
      const linePaint = setupPaint('stroke', ASTEROIDS_TOKENS.currentLine, 2);
      const len = field.radius * 0.6;
      canvas.drawLine(-field.dirX * len, -field.dirY * len, field.dirX * len, field.dirY * len, linePaint);
      return;
    }

    const nebulaFill = field.ignited
      ? ASTEROIDS_TOKENS.nebulaIgnited
      : field.nebulaKind === 'blind'
        ? ASTEROIDS_TOKENS.nebulaBlind
        : field.nebulaKind === 'volatile'
          ? ASTEROIDS_TOKENS.nebulaVolatile
          : ASTEROIDS_TOKENS.nebulaDrag;
    canvas.drawCircle(0, 0, field.radius, setupPaint('fill', nebulaFill));
    if (field.nebulaKind === 'volatile' && !field.ignited) {
      canvas.drawCircle(0, 0, field.radius, setupPaint('stroke', ASTEROIDS_TOKENS.nebulaVolatileStroke, 1.5));
    }
  },
};

const skiaPortalDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const portal = world.getComponent(entity, 'AsteroidsPortal');
    if (!portal) return;
    const palette =
      ASTEROIDS_TOKENS.portalColors[(portal.pairId - 1) % ASTEROIDS_TOKENS.portalColors.length] ??
      ASTEROIDS_TOKENS.portalColors[0];
    canvas.drawCircle(0, 0, portal.radius, setupPaint('fill', palette.inner));
    canvas.drawCircle(0, 0, portal.radius * 0.52, setupPaint('fill', ASTEROIDS_TOKENS.portalVoid));
    canvas.drawCircle(0, 0, portal.radius, setupPaint('stroke', palette.outer, 2.4));
  },
};

const skiaStructureDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const st = world.getComponent(entity, 'AsteroidsStructure');
    if (!st) return;

    if (st.kind === 'reflector' || st.kind === 'crystal_pillar') {
      const path = buildPolygonPath(st.radius, st.shapeSeed || 5, 6, 0.88, 0.14);
      const fill = st.kind === 'reflector' ? ASTEROIDS_TOKENS.reflectorFill : ASTEROIDS_TOKENS.crystalPillarFill;
      const stroke = st.kind === 'reflector' ? ASTEROIDS_TOKENS.reflectorStroke : ASTEROIDS_TOKENS.crystalPillarStroke;
      canvas.drawPath(path, setupPaint('fill', fill));
      canvas.drawPath(path, setupPaint('stroke', stroke, 2));
    } else if (st.kind === 'planet_chunk') {
      const path = buildPolygonPath(st.radius, st.shapeSeed || 9, 9, 0.8, 0.28);
      canvas.drawPath(path, setupPaint('fill', ASTEROIDS_TOKENS.planetChunkTop));
      canvas.drawPath(path, setupPaint('stroke', ASTEROIDS_TOKENS.planetChunkStroke, 2));
    } else {
      const half = st.radius * 0.88;
      const fill = st.kind === 'wreck' ? ASTEROIDS_TOKENS.wreckFill : ASTEROIDS_TOKENS.wallFill;
      const stroke = st.kind === 'wreck' ? ASTEROIDS_TOKENS.wreckStroke : ASTEROIDS_TOKENS.wallStroke;
      canvas.drawRect(Skia.XYWHRect(-half, -half, half * 2, half * 2), setupPaint('fill', fill));
      canvas.drawRect(Skia.XYWHRect(-half, -half, half * 2, half * 2), setupPaint('stroke', stroke, 2));
    }

    if (st.destructible) {
      drawSkiaHpBar(canvas, st.radius * 1.4, -st.radius - 9, st.hp, st.maxHp);
    }
  },
};

const skiaInteractableDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const item = world.getComponent(entity, 'AsteroidsInteractable');
    if (!item) return;

    if (item.kind === 'mine') {
      canvas.drawCircle(0, 0, item.radius, setupPaint('fill', ASTEROIDS_TOKENS.mineBody));
      canvas.drawCircle(0, 0, item.radius, setupPaint('stroke', ASTEROIDS_TOKENS.mineStroke, 1.8));
      canvas.drawCircle(
        0,
        0,
        item.radius * 0.42,
        setupPaint('fill', item.armed ? ASTEROIDS_TOKENS.mineArmed : ASTEROIDS_TOKENS.mineIdle),
      );
    } else if (item.kind === 'turret') {
      canvas.drawCircle(0, 0, item.radius, setupPaint('fill', ASTEROIDS_TOKENS.turretBase));
      canvas.drawCircle(0, 0, item.radius, setupPaint('stroke', ASTEROIDS_TOKENS.turretStroke, 2));
      const barrelPaint = setupPaint('stroke', ASTEROIDS_TOKENS.turretAccent, 3);
      canvas.drawLine(0, 0, Math.cos(item.aimAngle) * item.radius * 1.2, Math.sin(item.aimAngle) * item.radius * 1.2, barrelPaint);
    } else if (item.kind === 'reactor') {
      canvas.drawCircle(0, 0, item.radius, setupPaint('fill', ASTEROIDS_TOKENS.reactorBody));
      canvas.drawCircle(0, 0, item.radius, setupPaint('stroke', ASTEROIDS_TOKENS.reactorGlow, 2));
      canvas.drawCircle(0, 0, item.radius * 0.5, setupPaint('fill', ASTEROIDS_TOKENS.reactorCore));
    } else if (item.kind === 'generator') {
      canvas.drawCircle(0, 0, item.radius, setupPaint('fill', ASTEROIDS_TOKENS.generatorBody));
      canvas.drawCircle(0, 0, item.radius, setupPaint('stroke', ASTEROIDS_TOKENS.generatorStroke, 2));
      canvas.drawCircle(0, 0, item.radius * 0.45, setupPaint('fill', ASTEROIDS_TOKENS.generatorCore));
    } else {
      canvas.drawCircle(0, 0, item.radius, setupPaint('fill', ASTEROIDS_TOKENS.coreBody));
      canvas.drawCircle(0, 0, item.radius, setupPaint('stroke', ASTEROIDS_TOKENS.coreStroke, 2.4));
      if (item.shielded) {
        canvas.drawCircle(0, 0, item.radius + 7, setupPaint('fill', ASTEROIDS_TOKENS.coreShield));
        canvas.drawCircle(0, 0, item.radius + 7, setupPaint('stroke', ASTEROIDS_TOKENS.coreShieldStroke, 2));
      }
    }

    drawSkiaHpBar(canvas, item.radius * 1.6, -item.radius - 9, item.hp, item.maxHp);
  },
};

const skiaEnemyDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const enemy = world.getComponent(entity, 'AsteroidsEnemy');
    if (!enemy) return;

    const alpha = enemy.kind === 'cloaked' ? Math.max(0.14, enemy.cloakAlpha) : 1;
    let fill: string = ASTEROIDS_TOKENS.interceptorFill;
    let stroke: string = ASTEROIDS_TOKENS.interceptorStroke;

    switch (enemy.kind) {
      case 'kamikaze':
        fill = ASTEROIDS_TOKENS.kamikazeFill;
        stroke = ASTEROIDS_TOKENS.kamikazeStroke;
        break;
      case 'sniper':
        fill = ASTEROIDS_TOKENS.sniperFill;
        stroke = ASTEROIDS_TOKENS.sniperStroke;
        break;
      case 'divisor':
        fill = ASTEROIDS_TOKENS.divisorFill;
        stroke = ASTEROIDS_TOKENS.divisorStroke;
        break;
      case 'cloaked':
        fill = ASTEROIDS_TOKENS.cloakedFill;
        stroke = ASTEROIDS_TOKENS.cloakedStroke;
        break;
      case 'mirror':
        fill = ASTEROIDS_TOKENS.mirrorFill;
        stroke = ASTEROIDS_TOKENS.mirrorStroke;
        break;
      case 'leviathan_body':
        fill = ASTEROIDS_TOKENS.leviathanBody;
        stroke = ASTEROIDS_TOKENS.leviathanStroke;
        break;
      case 'leviathan_part':
        fill = ASTEROIDS_TOKENS.leviathanPartFill;
        stroke = ASTEROIDS_TOKENS.leviathanPartStroke;
        break;
      default:
        break;
    }

    if (enemy.kind === 'sniper' && enemy.telegraph > 0) {
      const laserPaint = setupPaint('stroke', ASTEROIDS_TOKENS.sniperLaser, 1.5);
      canvas.drawLine(0, 0, Math.cos(enemy.aimAngle) * 260, Math.sin(enemy.aimAngle) * 260, laserPaint);
    }

    if (enemy.kind === 'leviathan_body' || enemy.kind === 'divisor') {
      canvas.drawCircle(0, 0, enemy.radius, setupPaint('fill', fill, 1, alpha));
      canvas.drawCircle(0, 0, enemy.radius, setupPaint('stroke', stroke, 2.5, alpha));
      if (enemy.kind === 'leviathan_body') {
        canvas.drawCircle(0, 0, enemy.radius * 0.55, setupPaint('fill', ASTEROIDS_TOKENS.leviathanArmor, 1, alpha));
      }
    } else {
      const r = enemy.radius;
      const path = Skia.Path.Make();
      path.moveTo(r, 0);
      path.lineTo(-r * 0.75, -r * 0.7);
      path.lineTo(-r * 0.4, 0);
      path.lineTo(-r * 0.75, r * 0.7);
      path.close();
      canvas.drawPath(path, setupPaint('fill', fill, 1, alpha));
      canvas.drawPath(path, setupPaint('stroke', stroke, 2, alpha));
    }

    if (enemy.kind !== 'leviathan_body') {
      drawSkiaHpBar(canvas, enemy.radius * 1.5, -enemy.radius - 9, enemy.hp, enemy.maxHp);
    }
  },
};

const skiaShipDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const player = world.getComponent(entity, 'AsteroidsPlayer');
    if (!player) return;

    const blink =
      player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 14) % 2 === 0
        ? 0.42
        : 1;

    if (player.thrusting) {
      const flame = Skia.Path.Make();
      flame.moveTo(-11, -5);
      flame.lineTo(-22, 0);
      flame.lineTo(-11, 5);
      flame.close();
      canvas.drawPath(flame, setupPaint('fill', ASTEROIDS_TOKENS.thrustOuter, 1, blink));
    }

    const hull = Skia.Path.Make();
    hull.moveTo(16, 0);
    hull.lineTo(-12, -10);
    hull.lineTo(-7, 0);
    hull.lineTo(-12, 10);
    hull.close();
    canvas.drawPath(hull, setupPaint('fill', ASTEROIDS_TOKENS.shipHull, 1, blink));
    canvas.drawPath(hull, setupPaint('stroke', ASTEROIDS_TOKENS.shipTrim, 2, blink));
    canvas.drawCircle(2, 0, 3.5, setupPaint('fill', ASTEROIDS_TOKENS.shipCockpit, 1, blink));

    if (player.shieldActive) {
      canvas.drawCircle(0, 0, 21, setupPaint('fill', ASTEROIDS_TOKENS.shieldFill));
      canvas.drawCircle(0, 0, 21, setupPaint('stroke', ASTEROIDS_TOKENS.shieldStroke, 2));
    }
  },
};

const skiaAsteroidDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const ast = world.getComponent(entity, 'AsteroidsAsteroid');
    if (!ast) return;
    const path = buildPolygonPath(ast.radius, ast.shapeSeed, 10);
    const fill =
      ast.variant === 'crystal'
        ? ASTEROIDS_TOKENS.crystalFillTop
        : ast.variant === 'iron'
          ? ASTEROIDS_TOKENS.ironFillTop
          : ASTEROIDS_TOKENS.rockFillTop;
    const stroke =
      ast.variant === 'crystal'
        ? ASTEROIDS_TOKENS.crystalStroke
        : ast.variant === 'iron'
          ? ASTEROIDS_TOKENS.ironStroke
          : ASTEROIDS_TOKENS.rockStroke;
    canvas.drawPath(path, setupPaint('fill', fill));
    canvas.drawPath(path, setupPaint('stroke', stroke, 2));
  },
};

function makeSkiaBulletDrawer(
  coreColor: string,
  glowColor: string,
  radius: number,
): ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> {
  return {
    draw(canvas) {
      canvas.drawCircle(0, 0, radius, setupPaint('fill', glowColor, 1, 0.45));
      canvas.drawCircle(0, 0, Math.max(1.8, radius * 0.48), setupPaint('fill', coreColor));
    },
  };
}

const skiaSaucerDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const saucer = world.getComponent(entity, 'AsteroidsSaucer');
    if (!saucer) return;
    const body = Skia.Path.Make();
    body.addOval(Skia.XYWHRect(-16, -7, 32, 14));
    canvas.drawPath(body, setupPaint('fill', ASTEROIDS_TOKENS.saucerBody));
    canvas.drawPath(body, setupPaint('stroke', ASTEROIDS_TOKENS.saucerRim, 2));
    canvas.drawCircle(0, -4, 6, setupPaint('fill', ASTEROIDS_TOKENS.saucerDome));
    canvas.drawCircle(0, 0, 2.5, setupPaint('fill', ASTEROIDS_TOKENS.saucerCore));
  },
};

const skiaShardDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const shard = world.getComponent(entity, 'AsteroidsShard');
    if (!shard) return;
    const diamond = Skia.Path.Make();
    diamond.moveTo(0, -9);
    diamond.lineTo(7, 0);
    diamond.lineTo(0, 9);
    diamond.lineTo(-7, 0);
    diamond.close();
    canvas.drawPath(diamond, setupPaint('fill', ASTEROIDS_TOKENS.shardFill));
    canvas.drawCircle(0, 0, 3, setupPaint('fill', ASTEROIDS_TOKENS.shardCore));
  },
};

const skiaVfxDrawer: ShapeDrawer<SkCanvas, AsteroidsComponentRegistry> = {
  draw(canvas, world, entity) {
    const vfx = world.getComponent(entity, 'AsteroidsVfx');
    const ttl = world.getComponent(entity, 'TTL');
    if (!vfx || !ttl) return;
    const progress = 1 - Math.max(0, Math.min(1, ttl.remaining / vfx.maxDuration));
    const alpha = Math.max(0, 1 - progress);
    const radius = vfx.startRadius + (vfx.endRadius - vfx.startRadius) * progress;
    const color = ASTEROIDS_TOKENS.vfx[vfx.hueKey];

    if (vfx.kind === 'ring' || vfx.kind === 'warp') {
      canvas.drawCircle(0, 0, Math.max(1, radius), setupPaint('stroke', color, 2.2, alpha));
    } else {
      canvas.drawCircle(0, 0, Math.max(1, radius), setupPaint('fill', color, 1, alpha));
    }
  },
};

/**
 * Native React Native Skia drawers for the 20-scenario Asteroids campaign (Track B).
 * Shares 100% of biome palettes and entity color tokens with `AsteroidsCanvasVisuals`.
 */
export function registerAsteroidsCampaignSkiaVisuals(
  renderer: Renderer<AsteroidsComponentRegistry, SkCanvas>,
): void {
  renderer.registerBackgroundEffect('asteroids_bg', skiaBackgroundDrawer);
  renderer.registerForegroundEffect?.('asteroids_fg', skiaForegroundDrawer);
  renderer.registerShape('asteroids_field', skiaFieldDrawer);
  renderer.registerShape('asteroids_portal', skiaPortalDrawer);
  renderer.registerShape('asteroids_structure', skiaStructureDrawer);
  renderer.registerShape('asteroids_interactable', skiaInteractableDrawer);
  renderer.registerShape('asteroids_enemy', skiaEnemyDrawer);
  renderer.registerShape('asteroids_ship', skiaShipDrawer);
  renderer.registerShape('asteroids_rock', skiaAsteroidDrawer);
  renderer.registerShape(
    'asteroids_bullet',
    makeSkiaBulletDrawer(ASTEROIDS_TOKENS.bulletPlayerCore, ASTEROIDS_TOKENS.bulletPlayerGlow, 6.5),
  );
  renderer.registerShape(
    'asteroids_enemy_bullet',
    makeSkiaBulletDrawer(ASTEROIDS_TOKENS.bulletSaucerCore, ASTEROIDS_TOKENS.bulletSaucerGlow, 5.5),
  );
  renderer.registerShape('asteroids_saucer', skiaSaucerDrawer);
  renderer.registerShape('asteroids_shard', skiaShardDrawer);
  renderer.registerShape('asteroids_vfx', skiaVfxDrawer);
}
