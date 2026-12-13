import { useEffect, useState } from "react";
import { World } from "@tiny-aster/core";
import type { Theme } from "@tiny-aster/core";
import { ActiveMissionState } from "@/games/shared/missions/MissionTypes";
import { resolveMissionHudModel, MissionHudViewModel } from "@/games/shared/rendering/SharedMissionHUD";

/**
 * The mission HUD source world: either a World value (safe only while the
 * world identity is constant for the consumer's lifetime) or a lazy getter
 * (ST-012). Prefer a memoized `() => game.getWorld()` getter when the caller
 * can restart the game: `BaseGame.restart()` swaps the World instance, and
 * the getter form resolves the current world on every poll tick instead of
 * polling the torn-down one until the next render.
 */
export type MissionHudWorld = World<any> | (() => World<any> | null) | null;

interface UseMissionHudOptions {
  /** The ECS World (from game.getWorld()) or a lazy getter resolving it. */
  world: MissionHudWorld;
}

export function resolveMissionHudWorld(world: MissionHudWorld): World<any> | null {
  return typeof world === "function" ? (world as () => World<any> | null)() : world;
}

/** Single poll tick: reads the current world and emits the HUD view model. */
export function pollMissionHudWorld(
  getWorld: () => World<any> | null | undefined,
  emit: (model: MissionHudViewModel | null) => void,
): void {
  const world = getWorld();
  if (!world) {
    emit(null);
    return;
  }
  const activeMission = world.getResource<ActiveMissionState>("ActiveMission");
  const theme = world.getResource<Theme>("Theme"); // THEME_RESOURCE_KEY from core
  emit(activeMission ? resolveMissionHudModel(activeMission, theme) : null);
}

/**
 * Polls the mission resources at ~15Hz (66ms, spec §10) since the engine
 * pushes events but we need a view model for React rendering. The getter is
 * invoked on every tick, so a world swapped by `restart()` is picked up
 * immediately. Returns the cleanup function.
 */
export function createMissionHudPoller(options: {
  getWorld: () => World<any> | null | undefined;
  onModel: (model: MissionHudViewModel | null) => void;
  intervalMs?: number;
}): () => void {
  let mounted = true;
  const checkMission = () => {
    if (!mounted) return;
    pollMissionHudWorld(options.getWorld, options.onModel);
  };

  checkMission();
  const interval = setInterval(checkMission, options.intervalMs ?? 66);

  return () => {
    mounted = false;
    clearInterval(interval);
  };
}

/**
 * Hook to subscribe to the active mission state and return a view model for HUD rendering.
 */
export function useMissionHud({ world }: UseMissionHudOptions): MissionHudViewModel | null {
  const [model, setModel] = useState<MissionHudViewModel | null>(null);

  useEffect(() => {
    return createMissionHudPoller({
      getWorld: () => resolveMissionHudWorld(world),
      onModel: setModel,
    });
  }, [world]);

  return model;
}

/**
 * Hook variant that only returns true/false for mission active state
 * Useful for conditional rendering without full view model
 */
export function useHasActiveMission({ world }: UseMissionHudOptions): boolean {
  const model = useMissionHud({ world });
  return model !== null;
}
