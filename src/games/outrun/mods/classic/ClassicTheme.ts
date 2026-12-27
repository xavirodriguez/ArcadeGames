import type { Theme } from "@arcadekernel/core";
import type { OutrunThemeModule } from "../types";
import { resolveOutrunTrafficVehicleKind } from "../../rendering/OutrunVehicleArtwork";
import {
  drawOutrunRoad,
  drawOutrunCar,
  drawOutrunRacer,
  drawOutrunHud
} from "../../rendering/OutrunCanvasVisuals";
import {
  drawSkiaOutrunRoad,
  drawSkiaOutrunCar,
  drawSkiaOutrunRacer,
  drawSkiaOutrunHud
} from "../../rendering/OutrunSkiaVisuals";

/**
 * Classic Outrun visual mod (cars, asphalt, palm/pine/cactus/tree decor).
 * Replicates the original default visual behavior pixel-for-pixel.
 *
 * @public
 */
export const classicTheme: OutrunThemeModule = {
  id: "classic",
  displayName: "Classic Outrun",

  createTheme(baseTheme: Theme): Theme {
    return baseTheme;
  },

  registerDrawers(register) {
    register("canvas", "road", drawOutrunRoad);
    register("canvas", "outrun_car", drawOutrunCar);
    register("canvas", "outrun_racer", drawOutrunRacer);

    register("skia", "road", drawSkiaOutrunRoad);
    register("skia", "outrun_car", drawSkiaOutrunCar);
    register("skia", "outrun_racer", drawSkiaOutrunRacer);
  },

  registerBackgroundEffects(register) {
    register("canvas", "outrun_hud", drawOutrunHud);
    register("skia", "outrun_hud", drawSkiaOutrunHud);
  },

  resolveScenarioDecorKind(scenarioId: string, slotHash: number): string {
    if (scenarioId === "coast" || scenarioId === "classic_coast") {
      return slotHash > 0.35 ? "palm" : "lighthouse";
    } else if (scenarioId === "desert" || scenarioId === "classic_desert") {
      return slotHash > 0.42 ? "cactus" : "dry_shrub";
    } else if (scenarioId === "mountain" || scenarioId === "classic_mountain") {
      return slotHash > 0.66 ? "tree" : slotHash > 0.33 ? "pine" : "rock";
    }
    return "tree";
  },

  resolveRoadsideKind(kind: string): string {
    const KNOWN: Record<string, string> = {
      tree: "tree", pine: "pine", rock: "rock", palm: "palm",
      lighthouse: "lighthouse", cactus: "cactus", dry_shrub: "dry_shrub",
      wind_tower: "wind_tower", cypress: "cypress", stone_wall: "stone_wall",
      city_lamp: "city_lamp", wall: "stone_wall",
      lamp: "city_lamp", shrub: "dry_shrub"
    };
    return KNOWN[kind] ?? "dry_shrub";
  },

  resolveTrafficVehicleShape(styleIndex: number): string {
    return resolveOutrunTrafficVehicleKind(styleIndex);
  }
};
