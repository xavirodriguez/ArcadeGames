import { useEffect, useState } from "react";
import type { Theme } from "@arcadekernel/core";
import { ActiveMissionState } from "@/games/shared/missions/MissionTypes";
import { resolveMissionHudModel, MissionHudViewModel } from "@/games/shared/rendering/SharedMissionHUD";

/**
 * Minimal world surface the mission HUD needs: resource reads only. Any
 * `World<T>` satisfies this contract structurally — its `getResource`
 * signature matches — so consumers never drag the ECS class generic into
 * the hook's type space.
 */
export interface MissionHudWorldView {
  getResource<T = unknown>(name: string): T | undefined;
}

/**
 * The mission HUD source world: either a world view (safe only while the
 * world identity is constant for the consumer's lifetime) or a lazy getter
 * (ST-012). Prefer a memoized `() => game.getWorld()` getter when the caller
 * can restart the game: `BaseGame.restart()` swaps the World instance, and
 * the getter form resolves the current world on every poll tick instead of
 * polling the torn-down one until the next render.
 */
export type MissionHudWorld = MissionHudWorldView | (() => MissionHudWorldView | null) | null;

interface UseMissionHudOptions {
  /** The ECS World (from game.getWorld()) or a lazy getter resolving it. */
  world: MissionHudWorld;
}

export function resolveMissionHudWorld(world: MissionHudWorld): MissionHudWorldView | null {
  return typeof world === "function" ? world() : world;
}

/** Single poll tick: reads the current world and emits the HUD view model. */
export function pollMissionHudWorld(
  getWorld: () => MissionHudWorldView | null | undefined,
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
  getWorld: () => MissionHudWorldView | null | undefined;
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
