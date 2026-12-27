import {
  System,
  World,
  CoreComponentRegistry,
  Collider2DComponent,
  IAudioPlayer,
  StompBehavior
} from "@arcadekernel/core";
import { PlatformerConfig, DEFAULT_PLATFORMER_CONFIG } from "../types/PlatformerConfigSchema";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";
import { colors } from "../../../theme/colors";

/**
 * Payload emitted on `EnemyStomped` deferred events.
 */
export interface EnemyStompedEvent {
  playerEntity: number;
  enemyEntity: number;
  behavior: Exclude<StompBehavior, "immune">;
  combo: number;
  scoreAwarded: number;
  x: number;
  y: number;
}

/**
 * Computes the stomp score multiplier for a given consecutive airborne kill count.
 */
export function computeStompComboMultiplier(combo: number, comboCap: number = 2.0): number {
  if (combo <= 1) return 1.0;
  if (combo === 2) return Math.min(1.2, comboCap);
  if (combo === 3) return Math.min(1.5, comboCap);
  return comboCap;
}

/**
 * Computes the rounded integer score awarded for a stomp kill.
 */
export function computeStompScore(baseValue: number, combo: number, comboCap: number = 2.0): number {
  return Math.round(baseValue * computeStompComboMultiplier(combo, comboCap));
}

function getHalfWidth(collider: Collider2DComponent): number {
  if (collider.shape.type === "aabb") {
    return collider.shape.halfWidth;
  }
  return collider.shape.radius;
}

function getHalfHeight(collider: Collider2DComponent): number {
  if (collider.shape.type === "aabb") {
    return collider.shape.halfHeight;
  }
  return collider.shape.radius;
}

/**
 * Deterministic platformer stomp resolution system.
 *
 * Evaluates falling player contacts against active stompable enemies before
 * `PlatformerDamageSystem`, synchronously marking defeated enemies as non-damaging
 * for the current tick while retaining their `Respawnable` entities for `RespawnSystem`.
 */
export class PlatformerStompSystem extends System<CoreComponentRegistry> {
  // Safe for determinism/rollback. Pre-allocated scratch buffer reused across ticks to avoid per-tick array allocations.
  private readonly sortedEnemyIds: number[] = [];
  private juice: JuiceOrchestrator<CoreComponentRegistry> | undefined;

  public update(world: World<CoreComponentRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;

    const coreWorld = world;
    const config = coreWorld.getResource<PlatformerConfig>("GameConfig") ?? DEFAULT_PLATFORMER_CONFIG;
    const players = coreWorld.query("StompState");
    if (players.length === 0) return;

    // 1. Reset combo on grounded or dead players before evaluating contacts.
    let livingPlayerCount = 0;
    for (let p = 0; p < players.length; p++) {
      const player = players[p];
      if (!coreWorld.hasComponent(player, "PlatformerInput")) continue;
      const isDead = coreWorld.hasComponent(player, "Dead");
      const groundState = coreWorld.getComponent(player, "PlatformerGroundState");
      const stompState = coreWorld.getComponent(player, "StompState");

      if ((isDead || groundState?.isGrounded === true) && stompState && stompState.combo !== 0) {
        const mutableStomp = coreWorld.getMutableComponent(player, "StompState");
        if (mutableStomp) {
          mutableStomp.combo = 0;
        }
      }

      if (!isDead) {
        livingPlayerCount++;
      }
    }

    if (livingPlayerCount === 0) return;

    // 2. Query stompable enemies once; collect only overlapping candidates per player before sorting ascending by entity ID.
    const enemies = coreWorld.query("Stompable");
    const totalEnemies = enemies.length;
    if (totalEnemies === 0) return;

    const contactSkin = config.STOMP_CONTACT_SKIN;
    const vyThreshold = config.STOMP_VY_THRESHOLD;
    const topTolerance = config.STOMP_TOP_TOLERANCE;
    const invulnVyThreshold = config.STOMP_INVULN_VY_THRESHOLD;
    const bounceSpeed = config.STOMP_BOUNCE_SPEED;
    const contactGrace = config.STOMP_CONTACT_GRACE;
    const baseScore = config.STOMP_SCORE_VALUE;
    const comboCap = config.STOMP_COMBO_CAP;
    const defaultChargerStun = config.CHARGER_STUN_DURATION;
    const eventBus = coreWorld.getEventBus();
    const isReSimulating = coreWorld.isReSimulating === true;

    // 3. Evaluate living players against stompable enemies.
    for (let p = 0; p < players.length; p++) {
      const player = players[p];
      if (coreWorld.hasComponent(player, "Dead")) continue;

      const pTrans = coreWorld.getComponent(player, "Transform");
      const pVel = coreWorld.getComponent(player, "Velocity");
      const pHealth = coreWorld.getComponent(player, "Health");
      const pCollider = coreWorld.getComponent(player, "Collider2D");
      if (!pTrans || !pVel || !pHealth || !pCollider || pCollider.enabled === false) continue;

      // Fast reject: player must be falling faster than STOMP_VY_THRESHOLD.
      const playerVy = pVel.vy;
      if (playerVy <= vyThreshold) continue;

      const initialInvuln = pHealth.invulnerableRemaining ?? 0;
      const invulnerabilityAllowed = initialInvuln <= 0 || playerVy > invulnVyThreshold;
      if (!invulnerabilityAllowed) continue;

      const pHalfW = getHalfWidth(pCollider);
      const pHalfH = getHalfHeight(pCollider);
      const pX = pTrans.x + (pCollider.offsetX ?? 0);
      const pY = pTrans.y + (pCollider.offsetY ?? 0);

      // Broad candidate filter: only collect overlapping active enemies into the pre-allocated scratch buffer.
      // GDD 4.1 bounds enemy half extents to [1, 100], allowing a single-component Transform broad reject.
      const broadMaxX = pHalfW + 100 + contactSkin;
      const broadMaxY = pHalfH + 100 + contactSkin;
      this.sortedEnemyIds.length = 0;
      for (let e = 0; e < totalEnemies; e++) {
        const enemy = enemies[e];
        const eTrans = coreWorld.getComponent(enemy, "Transform");
        if (!eTrans) continue;
        if (Math.abs(pX - eTrans.x) > broadMaxX || Math.abs(pY - eTrans.y) > broadMaxY) {
          continue;
        }

        const eCollider = coreWorld.getComponent(enemy, "Collider2D");
        if (!eCollider || eCollider.enabled === false) continue;

        const eHalfW = getHalfWidth(eCollider);
        const eHalfH = getHalfHeight(eCollider);
        const eX = eTrans.x + (eCollider.offsetX ?? 0);
        const eY = eTrans.y + (eCollider.offsetY ?? 0);

        if (Math.abs(pX - eX) > pHalfW + eHalfW + contactSkin || Math.abs(pY - eY) > pHalfH + eHalfH + contactSkin) {
          continue;
        }

        if (coreWorld.hasComponent(enemy, "Dead") || !coreWorld.hasComponent(enemy, "Enemy")) continue;
        const eHealth = coreWorld.getComponent(enemy, "Health");
        if (!eHealth || eHealth.current <= 0) continue;

        this.sortedEnemyIds.push(enemy);
      }

      const candidateCount = this.sortedEnemyIds.length;
      if (candidateCount === 0) continue;

      // In-place insertion sort for ascending entity ID determinism without comparator allocations.
      for (let i = 1; i < candidateCount; i++) {
        const key = this.sortedEnemyIds[i];
        let j = i - 1;
        while (j >= 0 && this.sortedEnemyIds[j] > key) {
          this.sortedEnemyIds[j + 1] = this.sortedEnemyIds[j];
          j--;
        }
        this.sortedEnemyIds[j + 1] = key;
      }

      const previousPlayerBottom = pY - playerVy * deltaTime + pHalfH;

      let stompedAny = false;
      let feedbackX = pX;
      let feedbackY = pY + pHalfH;

      for (let e = 0; e < candidateCount; e++) {
        const enemy = this.sortedEnemyIds[e];
        const eTrans = coreWorld.getComponent(enemy, "Transform");
        const eCollider = coreWorld.getComponent(enemy, "Collider2D");
        const eHealth = coreWorld.getComponent(enemy, "Health");
        const eVel = coreWorld.getComponent(enemy, "Velocity");
        const stompable = coreWorld.getComponent(enemy, "Stompable");
        if (!eTrans || !eCollider || eCollider.enabled === false || !eHealth || eHealth.current <= 0 || !eVel || !stompable) {
          continue;
        }

        const eHalfW = getHalfWidth(eCollider);
        const eHalfH = getHalfHeight(eCollider);
        const eX = eTrans.x + (eCollider.offsetX ?? 0);
        const eY = eTrans.y + (eCollider.offsetY ?? 0);

        // Current horizontal AABB overlap must be > 0
        const horizontalOverlap = Math.min(pX + pHalfW, eX + eHalfW) - Math.max(pX - pHalfW, eX - eHalfW);
        if (horizontalOverlap <= 0) continue;

        // Previous bottom vs previous enemy top classification
        const previousEnemyTop = eY - eVel.vy * deltaTime - eHalfH;
        if (previousPlayerBottom > previousEnemyTop + topTolerance) continue;

        // Resolve behavior based on enemy StateMachine
        const eSm = coreWorld.getComponent(enemy, "StateMachine");
        const isAttackOrStunned = eSm?.currentState === "Attack" || eSm?.currentState === "Stunned";
        const behavior: StompBehavior = isAttackOrStunned ? stompable.attackBehavior : stompable.normalBehavior;
        if (behavior === "immune") continue;

        if (!stompedAny) {
          stompedAny = true;
          feedbackX = eX;
          feedbackY = eY - eHalfH;
        }

        if (behavior === "kill") {
          // 1. Synchronously zero health
          const mutableEnemyHealth = coreWorld.getMutableComponent(enemy, "Health");
          if (mutableEnemyHealth) {
            mutableEnemyHealth.current = 0;
          }

          // 2. Synchronously disable collider & hide render
          const mutableEnemyCollider = coreWorld.getMutableComponent(enemy, "Collider2D");
          if (mutableEnemyCollider) {
            mutableEnemyCollider.enabled = false;
          }
          if (coreWorld.hasComponent(enemy, "Render")) {
            const mutableEnemyRender = coreWorld.getMutableComponent(enemy, "Render");
            if (mutableEnemyRender) {
              mutableEnemyRender.visible = false;
            }
          }

          // 3. Synchronously zero enemy velocity
          const mutableEnemyVel = coreWorld.getMutableComponent(enemy, "Velocity");
          if (mutableEnemyVel) {
            mutableEnemyVel.vx = 0;
            mutableEnemyVel.vy = 0;
          }

          // 4. Queue Dead through command buffer; retain entity + Respawnable
          coreWorld.commands.addComponent(enemy, { type: "Dead" });

          // 5. Update player combo and bonus score
          let newCombo = 1;
          let scoreAwarded = baseScore;
          const mutableStompState = coreWorld.getMutableComponent(player, "StompState");
          if (mutableStompState) {
            newCombo = mutableStompState.combo + 1;
            mutableStompState.combo = newCombo;
            scoreAwarded = computeStompScore(baseScore, newCombo, comboCap);
            mutableStompState.bonusScore = Math.min(
              Number.MAX_SAFE_INTEGER,
              mutableStompState.bonusScore + scoreAwarded
            );
          }

          if (eventBus) {
            eventBus.emitDeferred("EnemyStomped", {
              playerEntity: player,
              enemyEntity: enemy,
              behavior: "kill",
              combo: newCombo,
              scoreAwarded,
              x: eX,
              y: eY
            } satisfies EnemyStompedEvent);
          }

          if (!isReSimulating) {
            this.juice ??= new JuiceOrchestrator(coreWorld);
            this.juice.spawn("floating_text", {
              x: eX,
              y: eY - eHalfH - 8,
              text: `+${scoreAwarded}`,
              tint: newCombo >= 2 ? colors.green : colors.yellow,
              scale: 0.9,
              ttl: 0.55
            });
          }
        } else if (behavior === "stun") {
          // 1. Leave health unchanged; do not add Dead
          // 2. Transition charger state machine to Stunned and reset elapsed timers
          if (coreWorld.hasComponent(enemy, "StateMachine")) {
            const mutableSm = coreWorld.getMutableComponent(enemy, "StateMachine");
            if (mutableSm) {
              const stunDur = stompable.stunDuration > 0 ? stompable.stunDuration : defaultChargerStun;
              mutableSm.previousState = mutableSm.currentState;
              mutableSm.currentState = "Stunned";
              mutableSm.elapsedMs = 0;
              mutableSm.elapsedInState = 0;
              mutableSm.data.stunDuration = stunDur;
            }
          }

          // 3. Zero enemy velocity
          const mutableEnemyVel = coreWorld.getMutableComponent(enemy, "Velocity");
          if (mutableEnemyVel) {
            mutableEnemyVel.vx = 0;
            mutableEnemyVel.vy = 0;
          }

          const currentCombo = coreWorld.getComponent(player, "StompState")?.combo ?? 0;
          if (eventBus) {
            eventBus.emitDeferred("EnemyStomped", {
              playerEntity: player,
              enemyEntity: enemy,
              behavior: "stun",
              combo: currentCombo,
              scoreAwarded: 0,
              x: eX,
              y: eY
            } satisfies EnemyStompedEvent);
          }
        }
      }

      // 4. Shared per-player-per-tick stomp effects (once per tick even on multi-enemy stomp)
      if (stompedAny) {
        const mutablePlayerVel = coreWorld.getMutableComponent(player, "Velocity");
        if (mutablePlayerVel) {
          mutablePlayerVel.vy = bounceSpeed;
        }

        const mutablePlayerHealth = coreWorld.getMutableComponent(player, "Health");
        if (mutablePlayerHealth) {
          const currentInvuln = mutablePlayerHealth.invulnerableRemaining ?? 0;
          mutablePlayerHealth.invulnerableRemaining = Math.max(currentInvuln, contactGrace);
        }

        if (!isReSimulating) {
          this.juice ??= new JuiceOrchestrator(coreWorld);
          this.juice.triggerEvent("platformer", "enemy:stomp", {
            x: feedbackX,
            y: feedbackY
          });

          const audio =
            coreWorld.getResource<IAudioPlayer>("AudioPlayer") ||
            coreWorld.getResource<IAudioPlayer>("Audio");
          if (audio) {
            audio.playSFX("stomp");
          } else if (eventBus) {
            eventBus.emit("PlaySFX", { name: "stomp" });
          }
        }
      }
    }
  }
}
