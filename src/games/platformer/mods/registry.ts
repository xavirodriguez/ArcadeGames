import type { Theme } from "@tiny-aster/core";
import type { PlatformerThemeModule, PlatformerThemeId } from "./types";
import { classicTheme } from "./classic/ClassicTheme";
import { sumiETheme } from "./sumi-e/SumiETheme";

const THEMES: Record<PlatformerThemeId, PlatformerThemeModule> = {
  classic: classicTheme,
  "sumi-e": sumiETheme
};

export function resolvePlatformerTheme(themeOrId?: Theme | string | null): PlatformerThemeModule {
  const id = typeof themeOrId === "string" ? themeOrId : themeOrId?.id;
  if (id === "sumi-e") {
    return THEMES["sumi-e"];
  }
  return THEMES.classic;
}

export { classicTheme, sumiETheme, THEMES };
