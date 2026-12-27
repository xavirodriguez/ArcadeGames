import type { World, Renderer, ShapeDrawer, EffectDrawer } from "@arcadekernel/core";
import type { SpaceInvadersComponentRegistry } from "../types/SpaceInvadersTypes";

/** Stable IDs kept for config and concept-pack compatibility. */
export type SpaceInvadersModId = "classic" | "nautical";

/**
 * Contrato de gameplay de un mod (solo simulación, sin renderer).
 * Extraído de `mods/types.ts` de la app en el Paso 2.3: la parte de tema/
 * presentación permanece en la app y satisface `SpaceInvadersThemeModuleLike`
 * estructuralmente.
 */
export interface SpaceInvadersGameplayMod {
  readonly id: SpaceInvadersModId;
  registerSystems?: (world: World<SpaceInvadersComponentRegistry>) => void;
}

/** Forma mínima del theme module que la simulación necesita (estructural). */
export interface SpaceInvadersThemeModuleLike {
  readonly id: SpaceInvadersModId;
  preload?: () => Promise<void>;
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
  registerPresentationSystems?: (world: World<SpaceInvadersComponentRegistry>) => void;
}

/** Registra systems de presentación (p. ej. KineticFlow) desde la app. */
export type RegisterPresentationSystems = (world: World<SpaceInvadersComponentRegistry>) => void;

/** Resuelve el theme module de presentación activo (lo registra la app). */
export const SPACE_INVADERS_THEME_MODULE_RESOLVER_RESOURCE = "SpaceInvadersThemeModuleResolver";
export type SpaceInvadersThemeModuleResolver = (themeOrId?: unknown) => SpaceInvadersThemeModuleLike;

/** Hook de registro de drawers/efectos sobre un Renderer (lo registra la app). */
export const SPACE_INVADERS_RENDERER_HOOK_RESOURCE = "SpaceInvadersRendererHook";
export type SpaceInvadersRendererHook = (
  renderer: Renderer<SpaceInvadersComponentRegistry>,
  world: World<SpaceInvadersComponentRegistry>
) => Promise<void> | void;
