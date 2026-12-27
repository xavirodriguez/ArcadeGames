import { System, World, WorldUtils, Juice, hasInputAction, CanonicalActionName } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry, ShmupGameStateComponent } from "../types/ShmupTypes";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import { spawnLayeredExplosion } from "../../shared/rendering/SharedVFX";
import { requestHitStop, spawnFloatingText, triggerDamageVignette } from "../juice/ShmupJuiceHelpers";
import { SHMUP_COLOR_TOKENS } from "../rendering/ShmupColorTokens";

const DEFAULT_STOCK = 3;
const DEFAULT_ENEMY_DAMAGE = 2;
const DEFAULT_BOSS_DAMAGE = 1;

/** Snapshot-safe bomb input state: `held` is the previous frame's bomb-down
 *  state, recomputed from input every tick so rollback resimulation is
 *  deterministic (ADR-001). No gameplay state lives on the system instance. */
interface ShmupBombInput {
  held: boolean;
}

export class ShmupBombSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  private subscribed = false;

  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _dt: number): void {
    if (world.getResource("IsPaused") === true) return;
    const state = world.getSingleton("ShmupGameState");
    if (!state || state.isGameOver) return;

    const config = world.getResource<ShmupConfig>("GameConfig");
    const inputState = world.getSingleton("InputState") as { buttons?: Record<string, boolean> } | undefined;
    const touchState = world.getResource<{ getButton?: (name: string) => boolean }>("TouchInputState");

    let bombDown = Boolean(inputState?.buttons?.bomb);
    if (touchState?.getButton?.("bomb")) bombDown = true;

    for (const entity of world.query("ShmupPlayer", "Input")) {
      const input = world.getComponent(entity, "Input");
      if (input && hasInputAction(input.actions as readonly CanonicalActionName[], "bomb")) {
        bombDown = true;
      }
    }

    // Rising edge = held now && not held previous frame. The resource holds the
    // previous frame; it is overwritten with the current frame each tick.
    const bombInput = world.getResource<ShmupBombInput>("ShmupBombInput") ?? { held: false };
    const risingEdge = bombDown && !bombInput.held;
    world.setResource("ShmupBombInput", { held: bombDown });

    if (!risingEdge) return;

    const stock = state.bombsRemaining ?? config?.BOMB_STOCK_INITIAL ?? DEFAULT_STOCK;
    if (stock <= 0) return;

    this.detonate(world, config, state);
  }

  private detonate(
    world: World<ShmupComponentRegistry, ShmupEventRegistry>,
    config: ShmupConfig | undefined,
    state: ShmupGameStateComponent | undefined
  ): void {
    const invuln = config?.BOMB_INVULN_DURATION ?? 3;
    const enemyDmg = config?.BOMB_ENEMY_DAMAGE ?? DEFAULT_ENEMY_DAMAGE;
    const bossDmg = config?.BOMB_BOSS_DAMAGE ?? DEFAULT_BOSS_DAMAGE;
    const maxStock = config?.BOMB_STOCK_MAX ?? 5;

    let bulletsCleared = 0;
    for (const bullet of [...world.query("ShmupEnemyBullet")]) {
      WorldUtils.removeOrReclaim(world, bullet);
      bulletsCleared += 1;
    }

    let enemiesHit = 0;
    for (const enemy of world.query("ShmupEnemy", "Health")) {
      const enemyComp = world.getComponent(enemy, "ShmupEnemy");
      const health = world.getComponent(enemy, "Health");
      if (!enemyComp || !health || health.current <= 0) continue;
      const amount = enemyComp.archetype === "boss" ? bossDmg : enemyDmg;
      world.mutateComponent(enemy, "Health", (h) => {
        h.current = Math.max(0, h.current - amount);
      });
      world.mutateComponent(enemy, "Render", (r) => {
        r.hitFlashFrames = Math.max(r.hitFlashFrames ?? 0, 8);
      });
      enemiesHit += 1;
    }

    const player = world.query("ShmupPlayer", "Health", "Transform")[0];

    // Deathbomb: cancel a pending lethal hit within the 12-tick window.
    const deathbombPending = state?.deathbombPending === true;
    const windowTicks = config?.DEATHBOMB_WINDOW_TICKS ?? 12;
    const pendingTick = state?.deathbombPendingTick ?? 0;
    const isDeathbomb = deathbombPending && (world.tick - pendingTick) <= windowTicks;

    if (isDeathbomb && player) {
      world.mutateSingleton("ShmupGameState", (s) => {
        s.deathbombPending = false;
        s.deathbombPendingTick = 0;
      });
      world.mutateComponent(player, "Health", (h) => {
        h.current = 1;
        h.invulnerableRemaining = 0.5;
      });
      world.mutateComponent(player, "ShmupPlayer", (p) => {
        p.deathPending = false;
      });
      world.getEventBus()?.emitDeferred("shmup:deathbomb", {
        bombsRemaining: state?.bombsRemaining ?? 0,
        stageTick: world.tick
      });
      if (!world.isReSimulating) {
        world.getEventBus()?.emitDeferred("PlaySFX", {
          name: "shmup_deathbomb",
          volume: 0.95,
          pitchRange: 0.04
        });
      }
    }

    // Consume 1 bomb (deathbomb or normal), floored at 0 and capped at max.
    const current = state?.bombsRemaining ?? config?.BOMB_STOCK_INITIAL ?? DEFAULT_STOCK;
    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = Math.max(0, current - 1);
    });

    if (player) {
      world.mutateComponent(player, "Health", (h) => {
        h.invulnerableRemaining = Math.max(h.invulnerableRemaining ?? 0, invuln);
      });
      const transform = world.getComponent(player, "Transform");
      if (transform) {
        spawnLayeredExplosion(world, transform.x, transform.y, { type: "boss", scale: 1.25 });
        Juice.playDeathJuice(world, player, { shakeIntensity: 7.0, shakeDuration: 200 });
        spawnFloatingText(world, transform.x, transform.y - 24, "BOMB", SHMUP_COLOR_TOKENS.warning, 0.8);
      }
    }

    world.getEventBus()?.emitDeferred("shmup:bomb", {
      bulletsCleared,
      enemiesHit,
      bombsRemaining: world.getSingleton("ShmupGameState")?.bombsRemaining ?? 0
    });

    requestHitStop(world, 3);
    triggerDamageVignette(world, 0.12, 0.45);

    if (!world.isReSimulating) {
      world.getEventBus()?.emitDeferred("PlaySFX", {
        name: "shmup_bomb",
        volume: 1.0,
        pitchRange: 0.04
      });
    }
  }

  onRegister(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const config = world.getResource<ShmupConfig>("GameConfig");
    const maxStock = config?.BOMB_STOCK_MAX ?? 5;
    const initial = config?.BOMB_STOCK_INITIAL ?? DEFAULT_STOCK;
    world.getEventBus()?.on("shmup:boss_captured", () => {
      world.mutateSingleton("ShmupGameState", (s) => {
        const current = s.bombsRemaining ?? initial;
        s.bombsRemaining = Math.min(maxStock, current + 1);
      });
    });
  }
}
