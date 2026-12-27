import { createThemeFromGameAccents } from "@arcadekernel/gameplay-kit";
import type { Theme, World } from "@arcadekernel/core";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";
import type { AsteroidConfig } from "../types/AsteroidConfigSchema";
import { resolveAsteroidsGameplayMod } from "./gameplayRegistry";
import { resolveBuiltinThemeModule } from "./builtinThemeModules";
import {
  ASTEROIDS_VISUAL_MOD_RESOLVER_RESOURCE,
  type AsteroidsVisualModResolver,
} from "./types";

export type VisualModGameOptions = {
  mod?: string;
  [key: string]: unknown;
};

/**
 * Aplica el visual-mod seleccionado escribiendo los recursos del mundo.
 *
 * Sin resolver de presentación (headless/servidor): fija solo el GameplayMod
 * y el Theme base (classic = identidad en `createTheme`, paridad exacta para
 * el mod por defecto). Con resolver (cliente): la app construye facade+tema
 * con su registry y este método persiste los mismos recursos que antes.
 *
 * Priority: gameOptions.mod > config.VISUAL_MOD > "classic"
 */
export function applyVisualMod(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  config: AsteroidConfig,
  gameOptions: VisualModGameOptions | undefined,
  currentTheme: Theme | undefined
): unknown {
  const modId = gameOptions?.mod ?? config.VISUAL_MOD ?? "classic";
  const gameplayMod = resolveAsteroidsGameplayMod(modId);
  const baseTheme = currentTheme ?? createThemeFromGameAccents("asteroids");

  const resolver = world.getResource<AsteroidsVisualModResolver>(ASTEROIDS_VISUAL_MOD_RESOLVER_RESOURCE);
  if (resolver) {
    const resolved = resolver(world, modId, baseTheme);
    world.setResource("AsteroidsThemeModule", resolved.themeModule);
    world.setResource("GameplayMod", gameplayMod);
    world.setResource("VisualMod", resolved.visualMod);
    world.setResource("Theme", resolved.theme);
    return resolved.visualMod;
  }

  // Fallback headless: theme module built-in (classic = identidad;
  // iceberg = merge de paleta idéntico al de la app). Paridad de Theme.
  const themeModule = resolveBuiltinThemeModule(modId);
  world.setResource("AsteroidsThemeModule", themeModule);
  world.setResource("GameplayMod", gameplayMod);
  world.setResource("VisualMod", gameplayMod);
  world.setResource("Theme", themeModule.createTheme(baseTheme));
  return gameplayMod;
}
