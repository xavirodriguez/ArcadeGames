import type { World, ComponentRegistry } from "./World";
import type { Entity } from "./Entity";
import type { HealthComponent, StateMachineComponent } from "./CoreComponents";
import type { InvulnerableComponent } from "../components/InvulnerableComponent";
import type { ComboComponent } from "../components/ComboComponent";

function upsertComponent<T extends { type: string }>(
  world: World<ComponentRegistry>,
  entity: Entity,
  component: T
): void {
  if (world.isUpdating) {
    world.getCommandBuffer().addComponent(entity, component as never);
  } else {
    world.addComponent(entity, component as never);
  }
}

/**
 * Synchronizes an entity's built-in `Health` component without manual boilerplate,
 * creating it if missing and clamping `current` to `[0, max]`.
 *
 * @public
 */
export function syncHealthComponent(
  world: World<ComponentRegistry>,
  entity: Entity,
  current: number,
  max?: number
): void {
  const existing = world.getMutableComponent(entity, "Health") as HealthComponent | undefined;
  if (existing) {
    if (max !== undefined) {
      existing.max = Math.max(0, max);
    }
    existing.current = Math.max(0, Math.min(existing.max, current));
    return;
  }
  const resolvedMax = Math.max(0, max ?? current);
  upsertComponent<HealthComponent>(world, entity, {
    type: "Health",
    current: Math.max(0, Math.min(resolvedMax, current)),
    max: resolvedMax,
  });
}

/**
 * Synchronizes an entity's `Invulnerable` component remaining seconds.
 *
 * @public
 */
export function syncInvulnerableComponent(
  world: World<ComponentRegistry>,
  entity: Entity,
  remaining: number
): void {
  const clamped = Math.max(0, remaining);
  const existing = world.getMutableComponent(entity, "Invulnerable") as
    | InvulnerableComponent
    | undefined;
  if (existing) {
    existing.remaining = clamped;
    return;
  }
  if (clamped > 0) {
    upsertComponent<InvulnerableComponent>(world, entity, {
      type: "Invulnerable",
      remaining: clamped,
    });
  }
}

/**
 * Synchronizes an entity's `StateMachine` active state and elapsed counters.
 *
 * @public
 */
export function syncStateMachineComponent(
  world: World<ComponentRegistry>,
  entity: Entity,
  currentState: string,
  elapsedInState = 0,
  machineId = "actor"
): void {
  const existing = world.getMutableComponent(entity, "StateMachine") as
    | StateMachineComponent
    | undefined;
  if (existing) {
    if (existing.currentState !== currentState) {
      existing.previousState = existing.currentState;
      existing.currentState = currentState;
    }
    existing.elapsedInState = elapsedInState;
    return;
  }
  upsertComponent<StateMachineComponent>(world, entity, {
    type: "StateMachine",
    currentState,
    elapsedInState,
    data: {},
    machineId,
    elapsedMs: elapsedInState * 1000,
  });
}

/**
 * Synchronizes an entity's `Combo` component for HUD/multiplier systems.
 *
 * @public
 */
export function syncComboComponent(
  world: World<ComponentRegistry>,
  entity: Entity,
  combo: number,
  timerRemaining: number,
  timerDuration = 2.0,
  multiplier = 1 + combo * 0.1
): void {
  const existing = world.getMutableComponent(entity, "Combo") as ComboComponent | undefined;
  if (existing) {
    existing.combo = Math.max(0, combo);
    existing.timerRemaining = Math.max(0, timerRemaining);
    existing.timerDuration = timerDuration;
    existing.multiplier = multiplier;
    return;
  }
  upsertComponent<ComboComponent>(world, entity, {
    type: "Combo",
    combo: Math.max(0, combo),
    multiplier,
    timerRemaining: Math.max(0, timerRemaining),
    timerDuration,
  });
}
