import { World, Entity, ComponentRegistry, ComboComponent } from "@arcadekernel/core";

/**
 * Registry shape required by {@link applyComboKill}: a component registry
 * that declares a `Combo` component.
 *
 * @remarks
 * Intersects the base {@link ComponentRegistry} with the mandatory `Combo`
 * entry so the combo callback is typed as {@link ComboComponent} without
 * casts. Game registries (e.g. `AsteroidsComponentRegistry`,
 * `SpaceInvadersComponentRegistry`) satisfy this constraint by declaring
 * `Combo: ComboComponent`.
 * @public
 */
export type ComboRegistry = ComponentRegistry & { Combo: ComboComponent };

/**
 * Interface representing the configuration options for combo calculation.
 * @public
 */
export interface ComboConfig {
  COMBO_TIMEOUT?: number;
  MAX_MULTIPLIER?: number;
}

/**
 * Result returned by `applyComboKill`.
 * @public
 */
export interface ComboKillResult {
  nextCombo: number;
  nextMultiplier: number;
}

/**
 * Increments combo, resets timer, and calculates new multiplier for a kill event.
 * Reusable helper across arcade games (Space Invaders, Asteroids, etc.).
 *
 * @param world - ECS world whose component registry must declare `Combo`
 *   (see {@link ComboRegistry}).
 * @param comboEntity - ECS entity owning the `Combo` component to update.
 * @param config - Game configuration containing `COMBO_TIMEOUT` (ms) and `MAX_MULTIPLIER`.
 * @returns Object with updated `nextCombo` and `nextMultiplier`. When the entity
 *   has no `Combo` component, `World.mutateComponent` no-ops (returns `false`
 *   without running the updater) and the fallback `{ nextCombo: 1, nextMultiplier: 1 }`
 *   is returned with the world left unchanged.
 * @public
 */
export function applyComboKill<TRegistry extends ComboRegistry>(
  world: World<TRegistry>,
  comboEntity: Entity,
  config: ComboConfig
): ComboKillResult {
  let nextCombo = 1;
  let nextMultiplier = 1;

  // Inside the generic body, `Extract<keyof TRegistry, string>` stays deferred
  // and would reject the concrete "Combo" key (TS2345) and type the updater as
  // an unusable indexed access. Widen to the static ComboRegistry shape with a
  // plain structural assignment (not a cast): the updater callback is then
  // inferred as the registry's `Combo` entry (ComboComponent).
  const comboWorld: World<ComboRegistry> = world;

  comboWorld.mutateComponent(comboEntity, "Combo", (c) => {
    c.combo = (c.combo || 0) + 1;
    c.timerRemaining = (config.COMBO_TIMEOUT ?? 2000) / 1000;
    c.multiplier = Math.min(config.MAX_MULTIPLIER ?? 5, 1 + Math.floor(c.combo / 5));
    nextCombo = c.combo;
    nextMultiplier = c.multiplier;
  });

  return { nextCombo, nextMultiplier };
}