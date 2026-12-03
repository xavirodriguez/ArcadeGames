import type { Theme } from "@tiny-aster/core";
import type { SpaceInvadersMod, SpaceInvadersModId, SpaceInvadersThemeModule, SpaceInvadersGameplayMod } from "./types";
import { createSpaceInvadersModFacade } from "./createVisualModFacade";
import { classicMod } from "./classic/ClassicMod";
import { nauticalMod } from "./nautical/NauticalMod";

/** Canonical set of concept pack IDs that enable the nautical theme. */
export const NAUTICAL_CONCEPT_PACK_IDS = new Set(["aqui_hay_dragones", "nautical-chart"]);

/** Single canonical registry: each ID owns one bundle with independent theme/gameplay modules. */
const MODS: Record<SpaceInvadersModId, SpaceInvadersMod> = {
  classic: classicMod,
  nautical: nauticalMod
};

function resolveId(themeOrId?: Theme | string | null): SpaceInvadersModId {
  if (typeof themeOrId === "string") {
    const id = themeOrId;
    if (id === "nautical" || NAUTICAL_CONCEPT_PACK_IDS.has(id)) {
      return "nautical";
    }
    if (id !== "classic") {
      console.warn(`[SpaceInvaders] Unknown mod/concept-pack ID: "${id}". Falling back to "classic".`);
    }
    return "classic";
  }
  const conceptId = themeOrId?.conceptPack?.id;
  if (typeof conceptId === "string") {
    if (NAUTICAL_CONCEPT_PACK_IDS.has(conceptId)) {
      return "nautical";
    }
    if (conceptId !== "classic") {
      console.warn(`[SpaceInvaders] Unknown conceptPack.id: "${conceptId}". Falling back to "classic".`);
    }
  }
  return "classic";
}

/** Resolve presentation from the one bundle registry, preserving legacy concept-pack aliases. */
export function resolveSpaceInvadersTheme(themeOrId?: Theme | string | null): SpaceInvadersThemeModule {
  const bundle = MODS[resolveId(themeOrId)];
  return bundle.theme ?? bundle;
}

/** Resolve gameplay systems from the same bundle registry. */
export function resolveSpaceInvadersGameplayMod(themeOrId?: Theme | string | null): SpaceInvadersGameplayMod {
  const bundle = MODS[resolveId(themeOrId)];
  return bundle.gameplay ?? bundle;
}

/** Backwards-compatible resolver for callers that consume the historical combined contract. */
export function resolveSpaceInvadersMod(themeOrId?: Theme | string | null): SpaceInvadersMod {
  return MODS[resolveId(themeOrId)];
}

export { classicMod, nauticalMod };
