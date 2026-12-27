/**
 * Regression guard: same-tick release→acquire recycling in HitRunEnemyPool.
 *
 * deactivateEntity() queues component removals (Hurtbox, Sprite, ...) when
 * world.isUpdating, while acquireEnemy() mutates surviving components in
 * place. If both happen inside one tick, the queued removals flush AFTER the
 * acquire. The pool must guarantee the post-flush state:
 * - a recycled enemy always owns a Hurtbox (otherwise it is invincible),
 * - a samurai acquired after a same-tick archetype switch keeps its Sprite
 *   (otherwise it is invisible: shape "sprite" without a Sprite component),
 * - a non-samurai never keeps a pending Sprite add from a same-tick samurai
 *   acquire.
 */
import {
  World,
  System,
  SystemPhase,
  type CoreComponentRegistry
} from "@arcadekernel/core";
import { HitRunEnemyPool } from "../waves/HitRunEnemyPool";
import { SAMURAI_SPRITE_READY_RESOURCE } from "../presentation/ThemeAssetIds";

/** Runs fn inside a real world.update tick (systems → isUpdating=false → flush). */
function runTick(
  world: World<CoreComponentRegistry>,
  fn: (world: World<CoreComponentRegistry>) => void
): void {
  class TickSystem extends System<CoreComponentRegistry> {
    public update(w: World<CoreComponentRegistry>): void {
      fn(w);
    }
  }
  world.addSystem(new TickSystem(), { phase: SystemPhase.GameRules });
  world.update(1 / 60);
  world.clearSystems();
}

describe("HitRunEnemyPool same-tick recycling", () => {
  it("keeps Hurtbox and visibility when release and acquire share a tick", () => {
    const world = new World<CoreComponentRegistry>();
    const pool = new HitRunEnemyPool();
    pool.prewarm(world, 1);
    const enemy = pool.acquireEnemy(world, { archetypeId: "popcorn", x: 200, y: 400 });
    expect(world.hasComponent(enemy, "Hurtbox")).toBe(true);

    let recycled = -1;
    runTick(world, (w) => {
      pool.releaseEnemy(w, enemy);
      recycled = pool.acquireEnemy(w, { archetypeId: "popcorn", x: 300, y: 420 });
    });

    expect(recycled).toBe(enemy);
    expect(world.hasComponent(enemy, "Hurtbox")).toBe(true);
    const render = world.getComponent(enemy, "Render");
    expect(render?.visible).toBe(true);
    expect(render?.opacity).toBe(1);
    expect(world.getComponent(enemy, "Collider2D")?.enabled).toBe(true);
  });

  it("keeps Sprite when samurai → other → samurai happens inside one tick", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource(SAMURAI_SPRITE_READY_RESOURCE, true);
    const pool = new HitRunEnemyPool();
    pool.prewarm(world, 1);
    const enemy = pool.acquireEnemy(world, { archetypeId: "samurai", x: 200, y: 400 });
    expect(world.hasComponent(enemy, "Sprite")).toBe(true);

    let recycled = -1;
    runTick(world, (w) => {
      pool.releaseEnemy(w, enemy);
      pool.acquireEnemy(w, { archetypeId: "popcorn", x: 250, y: 400 });
      pool.releaseEnemy(w, enemy);
      recycled = pool.acquireEnemy(w, { archetypeId: "samurai", x: 300, y: 400 });
    });

    expect(recycled).toBe(enemy);
    expect(world.hasComponent(enemy, "Sprite")).toBe(true);
    expect(world.hasComponent(enemy, "SpriteAnimator")).toBe(true);
    const render = world.getComponent(enemy, "Render");
    expect(render?.shape).toBe("sprite");
    expect(render?.visible).toBe(true);
  });

  it("drops a pending Sprite add when samurai → other happens inside one tick", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource(SAMURAI_SPRITE_READY_RESOURCE, true);
    const pool = new HitRunEnemyPool();
    pool.prewarm(world, 1);

    let enemy = -1;
    let recycled = -1;
    runTick(world, (w) => {
      // First acquire of a bare prewarmed entity queues all component adds.
      enemy = pool.acquireEnemy(w, { archetypeId: "samurai", x: 200, y: 400 });
      pool.releaseEnemy(w, enemy);
      recycled = pool.acquireEnemy(w, { archetypeId: "popcorn", x: 250, y: 400 });
    });

    expect(recycled).toBe(enemy);
    expect(world.hasComponent(enemy, "Sprite")).toBe(false);
    expect(world.hasComponent(enemy, "SpriteAnimator")).toBe(false);
    expect(world.getComponent(enemy, "Render")?.shape).toBe("popcorn");
    expect(world.hasComponent(enemy, "Hurtbox")).toBe(true);
  });

  it("leaves outside-update acquire behavior unchanged", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource(SAMURAI_SPRITE_READY_RESOURCE, true);
    const pool = new HitRunEnemyPool();
    pool.prewarm(world, 2);

    const samurai = pool.acquireEnemy(world, { archetypeId: "samurai", x: 200, y: 400 });
    expect(world.hasComponent(samurai, "Sprite")).toBe(true);
    expect(world.hasComponent(samurai, "SpriteAnimator")).toBe(true);
    expect(world.hasComponent(samurai, "Hurtbox")).toBe(true);

    pool.releaseEnemy(world, samurai);
    const popcorn = pool.acquireEnemy(world, { archetypeId: "popcorn", x: 250, y: 400 });
    expect(popcorn).toBe(samurai);
    expect(world.hasComponent(popcorn, "Sprite")).toBe(false);
    expect(world.hasComponent(popcorn, "SpriteAnimator")).toBe(false);
    expect(world.hasComponent(popcorn, "Hurtbox")).toBe(true);
    expect(world.getComponent(popcorn, "Render")?.shape).toBe("popcorn");
  });
});
