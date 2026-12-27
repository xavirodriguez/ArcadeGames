import type { Theme, ShapeDrawer, EffectDrawer, World } from "@arcadekernel/core";
import type { SpaceInvadersComponentRegistry, SpaceInvadersGameplayMod, SpaceInvadersModId } from "@arcadekernel/games";
import type { ThemeModuleDescriptor, AestheticBundle } from "../../shared/presentation/AestheticModules";

export type { SpaceInvadersGameplayMod, SpaceInvadersModId } from "@arcadekernel/games";

/** Presentation contract: Theme, Canvas/Skia drawers and background effects only. */
export interface SpaceInvadersThemeModule extends ThemeModuleDescriptor {
  readonly id: SpaceInvadersModId;
  registerDrawers?: (
    register: (
      backend: "canvas" | "skia",
      shape: string,
      drawer: ShapeDrawer<unknown, SpaceInvadersComponentRegistry>
    ) => void
  ) => void;
  registerBackgroundEffects?: (
    register: (
      backend: "canvas" | "skia",
      name: string,
      effect: EffectDrawer<unknown, SpaceInvadersComponentRegistry>
    ) => void
  ) => void;
  /** Optional: register presentation-only systems (visual effects that don't affect gameplay determinism). */
  registerPresentationSystems?: (world: World<SpaceInvadersComponentRegistry>) => void;
  /** Optional: preload theme-specific assets (e.g., sprite sheets) before first render. */
  preload?: () => Promise<void>;
}

/** Backwards-compatible combined contract consumed by older callers. */
export interface SpaceInvadersMod extends SpaceInvadersThemeModule, SpaceInvadersGameplayMod {
  readonly theme?: SpaceInvadersThemeModule;
  readonly gameplay?: SpaceInvadersGameplayMod;
}

export type SpaceInvadersAestheticBundle = AestheticBundle<SpaceInvadersThemeModule, SpaceInvadersGameplayMod>;
