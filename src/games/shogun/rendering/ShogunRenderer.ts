import type { Renderer, ShapeDrawer, World } from "@arcadekernel/core";
import { SHOGUN_SEG_LENGTH, getBiomeForSegment, type ShogunSegment } from "../shogunRules";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import type {
  MetaStateComponent,
  ShogunComponentRegistry,
  ShogunEventRegistry,
  ShogunHudStrings,
  ShogunStateComponent,
} from "../types/ShogunTypes";
import { drawShogunHud, renderShogunWorld } from "./ShogunDrawers";

export const SHOGUN_PRESENTATION_SESSION_RESOURCE = "ShogunPresentationSession";

export interface ShogunPresentationSession {
  disposed: boolean;
}

function withActiveShogunContext(
  world: World<ShogunComponentRegistry, ShogunEventRegistry>,
  drawFn: (
    shogun: ShogunStateComponent,
    meta: MetaStateComponent,
    track: ShogunSegment[]
  ) => void
): void {
  const session = world.getResource<ShogunPresentationSession>(
    SHOGUN_PRESENTATION_SESSION_RESOURCE
  );
  if (!session || session.disposed) return;
  const shogun = world.getSingleton("ShogunState");
  const meta = world.getSingleton("MetaState");
  const track = world.getResource<ShogunSegment[]>("ShogunTrack");
  if (!shogun || !meta || !track || track.length === 0) return;
  drawFn(shogun, meta, track);
}

const shogunWorldDrawer: ShapeDrawer<CanvasRenderingContext2D, ShogunComponentRegistry> = {
  draw(ctx, world) {
    withActiveShogunContext(world, (shogun, meta, track) => {
      const config = world.getResource<ShogunConfig>("GameConfig");
      renderShogunWorld(ctx, world, meta, shogun, track, false, config?.curveFactor ?? 1);
    });
  },
};

const shogunHudDrawer: ShapeDrawer<CanvasRenderingContext2D, ShogunComponentRegistry> = {
  draw(ctx, world) {
    withActiveShogunContext(world, (shogun, meta, track) => {
      const baseIdx = Math.floor(shogun.playerZ / SHOGUN_SEG_LENGTH) % track.length;
      const hudStrings = world.getResource<ShogunHudStrings>("ShogunHudStrings");
      drawShogunHud(ctx, shogun, getBiomeForSegment(baseIdx), track, meta.elapsed, hudStrings);
    });
  },
};

/**
 * Registers Canvas2D world and HUD shape drawers for Senda del Samurái (Shogun).
 */
export function initializeShogunRenderer(
  renderer: Renderer<ShogunComponentRegistry, CanvasRenderingContext2D>
): void {
  renderer.registerShape("shogun_world", shogunWorldDrawer);
  renderer.registerShape("shogun_hud", shogunHudDrawer);
}
