import {
  System,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type Entity,
  type TransformComponent,
  type VelocityComponent,
  type BeltElevationComponent,
  type BeltInputComponent,
  type HealthComponent,
  type RenderComponent,
  type InvulnerableComponent,
} from "@arcadekernel/core";
import {
  isHitStopSystemRegistered,
  requestHitStopWithOutcome,
  HitStopPriority,
} from "../juice/HitStopSystem";
import {
  DEFAULT_BELT_COMBO_PROFILE,
  type BeltActorStateComponent,
  type BeltBodyComponent,
  type BeltMeleeComboProfile,
  type BeltThrownProjectileComponent,
  type BeltWeaponAttackSpec,
} from "./BeltComponents";

/** Resource key for {@link BeltMeleeComboProfile}. @public */
export const BELT_MELEE_PROFILE_RESOURCE = "BeltMeleeComboProfile";

function applyDamageAndKnockback<
  TComponents extends ComponentRegistry,
  TEvents extends EventRegistry
>(
  world: World<TComponents, TEvents>,
  attacker: Entity,
  defender: Entity,
  damage: number,
  hitstun: number,
  knockbackX: number,
  knockbackZUp: number,
  knockdown: boolean,
  facing: -1 | 1,
  invulnSeconds = 0.25
): "ignored" | "hit" | "killed" {
  const healthKey = "Health" as Extract<keyof TComponents, string>;
  const invulnKey = "Invulnerable" as Extract<keyof TComponents, string>;
  const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
  const velKey = "Velocity" as Extract<keyof TComponents, string>;
  const elevKey = "BeltElevation" as Extract<keyof TComponents, string>;
  const renderKey = "Render" as Extract<keyof TComponents, string>;

  const invuln = world.getComponent(defender, invulnKey) as unknown as
    | InvulnerableComponent
    | undefined;
  if (invuln && invuln.remaining > 0) return "ignored";

  const hp = world.getMutableComponent(defender, healthKey) as unknown as
    | HealthComponent
    | undefined;
  if (!hp || hp.current <= 0) return "ignored";

  hp.current = Math.max(0, hp.current - damage);

  const defState = world.getMutableComponent(defender, stateKey) as unknown as
    | BeltActorStateComponent
    | undefined;
  if (defState) {
    if (hp.current <= 0) {
      defState.action = "dead";
      defState.timer = 0;
      defState.duration = 0.6;
    } else if (knockdown) {
      defState.action = "knockdown";
      defState.timer = 0;
      defState.duration = Math.max(0.45, hitstun);
    } else {
      defState.action = "hitstun";
      defState.timer = 0;
      defState.duration = Math.max(0.12, hitstun);
    }
    defState.hitApplied = false;
  }

  const vel = world.getMutableComponent(defender, velKey) as unknown as
    | VelocityComponent
    | undefined;
  if (vel) {
    vel.vx = facing * knockbackX;
  }

  const elev = world.getMutableComponent(defender, elevKey) as unknown as
    | BeltElevationComponent
    | undefined;
  if (elev && knockbackZUp > 0) {
    elev.vz = knockbackZUp;
    elev.grounded = false;
  }

  const render = world.getMutableComponent(defender, renderKey) as unknown as
    | RenderComponent
    | undefined;
  if (render) {
    render.hitFlashFrames = Math.max(render.hitFlashFrames ?? 0, 5);
  }

  if (invulnSeconds > 0 && hp.current > 0) {
    if (invuln) {
      const mutInv = world.getMutableComponent(defender, invulnKey) as unknown as
        | InvulnerableComponent
        | undefined;
      if (mutInv) mutInv.remaining = invulnSeconds;
    } else {
      const comp: InvulnerableComponent = { type: "Invulnerable", remaining: invulnSeconds };
      if (world.isUpdating) {
        world.getCommandBuffer().addComponent(defender, comp as never);
      } else {
        world.addComponent(defender, comp as never);
      }
    }
  }

  world.getEventBus()?.emit("belt:combat_hit" as never, {
    attacker,
    defender,
    damage,
    knockdown,
    remainingHp: hp.current,
  } as never);

  return hp.current <= 0 ? "killed" : "hit";
}

/**
 * Belt-scroller 2.5D melee combat, combo chain, grapple/knee, and bowling-throw system
 * (`SystemPhase.GameRules`).
 * @public
 */
export class MeleeCombatSystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  public update(world: World<TComponents, TEvents>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true || deltaTime <= 0) return;

    const profile =
      world.getResource<BeltMeleeComboProfile>(BELT_MELEE_PROFILE_RESOURCE) ??
      DEFAULT_BELT_COMBO_PROFILE;

    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const bodyKey = "BeltBody" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const inputKey = "BeltInput" as Extract<keyof TComponents, string>;
    const thrownKey = "BeltThrownProjectile" as Extract<keyof TComponents, string>;
    const elevKey = "BeltElevation" as Extract<keyof TComponents, string>;

    const actors = world.query(stateKey, transformKey, bodyKey);

    for (let i = 0; i < actors.length; i++) {
      const entity = actors[i];
      const actor = world.getMutableComponent(entity, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      const body = world.getComponent(entity, bodyKey) as unknown as
        | BeltBodyComponent
        | undefined;
      const transform = world.getMutableComponent(entity, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!actor || !body || !transform) continue;

      if (actor.comboWindow > 0) {
        actor.comboWindow = Math.max(0, actor.comboWindow - deltaTime);
        if (actor.comboWindow === 0 && actor.action !== "attack") {
          actor.comboStep = 0;
        }
      }

      const input = world.getComponent(entity, inputKey) as unknown as
        | BeltInputComponent
        | undefined;

      if (input?.attackPressed && actor.action === "attack") {
        actor.bufferedAttack = true;
      }

      // Advance timed actions (`attack`, `hitstun`, `knockdown`, `getup`)
      if (
        actor.action === "hitstun" ||
        actor.action === "knockdown" ||
        actor.action === "getup"
      ) {
        actor.timer += deltaTime;
        if (actor.timer >= actor.duration) {
          if (actor.action === "knockdown") {
            actor.action = "getup";
            actor.timer = 0;
            actor.duration = 0.25;
          } else {
            actor.action = "idle";
            actor.timer = 0;
            actor.duration = 0;
          }
        }
        continue;
      }

      if (actor.action === "thrown") {
        const elev = world.getComponent(entity, elevKey) as unknown as
          | BeltElevationComponent
          | undefined;
        if (elev && elev.grounded && elev.z <= 0) {
          actor.action = "knockdown";
          actor.timer = 0;
          actor.duration = 0.35;
          if (world.hasComponent(entity, thrownKey)) {
            world.getCommandBuffer().removeComponent(entity, thrownKey);
          }
        }
        continue;
      }

      if (actor.action === "grab") {
        this.tickGrab(world, entity, actor, body, transform, input, profile);
        continue;
      }

      if (actor.action === "attack") {
        const spec = this.resolveAttackSpec(profile, actor);
        actor.timer += deltaTime;
        const progress = actor.duration > 0 ? actor.timer / actor.duration : 1;

        if (!actor.hitApplied && spec && progress >= spec.impactProgress) {
          actor.hitApplied = true;
          this.resolveMeleeHits(world, entity, actor, body, transform, spec);
        }

        if (actor.timer >= actor.duration) {
          actor.action = "idle";
          actor.timer = 0;
          actor.hitApplied = false;
          if (actor.bufferedAttack) {
            actor.bufferedAttack = false;
            this.startNextComboSwing(actor, profile);
          }
        }
        continue;
      }

      // Idle / Move: check grapple initiation or new attack start
      if (actor.action === "idle" || actor.action === "move") {
        if (input?.specialPressed && this.tryGrabEnemy(world, entity, actor, body, transform, profile)) {
          continue;
        }
        if (input?.attackPressed || actor.bufferedAttack) {
          actor.bufferedAttack = false;
          if (this.tryGrabEnemy(world, entity, actor, body, transform, profile)) {
            continue;
          }
          this.startNextComboSwing(actor, profile);
        }
      }
    }

    // Resolve bowling collisions for any active thrown projectiles
    this.tickThrownProjectiles(world, actors);
  }

  private resolveAttackSpec(
    profile: BeltMeleeComboProfile,
    actor: BeltActorStateComponent
  ): BeltWeaponAttackSpec | undefined {
    if (actor.attackId) {
      const found = profile.chain.find((s) => s.id === actor.attackId);
      if (found) return found;
    }
    const idx = Math.max(0, Math.min(profile.chain.length - 1, actor.comboStep));
    return profile.chain[idx];
  }

  private startNextComboSwing(
    actor: BeltActorStateComponent,
    profile: BeltMeleeComboProfile
  ): void {
    if (profile.chain.length === 0) return;
    const stepIdx = actor.comboWindow > 0 ? actor.comboStep % profile.chain.length : 0;
    const spec = profile.chain[stepIdx];
    actor.action = "attack";
    actor.timer = 0;
    actor.duration = spec.duration;
    actor.hitApplied = false;
    actor.attackId = spec.id;
    actor.comboStep = (stepIdx + 1) % profile.chain.length;
    actor.comboWindow = profile.comboWindowSeconds + spec.duration;
  }

  private tryGrabEnemy(
    world: World<TComponents, TEvents>,
    attacker: Entity,
    actor: BeltActorStateComponent,
    body: BeltBodyComponent,
    transform: TransformComponent,
    profile: BeltMeleeComboProfile
  ): boolean {
    if (actor.team === "enemy") return false;

    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const others = world.query(stateKey, transformKey);

    for (let i = 0; i < others.length; i++) {
      const target = others[i];
      if (target === attacker) continue;
      const tState = world.getMutableComponent(target, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (!tState || tState.team !== "enemy" || tState.action === "dead" || tState.action === "grabbed") {
        continue;
      }
      // Only grab enemies already stunned/staggered or within tight grab envelope
      if (tState.action !== "hitstun") continue;
      const tTrans = world.getComponent(target, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!tTrans) continue;

      const dx = tTrans.x - transform.x;
      const dz = Math.abs(tTrans.y - transform.y);
      if (Math.abs(dx) <= profile.grabRangeX && dz <= profile.grabRangeZ && dx * body.facing >= -8) {
        actor.action = "grab";
        actor.grabTarget = target;
        actor.grabStrikes = 0;
        actor.timer = 0;
        tState.action = "grabbed";
        tState.grabbedBy = attacker;
        return true;
      }
    }
    return false;
  }

  private tickGrab(
    world: World<TComponents, TEvents>,
    attacker: Entity,
    actor: BeltActorStateComponent,
    body: BeltBodyComponent,
    transform: TransformComponent,
    input: BeltInputComponent | undefined,
    profile: BeltMeleeComboProfile
  ): void {
    const target = actor.grabTarget;
    if (target === undefined || !world.isAlive(target)) {
      actor.action = "idle";
      actor.grabTarget = undefined;
      return;
    }

    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const velKey = "Velocity" as Extract<keyof TComponents, string>;
    const elevKey = "BeltElevation" as Extract<keyof TComponents, string>;

    const tState = world.getMutableComponent(target, stateKey) as unknown as
      | BeltActorStateComponent
      | undefined;
    const tTrans = world.getMutableComponent(target, transformKey) as unknown as
      | TransformComponent
      | undefined;
    if (!tState || !tTrans || tState.action === "dead") {
      actor.action = "idle";
      actor.grabTarget = undefined;
      return;
    }

    // Keep grabbed target anchored right in front of attacker
    tTrans.x = transform.x + body.facing * 24;
    tTrans.y = transform.y;
    tTrans.dirty = true;

    const throwPressed = Boolean(input?.specialPressed || (input && input.moveX * body.facing < -0.5 && input.attackPressed));
    if (throwPressed || actor.grabStrikes >= profile.maxGrabStrikes) {
      const throwDir: -1 | 1 = input && Math.abs(input.moveX) > 0.3 ? (input.moveX > 0 ? 1 : -1) : body.facing;
      tState.action = "thrown";
      tState.grabbedBy = undefined;
      actor.action = "idle";
      actor.grabTarget = undefined;
      actor.grabStrikes = 0;

      const tVel = world.getMutableComponent(target, velKey) as unknown as
        | VelocityComponent
        | undefined;
      if (tVel) {
        tVel.vx = throwDir * profile.throwSpeedX;
      }
      const tElev = world.getMutableComponent(target, elevKey) as unknown as
        | BeltElevationComponent
        | undefined;
      if (tElev) {
        tElev.vz = profile.throwSpeedUp;
        tElev.grounded = false;
      }

      const thrownComp: BeltThrownProjectileComponent = {
        type: "BeltThrownProjectile",
        thrower: attacker,
        damage: profile.throwDamage,
        knockdown: true,
        hitEntities: [target],
      };
      if (world.isUpdating) {
        world.getCommandBuffer().addComponent(target, thrownComp as never);
      } else {
        world.addComponent(target, thrownComp as never);
      }
      return;
    }

    if (input?.attackPressed) {
      actor.grabStrikes += 1;
      const strikeOutcome = applyDamageAndKnockback(
        world,
        attacker,
        target,
        profile.grabStrikeDamage,
        0.2,
        0,
        0,
        false,
        body.facing,
        0
      );
      // Keep target grabbed unless defeated
      if (strikeOutcome !== "killed") {
        tState.action = "grabbed";
      } else {
        actor.action = "idle";
        actor.grabTarget = undefined;
      }
    }
  }

  private resolveMeleeHits(
    world: World<TComponents, TEvents>,
    attacker: Entity,
    actor: BeltActorStateComponent,
    body: BeltBodyComponent,
    transform: TransformComponent,
    spec: BeltWeaponAttackSpec
  ): void {
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const elevKey = "BeltElevation" as Extract<keyof TComponents, string>;

    const attackerElev = world.getComponent(attacker, elevKey) as unknown as
      | BeltElevationComponent
      | undefined;
    const attackerZ = attackerElev?.z ?? 0;

    const candidates = world.query(stateKey, transformKey);
    let anyHit = false;

    for (let i = 0; i < candidates.length; i++) {
      const target = candidates[i];
      if (target === attacker) continue;
      const tState = world.getComponent(target, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (!tState || tState.action === "dead" || tState.action === "grabbed") continue;
      if ((actor.team === "enemy") === (tState.team === "enemy")) continue;

      const tTrans = world.getComponent(target, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!tTrans) continue;

      const dx = (tTrans.x - transform.x) * body.facing;
      const dz = Math.abs(tTrans.y - transform.y);
      const tElev = world.getComponent(target, elevKey) as unknown as
        | BeltElevationComponent
        | undefined;
      const dyHeight = Math.abs((tElev?.z ?? 0) - attackerZ);

      if (dx >= -12 && dx <= spec.reachX && dz <= spec.reachZ && dyHeight <= spec.reachY) {
        const outcome = applyDamageAndKnockback(
          world,
          attacker,
          target,
          spec.damage,
          spec.hitstun,
          spec.knockbackX,
          spec.knockbackZUp,
          spec.knockdown === true,
          body.facing,
          spec.invulnSeconds ?? 0.15
        );
        if (outcome !== "ignored") anyHit = true;
      }
    }

    if (anyHit && spec.hitstopMs && spec.hitstopMs > 0 && isHitStopSystemRegistered(world)) {
      requestHitStopWithOutcome(world, spec.hitstopMs, HitStopPriority.NORMAL);
    }
  }

  private tickThrownProjectiles(
    world: World<TComponents, TEvents>,
    actors: readonly Entity[]
  ): void {
    const thrownKey = "BeltThrownProjectile" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const bodyKey = "BeltBody" as Extract<keyof TComponents, string>;
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const velKey = "Velocity" as Extract<keyof TComponents, string>;

    const projectiles = world.query(thrownKey, transformKey, bodyKey);
    for (let i = 0; i < projectiles.length; i++) {
      const proj = projectiles[i];
      const thrown = world.getMutableComponent(proj, thrownKey) as unknown as
        | BeltThrownProjectileComponent
        | undefined;
      const pTrans = world.getComponent(proj, transformKey) as unknown as
        | TransformComponent
        | undefined;
      const pBody = world.getComponent(proj, bodyKey) as unknown as
        | BeltBodyComponent
        | undefined;
      const pVel = world.getComponent(proj, velKey) as unknown as
        | VelocityComponent
        | undefined;
      if (!thrown || !pTrans || !pBody) continue;

      const dir: -1 | 1 = (pVel?.vx ?? 0) >= 0 ? 1 : -1;

      for (let j = 0; j < actors.length; j++) {
        const other = actors[j];
        if (other === proj || other === thrown.thrower) continue;
        if (thrown.hitEntities.includes(other)) continue;

        const oState = world.getComponent(other, stateKey) as unknown as
          | BeltActorStateComponent
          | undefined;
        if (!oState || oState.team !== "enemy" || oState.action === "dead") continue;

        const oTrans = world.getComponent(other, transformKey) as unknown as
          | TransformComponent
          | undefined;
        const oBody = world.getComponent(other, bodyKey) as unknown as
          | BeltBodyComponent
          | undefined;
        if (!oTrans || !oBody) continue;

        const overlapX = Math.abs(oTrans.x - pTrans.x) <= pBody.radiusX + oBody.radiusX;
        const overlapZ = Math.abs(oTrans.y - pTrans.y) <= pBody.radiusZ + oBody.radiusZ;
        if (overlapX && overlapZ) {
          thrown.hitEntities.push(other);
          applyDamageAndKnockback(
            world,
            thrown.thrower,
            other,
            thrown.damage,
            0.4,
            140,
            150,
            thrown.knockdown,
            dir,
            0.2
          );
        }
      }
    }
  }
}
