import type { EffectDrawer, Renderer, ShapeDrawer, World } from "@arcadekernel/core";
import { getStreetStage, type StreetStageSpec } from "../streetsStages";
import type {
  MetaStateComponent,
  StreetStateComponent,
  StreetsComponentRegistry,
  StreetsEventRegistry,
} from "../types/StreetsTypes";
import {
  drawFighterLocal,
  drawFloatTextLocal,
  drawStreetHud,
  drawStreetParallaxBackdrop,
  drawStreetPickupLocal,
  drawStreetPropLocal,
  drawStreetWorldStage,
  findPlayerEntityInWorld,
} from "./StreetDrawers";

export const STREETS_PRESENTATION_SESSION_RESOURCE = "StreetsPresentationSession";

export interface StreetsPresentationSession {
  disposed: boolean;
}

function isSessionActive(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>
): boolean {
  const session = world.getResource<StreetsPresentationSession>(
    STREETS_PRESENTATION_SESSION_RESOURCE
  );
  return session !== undefined && !session.disposed;
}

function withStreetState(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  fn: (ss: StreetStateComponent, meta: MetaStateComponent, stage: StreetStageSpec) => void
): void {
  if (!isSessionActive(world)) return;
  const ss = world.getSingleton("StreetState");
  const meta = world.getSingleton("MetaState");
  if (!ss || !meta) return;
  fn(ss, meta, getStreetStage(ss.stageIndex));
}

const streetsBackdropEffect: EffectDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world) {
    withStreetState(world, (ss, meta, stage) => {
      drawStreetParallaxBackdrop(ctx, ss.cameraX, meta.elapsed, stage);
    });
  },
};

const streetsWorldStageEffect: EffectDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world) {
    withStreetState(world, (ss, meta, stage) => {
      drawStreetWorldStage(ctx, ss.cameraX, meta.elapsed, stage);
    });
  },
};

const streetPropDrawer: ShapeDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world, entity) {
    if (!isSessionActive(world)) return;
    const prop = world.getComponent(entity, "StreetProp");
    if (prop) drawStreetPropLocal(ctx, prop);
  },
};

const streetPickupDrawer: ShapeDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world, entity) {
    if (!isSessionActive(world)) return;
    const pickup = world.getComponent(entity, "StreetPickup");
    if (pickup) drawStreetPickupLocal(ctx, pickup);
  },
};

const streetFighterDrawer: ShapeDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world, entity) {
    if (!isSessionActive(world)) return;
    const fighter = world.getComponent(entity, "Fighter");
    const meta = world.getSingleton("MetaState");
    if (fighter && meta) drawFighterLocal(ctx, fighter, meta.elapsed);
  },
};

const streetFloatTextDrawer: ShapeDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world, entity) {
    if (!isSessionActive(world)) return;
    const ft = world.getComponent(entity, "FloatText");
    if (ft) drawFloatTextLocal(ctx, ft);
  },
};

const streetsHudDrawer: ShapeDrawer<CanvasRenderingContext2D, StreetsComponentRegistry> = {
  draw(ctx, world) {
    withStreetState(world, (ss, meta, stage) => {
      const playerEntity = findPlayerEntityInWorld(world);
      if (playerEntity !== undefined) {
        drawStreetHud(ctx, world, meta, ss, playerEntity, meta.elapsed, stage);
      }
    });
  },
};

/**
 * Registers all Canvas2D effects and shape drawers for Furia Urbana (Streets).
 */
export function initializeStreetsRenderer(
  renderer: Renderer<StreetsComponentRegistry, CanvasRenderingContext2D>
): void {
  renderer.registerBackgroundEffect("streets_backdrop", streetsBackdropEffect);
  if (renderer.registerWorldEffect) {
    renderer.registerWorldEffect("streets_stage", streetsWorldStageEffect);
  } else {
    renderer.registerBackgroundEffect("streets_stage", streetsWorldStageEffect);
  }
  renderer.registerShape("street_prop", streetPropDrawer);
  renderer.registerShape("street_pickup", streetPickupDrawer);
  renderer.registerShape("street_fighter", streetFighterDrawer);
  renderer.registerShape("street_float_text", streetFloatTextDrawer);
  renderer.registerShape("streets_hud", streetsHudDrawer);
}
