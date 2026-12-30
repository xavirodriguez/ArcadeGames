import {
  System,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type Entity,
  type TransformComponent,
  type VelocityComponent,
  type HealthComponent,
} from "@arcadekernel/core";
import type {
  BeltActorStateComponent,
  BeltBodyComponent,
  BeltEnemyAIComponent,
  BeltWeaponAttackSpec,
} from "./BeltComponents";

/**
 * Deterministic belt-scroller AI system (`SystemPhase.Simulation`).
 *
 * @remarks
 * Handles flanking slot positioning (`flankSide`), telegraphed windup states
 * (`action = "telegraph"` with normalized progress), post-attack recovery cooldowns,
 * multi-phase boss transitions on HP thresholds, and optional ally AI targeting.
 * @public
 */
export class BeltAISystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  public update(world: World<TComponents, TEvents>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true || deltaTime <= 0) return;

    const aiKey = "BeltEnemyAI" as Extract<keyof TComponents, string>;
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const bodyKey = "BeltBody" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const velKey = "Velocity" as Extract<keyof TComponents, string>;
    const healthKey = "Health" as Extract<keyof TComponents, string>;

    const actors = world.query(stateKey, transformKey);
    const aiEntities = world.query(aiKey, stateKey, bodyKey, transformKey, velKey);

    for (let i = 0; i < aiEntities.length; i++) {
      const entity = aiEntities[i];
      const ai = world.getMutableComponent(entity, aiKey) as unknown as
        | BeltEnemyAIComponent
        | undefined;
      const actor = world.getMutableComponent(entity, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      const body = world.getMutableComponent(entity, bodyKey) as unknown as
        | BeltBodyComponent
        | undefined;
      const transform = world.getComponent(entity, transformKey) as unknown as
        | TransformComponent
        | undefined;
      const vel = world.getMutableComponent(entity, velKey) as unknown as
        | VelocityComponent
        | undefined;
      if (!ai || !actor || !body || !transform || !vel) continue;

      if (
        actor.action === "dead" ||
        actor.action === "hitstun" ||
        actor.action === "knockdown" ||
        actor.action === "getup" ||
        actor.action === "grabbed" ||
        actor.action === "thrown"
      ) {
        continue;
      }

      // Check boss HP phase transitions
      if (ai.role === "boss" && ai.phaseThresholds.length > 0) {
        const hp = world.getComponent(entity, healthKey) as unknown as HealthComponent | undefined;
        if (hp && hp.max > 0) {
          const ratio = hp.current / hp.max;
          let targetPhase = 0;
          for (let p = 0; p < ai.phaseThresholds.length; p++) {
            if (ratio <= ai.phaseThresholds[p]) targetPhase = p + 1;
          }
          if (targetPhase > ai.phase) {
            ai.phase = targetPhase;
            world.getEventBus()?.emit("belt:boss_phase_changed" as never, {
              entity,
              phase: targetPhase,
              hpRatio: ratio,
            } as never);
          }
        }
      }

      if (ai.cooldownTimer > 0) {
        ai.cooldownTimer = Math.max(0, ai.cooldownTimer - deltaTime);
      }

      // Advance telegraph -> attack -> recovery state cycle
      if (actor.action === "telegraph") {
        vel.vx = 0;
        vel.vy = 0;
        actor.timer += deltaTime;
        if (actor.timer >= actor.duration) {
          actor.action = "attack";
          actor.timer = 0;
          actor.duration = ai.attackDuration;
          actor.hitApplied = false;
          this.executeEnemyAttack(world, entity, actor, body, transform, ai);
        }
        continue;
      }

      if (actor.action === "attack") {
        vel.vx = 0;
        vel.vy = 0;
        actor.timer += deltaTime;
        if (actor.timer >= actor.duration) {
          actor.action = "recovery";
          actor.timer = 0;
          actor.duration = ai.recoveryDuration;
          ai.cooldownTimer = ai.recoveryDuration;
        }
        continue;
      }

      if (actor.action === "recovery") {
        vel.vx = 0;
        vel.vy = 0;
        actor.timer += deltaTime;
        if (actor.timer >= actor.duration) {
          actor.action = "idle";
          actor.timer = 0;
          actor.duration = 0;
        }
        continue;
      }

      const target = this.findNearestHostile(world, entity, actor, transform, actors);
      if (target === undefined) {
        vel.vx = 0;
        vel.vy = 0;
        actor.action = "idle";
        continue;
      }

      const targetTrans = world.getComponent(target, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!targetTrans) continue;

      const slotX = targetTrans.x + ai.flankSide * ai.preferredRangeX;
      const slotZ = targetTrans.y;
      const dxToSlot = slotX - transform.x;
      const dzToSlot = slotZ - transform.y;

      body.facing = targetTrans.x >= transform.x ? 1 : -1;

      const inAttackX = Math.abs(targetTrans.x - transform.x) <= ai.preferredRangeX + 12;
      const inAttackZ = Math.abs(targetTrans.y - transform.y) <= ai.preferredRangeZ;

      if (inAttackX && inAttackZ && ai.cooldownTimer <= 0) {
        vel.vx = 0;
        vel.vy = 0;
        actor.action = "telegraph";
        actor.timer = 0;
        actor.duration = ai.telegraphDuration;
        continue;
      }

      actor.action = "move";
      vel.vx = Math.abs(dxToSlot) > 6 ? Math.sign(dxToSlot) * ai.moveSpeedX : 0;
      vel.vy = Math.abs(dzToSlot) > 4 ? Math.sign(dzToSlot) * ai.moveSpeedZ : 0;
    }
  }

  private findNearestHostile(
    world: World<TComponents, TEvents>,
    self: Entity,
    selfState: BeltActorStateComponent,
    selfTrans: TransformComponent,
    actors: readonly Entity[]
  ): Entity | undefined {
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const wantEnemy = selfState.team === "ally";

    let best: Entity | undefined;
    let bestDistSq = Number.POSITIVE_INFINITY;

    for (let i = 0; i < actors.length; i++) {
      const candidate = actors[i];
      if (candidate === self) continue;
      const cState = world.getComponent(candidate, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (!cState || cState.action === "dead") continue;
      const isCandidateEnemy = cState.team === "enemy";
      if (wantEnemy !== isCandidateEnemy) continue;

      const cTrans = world.getComponent(candidate, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!cTrans) continue;
      const dx = cTrans.x - selfTrans.x;
      const dz = cTrans.y - selfTrans.y;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = candidate;
      }
    }
    return best;
  }

  private executeEnemyAttack(
    world: World<TComponents, TEvents>,
    attacker: Entity,
    actor: BeltActorStateComponent,
    body: BeltBodyComponent,
    transform: TransformComponent,
    ai: BeltEnemyAIComponent
  ): void {
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const healthKey = "Health" as Extract<keyof TComponents, string>;
    const velKey = "Velocity" as Extract<keyof TComponents, string>;

    const spec: BeltWeaponAttackSpec = {
      id: `ai_${ai.role}`,
      duration: ai.attackDuration,
      impactProgress: 0,
      damage: ai.attackDamage,
      hitstun: 0.25,
      knockbackX: ai.attackKnockdown ? 150 : 60,
      knockbackZUp: ai.attackKnockdown ? 180 : 0,
      reachX: ai.preferredRangeX + 16,
      reachZ: ai.preferredRangeZ + 6,
      reachY: 48,
      knockdown: ai.attackKnockdown,
    };

    const actors = world.query(stateKey, transformKey);
    for (let i = 0; i < actors.length; i++) {
      const target = actors[i];
      if (target === attacker) continue;
      const tState = world.getMutableComponent(target, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (!tState || tState.action === "dead" || tState.team === actor.team) continue;

      const tTrans = world.getComponent(target, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!tTrans) continue;

      const dx = (tTrans.x - transform.x) * body.facing;
      const dz = Math.abs(tTrans.y - transform.y);
      if (dx >= -10 && dx <= spec.reachX && dz <= spec.reachZ) {
        const hp = world.getMutableComponent(target, healthKey) as unknown as
          | HealthComponent
          | undefined;
        if (hp && hp.current > 0) {
          hp.current = Math.max(0, hp.current - spec.damage);
          tState.action = hp.current <= 0 ? "dead" : spec.knockdown ? "knockdown" : "hitstun";
          tState.timer = 0;
          tState.duration = spec.hitstun;
          const tVel = world.getMutableComponent(target, velKey) as unknown as
            | VelocityComponent
            | undefined;
          if (tVel) tVel.vx = body.facing * spec.knockbackX;
          world.getEventBus()?.emit("belt:combat_hit" as never, {
            attacker,
            defender: target,
            damage: spec.damage,
            knockdown: spec.knockdown === true,
            remainingHp: hp.current,
          } as never);
        }
      }
    }
  }
}
