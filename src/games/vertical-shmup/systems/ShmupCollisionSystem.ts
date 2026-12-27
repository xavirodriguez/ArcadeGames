import { System, World, WorldUtils, Juice } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { spawnLayeredExplosion } from "../../shared/rendering/SharedVFX";
import {
  requestHitStop,
  spawnFloatingText,
  triggerDamageVignette,
  bumpPlayerCombo,
  getPlayerCombo,
  comboScaledShake,
  comboSfxPitch,
  comboParticleColor
} from "../juice/ShmupJuiceHelpers";
import { SHMUP_COLOR_TOKENS } from "../rendering/ShmupColorTokens";
import type { ShmupConfig } from "../types/ShmupConfigSchema";
import {
  DEFAULT_BOMB_STOCK_MAX,
  DEFAULT_BOSS_KILL_BOMB_REWARD,
  grantBombs
} from "../bombs/bombEconomy";
import { grantLives, DEFAULT_PLAYER_MAX_LIVES } from "../player/powerMath";
import { createPowerPickup, applyPlayerPowerLoss } from "../EntityFactory";

function playSfx(
  world: World<ShmupComponentRegistry, ShmupEventRegistry>,
  name: string,
  options?: { volume?: number; cooldownMs?: number; pitchRange?: number }
): void {
  if (world.isReSimulating) return;
  world.getEventBus()?.emitDeferred("PlaySFX", { name, ...options });
}

function firstPlayer(world: World<ShmupComponentRegistry, ShmupEventRegistry>): number | undefined {
  const players = world.query("ShmupPlayer");
  return players[0];
}

export class ShmupCollisionSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  private subscribed = false;

  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    if (!this.subscribed) {
      this.subscribed = true;
      world.getEventBus()?.on("combat:hit", (event) => {
        if (!event || typeof event.targetEntity !== "number") return;
        const player = world.getComponent(event.targetEntity, "ShmupPlayer");
        if (player) {
          world.mutateComponent(event.targetEntity, "Health", (health) => {
            health.invulnerableRemaining = 1.5;
          });
          world.mutateComponent(event.targetEntity, "Render", (render) => {
            render.hitFlashFrames = 10;
          });
          Juice.playHitJuice(world, event.targetEntity, { shakeIntensity: 4.0, shakeDuration: 120 });
          playSfx(world, "hit", { volume: 0.9, cooldownMs: 80 });
          // Hard damage juice: hit-stop + vignette
          requestHitStop(world, 3);
          triggerDamageVignette(world, 0.15, 0.9);
          return;
        }

        const enemy = world.getComponent(event.targetEntity, "ShmupEnemy");
        if (enemy) {
          world.mutateComponent(event.targetEntity, "Render", (render) => {
            render.hitFlashFrames = Math.max(render.hitFlashFrames ?? 0, 5);
          });
          const { combo } = getPlayerCombo(world);
          playSfx(world, "hit", {
            volume: 0.55,
            cooldownMs: 40,
            pitchRange: comboSfxPitch(combo)
          });
        }
      });
    }

    const config = world.getResource<ShmupConfig>("GameConfig");

    // 1. Process Enemy Destruction
    for (const entity of world.query("ShmupEnemy", "Health")) {
      const health = world.getComponent(entity, "Health");
      const enemy = world.getComponent(entity, "ShmupEnemy");
      if (!health || !enemy || health.current > 0) continue;

      const transform = world.getComponent(entity, "Transform");
      const isBoss = enemy.archetype === "boss";
      const playerId = firstPlayer(world);
      let combo = 0;
      let multiplier = 1;
      if (playerId !== undefined) {
        const bumped = bumpPlayerCombo(world, playerId);
        combo = bumped.combo;
        multiplier = bumped.multiplier;
      }

      const award = Math.floor(enemy.score * multiplier);

      if (transform) {
        const tint = comboParticleColor(combo);
        spawnLayeredExplosion(world, transform.x, transform.y, {
          type: isBoss ? "boss" : "enemy",
          scale: isBoss ? 1.15 : 1,
          color: tint
        });
        if (isBoss) {
          Juice.playDeathJuice(world, entity, { shakeIntensity: 8.0, shakeDuration: 220 });
          requestHitStop(world, 5);
          playSfx(world, "explosion_large", { volume: 1.0, pitchRange: comboSfxPitch(combo) });
        } else {
          Juice.playHitJuice(world, entity, { shakeIntensity: 2.0, shakeDuration: 80 });
          comboScaledShake(world, 2.0, 80, combo);
          requestHitStop(world, combo >= 8 ? 3 : 2);
          playSfx(world, "explosion_small", {
            volume: 0.85,
            cooldownMs: 40,
            pitchRange: comboSfxPitch(combo)
          });
        }
        spawnFloatingText(
          world,
          transform.x,
          transform.y - 10,
          `+${award}`,
          combo >= 8 ? SHMUP_COLOR_TOKENS.gold.sunlight : SHMUP_COLOR_TOKENS.warning,
          0.75
        );
        if (combo >= 5 && combo % 5 === 0) {
          spawnFloatingText(
            world,
            transform.x + 12,
            transform.y - 28,
            `${combo} HIT!`,
            SHMUP_COLOR_TOKENS.player.primary,
            0.9
          );
        }
      }

      world.getEventBus()?.emitDeferred("shmup:kill", { entity, score: enemy.score });
      // The flag travels with the serializable enemy component, keeping the
      // reward single-shot even if this entity is processed again before the
      // deferred removal is flushed.
      if (isBoss && enemy.bombRewardGranted !== true) {
        world.mutateComponent(entity, "ShmupEnemy", (component) => {
          component.bombRewardGranted = true;
        });
        world.mutateSingleton("ShmupGameState", (state) => {
          state.bombsRemaining = grantBombs(
            state.bombsRemaining ?? config?.BOMB_STOCK_INITIAL ?? 3,
            config?.BOSS_KILL_BOMB_REWARD ?? DEFAULT_BOSS_KILL_BOMB_REWARD,
            config?.BOMB_STOCK_MAX ?? DEFAULT_BOMB_STOCK_MAX
          );
        });
      }

      // Authored carriers (ST-093A) drop exactly one +1P power pickup on death.
      // The guard flag on the serializable enemy component keeps the drop
      // single-shot across deferred removal and rollback resimulation; there is
      // deliberately no random-drop path anywhere in this system.
      if (enemy.isCarrier === true && enemy.powerDropGranted !== true) {
        world.mutateComponent(entity, "ShmupEnemy", (component) => {
          component.powerDropGranted = true;
        });
        if (transform) {
          createPowerPickup(world, transform.x, transform.y, 1);
        }
      }

      world.getEventBus()?.emitDeferred("shmup:kill", { entity, score: award });
      WorldUtils.removeOrReclaim(world, entity);
    }

    // 2. Process Player Damage, Invulnerability & Lives Sync
    for (const entity of world.query("ShmupPlayer", "Health")) {
      const health = world.getMutableComponent(entity, "Health");
      if (!health) continue;

      const state = world.getSingleton("ShmupGameState");
      const alreadyGameOver = state?.isGameOver === true;

      // Lives sync reflects extends (ST-096A) on state.lives. Skip when the
      // player is in a lethal state (health.current <= 0): the miss pipeline
      // owns the life decrement there to avoid double-decrementing on the hit
      // tick. health.current > 0 means the player is alive and in sync.
      // Training mode (infinite lives) keeps lives at MAX_SAFE_INTEGER and
      // skips this sync so it is never clamped to the health value.
      if (state && health.current > 0 && state.practiceMode !== "training") {
        world.mutateSingleton("ShmupGameState", (s) => {
          s.lives = grantLives(health.current, 0, config?.PLAYER_MAX_LIVES ?? DEFAULT_PLAYER_MAX_LIVES);
        });
      }

      if (health.current <= 0 && !alreadyGameOver) {
        const player = world.getComponent(entity, "ShmupPlayer");
        const deathPending = player?.deathPending === true;

        if (!deathPending) {
          // First frame of a lethal hit: enter deathbomb pending state if
          // bombs are available; otherwise go straight to the miss pipeline.
          const bombs = state?.bombsRemaining ?? 0;
          if (bombs > 0) {
            world.mutateSingleton("ShmupGameState", (s) => {
              s.deathbombPending = true;
              s.deathbombPendingTick = world.tick;
            });
            world.mutateComponent(entity, "ShmupPlayer", (p) => {
              p.deathPending = true;
            });
            // No hit-stop on lethal impact (AC-04): freeze only on bomb.
          } else {
            this.applyMissPipeline(world, entity, config);
          }
        } else {
          // Already pending: miss when the deathbomb window expires.
          const pendingTick = state?.deathbombPendingTick ?? 0;
          const windowTicks = config?.DEATHBOMB_WINDOW_TICKS ?? 12;
          if (world.tick - pendingTick > windowTicks) {
            this.applyMissPipeline(world, entity, config);
          }
          // Still within window: keep waiting for bomb input.
        }
      }
    }
  }

  /**
   * ST-097A miss pipeline: life −1, power −1 (floor L2), bombs → max(b, 2),
   * 2 big-P recovery pickups, respawn with RESPAWN_IFRAME_SECONDS i-frames,
   * clear deathbomb pending, game over when lives reach 0. All state lives on
   * components/resources (snapshot-safe); no hit-stop on lethal impact (AC-04).
   */
  private applyMissPipeline(
    world: World<ShmupComponentRegistry, ShmupEventRegistry>,
    player: number,
    config: ShmupConfig | undefined
  ): void {
    const state = world.getSingleton("ShmupGameState");
    if (!state) return;

    const transform = world.getComponent(player, "Transform");
    const currentLives = state.lives ?? 0;
    const newLives = Math.max(0, currentLives - 1);

    // life −1
    world.mutateSingleton("ShmupGameState", (s) => {
      s.lives = newLives;
      s.deathbombPending = false;
      s.deathbombPendingTick = 0;
    });

    // power −1 floor L2 via ST-092A seam.
    applyPlayerPowerLoss(world, player);

    // bombs → max(bombs, 2).
    world.mutateSingleton("ShmupGameState", (s) => {
      const currentBombs = s.bombsRemaining ?? 0;
      s.bombsRemaining = Math.max(currentBombs, 2);
    });

    // 2 big-P recovery pickups at player position.
    if (transform) {
      createPowerPickup(world, transform.x, transform.y, 2);
      createPowerPickup(world, transform.x, transform.y, 2);
    }

    // Respawn at start position with RESPAWN_IFRAME_SECONDS (2 s) i-frames.
    const respawnX = (config?.WORLD_WIDTH ?? 480) / 2;
    const respawnY = (config?.WORLD_HEIGHT ?? 854) - 100;
    world.mutateComponent(player, "Transform", (t) => {
      t.x = respawnX;
      t.y = respawnY;
      t.worldX = respawnX;
      t.worldY = respawnY;
      t.dirty = true;
    });
    world.mutateComponent(player, "Health", (h) => {
      h.current = newLives;
      h.invulnerableRemaining = config?.RESPAWN_IFRAME_SECONDS ?? 2;
    });
    world.mutateComponent(player, "ShmupPlayer", (p) => {
      p.deathPending = false;
    });
    // Clear the Dead component added by CombatSystem so the respawned player
    // can take damage again. Use the command buffer (safe during update).
    world.getCommandBuffer().removeComponent(player, "Dead");

    // Death effects (no hit-stop on lethal impact per AC-04).
    if (transform) {
      spawnLayeredExplosion(world, respawnX, respawnY, { type: "ship" });
      Juice.playDeathJuice(world, player, { shakeIntensity: 6.0, shakeDuration: 180 });
      playSfx(world, "shmup_death", { volume: 1.0 });
    }

    if (newLives <= 0) {
      world.mutateSingleton("ShmupGameState", (s) => {
        s.isGameOver = true;
      });
      playSfx(world, "game_over", { volume: 0.9 });
    }
  }
}
