import type { World } from "./World";
import type { Entity } from "./Entity";
import type {
  CoreComponentRegistry,
  HealthComponent,
  StateMachineComponent,
} from "./CoreComponents";
import type { InvulnerableComponent } from "../components/InvulnerableComponent";
import type { ComboComponent } from "../components/ComboComponent";

type SyncableComponent =
  | HealthComponent
  | InvulnerableComponent
  | StateMachineComponent
  | ComboComponent;

function upsertComponent(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  component: SyncableComponent
): void {
  if (world.isUpdating) {
    world.getCommandBuffer().addComponent(entity, component);
  } else {
    world.addComponent(entity, component);
  }
}

/**
 * Synchronizes an entity's built-in `Health` component without manual boilerplate,
 * creating it if missing and clamping `current` to `[0, max]`.
 *
 * @public
 */
export function syncHealthComponent(
  world: World<CoreComponentRegistry>,
  entity: Entity,
  current: number,
  max?: number
): void {
  const existing = world.getMutableComponent(entity, "Health");
  if (existing) {
    if (max !== undefined) {
      existing.max = Math.max(0, max);
    }
    existing.current = Math.max(0, Math.min(existing.max, current));
    return;
  }
  const resolvedMax = Math.max(0, max ?? current);
  upsertComponent(world, entity, {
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
  world: World<CoreComponentRegistry>,
  entity: Entity,
  remaining: number
): void {
  const clamped = Math.max(0, remaining);
  const existing = world.getMutableComponent(entity, "Invulnerable");
  if (existing) {
    existing.remaining = clamped;
    return;
  }
  if (clamped > 0) {
    upsertComponent(world, entity, {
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
  world: World<CoreComponentRegistry>,
  entity: Entity,
  currentState: string,
  elapsedInState = 0,
  machineId = "actor"
): void {
  const existing = world.getMutableComponent(entity, "StateMachine");
  if (existing) {
    if (existing.currentState !== currentState) {
      existing.previousState = existing.currentState;
      existing.currentState = currentState;
    }
    existing.elapsedInState = elapsedInState;
    return;
  }
  upsertComponent(world, entity, {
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
  world: World<CoreComponentRegistry>,
  entity: Entity,
  combo: number,
  timerRemaining: number,
  timerDuration = 2.0,
  multiplier = 1 + combo * 0.1
): void {
  const existing = world.getMutableComponent(entity, "Combo");
  if (existing) {
    existing.combo = Math.max(0, combo);
    existing.timerRemaining = Math.max(0, timerRemaining);
    existing.timerDuration = timerDuration;
    existing.multiplier = multiplier;
    return;
  }
  upsertComponent(world, entity, {
    type: "Combo",
    combo: Math.max(0, combo),
    multiplier,
    timerRemaining: Math.max(0, timerRemaining),
    timerDuration,
  });
}
