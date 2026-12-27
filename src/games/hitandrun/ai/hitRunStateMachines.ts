import { getOrCreateStateMachineRegistry, type World, type CoreComponentRegistry } from "@arcadekernel/core";
import { spawnHitRunChargeCue } from "./telegraphedAttackHelpers";
import { tryEnemyShoot } from "./enemyShoot";
import {
  DEFAULT_FLANK,
  computeFlankTarget,
  steerTowardFlank,
  flipFlankSide,
  type FlankConfig
} from "./flankingHelpers";
import {
  DEFAULT_PATROL_ATTACK_CONFIG,
  DEFAULT_CHARGER_ATTACK_CONFIG
} from "./EnemyAttackConfig";
import { canTakeDamage } from "../hurt/HitRunHurtSystem";
import type { MeleeAttackComponent } from "../melee/MeleeAttackTypes";
import type { BeltElevationComponent } from "../belt/BeltElevationComponent";
import {
  zeroVx,
  dirToPlayer,
  playerDetected,
  isEnemyInHitstun,
  facePlayer,
  shouldStartTelegraphedAttack,
  enterAnticipationState,
  updateAnticipationState,
  enterActiveMeleeAttack,
  enterTelegraphedRecovery
} from "./telegraphedAttackHelpers";

function timed(
  data: Record<string, unknown>,
  key: string,
  fallback: number,
  elapsed: number,
  next: string
): string | void {
  const dur = (data[key] as number) ?? fallback;
  if (elapsed >= dur) return next;
}

function flankConfigFromData(data: Record<string, unknown>): FlankConfig {
  return {
    offsetX: (data.flankOffsetX as number) ?? DEFAULT_FLANK.offsetX,
    arriveRadius: (data.flankArriveRadius as number) ?? DEFAULT_FLANK.arriveRadius,
    maxDuration: (data.flankMaxDuration as number) ?? DEFAULT_FLANK.maxDuration,
    speedMult: (data.flankSpeedMult as number) ?? DEFAULT_FLANK.speedMult
  };
}

/** Reads common patrol components and updates direction upon obstacle detection. */
export function readPatrolContext(
  world: World<CoreComponentRegistry>,
  entity: number,
  data: Record<string, unknown>,
  speedOverride?: number
): { direction: number; speed: number; sensor: { detectedPlayerEntity?: number } | undefined } {
  const patrol = world.getComponent(entity, "Patrol") as
    | { direction: number; startX: number; endX: number }
    | undefined;
  const gd = world.getComponent(entity, "GroundDetector") as
    | { hasWallAhead?: boolean; hasGroundAhead?: boolean }
    | undefined;
  const sensor = world.getComponent(entity, "PlayerSensor") as
    | { detectedPlayerEntity?: number }
    | undefined;
  const trans = world.getComponent(entity, "Transform");
  const speed = speedOverride ?? ((data.patrolSpeed as number) ?? 60);

  if (patrol) {
    if (gd && (gd.hasWallAhead || gd.hasGroundAhead === false)) {
      const mp = world.getMutableComponent(entity, "Patrol") as
        | { direction: number }
        | undefined;
      if (mp) mp.direction = -mp.direction;
    } else if (trans) {
      if (trans.x <= patrol.startX && patrol.direction < 0) {
        const mp = world.getMutableComponent(entity, "Patrol") as
          | { direction: number }
          | undefined;
        if (mp) mp.direction = 1;
      } else if (trans.x >= patrol.endX && patrol.direction > 0) {
        const mp = world.getMutableComponent(entity, "Patrol") as
          | { direction: number }
          | undefined;
        if (mp) mp.direction = -1;
      }
    }
  }

  const cur = world.getComponent(entity, "Patrol") as
    | { direction: number }
    | undefined;

  return {
    direction: cur?.direction ?? 1,
    speed,
    sensor
  };
}

/** Sets velocity vx to targetVx only if changed to avoid unnecessary component mutation calls. */
export function applyPatrolVelocity(
  world: World<CoreComponentRegistry>,
  entity: number,
  targetVx: number
): void {
  const vel = world.getComponent(entity, "Velocity");
  if (vel && vel.vx !== targetVx) {
    const mv = world.getMutableComponent(entity, "Velocity");
    if (mv) mv.vx = targetVx;
  }
}

function checkTargetDamageableAlert(
  world: World<CoreComponentRegistry>,
  sensor: { detectedPlayerEntity?: number } | undefined
): "Alert" | void {
  if (playerDetected(sensor) && sensor?.detectedPlayerEntity !== undefined) {
    if (canTakeDamage(world, sensor.detectedPlayerEntity)) {
      return "Alert";
    }
  }
}

/** Parameterized state factories for AI state machines */
function createRangedAttackState(defaultDuration: number, shootOnUpdate: boolean) {
  return {
    onEnter(world: World<CoreComponentRegistry>, entity: number, data: Record<string, unknown>) {
      zeroVx(world, entity);
      facePlayer(world, entity);
      tryEnemyShoot(world, entity, data);
    },
    onUpdate(
      world: World<CoreComponentRegistry>,
      entity: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      facePlayer(world, entity);
      if (shootOnUpdate) tryEnemyShoot(world, entity, data);
      return timed(data, "attackDuration", defaultDuration, elapsed, "Recovery");
    }
  };
}

function createSensorIdleState(
  defaultDuration: number,
  nextState = "Windup",
  onDetect?: (
    world: World<CoreComponentRegistry>,
    entity: number,
    data: Record<string, unknown>
  ) => void
) {
  return {
    onEnter(world: World<CoreComponentRegistry>, entity: number) {
      zeroVx(world, entity);
    },
    onUpdate(
      world: World<CoreComponentRegistry>,
      entity: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      const sensor = world.getComponent(entity, "PlayerSensor") as
        | { detectedPlayerEntity?: number }
        | undefined;
      if (playerDetected(sensor)) {
        if (onDetect) onDetect(world, entity, data);
        return "Alert";
      }
      return timed(data, "idleDuration", defaultDuration, elapsed, nextState);
    }
  };
}

function createIdleRecoveryState(defaultDuration: number, nextState = "Idle") {
  return {
    onEnter(world: World<CoreComponentRegistry>, entity: number, data: Record<string, unknown>) {
      zeroVx(world, entity);
      if (data.useFlank) flipFlankSide(data);
    },
    onUpdate(
      _w: World<CoreComponentRegistry>,
      _e: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      return timed(data, "recoveryDuration", defaultDuration, elapsed, nextState);
    }
  };
}

/** Estados Alert / Windup compartidos */
const alertWindup = {
  Alert: {
    onEnter(world: World<CoreComponentRegistry>, entity: number) {
      zeroVx(world, entity);
    },
    onUpdate(
      _w: World<CoreComponentRegistry>,
      _e: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      const next = data.useFlank ? "Flank" : "Windup";
      return timed(data, "alertDuration", 0.25, elapsed, next);
    }
  },
  Windup: {
    onEnter(world: World<CoreComponentRegistry>, entity: number) {
      zeroVx(world, entity);
      facePlayer(world, entity);
    },
    onUpdate(
      _w: World<CoreComponentRegistry>,
      _e: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      return timed(data, "windupDuration", 0.2, elapsed, "Attack");
    }
  },
  Flank: {
    onEnter(
      world: World<CoreComponentRegistry>,
      entity: number,
      data: Record<string, unknown>
    ) {
      computeFlankTarget(world, entity, data);
    },
    onUpdate(
      world: World<CoreComponentRegistry>,
      entity: number,
      data: Record<string, unknown>,
      elapsed: number
    ) {
      const cfg = flankConfigFromData(data);
      if (elapsed >= cfg.maxDuration) return "Windup";

      const sensor = world.getComponent(entity, "PlayerSensor") as
        | { detectedPlayerEntity?: number }
        | undefined;
      if (!playerDetected(sensor)) return "Patrol";

      const target = computeFlankTarget(world, entity, data, cfg);
      if (!target) return "Windup";

      const baseSpeed = (data.patrolSpeed as number) ?? 60;
      const speed = baseSpeed * cfg.speedMult;
      const arrived = steerTowardFlank(
        world,
        entity,
        target,
        speed,
        cfg.arriveRadius
      );

      if (data.canShoot) tryEnemyShoot(world, entity, data);

      if (arrived) return "Windup";
    }
  }
};

const HIT_REACTION_INTERRUPTION_TARGETS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  hr_walk: {
    Anticipation: "Recovery",
    Attack: "Recovery"
  },
  hr_charge: {
    Anticipation: "Recovery",
    Charge: "Recovery"
  }
};

const HIT_RUN_PENDING_INTERRUPTION_KEY = "_hitRunPendingInterruption";

export function registerHitRunStateMachines(
  world: World<CoreComponentRegistry>
): void {
  const registry = getOrCreateStateMachineRegistry(world);

  // ─── hr_walk ────────────────────────────────────────────────
  registry["hr_walk"] = {
    states: {
      Patrol: {
        onEnter(_w, _e, data) {
          data._lastPatrolElapsed = 0;
        },
        onUpdate(world, entity, data, elapsed) {
          const lastElapsed = (data._lastPatrolElapsed as number) ?? elapsed;
          const dt = Math.max(0, elapsed - lastElapsed);
          data._lastPatrolElapsed = elapsed;

          const cd = (data.attackCooldownRemaining as number) ?? 0;
          if (cd > 0) {
            data.attackCooldownRemaining = Math.max(0, cd - dt);
          }

          const { direction, speed, sensor } = readPatrolContext(world, entity, data);
          applyPatrolVelocity(world, entity, direction * speed);

          if (data.canShoot && playerDetected(sensor)) {
            tryEnemyShoot(world, entity, data);
          }

          if (shouldStartTelegraphedAttack(world, entity, data, DEFAULT_PATROL_ATTACK_CONFIG)) {
            return "Anticipation";
          }

          return checkTargetDamageableAlert(world, sensor);
        }
      },
      Anticipation: {
        onEnter(world, entity, data) {
          enterAnticipationState(world, entity, data, DEFAULT_PATROL_ATTACK_CONFIG.warningColor);
        },
        onUpdate(world, entity, data, elapsed) {
          return updateAnticipationState(
            world,
            entity,
            data,
            elapsed,
            DEFAULT_PATROL_ATTACK_CONFIG.anticipationSeconds,
            "Attack"
          );
        }
      },
      Attack: {
        onEnter(world, entity) {
          zeroVx(world, entity);
          facePlayer(world, entity);
          const dir = dirToPlayer(world, entity);
          enterActiveMeleeAttack(world, entity, dir, DEFAULT_PATROL_ATTACK_CONFIG, "enemy_melee");
        },
        onUpdate(world, entity, _data, elapsed) {
          zeroVx(world, entity);

          if (isEnemyInHitstun(world, entity)) {
            const melee = world.getMutableComponent(entity, "MeleeAttack") as MeleeAttackComponent | undefined;
            if (melee && melee.hitboxEntity >= 0 && world.hasEntity(melee.hitboxEntity)) {
              world.getCommandBuffer().removeEntity(melee.hitboxEntity);
              melee.hitboxEntity = -1;
            }
            return "Recovery";
          }

          if (elapsed >= DEFAULT_PATROL_ATTACK_CONFIG.activeSeconds) {
            return "Recovery";
          }
        }
      },
      Recovery: {
        onEnter(world, entity, data) {
          enterTelegraphedRecovery(world, entity, data);
          if (data.useFlank) flipFlankSide(data);
        },
        onUpdate(_w, _e, data, elapsed) {
          if (elapsed >= DEFAULT_PATROL_ATTACK_CONFIG.recoverySeconds) {
            data.attackCooldownRemaining = DEFAULT_PATROL_ATTACK_CONFIG.cooldownSeconds;
            return "Patrol";
          }
        }
      }
    }
  };

  // ─── hr_flank: especialista en pinza ─────────────────────────
  registry["hr_flank"] = {
    states: {
      Patrol: {
        onUpdate(world, entity, data) {
          const speedOverride = ((data.patrolSpeed as number) ?? 70) * 0.85;
          const { direction, speed, sensor } = readPatrolContext(world, entity, data, speedOverride);
          applyPatrolVelocity(world, entity, direction * speed);

          if (playerDetected(sensor)) return "Alert";
        }
      },
      ...alertWindup,
      Attack: {
        onEnter(world, entity, data) {
          facePlayer(world, entity);
          const speed = ((data.patrolSpeed as number) ?? 70) * 1.6;
          const dir = dirToPlayer(world, entity);
          const vel = world.getComponent(entity, "Velocity");
          if (vel) {
            const mv = world.getMutableComponent(entity, "Velocity");
            if (mv) mv.vx = dir * speed;
          }
          if (data.canShoot) tryEnemyShoot(world, entity, data);
        },
        onUpdate(_w, _e, data, elapsed) {
          return timed(data, "attackDuration", 0.35, elapsed, "Recovery");
        }
      },
      Recovery: {
        onEnter(world, entity, data) {
          zeroVx(world, entity);
          flipFlankSide(data);
        },
        onUpdate(world, entity, data, elapsed) {
          const sensor = world.getComponent(entity, "PlayerSensor") as
            | { detectedPlayerEntity?: number }
            | undefined;
          const dur = (data.recoveryDuration as number) ?? 0.3;
          if (elapsed >= dur) {
            return playerDetected(sensor) ? "Flank" : "Patrol";
          }
        }
      }
    }
  };

  // ─── hr_hop ─────────────────────────────────────────────────
  registry["hr_hop"] = {
    states: {
      Idle: createSensorIdleState(0.8, "Windup"),
      Alert: alertWindup.Alert,
      Windup: alertWindup.Windup,
      Attack: {
        onEnter(world, entity, data) {
          const jumpVel = (data.jumpVelocity as number) ?? 240;
          const speed = (data.patrolSpeed as number) ?? 80;
          let dir = dirToPlayer(world, entity);
          if (data.useFlank) {
            const target = computeFlankTarget(world, entity, data);
            if (target) {
              const self = world.getComponent(entity, "Transform");
              if (self) {
                const sx = self.worldX ?? self.x;
                dir = target.x >= sx ? 1 : -1;
              }
            }
          }
          const vel = world.getComponent(entity, "Velocity");
          if (vel) {
            const mv = world.getMutableComponent(entity, "Velocity");
            if (mv) {
              mv.vx = dir * speed;
            }
          }

          const elev = world.getMutableComponent(entity, "BeltElevation") as BeltElevationComponent | undefined;
          if (elev) {
            elev.vz = jumpVel;
            elev.grounded = false;
          }
        },
        onUpdate(world, entity, data, elapsed) {
          const elev = world.getComponent(entity, "BeltElevation") as BeltElevationComponent | undefined;
          const dur = (data.attackDuration as number) ?? 0.85;
          if ((elev?.grounded && elapsed > 0.12) || (elev && elev.z <= 0 && elapsed > 0.12) || elapsed >= dur) {
            return "Recovery";
          }
        }
      },
      Recovery: {
        onEnter(world, entity, data) {
          zeroVx(world, entity);
          if (data.useFlank) flipFlankSide(data);
        },
        onUpdate(_w, _e, data, elapsed) {
          return timed(data, "recoveryDuration", 0.35, elapsed, "Idle");
        }
      }
    }
  };

  // ─── hr_charge ──────────────────────────────────────────────
  registry["hr_charge"] = {
    states: {
      Idle: {
        onEnter(_w, _e, data) {
          zeroVx(_w, _e);
          data._lastIdleElapsed = 0;
        },
        onUpdate(world, entity, data, elapsed) {
          const lastElapsed = (data._lastIdleElapsed as number) ?? elapsed;
          const dt = Math.max(0, elapsed - lastElapsed);
          data._lastIdleElapsed = elapsed;

          const cd = (data.attackCooldownRemaining as number) ?? 0;
          if (cd > 0) {
            data.attackCooldownRemaining = Math.max(0, cd - dt);
          }

          if (shouldStartTelegraphedAttack(world, entity, data, DEFAULT_CHARGER_ATTACK_CONFIG)) {
            return "Anticipation";
          }

          const sensor = world.getComponent(entity, "PlayerSensor") as
            | { detectedPlayerEntity?: number }
            | undefined;

          return checkTargetDamageableAlert(world, sensor);
        }
      },
      Anticipation: {
        onEnter(world, entity, data) {
          enterAnticipationState(world, entity, data, DEFAULT_CHARGER_ATTACK_CONFIG.warningColor);
          const dir = dirToPlayer(world, entity);
          data.chargeDir = dir;

          const tr = world.getComponent(entity, "Transform");
          if (tr) {
            data.startChargeX = tr.worldX ?? tr.x;
          }
        },
        onUpdate(world, entity, data, elapsed) {
          const cfg = DEFAULT_CHARGER_ATTACK_CONFIG;
          const chargeDir = (data.chargeDir as number) ?? 1;

          const vel = world.getMutableComponent(entity, "Velocity");
          if (vel) {
            vel.vx = -chargeDir * (cfg.windupBacktrackDistance / cfg.anticipationSeconds);
          }

          const res = updateAnticipationState(
            world,
            entity,
            data,
            elapsed,
            cfg.anticipationSeconds,
            "Charge"
          );
          if (res === "Recovery") {
            zeroVx(world, entity);
          }
          return res;
        }
      },
      Charge: {
        onEnter(world, entity, data) {
          const cfg = DEFAULT_CHARGER_ATTACK_CONFIG;
          const chargeDir = (data.chargeDir as number) ?? dirToPlayer(world, entity);
          const render = world.getComponent(entity, "Render") as { color?: string } | undefined;
          spawnHitRunChargeCue(world, entity, chargeDir, render?.color ?? cfg.warningColor);

          const tr = world.getComponent(entity, "Transform");
          if (tr && data.startChargeX === undefined) {
            data.startChargeX = tr.worldX ?? tr.x;
          }

          const vel = world.getMutableComponent(entity, "Velocity");
          if (vel) {
            vel.vx = chargeDir * cfg.chargeSpeed;
          }

          enterActiveMeleeAttack(world, entity, chargeDir, cfg, "charger_melee");
        },
        onUpdate(world, entity, data, elapsed) {
          const cfg = DEFAULT_CHARGER_ATTACK_CONFIG;
          const chargeDir = (data.chargeDir as number) ?? 1;

          const vel = world.getMutableComponent(entity, "Velocity");
          if (vel && vel.vx !== chargeDir * cfg.chargeSpeed) {
            vel.vx = chargeDir * cfg.chargeSpeed;
          }

          if (isEnemyInHitstun(world, entity)) {
            return "Recovery";
          }

          const gd = world.getComponent(entity, "GroundDetector") as
            | { hasWallAhead?: boolean; hasGroundAhead?: boolean }
            | undefined;
          if (gd && (gd.hasWallAhead || gd.hasGroundAhead === false)) {
            return "Recovery";
          }

          const tr = world.getComponent(entity, "Transform");
          const startX = (data.startChargeX as number) ?? tr?.x ?? 0;
          if (tr) {
            const currentX = tr.worldX ?? tr.x;
            if (Math.abs(currentX - startX) >= cfg.maxChargeDistance) {
              return "Recovery";
            }
          }

          if (elapsed >= cfg.activeSeconds) {
            return "Recovery";
          }
        }
      },
      Recovery: {
        onEnter(world, entity, data) {
          enterTelegraphedRecovery(world, entity, data);
          data.startChargeX = undefined;
          if (data.useFlank) flipFlankSide(data);
        },
        onUpdate(_w, _e, data, elapsed) {
          if (elapsed >= DEFAULT_CHARGER_ATTACK_CONFIG.recoverySeconds) {
            data.attackCooldownRemaining = DEFAULT_CHARGER_ATTACK_CONFIG.cooldownSeconds;
            return "Idle";
          }
        }
      }
    }
  };

  // ─── hr_shooter ─────────────────────────────────────────────
  registry["hr_shooter"] = {
    states: {
      Idle: createSensorIdleState(1.0, "Idle", (world, entity, data) => {
        facePlayer(world, entity);
        tryEnemyShoot(world, entity, data);
      }),
      ...alertWindup,
      Attack: createRangedAttackState(0.5, true),
      Recovery: createIdleRecoveryState(0.6)
    }
  };

  // ─── hr_tank ────────────────────────────────────────────────
  registry["hr_tank"] = {
    states: {
      Idle: {
        onEnter(world, entity) {
          zeroVx(world, entity);
        },
        onUpdate(world, entity, data) {
          const sensor = world.getComponent(entity, "PlayerSensor") as
            | { detectedPlayerEntity?: number }
            | undefined;
          if (playerDetected(sensor)) {
            facePlayer(world, entity);
            return "Alert";
          }
          const { direction, speed } = readPatrolContext(world, entity, data, ((data.patrolSpeed as number) ?? 40) * 0.5);
          applyPatrolVelocity(world, entity, direction * speed);
        }
      },
      ...alertWindup,
      Attack: createRangedAttackState(0.15, false),
      Recovery: createIdleRecoveryState(0.8)
    }
  };

  // Freeze every Hit&Run enemy FSM transition while hitstun/stagger is active.
  // Cancellable melee states remember their Recovery transition and consume it
  // before the original callback can resume the interrupted action.
  const hitRunMachineIds = ["hr_walk", "hr_flank", "hr_hop", "hr_charge", "hr_shooter", "hr_tank"];
  for (const machineId of hitRunMachineIds) {
    const machine = registry[machineId];
    if (!machine) continue;
    for (const [stateId, state] of Object.entries(machine.states)) {
      const originalUpdate = state.onUpdate;
      if (!originalUpdate) continue;
      const interruptionTarget = HIT_REACTION_INTERRUPTION_TARGETS[machineId]?.[stateId];
      state.onUpdate = (world, entity, data, elapsed) => {
        const lockStartKey = "_hitRunImpactLockStartElapsed";
        const pausedKey = "_hitRunImpactPausedSeconds";

        if (isEnemyInHitstun(world, entity)) {
          if (interruptionTarget && typeof data[HIT_RUN_PENDING_INTERRUPTION_KEY] !== "string") {
            data[HIT_RUN_PENDING_INTERRUPTION_KEY] = interruptionTarget;
          }
          if (typeof data[lockStartKey] !== "number") {
            data[lockStartKey] = elapsed;
          }
          return;
        }

        const lockStart = data[lockStartKey];
        if (typeof lockStart === "number") {
          data[pausedKey] =
            ((data[pausedKey] as number) ?? 0) + Math.max(0, elapsed - lockStart);
          delete data[lockStartKey];
        }

        const pendingInterruption = data[HIT_RUN_PENDING_INTERRUPTION_KEY];
        if (typeof pendingInterruption === "string") {
          delete data[HIT_RUN_PENDING_INTERRUPTION_KEY];
          delete data[pausedKey];
          delete data[lockStartKey];
          return pendingInterruption;
        }

        const pausedSeconds = (data[pausedKey] as number) ?? 0;
        const nextState = originalUpdate(
          world,
          entity,
          data,
          Math.max(0, elapsed - pausedSeconds)
        );
        if (nextState !== undefined) {
          delete data[pausedKey];
          delete data[lockStartKey];
          delete data[HIT_RUN_PENDING_INTERRUPTION_KEY];
        }
        return nextState;
      };
    }
  }
}
