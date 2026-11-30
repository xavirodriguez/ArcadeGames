/**
 * registerSharedJuiceSystems.ts
 * One-call registration of deterministic hit-stop policy and shared Juice presentation systems.
 *
 * Games that already call registerSharedVFX should also call this during system setup
 * so hit-stop cooldown policy advances through freezes and kinetic charge is mirrored into VFX state.
 */

import { SystemPhase, type World, type CoreComponentRegistry } from "@tiny-aster/core";
import { HitStopSystem, isHitStopSystemRegistered } from "./HitStopSystem";
import { KineticFlowSystem } from "./KineticFlowSystem";

export interface RegisterSharedJuiceSystemsOptions {
  /**
   * Register HitStopSystem. This is authoritative simulation state, not presentation:
   * any world whose producers can request hit-stop must register it, including headless
   * server worlds. Default true.
   */
  hitStop?: boolean;
  /** Register KineticFlowSystem (needs KineticAccumulator components). Default true. */
  kineticFlow?: boolean;
}

/**
 * Registers HitStopSystem (and optionally KineticFlowSystem) on the world.
 *
 * Idempotent: each system is registered at most once per world, checked by system
 * type against `world.schedule.getSystems()`. This lets the authoritative game
 * bootstrap and any legacy scene path call it without duplicating instances
 * (a duplicate HitStopSystem would advance the cooldown twice per tick).
 *
 * Hit-stop policy runs in Simulation and is snapshot-backed; KineticFlow remains
 * a presentation-side mirror and does not affect gameplay RNG.
 *
 * HitStopSystem.onRegister initializes JuiceHitStopPolicy immediately, so the snapshot
 * resource key set is stable from the first tick instead of appearing on first impact.
 */
export function registerSharedJuiceSystems<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry
>(
  world: World<TComponents>,
  options: RegisterSharedJuiceSystemsOptions = {}
): void {
  const { hitStop = true, kineticFlow = true } = options;

  if (hitStop && !isHitStopSystemRegistered(world)) {
    world.addSystem(new HitStopSystem<TComponents>(), {
      phase: SystemPhase.Simulation,
      priority: 100 // advance authoritative policy before gameplay systems
    });
  }

  if (kineticFlow && !world.schedule.getSystems().some((s) => s instanceof KineticFlowSystem)) {
    world.addSystem(new KineticFlowSystem<TComponents>(), {
      phase: SystemPhase.Presentation,
      priority: -40
    });
  }
}
