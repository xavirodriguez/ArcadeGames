/**
 * PixelFX-inspired procedural VFX composition registry.
 *
 * Native ArcadeGames compositions using the normalized TTL contract, multi-role
 * semantic palettes (`VFXEffectIR`), profile-governed blend modes, and
 * `IDrawAdapter` for Canvas/Skia parity.
 */
import type {
  CoreComponentRegistry,
  Renderer,
  RenderContext,
  ShapeDrawer,
  World
} from "@tiny-aster/core";
import {
  getCachedCanvasDrawAdapter,
  getCachedSkiaDrawAdapter,
  type IDrawAdapter
} from "./DrawAdapter";
import type { PixelFxLayer, PixelFxPalette, PixelFxPaletteRole } from "./VFXPrimitives";
import {
  PIXEL_FX_RANDOM_STREAMS,
  rand,
  strokeW
} from "./pixelfx/PixelFxContext";
import {
  drawPixelFxArmorBreak,
  drawPixelFxBrickShatter,
  drawPixelFxCharge,
  drawPixelFxComboFinisher,
  drawPixelFxCriticalHit,
  drawPixelFxExplosion,
  drawPixelFxGuardBreak,
  drawPixelFxHitstun,
  drawPixelFxImpact,
  drawPixelFxInkBurst,
  drawPixelFxMuzzle,
  drawPixelFxPaddleImpact,
  drawPixelFxParry,
  drawPixelFxPerfectBlock,
  drawPixelFxProjectileDeflection,
  drawPixelFxRicochet,
  drawPixelFxShieldCrack,
  drawPixelFxShieldPulse,
  drawPixelFxSlash,
  drawPixelFxStagger,
  drawPixelFxTargetWarning
} from "./pixelfx/combatDrawers";
import {
  drawPixelFxBleed,
  drawPixelFxBuff,
  drawPixelFxBurn,
  drawPixelFxDeath,
  drawPixelFxDebuff,
  drawPixelFxDust,
  drawPixelFxElectric,
  drawPixelFxFlapGust,
  drawPixelFxFrost,
  drawPixelFxHeal,
  drawPixelFxHop,
  drawPixelFxMechanicalMotion,
  drawPixelFxPhaseDash,
  drawPixelFxPickup,
  drawPixelFxPoison,
  drawPixelFxSpawn,
  drawPixelFxSurfaceSkid,
  drawPixelFxTeleport
} from "./pixelfx/traversalAndStatusDrawers";
import {
  drawPixelFxAfterimageDash,
  drawPixelFxArcChain,
  drawPixelFxAuroraRibbon,
  drawPixelFxBeamLattice,
  drawPixelFxBladeDance,
  drawPixelFxChainReaction,
  drawPixelFxCometShower,
  drawPixelFxCrystalBloom,
  drawPixelFxDimensionalGate,
  drawPixelFxEchoShatter,
  drawPixelFxEclipseVeil,
  drawPixelFxEmberCascade,
  drawPixelFxFrostLattice,
  drawPixelFxGravityWell,
  drawPixelFxHydroSurge,
  drawPixelFxMagmaFissure,
  drawPixelFxMagneticSurge,
  drawPixelFxMeteor,
  drawPixelFxNova,
  drawPixelFxPhaseCollapse,
  drawPixelFxPlasmaOrbit,
  drawPixelFxPrismBurst,
  drawPixelFxPulseLance,
  drawPixelFxRift,
  drawPixelFxRuneWard,
  drawPixelFxSandDevour,
  drawPixelFxSeismicWave,
  drawPixelFxShrapnelFan,
  drawPixelFxSolarFlare,
  drawPixelFxSonicBoom,
  drawPixelFxSoulReap,
  drawPixelFxStarfall,
  drawPixelFxThornEruption,
  drawPixelFxThunderclap,
  drawPixelFxTidalWave,
  drawPixelFxTimeWarp,
  drawPixelFxVenomMiasma,
  drawPixelFxVerdantGrowth,
  drawPixelFxVortex,
  drawPixelFxWindShear
} from "./pixelfx/highDynamicsDrawers";

export type { PixelFxPaletteRole, PixelFxPalette, PixelFxLayer };
export {
  PIXEL_FX_RANDOM_STREAMS,
  rand,
  strokeW,
  drawPixelFxImpact,
  drawPixelFxHitstun,
  drawPixelFxStagger,
  drawPixelFxSlash,
  drawPixelFxExplosion,
  drawPixelFxDust,
  drawPixelFxPickup,
  drawPixelFxMuzzle,
  drawPixelFxShieldCrack,
  drawPixelFxInkBurst,
  drawPixelFxPaddleImpact,
  drawPixelFxBrickShatter,
  drawPixelFxFlapGust,
  drawPixelFxHop,
  drawPixelFxPhaseDash,
  drawPixelFxRicochet,
  drawPixelFxCharge,
  drawPixelFxShieldPulse,
  drawPixelFxParry,
  drawPixelFxPerfectBlock,
  drawPixelFxCriticalHit,
  drawPixelFxProjectileDeflection,
  drawPixelFxGuardBreak,
  drawPixelFxArmorBreak,
  drawPixelFxComboFinisher,
  drawPixelFxTargetWarning,
  drawPixelFxTeleport,
  drawPixelFxSurfaceSkid,
  drawPixelFxMechanicalMotion,
  drawPixelFxHeal,
  drawPixelFxPoison,
  drawPixelFxBurn,
  drawPixelFxFrost,
  drawPixelFxElectric,
  drawPixelFxBleed,
  drawPixelFxBuff,
  drawPixelFxDebuff,
  drawPixelFxSpawn,
  drawPixelFxDeath,
  drawPixelFxNova,
  drawPixelFxVortex,
  drawPixelFxMeteor,
  drawPixelFxRift,
  drawPixelFxArcChain,
  drawPixelFxGravityWell,
  drawPixelFxBladeDance,
  drawPixelFxSeismicWave,
  drawPixelFxSoulReap,
  drawPixelFxTimeWarp,
  drawPixelFxPrismBurst,
  drawPixelFxSonicBoom,
  drawPixelFxMagneticSurge,
  drawPixelFxPlasmaOrbit,
  drawPixelFxSolarFlare,
  drawPixelFxCrystalBloom,
  drawPixelFxPulseLance,
  drawPixelFxEchoShatter,
  drawPixelFxTidalWave,
  drawPixelFxPhaseCollapse,
  drawPixelFxEmberCascade,
  drawPixelFxFrostLattice,
  drawPixelFxThornEruption,
  drawPixelFxThunderclap,
  drawPixelFxRuneWard,
  drawPixelFxVerdantGrowth,
  drawPixelFxVenomMiasma,
  drawPixelFxSandDevour,
  drawPixelFxHydroSurge,
  drawPixelFxWindShear,
  drawPixelFxEclipseVeil,
  drawPixelFxStarfall,
  drawPixelFxCometShower,
  drawPixelFxDimensionalGate,
  drawPixelFxAfterimageDash,
  drawPixelFxBeamLattice,
  drawPixelFxChainReaction,
  drawPixelFxShrapnelFan,
  drawPixelFxMagmaFissure,
  drawPixelFxAuroraRibbon
};

type PixelFxDrawerFn = (
  adapter: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: number
) => void;

function canvasDrawer(
  drawEffect: PixelFxDrawerFn
): ShapeDrawer<CanvasRenderingContext2D, CoreComponentRegistry> {
  return {
    draw(ctx, world, entity) {
      drawEffect(getCachedCanvasDrawAdapter(ctx), world as World<CoreComponentRegistry>, entity);
    }
  };
}

function skiaDrawer(
  drawEffect: PixelFxDrawerFn
): ShapeDrawer<RenderContext, CoreComponentRegistry> {
  return {
    draw(canvas, world, entity) {
      drawEffect(getCachedSkiaDrawAdapter(canvas), world as World<CoreComponentRegistry>, entity);
    }
  };
}

export const PIXEL_FX_DRAWERS: Record<string, PixelFxDrawerFn> = {
  pixelfx_impact: drawPixelFxImpact,
  pixelfx_hitstun: drawPixelFxHitstun,
  pixelfx_stagger: drawPixelFxStagger,
  pixelfx_slash: drawPixelFxSlash,
  pixelfx_explosion: drawPixelFxExplosion,
  pixelfx_dust: drawPixelFxDust,
  pixelfx_pickup: drawPixelFxPickup,
  pixelfx_muzzle: drawPixelFxMuzzle,
  pixelfx_shield_crack: drawPixelFxShieldCrack,
  pixelfx_ink_burst: drawPixelFxInkBurst,
  pixelfx_paddle_impact: drawPixelFxPaddleImpact,
  pixelfx_brick_shatter: drawPixelFxBrickShatter,
  pixelfx_flap_gust: drawPixelFxFlapGust,
  pixelfx_hop: drawPixelFxHop,
  pixelfx_phase_dash: drawPixelFxPhaseDash,
  pixelfx_ricochet: drawPixelFxRicochet,
  pixelfx_charge: drawPixelFxCharge,
  pixelfx_shield_pulse: drawPixelFxShieldPulse,
  pixelfx_parry: drawPixelFxParry,
  pixelfx_perfect_block: drawPixelFxPerfectBlock,
  pixelfx_critical_hit: drawPixelFxCriticalHit,
  pixelfx_projectile_deflection: drawPixelFxProjectileDeflection,
  pixelfx_guard_break: drawPixelFxGuardBreak,
  pixelfx_armor_break: drawPixelFxArmorBreak,
  pixelfx_combo_finisher: drawPixelFxComboFinisher,
  pixelfx_target_warning: drawPixelFxTargetWarning,
  pixelfx_teleport: drawPixelFxTeleport,
  pixelfx_surface_skid: drawPixelFxSurfaceSkid,
  pixelfx_mechanical_motion: drawPixelFxMechanicalMotion,
  pixelfx_heal: drawPixelFxHeal,
  pixelfx_poison: drawPixelFxPoison,
  pixelfx_burn: drawPixelFxBurn,
  pixelfx_frost: drawPixelFxFrost,
  pixelfx_electric: drawPixelFxElectric,
  pixelfx_bleed: drawPixelFxBleed,
  pixelfx_buff: drawPixelFxBuff,
  pixelfx_debuff: drawPixelFxDebuff,
  pixelfx_spawn: drawPixelFxSpawn,
  pixelfx_death: drawPixelFxDeath,
  pixelfx_nova: drawPixelFxNova,
  pixelfx_vortex: drawPixelFxVortex,
  pixelfx_meteor: drawPixelFxMeteor,
  pixelfx_rift: drawPixelFxRift,
  pixelfx_arc_chain: drawPixelFxArcChain,
  pixelfx_gravity_well: drawPixelFxGravityWell,
  pixelfx_blade_dance: drawPixelFxBladeDance,
  pixelfx_seismic_wave: drawPixelFxSeismicWave,
  pixelfx_soul_reap: drawPixelFxSoulReap,
  pixelfx_time_warp: drawPixelFxTimeWarp,
  pixelfx_prism_burst: drawPixelFxPrismBurst,
  pixelfx_sonic_boom: drawPixelFxSonicBoom,
  pixelfx_magnetic_surge: drawPixelFxMagneticSurge,
  pixelfx_plasma_orbit: drawPixelFxPlasmaOrbit,
  pixelfx_solar_flare: drawPixelFxSolarFlare,
  pixelfx_crystal_bloom: drawPixelFxCrystalBloom,
  pixelfx_pulse_lance: drawPixelFxPulseLance,
  pixelfx_echo_shatter: drawPixelFxEchoShatter,
  pixelfx_tidal_wave: drawPixelFxTidalWave,
  pixelfx_phase_collapse: drawPixelFxPhaseCollapse,
  pixelfx_ember_cascade: drawPixelFxEmberCascade,
  pixelfx_frost_lattice: drawPixelFxFrostLattice,
  pixelfx_thorn_eruption: drawPixelFxThornEruption,
  pixelfx_thunderclap: drawPixelFxThunderclap,
  pixelfx_rune_ward: drawPixelFxRuneWard,
  pixelfx_verdant_growth: drawPixelFxVerdantGrowth,
  pixelfx_venom_miasma: drawPixelFxVenomMiasma,
  pixelfx_sand_devour: drawPixelFxSandDevour,
  pixelfx_hydro_surge: drawPixelFxHydroSurge,
  pixelfx_wind_shear: drawPixelFxWindShear,
  pixelfx_eclipse_veil: drawPixelFxEclipseVeil,
  pixelfx_starfall: drawPixelFxStarfall,
  pixelfx_comet_shower: drawPixelFxCometShower,
  pixelfx_dimensional_gate: drawPixelFxDimensionalGate,
  pixelfx_afterimage_dash: drawPixelFxAfterimageDash,
  pixelfx_beam_lattice: drawPixelFxBeamLattice,
  pixelfx_chain_reaction: drawPixelFxChainReaction,
  pixelfx_shrapnel_fan: drawPixelFxShrapnelFan,
  pixelfx_magma_fissure: drawPixelFxMagmaFissure,
  pixelfx_aurora_ribbon: drawPixelFxAuroraRibbon
};

export function registerPixelFxProceduralVFX<TComponents extends CoreComponentRegistry>(
  renderer: Renderer<TComponents, RenderContext>
): void {
  for (const name of Object.keys(PIXEL_FX_DRAWERS)) {
    const drawEffect = PIXEL_FX_DRAWERS[name];
    if (renderer.type === "canvas") {
      renderer.registerShape(name, canvasDrawer(drawEffect) as never);
    } else {
      renderer.registerShape(name, skiaDrawer(drawEffect) as never);
    }
  }
}
