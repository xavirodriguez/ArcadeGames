import { System, World, CoreComponentRegistry, EventRegistry } from "@arcadekernel/core";
import { getVFXState } from "./SharedVFXInternal";

export class KineticFlowSystem<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  constructor() {
    super();
  }

  public update(world: World<TComponents, TEvents>, _dt: number): void {
    const state = getVFXState(world);
    const accumulatorKey = "KineticAccumulator" as Extract<keyof TComponents, string>;
    const accumulators = world.query(accumulatorKey);

    if (accumulators.length === 0) return;

    let maxRatio = 0;
    for (let i = 0; i < accumulators.length; i++) {
      const acc = world.getComponent(accumulators[i], accumulatorKey) as CoreComponentRegistry["KineticAccumulator"] | undefined;
      if (acc && acc.maxEnergy > 0) {
        const ratio = acc.storedEnergy / acc.maxEnergy;
        if (ratio > maxRatio) {
          maxRatio = ratio;
        }
      }
    }

    state.kineticCharge = maxRatio;
  }
}
