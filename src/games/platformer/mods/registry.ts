import type { Theme } from "@arcadekernel/core";
import type { PlatformerThemeModule, PlatformerThemeId } from "./types";
import { classicTheme } from "./classic/ClassicTheme";
import { sumiETheme } from "./sumi-e/SumiETheme";

const THEMES: Record<PlatformerThemeId, PlatformerThemeModule> = {
  classic: classicTheme,
  "sumi-e": sumiETheme
};

export function resolvePlatformerTheme(themeOrId?: Theme | string | null): PlatformerThemeModule {
  if (typeof themeOrId === "string" && themeOrId === "sumi-e") {
    return THEMES["sumi-e"];
  }
  return THEMES.classic;
}

export { classicTheme, sumiETheme, THEMES };
