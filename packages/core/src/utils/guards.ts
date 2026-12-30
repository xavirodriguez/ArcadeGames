import type { World } from "../ecs/World";
import type { ComponentRegistry } from "../ecs/Component";
import type { CoreComponentRegistry } from "../ecs/CoreComponents";
import type { IAudioPlayer } from "../audio/IAudioPlayer";

/**
 * Shared, semantically-neutral guard and contract helpers for the core engine.
 *
 * @remarks
 * `isRecord` here is intentionally permissive: it accepts any non-null object,
 * including arrays. Callers that need to exclude arrays (e.g. visual-composition
 * payloads) should use a dedicated, stricter helper instead of changing this one.
 *
 * @public
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Narrows an unknown value to a defined (non-null, non-undefined) value.
 * @public
 */
export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/**
 * Narrows an unknown value to a string.
 * @public
 */
export function isString(value: unknown): value is string {
  return typeof value === "string";
}

/**
 * Retrieves the audio player registered on the world as the `"Audio"` resource,
 * typed as `IAudioPlayer`. Centralises the single typed access point so gameplay
 * systems do not need to fall back to `(world as any).audio` or
 * `(world as unknown as { audio?: ... }).audio`.
 *
 * @remarks `BaseGame` registers `this.audio` (an `IAudioPlayer`) as the `"Audio"`
 * resource during `init()`, so this helper is the canonical way for systems to
 * reach the audio player without duck-typing the world.
 * @public
 */
export function getAudioPlayer(world: World): IAudioPlayer | undefined {
  return world.getResource<IAudioPlayer>("Audio");
}

/**
 * Narrows a generically-typed world to `World<CoreComponentRegistry>` so that
 * systems can query core component keys (`"Transform"`, `"Collider"`, …) without
 * repeating `world as unknown as World<CoreComponentRegistry>`.
 *
 * @remarks Many engine systems are declared generic over `TComponents extends ComponentRegistry`,
 * but in practice operate on the core component set.
 * TypeScript rejects `world.query("Transform", "Collider")` on a generic world
 * because `"Transform"` may not be a key of `TComponents`. This helper
 * concentrates the single, documented cast in one place instead of spreading it
 * across every system that needs it.
 * @public
 */
export function asCoreWorld<TComponents extends ComponentRegistry>(
  world: World<TComponents>
): World<CoreComponentRegistry> {
  return world as unknown as World<CoreComponentRegistry>;
}

/**
 * Compile-time contract describing the allowed outgoing transitions for each state.
 *
 * @remarks
 * Every state in the union must have an entry. Both the table and each list of
 * allowed target states are readonly so owners can define transition rules
 * without exposing mutable collections.
 *
 * @public
 */
export type TransitionTable<TState extends string> = Readonly<
  Record<TState, readonly TState[]>
>;

/**
 * Checks whether a state transition is allowed by a transition table.
 *
 * @remarks
 * This helper is pure: it does not mutate the current state, perform side effects,
 * or decide how callers should handle a rejected transition. Repeating the
 * current state is not implicitly allowed; owners that model repeated states as
 * no-ops should handle that before calling this function.
 *
 * @param currentState - State from which the transition would start.
 * @param nextState - Target state.
 * @param transitions - Complete mapping of states to their allowed targets.
 * @returns Whether the target appears in the current state's allowed targets.
 * @public
 */
export function canTransition<TState extends string>(
  currentState: TState,
  nextState: TState,
  transitions: TransitionTable<TState>
): boolean {
  return transitions[currentState].includes(nextState);
}
