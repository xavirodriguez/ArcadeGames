import { useEffect, useState } from "react";
import { World } from "@tiny-aster/core";
import type { Theme } from "@tiny-aster/core";
import { ActiveMissionState } from "@/games/shared/missions/MissionTypes";
import { resolveMissionHudModel, MissionHudViewModel } from "@/games/shared/rendering/SharedMissionHUD";

interface UseMissionHudOptions {
  /** The ECS World instance (from game.getWorld()) */
  world: World<any> | null;
}

/**
 * Hook to subscribe to the active mission state and return a view model for HUD rendering.
 * Polls the world resource at ~15Hz (spec §10) since the engine pushes events
 * but we need a view model for React rendering.
 */
export function useMissionHud({ world }: UseMissionHudOptions): MissionHudViewModel | null {
  const [model, setModel] = useState<MissionHudViewModel | null>(null);

  useEffect(() => {
    if (!world) return;

    let mounted = true;

    const checkMission = () => {
      if (!mounted) return;
      const activeMission = world.getResource<ActiveMissionState>("ActiveMission");
      const theme = world.getResource<Theme>("Theme"); // THEME_RESOURCE_KEY from core
      if (activeMission) {
        setModel(resolveMissionHudModel(activeMission, theme));
      } else {
        setModel(null);
      }
    };

    // Poll at ~15Hz (66ms) per spec §10
    const interval = setInterval(checkMission, 66);
    checkMission();

    return () => {
      mounted = false;
      clearInterval(interval);
    };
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