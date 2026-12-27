import type { Theme } from "@arcadekernel/core";
import type { SpaceInvadersGameplayMod, SpaceInvadersModId } from "./types";
import { NAUTICAL_CONCEPT_PACK_IDS } from "./constants";
import { classicGameplayMod } from "./classic/ClassicGameplayMod";
import { nauticalGameplayMod } from "./nautical/NauticalGameplayMod";

export { NAUTICAL_CONCEPT_PACK_IDS };

const GAMEPLAY_MODS: Record<SpaceInvadersModId, SpaceInvadersGameplayMod> = {
  classic: classicGameplayMod,
  nautical: nauticalGameplayMod
};

/** Resolve canonical mod ID without importing presentation/theme modules. */
export function resolveSpaceInvadersModId(themeOrId?: Theme | string | null): SpaceInvadersModId {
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

/** Resolve pure gameplay systems independently from renderer/sprite presentation modules. */
export function resolveSpaceInvadersGameplayMod(themeOrId?: Theme | string | null): SpaceInvadersGameplayMod {
  return GAMEPLAY_MODS[resolveSpaceInvadersModId(themeOrId)];
}

export { classicGameplayMod, nauticalGameplayMod };
