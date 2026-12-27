/**
 * SpaceInvadersGameClient — subclase cliente de `SpaceInvadersGame`
 * (simulación en `@arcadekernel/games`, Fase 2.3).
 *
 * Añade lo que la simulación no debe importar: el resolver de theme module
 * (registry de la app), el hook de registro de drawers y los systems de
 * presentación (KineticFlow + recursos de juice). El servidor usa la clase
 * base del paquete directamente.
 */
import { SystemPhase, type World } from "@arcadekernel/core";
import {
  SpaceInvadersGame,
  SPACE_INVADERS_THEME_MODULE_RESOLVER_RESOURCE,
  SPACE_INVADERS_RENDERER_HOOK_RESOURCE,
  type SpaceInvadersComponentRegistry,
  type SpaceInvadersEventRegistry,
} from "@arcadekernel/games";
import { KineticFlowSystem } from "../shared/rendering/KineticFlowSystem";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";
import { resolveSpaceInvadersTheme } from "./mods/registry";
import { registerSpaceInvadersRenderer } from "./rendering/registerSpaceInvadersRenderer";

type SpaceInvadersGameConfig = ConstructorParameters<typeof SpaceInvadersGame>[0];

export class SpaceInvadersGameClient extends SpaceInvadersGame {
  constructor(config: SpaceInvadersGameConfig = {}) {
    super({
      ...config,
      gameOptions: {
        ...config.gameOptions,
        // KineticFlow se registraba en SpaceInvadersGameScene.onEnter
        // (Presentation, prioridad 50, grupo "simulation"): mismo punto/semántica.
        registerPresentationSystems: (world: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>) => {
          world.addSystem(new KineticFlowSystem(), {
            phase: SystemPhase.Presentation,
            priority: 50,
            group: "simulation",
          });
        },
      },
    });
  }

  protected override async onRegisterSystems(): Promise<void> {
    // Antes de super(): la simulación resuelve el theme module vía este recurso.
    this.world.setResource(SPACE_INVADERS_THEME_MODULE_RESOLVER_RESOURCE, (themeOrId?: unknown) =>
      resolveSpaceInvadersTheme(themeOrId as never),
    );
    this.world.setResource(SPACE_INVADERS_RENDERER_HOOK_RESOURCE, registerSpaceInvadersRenderer);
    await super.onRegisterSystems();
    // HitStop ya quedó registrado por la simulación (registerHitStopSystem);
    // esto añade los recursos de juice de presentación (spawner + perfil).
    registerSharedJuiceSystems(this.world, { hitStop: false, kineticFlow: false });
  }
}
