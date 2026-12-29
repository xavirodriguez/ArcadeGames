import { System, SystemPhase } from "@arcadekernel/core";
import type { CoreComponentRegistry, EventRegistry, World } from "@arcadekernel/core";

export const HitStopPriority = {
  LOW: 5,
  NORMAL: 10,
  HIGH: 20,
  CRITICAL: 30,
} as const;

export type HitStopPriority = (typeof HitStopPriority)[keyof typeof HitStopPriority];

export const JUICE_HIT_STOP_POLICY_RESOURCE = "JuiceHitStopPolicy";
const HIT_STOP_COOLDOWN_SECONDS = 0.05;
const JUICE_FREEZE_SOURCE = "juice";

export interface JuiceHitStopPolicyState {
  /** Priority of the active or most recently completed Juice-owned freeze. */
  priority: number;
  /** Anti-chaining cooldown in seconds. GameplayFreeze remains the only active duration clock. */
  cooldownRemaining: number;
  /** True while a Juice-owned GameplayFreeze is active. */
  active: boolean;
}

/**
 * Explicit outcome returned by {@link requestHitStopWithOutcome} so callers can
 * distinguish missing registration, invalid inputs, priority arbitration, and cooldown.
 */
export type HitStopOutcome =
  | "accepted"
  | "system-unavailable"
  | "invalid-arguments"
  | "rejected-by-priority"
  | "rejected-by-cooldown";

/**
 * Minimal structural view of a `World` required by hit-stop helpers.
 * Avoids forcing callers with generic `World<ComponentRegistry>` instances to cast.
 */
export interface HitStopWorldView {
  readonly schedule: { getSystems(): readonly unknown[] };
  isSnapshotResourceRegistered(key: string): boolean;
  registerSnapshotResource(key: string): void;
  getResource<T = unknown>(key: string): T | undefined;
  setResource(key: string, value: unknown): void;
}

function ensureHitStopPolicy(world: HitStopWorldView): JuiceHitStopPolicyState {
  if (!world.isSnapshotResourceRegistered(JUICE_HIT_STOP_POLICY_RESOURCE)) {
    world.registerSnapshotResource(JUICE_HIT_STOP_POLICY_RESOURCE);
  }

  let policy = world.getResource<JuiceHitStopPolicyState>(JUICE_HIT_STOP_POLICY_RESOURCE);
  if (!policy) {
    policy = { priority: 0, cooldownRemaining: 0, active: false };
    world.setResource(JUICE_HIT_STOP_POLICY_RESOURCE, policy);
  }
  return policy;
}

const MISSING_HIT_STOP_SYSTEM_MESSAGE =
  "[HitStopSystem] requestHitStop rejected: no HitStopSystem is registered on this world. " +
  "Register it during game boot (directly or via registerSharedJuiceSystems) before requesting hit-stop.";

/**
 * Registration is an explicit precondition of the Juice temporal contract.
 * `World.schedule.getSystems()` is the canonical source of truth; no proxy resource
 * or artificial marker is introduced.
 */
export function isHitStopSystemRegistered(world: Pick<HitStopWorldView, "schedule">): boolean {
  return world.schedule.getSystems().some((system) => system instanceof HitStopSystem);
}

export function isHitStopActive(world: Pick<HitStopWorldView, "getResource">): boolean {
  const freeze = world.getResource<{ source?: string }>("GameplayFreeze");
  // The scheduler removes an expired freeze after all phases, so source ownership
  // remains observable for the complete expiry tick.
  return freeze?.source === JUICE_FREEZE_SOURCE;
}

/**
 * Requests a deterministic gameplay freeze through the core scheduler and returns
 * a typed outcome explaining acceptance or the exact rejection reason.
 */
export function requestHitStopWithOutcome(
  world: HitStopWorldView,
  durationMs: number,
  priority: HitStopPriority | number = HitStopPriority.NORMAL
): HitStopOutcome {
  // Reject before touching any state: without HitStopSystem nobody can advance the
  // policy out of `active` or drain its cooldown, which would strand the arbitration.
  if (!isHitStopSystemRegistered(world)) {
    console.warn(MISSING_HIT_STOP_SYSTEM_MESSAGE);
    return "system-unavailable";
  }

  if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(priority)) {
    return "invalid-arguments";
  }

  const policy = ensureHitStopPolicy(world);
  const durationSeconds = durationMs / 1000;
  const freeze = world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze");
  const freezeIsActive = freeze !== undefined &&
    (freeze.remaining === undefined || freeze.remaining > 0);
  const isOwnedJuiceFreeze = policy.active &&
    freeze?.source === JUICE_FREEZE_SOURCE &&
    typeof freeze.remaining === "number" &&
    freeze.remaining > 0;

  if (freezeIsActive) {
    if (!isOwnedJuiceFreeze || priority <= policy.priority) {
      return "rejected-by-priority";
    }

    // Higher priority replaces the one canonical scheduler countdown.
    freeze.remaining = durationSeconds;
    policy.priority = priority;
    return "accepted";
  }

  // A freeze may have been removed by another owner between policy ticks.
  // Start cooldown once, then allow only a strictly higher priority to bypass it.
  if (policy.active) {
    policy.active = false;
    policy.cooldownRemaining = HIT_STOP_COOLDOWN_SECONDS;
  }

  if (policy.cooldownRemaining > 0 && priority <= policy.priority) {
    return "rejected-by-cooldown";
  }

  world.setResource("GameplayFreeze", {
    remaining: durationSeconds,
    source: JUICE_FREEZE_SOURCE
  });
  policy.active = true;
  policy.priority = priority;
  policy.cooldownRemaining = 0;
  return "accepted";
}

/**
 * Requests a deterministic gameplay freeze through the core scheduler.
 * Register HitStopSystem at game boot (directly or through registerSharedJuiceSystems)
 * so the snapshot-backed anti-chaining cooldown advances after the freeze expires.
 *
 * Priority/cooldown arbitration is snapshot state; the effective duration lives
 * exclusively in GameplayFreeze. Existing freezes owned by other systems are
 * never shortened or replaced by Juice.
 */
export function requestHitStop(
  world: HitStopWorldView,
  durationMs: number,
  priority: HitStopPriority | number = HitStopPriority.NORMAL
): boolean {
  return requestHitStopWithOutcome(world, durationMs, priority) === "accepted";
}

export class HitStopSystem<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  constructor() {
    super();
    // It must continue to observe GameplayFreeze expiry and advance cooldown
    // while the scheduler has frozen the gameplay phases.
    this.runsWhileFrozen = true;
  }

  public override onRegister(world: World<TComponents, TEvents>): void {
    ensureHitStopPolicy(world);
  }

  public override update(world: World<TComponents, TEvents>, dt: number): void {
    const policy = ensureHitStopPolicy(world);
    const freeze = world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze");
    const ownsActiveFreeze = policy.active &&
      freeze?.source === JUICE_FREEZE_SOURCE &&
      (freeze.remaining === undefined || freeze.remaining > 0);

    if (policy.active && !ownsActiveFreeze) {
      // Schedule has already decremented the canonical freeze before phases.
      // Reaching zero here starts cooldown; this system never decrements duration.
      policy.active = false;
      policy.cooldownRemaining = HIT_STOP_COOLDOWN_SECONDS;
      return;
    }

    if (!policy.active && policy.cooldownRemaining > 0) {
      const nextRemaining = policy.cooldownRemaining - dt;
      if (nextRemaining <= 1e-5) {
        policy.cooldownRemaining = 0;
        policy.priority = 0;
      } else {
        policy.cooldownRemaining = nextRemaining;
      }
    }
  }
}

/**
 * Minimal structural view of a `World` allowing {@link registerHitStopSystem} to
 * register `HitStopSystem` without forcing casts on generic `World<ComponentRegistry>` callers.
 */
export interface HitStopRegistrableWorldView extends HitStopWorldView {
  addSystem(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    system: HitStopSystem<any, any>,
    options: { phase: SystemPhase; priority: number }
  ): void;
}

/**
 * Registra `HitStopSystem` en el mundo (Simulation, prioridad 100) si aún no
 * está. Idempotente. Es el camino headless: la simulación no necesita la
 * capa de presentación para registrar la política autoritativa de hit-stop.
 */
export function registerHitStopSystem(world: HitStopRegistrableWorldView): void {
  if (isHitStopSystemRegistered(world)) return;
  world.addSystem(new HitStopSystem(), {
    phase: SystemPhase.Simulation,
    priority: 100,
  });
}
