import type { SpaceInvadersMod, SpaceInvadersThemeModule } from "./types";
import type { SpaceInvadersGameplayMod } from "@arcadekernel/games";

/** Keep the historical flat SpaceInvadersMod shape while modules migrate independently. */
export function createSpaceInvadersModFacade(
  theme: SpaceInvadersThemeModule,
  gameplay: SpaceInvadersGameplayMod
): SpaceInvadersMod {
  return {
    id: theme.id,
    displayName: theme.displayName,
    ...(theme.registerDrawers ? { registerDrawers: theme.registerDrawers } : {}),
    ...(theme.registerBackgroundEffects ? { registerBackgroundEffects: theme.registerBackgroundEffects } : {}),
    ...(gameplay.registerSystems ? { registerSystems: gameplay.registerSystems } : {}),
    theme,
    gameplay
  };
}
