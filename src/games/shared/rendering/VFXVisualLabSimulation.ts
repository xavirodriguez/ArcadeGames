import {
  clearAllTrails,
  createTrailComponent,
  EntityBuilder,
  ScreenShakeSystem,
  SystemPhase,
  TTLSystem,
  TrailSystem,
  World,
  type CoreComponentRegistry,
  type Entity
} from "@arcadekernel/core";
import { colors } from "../../../theme/colors";
import type { IDrawAdapter } from "./DrawAdapter";
import {
  JUICE_CATALOG,
  JuiceOrchestrator,
  type GameJuiceEventMap,
  type JuiceProfile,
  type SupportedGameId
} from "./JuiceOrchestrator";
import { PIXEL_FX_DRAWERS } from "./PixelFxProceduralVFX";
import { registerSharedJuiceSystems } from "./registerSharedJuiceSystems";
import {
  drawCometMotionTrail,
  drawDebrisShockwave,
  drawEnergyShieldBubble,
  drawFloatingTextScore,
  drawRGBHologramGlitch,
  drawSingularityVortex
} from "./SharedVFX";
import { VFX_VISUAL_PROFILES, type VFXVisualProfileId } from "./VFXEffectIR";

export type VFXLabMode = "single" | "simulation";

export const VFX_LAB_PRIMITIVE_BUDGET = 60;

export interface VFXLabJuiceCatalogEntry {
  readonly id: string;
  readonly gameId: SupportedGameId;
  readonly eventKey: string;
  readonly profile: JuiceProfile;
}

export const VFX_LAB_JUICE_EVENTS: readonly VFXLabJuiceCatalogEntry[] = Object.freeze(
  (Object.keys(JUICE_CATALOG) as SupportedGameId[]).flatMap((gameId) => {
    const events = JUICE_CATALOG[gameId] as Record<string, JuiceProfile>;
    return Object.keys(events).map((eventKey) => ({
      id: `${gameId}:${eventKey}`,
      gameId,
      eventKey,
      profile: events[eventKey]
    }));
  })
);

export interface VFXLabDrawerMetrics {
  readonly primitiveCount: number;
  readonly budgetLimit: number;
  readonly blendSwitches: number;
  readonly glowCalls: number;
}

const counters = { primitiveCount: 0, blendSwitches: 0, glowCalls: 0 };
const countingAdapter: IDrawAdapter = {
  save() {},
  restore() {},
  setBlendMode() {
    counters.blendSwitches++;
  },
  fillCircle() {
    counters.primitiveCount++;
  },
  strokeCircle() {
    counters.primitiveCount++;
  },
  fillRect() {
    counters.primitiveCount++;
  },
  strokeRect() {
    counters.primitiveCount++;
  },
  drawLine() {
    counters.primitiveCount++;
  },
  drawArc() {
    counters.primitiveCount++;
  },
  drawText() {
    counters.primitiveCount++;
  },
  drawGlow() {
    counters.primitiveCount++;
    counters.glowCalls++;
  }
};

/**
 * Measures primitive draw count, blend-mode switches, and glow calls for any production drawer
 * against the 60-primitive PixelFX budget without allocating per frame.
 */
export function measureVFXDrawerPrimitives(
  draw: (adapter: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number) => void,
  world: World<CoreComponentRegistry>,
  entity: number
): VFXLabDrawerMetrics {
  counters.primitiveCount = 0;
  counters.blendSwitches = 0;
  counters.glowCalls = 0;
  draw(countingAdapter, world, entity);
  return {
    primitiveCount: counters.primitiveCount,
    budgetLimit: VFX_LAB_PRIMITIVE_BUDGET,
    blendSwitches: counters.blendSwitches,
    glowCalls: counters.glowCalls
  };
}

export interface VFXLabSimulationConfig {
  readonly profile: VFXVisualProfileId;
  readonly juiceLevel: number;
  readonly lowStimulation: boolean;
  readonly simulateMotion: boolean;
}

export interface VFXLabSimulationState {
  readonly world: World<CoreComponentRegistry>;
  readonly orchestrator: JuiceOrchestrator<CoreComponentRegistry>;
  readonly carrierEntity: Entity;
  elapsedSeconds: number;
}

export interface VFXLabSimulationStepStats {
  readonly activeEntities: number;
  readonly activeTrails: number;
  readonly shakeX: number;
  readonly shakeY: number;
}

/**
 * Creates a real headless ECS World configured for VFX Visual Lab live simulation previews.
 */
export function createVFXLabSimulation(
  initialConfig: VFXLabSimulationConfig
): VFXLabSimulationState {
  const world = new World<CoreComponentRegistry>();
  world.addSystem(new TTLSystem(), { phase: SystemPhase.GameRules });
  world.addSystem(new ScreenShakeSystem(), { phase: SystemPhase.Presentation });
  world.addSystem(new TrailSystem(), { phase: SystemPhase.Presentation });
  registerSharedJuiceSystems(world, { hitStop: true, kineticFlow: false });

  const carrierEntity = EntityBuilder.create(world)
    .withTransform({ x: 0, y: 0, dirty: false })
    .withRender({ shape: "circle", size: 8, color: colors.cyan, opacity: 0.85, visible: false, order: 2 })
    .build();
  world.addComponent(
    carrierEntity,
    createTrailComponent({
      maxLength: 18,
      width: 4.5,
      color: colors.cyan,
      innerColor: colors.white,
      minDistanceSq: 4,
      maxDiscontinuitySq: 40000,
      hotBlend: true
    })
  );

  const sim: VFXLabSimulationState = {
    world,
    orchestrator: new JuiceOrchestrator(world),
    carrierEntity,
    elapsedSeconds: 0
  };
  applyVFXLabSimulationConfig(sim, initialConfig);
  return sim;
}

/**
 * Synchronizes UI controls (`profile`, `juiceLevel`, `lowStimulation`, `simulateMotion`) into the ECS world.
 */
export function applyVFXLabSimulationConfig(
  sim: VFXLabSimulationState,
  config: VFXLabSimulationConfig
): void {
  sim.world.setResource("ActiveThemeId", config.profile);
  sim.world.setResource("JuiceLevel", Math.max(0, Math.min(1.5, config.juiceLevel)));
  sim.world.setResource("LowStimulationMode", config.lowStimulation);

  const traversalPalette = VFX_VISUAL_PROFILES[config.profile].paletteByFamily.traversal;
  sim.world.mutateComponent(sim.carrierEntity, "Render", (render) => {
    render.visible = config.simulateMotion;
    render.color = traversalPalette.body;
  });
  sim.world.mutateComponent(sim.carrierEntity, "Trail", (trail) => {
    trail.color = traversalPalette.body;
    trail.innerColor = traversalPalette.core;
    trail.hotBlend = config.profile !== "sumi-e";
  });

  if (!config.simulateMotion) {
    clearAllTrails(sim.world);
  }
}

/**
 * Triggers a semantic `JUICE_CATALOG` event inside the live Visual Lab world.
 */
export function triggerVFXLabCatalogEvent(
  sim: VFXLabSimulationState,
  gameId: SupportedGameId,
  eventKey: string,
  x: number = 0,
  y: number = 0
): void {
  const gameCatalog = JUICE_CATALOG[gameId] as Record<string, JuiceProfile> | undefined;
  const profile = gameCatalog?.[eventKey];
  if (!profile) return;
  sim.orchestrator.triggerEvent(gameId, eventKey as GameJuiceEventMap[typeof gameId], { x, y });
}

/**
 * Computes active camera shake offset inside the simulation world.
 */
export function getVFXLabCameraShakeOffset(
  world: World<CoreComponentRegistry>
): { shakeX: number; shakeY: number } {
  const shakers = world.query("ScreenShake");
  if (shakers.length === 0) return { shakeX: 0, shakeY: 0 };
  let totalIntensity = 0;
  for (let i = 0; i < shakers.length; i++) {
    const shake = world.getComponent(shakers[i], "ScreenShake");
    if (shake && shake.remaining > 0) {
      totalIntensity += shake.intensity;
    }
  }
  if (totalIntensity <= 0.01) return { shakeX: 0, shakeY: 0 };
  const clamped = Math.min(10, totalIntensity);
  const t = world.tick;
  return {
    shakeX: Math.sin(t * 1.93) * clamped * 0.65,
    shakeY: Math.cos(t * 2.41) * clamped * 0.65
  };
}

/**
 * Advances the simulation world by `dt` seconds and returns live entity/trail/shake telemetry.
 */
export function stepVFXLabSimulation(
  sim: VFXLabSimulationState,
  dt: number,
  simulateMotion: boolean
): VFXLabSimulationStepStats {
  const safeDt = Math.max(1 / 120, Math.min(0.05, dt));
  sim.elapsedSeconds += safeDt;

  if (simulateMotion) {
    const t = sim.elapsedSeconds * 2.2;
    const nextX = Math.cos(t) * 120;
    const nextY = Math.sin(t * 2) * 48;
    sim.world.mutateComponent(sim.carrierEntity, "Transform", (transform) => {
      transform.x = nextX;
      transform.y = nextY;
      transform.worldX = nextX;
      transform.worldY = nextY;
      transform.rotation = Math.atan2(Math.cos(t * 2) * 96, -Math.sin(t) * 120);
      transform.dirty = true;
    });
  }

  sim.world.update(safeDt);

  const renders = sim.world.query("Transform", "Render");
  const trails = sim.world.query("Transform", "Trail");
  const { shakeX, shakeY } = getVFXLabCameraShakeOffset(sim.world);
  return {
    activeEntities: renders.length,
    activeTrails: trails.length,
    shakeX,
    shakeY
  };
}

/**
 * Dispatches any production VFX or SharedVFX primitive drawer through `IDrawAdapter`.
 */
export function drawVFXLabSimulationEntity(
  adapter: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: Entity,
  isSkia: boolean
): void {
  const render = world.getComponent(entity, "Render");
  if (!render || !render.visible) return;
  const size = render.size ?? 12;
  const tint = render.color ?? colors.cyan;
  const shape = render.shape ?? "";
  const pixelDrawer = PIXEL_FX_DRAWERS[shape];
  if (pixelDrawer) {
    pixelDrawer(adapter, world, entity);
    return;
  }
  switch (shape) {
    case "shield_bubble":
      drawEnergyShieldBubble(adapter, world, entity, isSkia);
      return;
    case "shockwave":
      drawDebrisShockwave(adapter, world, entity);
      return;
    case "singularity":
      drawSingularityVortex(adapter, world, entity);
      return;
    case "comet_trail":
      drawCometMotionTrail(adapter, world, entity, isSkia);
      return;
    case "hologram_glitch":
      drawRGBHologramGlitch(adapter, world, entity, isSkia);
      return;
    case "floating_text":
      drawFloatingTextScore(adapter, world, entity);
      return;
    case "thruster_flame":
      adapter.drawGlow(tint, (glowAdapter) => {
        glowAdapter.fillCircle(0, 0, size * 0.72, tint, render.opacity * 0.75);
      });
      adapter.fillCircle(0, 0, size * 0.35, colors.white, render.opacity);
      return;
    default:
      adapter.fillCircle(0, 0, Math.max(3, size * 0.45), tint, render.opacity);
  }
}

/**
 * Optional post-process stage overlay shared between Canvas 2D and Skia preview surfaces.
 */
export function renderVFXLabPostProcess(
  adapter: IDrawAdapter,
  width: number,
  height: number,
  profile: VFXVisualProfileId
): void {
  const tokens = VFX_VISUAL_PROFILES[profile].tokens;
  const isSumi = profile === "sumi-e";
  adapter.save();
  if (!isSumi) {
    adapter.setBlendMode("lighter");
    adapter.drawGlow(tokens.energy, (glowAdapter) => {
      glowAdapter.strokeRect(2, 2, width - 4, height - 4, tokens.energy, 2.5, 0.28);
    });
    adapter.setBlendMode("source-over");
  } else {
    adapter.strokeRect(2, 2, width - 4, height - 4, tokens.neutral, 1.5, 0.35);
  }
  adapter.restore();
}
