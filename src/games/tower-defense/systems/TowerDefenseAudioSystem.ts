import { SystemPhase, World } from "@arcadekernel/core";
import type { TowerDefenseComponentRegistry, TowerDefenseEventRegistry } from "../types/TowerDefenseTypes";
import { TowerDefenseEventBindingSystem } from "./TowerDefenseSystemUtils";

function play(world: World, name: string): void {
  if (world.isReSimulating) return;
  const bus = world.getEventBus();
  if (!bus) return;
  bus.emitDeferred("PlaySFX", { name });
}

/**
 * Maps TD domain events to shared arcade SFX ids.
 */
export class TowerDefenseAudioSystem extends TowerDefenseEventBindingSystem {
  readonly phase = SystemPhase.Presentation;

  protected override bindEvents(world: World<TowerDefenseComponentRegistry, TowerDefenseEventRegistry>): void {
    const bus = world.getEventBus();
    if (!bus) return;

    bus.on("tower:built", () => play(world, "menu_confirm"));
    bus.on("tower:sold", () => play(world, "menu_confirm"));
    bus.on("tower:upgraded", () => play(world, "score"));
    bus.on("creep:killed", () => play(world, "explosion_small"));
    bus.on("wave:started", () => play(world, "wave_start"));
    bus.on("wave:cleared", () => play(world, "score"));
  }
}
