/**
 * AsteroidsGameClient — subclase cliente de `AsteroidsGame`
 * (simulación en `@arcadekernel/games`, Fase 2.3).
 *
 * Registra el resolver de visual-mod (registry de la app), el hook de
 * renderer y los recursos de juice de presentación. El servidor usa la
 * clase base directamente (classic por defecto = identidad de tema).
 */
import {
  ASTEROIDS_RENDERER_HOOK_RESOURCE,
  ASTEROIDS_VISUAL_MOD_RESOLVER_RESOURCE,
  AsteroidsGame,
  type AsteroidsRendererHook,
  type AsteroidsVisualModResolver,
} from "@arcadekernel/games";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";
import { resolveVisualMod } from "./mods/registry";
import { resolveAsteroidsTheme } from "./presentation/themeRegistry";
import { registerAsteroidsRendererEffects } from "./rendering/registerAsteroidsRendererEffects";

type AsteroidsGameConfig = ConstructorParameters<typeof AsteroidsGame>[0];

const visualModResolver: AsteroidsVisualModResolver = (_world, modId, baseTheme) => {
  const themeModule = resolveAsteroidsTheme(modId);
  return {
    visualMod: resolveVisualMod(modId),
    themeModule,
    theme: themeModule.createTheme(baseTheme),
  };
};

const rendererHook: AsteroidsRendererHook = (renderer, _world, visualMod) => {
  const vm = visualMod as { theme?: unknown } | null;
  registerAsteroidsRendererEffects(renderer, (vm?.theme ?? visualMod) as never);
};

export class AsteroidsGameClient extends AsteroidsGame {
  constructor(config: AsteroidsGameConfig = {}) {
    super(config);
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.world.setResource(ASTEROIDS_VISUAL_MOD_RESOLVER_RESOURCE, visualModResolver);
    this.world.setResource(ASTEROIDS_RENDERER_HOOK_RESOURCE, rendererHook);
    await super.onRegisterSystems();
    registerSharedJuiceSystems(this.world, { hitStop: false, kineticFlow: !this.isHeadless });
  }
}
