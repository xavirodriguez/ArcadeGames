/**
 * GeometryWarsGameClient — subclase cliente de `GeometryWarsGame`
 * (simulación en `@arcadekernel/games`, Fase 2.3).
 *
 * Registra el hook de renderer y los recursos de juice de presentación, y
 * pasa el registrar de KineticFlow (Presentation, prioridad 50) que la Scene
 * invoca en onEnter. El servidor usa la clase base directamente.
 */
import { SystemPhase, type World } from "@arcadekernel/core";
import {
  GeometryWarsGame,
  GEOMETRY_WARS_RENDERER_HOOK_RESOURCE,
  type GeometryWarsComponentRegistry,
  type GeometryWarsEventRegistry,
} from "@arcadekernel/games";
import { KineticFlowSystem } from "../shared/rendering/KineticFlowSystem";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";
import { registerGeometryWarsRenderer } from "./rendering/registerGeometryWarsRenderer";

type GeometryWarsGameConfig = ConstructorParameters<typeof GeometryWarsGame>[0];

export class GeometryWarsGameClient extends GeometryWarsGame {
  constructor(config: GeometryWarsGameConfig = {}) {
    super({
      ...config,
      gameOptions: {
        ...config.gameOptions,
        registerPresentationSystems: (world: World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>) => {
          world.addSystem(new KineticFlowSystem(), {
            phase: SystemPhase.Presentation,
            priority: 50,
          });
        },
      },
    });
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.world.setResource(GEOMETRY_WARS_RENDERER_HOOK_RESOURCE, registerGeometryWarsRenderer);
    await super.onRegisterSystems();
    registerSharedJuiceSystems(this.world, { hitStop: false, kineticFlow: false });
  }
}
