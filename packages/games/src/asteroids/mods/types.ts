import type { Theme, World, Renderer } from "@arcadekernel/core";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";
import type { AsteroidsGameplayMod } from "./gameplayTypes";

export type { AsteroidsGameplayMod } from "./gameplayTypes";

/** Supported visual mod identifiers for Asteroids. */
export type AsteroidsVisualModId = string;

/**
 * Forma mínima (estructural) del facade de visual-mod que la simulación
 * necesita. El contrato completo de presentación (ThemeModule con drawers)
 * vive en la app; la simulación solo transporta el objeto opaco hasta el
 * hook de renderer.
 */
export interface AsteroidsVisualModLike {
  readonly id: string;
  readonly theme?: unknown;
  readonly gameplay?: AsteroidsGameplayMod;
}

export interface AsteroidsVisualModResolution {
  visualMod: unknown;
  themeModule: unknown;
  theme: Theme;
}

/** Resuelve el facade visual completo (tema+gameplay) — lo registra la app. */
export const ASTEROIDS_VISUAL_MOD_RESOLVER_RESOURCE = "AsteroidsVisualModResolver";
export type AsteroidsVisualModResolver = (
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  modId: string,
  baseTheme: Theme
) => AsteroidsVisualModResolution;

/** Hook de registro de renderer (lo registra la app). */
export const ASTEROIDS_RENDERER_HOOK_RESOURCE = "AsteroidsRendererHook";
export type AsteroidsRendererHook = (
  renderer: Renderer<AsteroidsComponentRegistry>,
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  visualMod: unknown
) => void;
