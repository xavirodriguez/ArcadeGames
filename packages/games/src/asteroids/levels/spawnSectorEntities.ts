import { World, getWorldSize } from "@arcadekernel/core";
import { createAsteroid } from "../EntityFactory";
import type {
  AsteroidsBlueprintMap,
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry,
} from "../types/AsteroidRegistry";
import {
  pickSectorAsteroidVariant,
  type SectorSpec,
} from "../types/SectorTypes";

/**
 * Populates a sector's deterministic asteroids (with AsteroidVariant),
 * mines, optional boss, and SectorState singleton.
 * Only called when `sectorId` is configured on `AsteroidsGame`.
 */
export function initializeSectorEntities(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>,
  spec: SectorSpec
): void {
  const worldSize = getWorldSize(world);
  const rng = world.gameplayRandom;
  const cx = worldSize.width * 0.5;
  const cy = worldSize.height * 0.5;

  const ufoIntervalTicks = Math.max(60, Math.round(spec.ufoInterval * 60));
  const sectorEntity = world.createEntity();
  world.addComponent(sectorEntity, {
    type: "SectorState",
    sectorId: spec.id,
    ufoTimerTicks: ufoIntervalTicks,
    ufoIntervalTicks,
    ufoChance: spec.ufoChance,
    ufosSpawned: 0,
    bossDefeated: !spec.bossName,
    completed: false,
    unlockLabel: spec.unlockLabel,
    unlockHint: spec.unlockHint,
  });

  for (let i = 0; i < spec.asteroidCount; i++) {
    const variant = pickSectorAsteroidVariant(spec.variantWeights, rng.nextFloat());
    const edge = rng.nextInt(0, 4);
    let ax: number;
    let ay: number;
    if (edge === 0) {
      ax = 60 + rng.nextFloat() * Math.max(40, worldSize.width - 120);
      ay = 52 + rng.nextFloat() * 58;
    } else if (edge === 1) {
      ax = worldSize.width - 52 - rng.nextFloat() * 68;
      ay = 70 + rng.nextFloat() * Math.max(40, worldSize.height - 140);
    } else if (edge === 2) {
      ax = 60 + rng.nextFloat() * Math.max(40, worldSize.width - 120);
      ay = worldSize.height - 62 - rng.nextFloat() * 52;
    } else {
      ax = 52 + rng.nextFloat() * 68;
      ay = 70 + rng.nextFloat() * Math.max(40, worldSize.height - 140);
    }
    if (Math.hypot(ax - cx, ay - cy) < 165) {
      ax = ax < cx ? Math.max(46, ax - 90) : Math.min(worldSize.width - 46, ax + 90);
    }

    const angle = rng.nextFloat() * Math.PI * 2;
    const variantSpeed = variant === "swarm" ? 1.42 : variant === "metal" ? 0.82 : 1.0;
    const speed = 95 * spec.asteroidSpeedMult * variantSpeed * 0.72 * (0.76 + rng.nextFloat() * 0.5);

    const ast = createAsteroid({
      world,
      x: ax,
      y: ay,
      size: "large",
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    });
    const maxHp = variant === "metal" ? 2 : 1;
    world.addComponent(ast, {
      type: "AsteroidVariant",
      variant,
      hp: maxHp,
      maxHp,
      tier: 3,
    });
  }

  for (let i = 0; i < spec.mineCount; i++) {
    const mx =
      rng.nextFloat() < 0.5
        ? 90 + rng.nextFloat() * 160
        : worldSize.width - 90 - rng.nextFloat() * 160;
    const my =
      rng.nextFloat() < 0.5
        ? 90 + rng.nextFloat() * 120
        : worldSize.height - 100 - rng.nextFloat() * 120;
    const mine = world.createEntity();
    world.addComponent(mine, {
      type: "Transform",
      x: mx,
      y: my,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: mx,
      worldY: my,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(mine, {
      type: "Velocity",
      vx: (rng.nextFloat() - 0.5) * 32,
      vy: (rng.nextFloat() - 0.5) * 32,
      angularVelocity: 0,
    });
    world.addComponent(mine, {
      type: "SectorMine",
      radius: 13,
      phase: rng.nextFloat() * Math.PI * 2,
    });
  }

  if (spec.bossName && spec.bossHp) {
    const boss = world.createEntity();
    world.addComponent(boss, {
      type: "Transform",
      x: cx,
      y: 162,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: cx,
      worldY: 162,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(boss, { type: "Velocity", vx: 78, vy: 0, angularVelocity: 0 });
    world.addComponent(boss, {
      type: "SectorBoss",
      name: spec.bossName,
      hp: spec.bossHp,
      maxHp: spec.bossHp,
      fireTimerTicks: 108,
    });
  }
}
