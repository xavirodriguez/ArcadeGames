import type { Theme } from "@tiny-aster/core";
import type { SpaceInvadersMod, SpaceInvadersModId, SpaceInvadersThemeModule } from "./types";
import { classicMod } from "./classic/ClassicMod";
import { nauticalMod } from "./nautical/NauticalMod";
import {
  NAUTICAL_CONCEPT_PACK_IDS,
  resolveSpaceInvadersGameplayMod,
  resolveSpaceInvadersModId
} from "./gameplayRegistry";

/** Single canonical registry: each ID owns one bundle with independent theme/gameplay modules. */
const MODS: Record<SpaceInvadersModId, SpaceInvadersMod> = {
  classic: classicMod,
  nautical: nauticalMod
};

/** Resolve presentation from the one bundle registry, preserving legacy concept-pack aliases. */
export function resolveSpaceInvadersTheme(themeOrId?: Theme | string | null): SpaceInvadersThemeModule {
  const bundle = MODS[resolveSpaceInvadersModId(themeOrId)];
  return bundle.theme ?? bundle;
}

/** Backwards-compatible resolver for callers that consume the historical combined contract. */
export function resolveSpaceInvadersMod(themeOrId?: Theme | string | null): SpaceInvadersMod {
  return MODS[resolveSpaceInvadersModId(themeOrId)];
}

export {
  NAUTICAL_CONCEPT_PACK_IDS,
  resolveSpaceInvadersGameplayMod,
  resolveSpaceInvadersModId,
  classicMod,
  nauticalMod
};
