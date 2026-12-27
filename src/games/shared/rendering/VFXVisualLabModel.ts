import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import type { IDrawAdapter } from "./DrawAdapter";
import type { SharedVFXPrimitiveName } from "./VFXPrimitives";
import {
  resolveVFXSemanticColor,
  VFX_VISUAL_PROFILES,
  type VFXEffectDescriptor,
  type VFXFamily,
  type VFXSemanticTokens,
  type VFXVisualProfileId,
  type TraversalVFXContext
} from "./VFXEffectIR";
import {
  drawPixelFxBrickShatter,
  drawPixelFxDust,
  drawPixelFxExplosion,
  drawPixelFxFlapGust,
  drawPixelFxHop,
  drawPixelFxImpact,
  drawPixelFxHitstun,
  drawPixelFxStagger,
  drawPixelFxInkBurst,
  drawPixelFxMuzzle,
  drawPixelFxPaddleImpact,
  drawPixelFxPhaseDash,
  drawPixelFxPickup,
  drawPixelFxRicochet,
  drawPixelFxCharge,
  drawPixelFxShieldPulse,
  drawPixelFxTargetWarning,
  drawPixelFxTeleport,
  drawPixelFxSurfaceSkid,
  drawPixelFxMechanicalMotion,
  drawPixelFxParry,
  drawPixelFxPerfectBlock,
  drawPixelFxCriticalHit,
  drawPixelFxProjectileDeflection,
  drawPixelFxGuardBreak,
  drawPixelFxArmorBreak,
  drawPixelFxComboFinisher,
  drawPixelFxShieldCrack,
  drawPixelFxSlash,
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
  drawPixelFxAuroraRibbon,
} from "./PixelFxProceduralVFX";

export type VFXLabDrawer = (
  adapter: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: number
) => void;

export interface VFXLabEffect {
  readonly id: Extract<SharedVFXPrimitiveName, `pixelfx_${string}`>;
  readonly label: string;
  readonly family: VFXFamily;
  readonly draw: VFXLabDrawer;
}

/** The Visual Lab catalog is a view over production drawers, never a second renderer registry. */
export const VFX_LAB_EFFECTS = [
  { id: "pixelfx_impact", label: "Impact", family: "combat", draw: drawPixelFxImpact },
  { id: "pixelfx_hitstun", label: "Hitstun", family: "combat", draw: drawPixelFxHitstun },
  { id: "pixelfx_stagger", label: "Stagger", family: "combat", draw: drawPixelFxStagger },
  { id: "pixelfx_slash", label: "Slash", family: "combat", draw: drawPixelFxSlash },
  { id: "pixelfx_explosion", label: "Explosion", family: "combat", draw: drawPixelFxExplosion },
  { id: "pixelfx_dust", label: "Dust", family: "traversal", draw: drawPixelFxDust },
  { id: "pixelfx_pickup", label: "Pickup", family: "interaction", draw: drawPixelFxPickup },
  { id: "pixelfx_muzzle", label: "Muzzle", family: "combat", draw: drawPixelFxMuzzle },
  { id: "pixelfx_shield_crack", label: "Shield Crack", family: "combat", draw: drawPixelFxShieldCrack },
  { id: "pixelfx_ink_burst", label: "Ink Burst", family: "combat", draw: drawPixelFxInkBurst },
  { id: "pixelfx_paddle_impact", label: "Paddle Impact", family: "combat", draw: drawPixelFxPaddleImpact },
  { id: "pixelfx_brick_shatter", label: "Brick Shatter", family: "combat", draw: drawPixelFxBrickShatter },
  { id: "pixelfx_flap_gust", label: "Flap Gust", family: "traversal", draw: drawPixelFxFlapGust },
  { id: "pixelfx_hop", label: "Hop", family: "traversal", draw: drawPixelFxHop },
  { id: "pixelfx_phase_dash", label: "Phase Dash", family: "traversal", draw: drawPixelFxPhaseDash },
  { id: "pixelfx_ricochet", label: "Ricochet", family: "combat", draw: drawPixelFxRicochet },
  { id: "pixelfx_charge", label: "Charge", family: "combat", draw: drawPixelFxCharge },
  { id: "pixelfx_shield_pulse", label: "Shield Pulse", family: "combat", draw: drawPixelFxShieldPulse },
  { id: "pixelfx_parry", label: "Parry", family: "combat", draw: drawPixelFxParry },
  { id: "pixelfx_perfect_block", label: "Perfect Block", family: "combat", draw: drawPixelFxPerfectBlock },
  { id: "pixelfx_critical_hit", label: "Critical Hit", family: "combat", draw: drawPixelFxCriticalHit },
  { id: "pixelfx_projectile_deflection", label: "Projectile Deflection", family: "combat", draw: drawPixelFxProjectileDeflection },
  { id: "pixelfx_guard_break", label: "Guard Break", family: "combat", draw: drawPixelFxGuardBreak },
  { id: "pixelfx_armor_break", label: "Armor Break", family: "combat", draw: drawPixelFxArmorBreak },
  { id: "pixelfx_combo_finisher", label: "Combo Finisher", family: "combat", draw: drawPixelFxComboFinisher },
  { id: "pixelfx_target_warning", label: "Target Warning", family: "combat", draw: drawPixelFxTargetWarning },
  { id: "pixelfx_teleport", label: "Teleport", family: "traversal", draw: drawPixelFxTeleport },
  { id: "pixelfx_surface_skid", label: "Surface Skid", family: "traversal", draw: drawPixelFxSurfaceSkid },
  { id: "pixelfx_mechanical_motion", label: "Mechanical Motion", family: "traversal", draw: drawPixelFxMechanicalMotion },
  { id: "pixelfx_heal", label: "Heal", family: "interaction", draw: drawPixelFxHeal },
  { id: "pixelfx_poison", label: "Poison", family: "combat", draw: drawPixelFxPoison },
  { id: "pixelfx_burn", label: "Burn", family: "combat", draw: drawPixelFxBurn },
  { id: "pixelfx_frost", label: "Frost", family: "combat", draw: drawPixelFxFrost },
  { id: "pixelfx_electric", label: "Electric", family: "combat", draw: drawPixelFxElectric },
  { id: "pixelfx_bleed", label: "Bleed", family: "combat", draw: drawPixelFxBleed },
  { id: "pixelfx_buff", label: "Buff", family: "interaction", draw: drawPixelFxBuff },
  { id: "pixelfx_debuff", label: "Debuff", family: "combat", draw: drawPixelFxDebuff },
  { id: "pixelfx_spawn", label: "Spawn", family: "interaction", draw: drawPixelFxSpawn },
  { id: "pixelfx_death", label: "Death", family: "combat", draw: drawPixelFxDeath },
  { id: "pixelfx_nova", label: "Nova", family: "combat", draw: drawPixelFxNova },
  { id: "pixelfx_vortex", label: "Vortex", family: "temporal", draw: drawPixelFxVortex },
  { id: "pixelfx_meteor", label: "Meteor", family: "combat", draw: drawPixelFxMeteor },
  { id: "pixelfx_rift", label: "Rift", family: "temporal", draw: drawPixelFxRift },
  { id: "pixelfx_arc_chain", label: "Arc Chain", family: "combat", draw: drawPixelFxArcChain },
  { id: "pixelfx_gravity_well", label: "Gravity Well", family: "temporal", draw: drawPixelFxGravityWell },
  { id: "pixelfx_blade_dance", label: "Blade Dance", family: "combat", draw: drawPixelFxBladeDance },
  { id: "pixelfx_seismic_wave", label: "Seismic Wave", family: "traversal", draw: drawPixelFxSeismicWave },
  { id: "pixelfx_soul_reap", label: "Soul Reap", family: "combat", draw: drawPixelFxSoulReap },
  { id: "pixelfx_time_warp", label: "Time Warp", family: "temporal", draw: drawPixelFxTimeWarp },
  { id: "pixelfx_prism_burst", label: "Prism Burst", family: "combat", draw: drawPixelFxPrismBurst },
  { id: "pixelfx_sonic_boom", label: "Sonic Boom", family: "combat", draw: drawPixelFxSonicBoom },
  { id: "pixelfx_magnetic_surge", label: "Magnetic Surge", family: "temporal", draw: drawPixelFxMagneticSurge },
  { id: "pixelfx_plasma_orbit", label: "Plasma Orbit", family: "temporal", draw: drawPixelFxPlasmaOrbit },
  { id: "pixelfx_solar_flare", label: "Solar Flare", family: "combat", draw: drawPixelFxSolarFlare },
  { id: "pixelfx_crystal_bloom", label: "Crystal Bloom", family: "interaction", draw: drawPixelFxCrystalBloom },
  { id: "pixelfx_pulse_lance", label: "Pulse Lance", family: "combat", draw: drawPixelFxPulseLance },
  { id: "pixelfx_echo_shatter", label: "Echo Shatter", family: "temporal", draw: drawPixelFxEchoShatter },
  { id: "pixelfx_tidal_wave", label: "Tidal Wave", family: "traversal", draw: drawPixelFxTidalWave },
  { id: "pixelfx_phase_collapse", label: "Phase Collapse", family: "temporal", draw: drawPixelFxPhaseCollapse },
{ id: "pixelfx_ember_cascade", label: "Ember Cascade", family: "combat", draw: drawPixelFxEmberCascade },
{ id: "pixelfx_frost_lattice", label: "Frost Lattice", family: "interaction", draw: drawPixelFxFrostLattice },
{ id: "pixelfx_thorn_eruption", label: "Thorn Eruption", family: "combat", draw: drawPixelFxThornEruption },
{ id: "pixelfx_thunderclap", label: "Thunderclap", family: "combat", draw: drawPixelFxThunderclap },
{ id: "pixelfx_rune_ward", label: "Rune Ward", family: "interaction", draw: drawPixelFxRuneWard },
{ id: "pixelfx_verdant_growth", label: "Verdant Growth", family: "interaction", draw: drawPixelFxVerdantGrowth },
{ id: "pixelfx_venom_miasma", label: "Venom Miasma", family: "combat", draw: drawPixelFxVenomMiasma },
{ id: "pixelfx_sand_devour", label: "Sand Devour", family: "traversal", draw: drawPixelFxSandDevour },
{ id: "pixelfx_hydro_surge", label: "Hydro Surge", family: "traversal", draw: drawPixelFxHydroSurge },
{ id: "pixelfx_wind_shear", label: "Wind Shear", family: "traversal", draw: drawPixelFxWindShear },
{ id: "pixelfx_eclipse_veil", label: "Eclipse Veil", family: "temporal", draw: drawPixelFxEclipseVeil },
{ id: "pixelfx_starfall", label: "Starfall", family: "combat", draw: drawPixelFxStarfall },
{ id: "pixelfx_comet_shower", label: "Comet Shower", family: "traversal", draw: drawPixelFxCometShower },
{ id: "pixelfx_dimensional_gate", label: "Dimensional Gate", family: "temporal", draw: drawPixelFxDimensionalGate },
{ id: "pixelfx_afterimage_dash", label: "Afterimage Dash", family: "temporal", draw: drawPixelFxAfterimageDash },
{ id: "pixelfx_beam_lattice", label: "Beam Lattice", family: "combat", draw: drawPixelFxBeamLattice },
{ id: "pixelfx_chain_reaction", label: "Chain Reaction", family: "combat", draw: drawPixelFxChainReaction },
{ id: "pixelfx_shrapnel_fan", label: "Shrapnel Fan", family: "combat", draw: drawPixelFxShrapnelFan },
{ id: "pixelfx_magma_fissure", label: "Magma Fissure", family: "traversal", draw: drawPixelFxMagmaFissure },
{ id: "pixelfx_aurora_ribbon", label: "Aurora Ribbon", family: "temporal", draw: drawPixelFxAuroraRibbon },
] as const satisfies readonly VFXLabEffect[];

export type VFXLabEffectId = (typeof VFX_LAB_EFFECTS)[number]["id"];
export type VFXLabSemanticRole = keyof VFXSemanticTokens;

export interface VFXLabPreset {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly label: string;
  readonly effect: VFXLabEffectId;
  readonly profile: VFXVisualProfileId;
  readonly progress: number;
  readonly size: number;
  readonly rotation: number;
  /** Stable scenario metadata; production drawers are deterministic and do not consume RNG. */
  readonly seed: number;
}

export interface VFXLabSettings {
  readonly effect: VFXLabEffectId;
  readonly profile: VFXVisualProfileId;
  readonly progress: number;
  readonly size: number;
  readonly rotation: number;
  readonly seed: number;
}

export const VFX_COMBAT_QUALITY_EFFECT_IDS = [
  "pixelfx_impact",
  "pixelfx_hitstun",
  "pixelfx_stagger",
  "pixelfx_guard_break",
  "pixelfx_armor_break",
  "pixelfx_ricochet"
] as const;

export const VFX_COMBAT_QUALITY_PHASES = [
  { id: "contact", label: "Contact", progress: 0.04 },
  { id: "expansion", label: "Expansion", progress: 0.28 },
  { id: "peak", label: "Peak", progress: 0.58 },
  { id: "dissipation", label: "Dissipation", progress: 0.88 }
] as const;

export const VFX_LAB_PRESETS: readonly VFXLabPreset[] = [
  { schemaVersion: 1, id: "impact-neon", label: "Impact / Neon", effect: "pixelfx_impact", profile: "arcade-neon", progress: 0.28, size: 48, rotation: 0, seed: 104729 },
  { schemaVersion: 1, id: "ink-burst-sumi", label: "Ink Burst / Sumi-e", effect: "pixelfx_ink_burst", profile: "sumi-e", progress: 0.62, size: 60, rotation: 0.35, seed: 130363 },
  { schemaVersion: 1, id: "phase-dash-neon", label: "Phase Dash", effect: "pixelfx_phase_dash", profile: "arcade-neon", progress: 0.18, size: 42, rotation: -0.45, seed: 155921 },
  { schemaVersion: 1, id: "hop-sumi", label: "Hop / Sumi-e", effect: "pixelfx_hop", profile: "sumi-e", progress: 0.4, size: 38, rotation: -1.2, seed: 196613 },
  { schemaVersion: 1, id: "ricochet-neon", label: "Ricochet / Neon", effect: "pixelfx_ricochet", profile: "arcade-neon", progress: 0.34, size: 46, rotation: -0.62, seed: 223117 },
  { schemaVersion: 1, id: "charge-neon", label: "Charge / Neon", effect: "pixelfx_charge", profile: "arcade-neon", progress: 0.22, size: 54, rotation: 0, seed: 246271 },
  { schemaVersion: 1, id: "shield-pulse-sumi", label: "Shield Pulse / Sumi-e", effect: "pixelfx_shield_pulse", profile: "sumi-e", progress: 0.42, size: 58, rotation: 0.3, seed: 270371 },
  { schemaVersion: 1, id: "parry-neon", label: "Parry / Neon", effect: "pixelfx_parry", profile: "arcade-neon", progress: 0.36, size: 56, rotation: -0.35, seed: 281117 },
  { schemaVersion: 1, id: "perfect-block-neon", label: "Perfect Block / Neon", effect: "pixelfx_perfect_block", profile: "arcade-neon", progress: 0.22, size: 58, rotation: 0.18, seed: 301111 },
  { schemaVersion: 1, id: "critical-hit-neon", label: "Critical Hit / Neon", effect: "pixelfx_critical_hit", profile: "arcade-neon", progress: 0.32, size: 62, rotation: -0.2, seed: 313337 },
  { schemaVersion: 1, id: "projectile-deflection-sumi", label: "Projectile Deflection / Sumi-e", effect: "pixelfx_projectile_deflection", profile: "sumi-e", progress: 0.46, size: 58, rotation: -0.35, seed: 327673 },
  { schemaVersion: 1, id: "guard-break-neon", label: "Guard Break / Neon", effect: "pixelfx_guard_break", profile: "arcade-neon", progress: 0.42, size: 62, rotation: -0.2, seed: 337117 },
  { schemaVersion: 1, id: "armor-break-sumi", label: "Armor Break / Sumi-e", effect: "pixelfx_armor_break", profile: "sumi-e", progress: 0.56, size: 64, rotation: 0.28, seed: 349921 },
  { schemaVersion: 1, id: "combo-finisher-neon", label: "Combo Finisher / Neon", effect: "pixelfx_combo_finisher", profile: "arcade-neon", progress: 0.48, size: 68, rotation: -0.42, seed: 361003 },
  { schemaVersion: 1, id: "target-warning-neon", label: "Target Warning / Neon", effect: "pixelfx_target_warning", profile: "arcade-neon", progress: 0.18, size: 50, rotation: 0.18, seed: 293867 },
  { schemaVersion: 1, id: "teleport-neon", label: "Teleport / Neon", effect: "pixelfx_teleport", profile: "arcade-neon", progress: 0.46, size: 56, rotation: 0.3, seed: 318137 },
  { schemaVersion: 1, id: "surface-skid-sumi", label: "Surface Skid / Sumi-e", effect: "pixelfx_surface_skid", profile: "sumi-e", progress: 0.38, size: 52, rotation: 0.12, seed: 342347 },
  { schemaVersion: 1, id: "mechanical-motion-neon", label: "Mechanical Motion / Neon", effect: "pixelfx_mechanical_motion", profile: "arcade-neon", progress: 0.32, size: 58, rotation: -0.2, seed: 366013 },
  { schemaVersion: 1, id: "pickup-neon", label: "Pickup / Neon", effect: "pixelfx_pickup", profile: "arcade-neon", progress: 0.35, size: 44, rotation: 0, seed: 389423 },
  { schemaVersion: 1, id: "pickup-sumi", label: "Pickup / Sumi-e", effect: "pixelfx_pickup", profile: "sumi-e", progress: 0.48, size: 46, rotation: 0.25, seed: 412807 },
  { schemaVersion: 1, id: "paddle-impact-neon", label: "Paddle Impact / Neon", effect: "pixelfx_paddle_impact", profile: "arcade-neon", progress: 0.25, size: 50, rotation: 1.57, seed: 436219 },
  { schemaVersion: 1, id: "brick-shatter-sumi", label: "Brick Shatter / Sumi-e", effect: "pixelfx_brick_shatter", profile: "sumi-e", progress: 0.52, size: 54, rotation: -0.35, seed: 459673 },
  { schemaVersion: 1, id: "muzzle-neon", label: "Muzzle / Neon", effect: "pixelfx_muzzle", profile: "arcade-neon", progress: 0.2, size: 40, rotation: 0, seed: 483161 },
  { schemaVersion: 1, id: "shield-crack-sumi", label: "Shield Crack / Sumi-e", effect: "pixelfx_shield_crack", profile: "sumi-e", progress: 0.44, size: 56, rotation: -0.15, seed: 506689 },
  { schemaVersion: 1, id: "hitstun-neon", label: "Hitstun / Neon", effect: "pixelfx_hitstun", profile: "arcade-neon", progress: 0.3, size: 44, rotation: 0.08, seed: 521003 },
  { schemaVersion: 1, id: "stagger-neon", label: "Stagger / Neon", effect: "pixelfx_stagger", profile: "arcade-neon", progress: 0.46, size: 58, rotation: -0.22, seed: 532181 },
  { schemaVersion: 1, id: "slash-neon", label: "Slash / Neon", effect: "pixelfx_slash", profile: "arcade-neon", progress: 0.38, size: 52, rotation: -0.62, seed: 543217 },
  { schemaVersion: 1, id: "explosion-neon", label: "Explosion / Neon", effect: "pixelfx_explosion", profile: "arcade-neon", progress: 0.32, size: 66, rotation: 0.16, seed: 554323 },
  { schemaVersion: 1, id: "dust-sumi", label: "Dust / Sumi-e", effect: "pixelfx_dust", profile: "sumi-e", progress: 0.52, size: 46, rotation: 0.12, seed: 565399 },
  { schemaVersion: 1, id: "flap-gust-sumi", label: "Flap Gust / Sumi-e", effect: "pixelfx_flap_gust", profile: "sumi-e", progress: 0.34, size: 48, rotation: -0.48, seed: 576481 },
  { schemaVersion: 1, id: "heal-contact", label: "heal / contact", effect: "pixelfx_heal", profile: "arcade-neon", progress: 0.04, size: 48, rotation: 0, seed: 710001 },
  { schemaVersion: 1, id: "heal-expansion", label: "heal / expansion", effect: "pixelfx_heal", profile: "arcade-neon", progress: 0.28, size: 48, rotation: 0, seed: 710001 },
  { schemaVersion: 1, id: "heal-peak", label: "heal / peak", effect: "pixelfx_heal", profile: "arcade-neon", progress: 0.58, size: 48, rotation: 0, seed: 710001 },
  { schemaVersion: 1, id: "heal-dissipation", label: "heal / dissipation", effect: "pixelfx_heal", profile: "arcade-neon", progress: 0.88, size: 48, rotation: 0, seed: 710001 },
  { schemaVersion: 1, id: "poison-contact", label: "poison / contact", effect: "pixelfx_poison", profile: "sumi-e", progress: 0.04, size: 54, rotation: -0.12, seed: 720007 },
  { schemaVersion: 1, id: "poison-expansion", label: "poison / expansion", effect: "pixelfx_poison", profile: "sumi-e", progress: 0.28, size: 54, rotation: -0.12, seed: 720007 },
  { schemaVersion: 1, id: "poison-peak", label: "poison / peak", effect: "pixelfx_poison", profile: "sumi-e", progress: 0.58, size: 54, rotation: -0.12, seed: 720007 },
  { schemaVersion: 1, id: "poison-dissipation", label: "poison / dissipation", effect: "pixelfx_poison", profile: "sumi-e", progress: 0.88, size: 54, rotation: -0.12, seed: 720007 },
  { schemaVersion: 1, id: "burn-contact", label: "burn / contact", effect: "pixelfx_burn", profile: "arcade-neon", progress: 0.04, size: 56, rotation: 0.08, seed: 730003 },
  { schemaVersion: 1, id: "burn-expansion", label: "burn / expansion", effect: "pixelfx_burn", profile: "arcade-neon", progress: 0.28, size: 56, rotation: 0.08, seed: 730003 },
  { schemaVersion: 1, id: "burn-peak", label: "burn / peak", effect: "pixelfx_burn", profile: "arcade-neon", progress: 0.58, size: 56, rotation: 0.08, seed: 730003 },
  { schemaVersion: 1, id: "burn-dissipation", label: "burn / dissipation", effect: "pixelfx_burn", profile: "arcade-neon", progress: 0.88, size: 56, rotation: 0.08, seed: 730003 },
  { schemaVersion: 1, id: "frost-contact", label: "frost / contact", effect: "pixelfx_frost", profile: "sumi-e", progress: 0.04, size: 58, rotation: -0.18, seed: 740009 },
  { schemaVersion: 1, id: "frost-expansion", label: "frost / expansion", effect: "pixelfx_frost", profile: "sumi-e", progress: 0.28, size: 58, rotation: -0.18, seed: 740009 },
  { schemaVersion: 1, id: "frost-peak", label: "frost / peak", effect: "pixelfx_frost", profile: "sumi-e", progress: 0.58, size: 58, rotation: -0.18, seed: 740009 },
  { schemaVersion: 1, id: "frost-dissipation", label: "frost / dissipation", effect: "pixelfx_frost", profile: "sumi-e", progress: 0.88, size: 58, rotation: -0.18, seed: 740009 },
  { schemaVersion: 1, id: "electric-contact", label: "electric / contact", effect: "pixelfx_electric", profile: "arcade-neon", progress: 0.04, size: 52, rotation: 0.35, seed: 750013 },
  { schemaVersion: 1, id: "electric-expansion", label: "electric / expansion", effect: "pixelfx_electric", profile: "arcade-neon", progress: 0.28, size: 52, rotation: 0.35, seed: 750013 },
  { schemaVersion: 1, id: "electric-peak", label: "electric / peak", effect: "pixelfx_electric", profile: "arcade-neon", progress: 0.58, size: 52, rotation: 0.35, seed: 750013 },
  { schemaVersion: 1, id: "electric-dissipation", label: "electric / dissipation", effect: "pixelfx_electric", profile: "arcade-neon", progress: 0.88, size: 52, rotation: 0.35, seed: 750013 },
  { schemaVersion: 1, id: "bleed-contact", label: "bleed / contact", effect: "pixelfx_bleed", profile: "arcade-neon", progress: 0.04, size: 50, rotation: -0.24, seed: 760019 },
  { schemaVersion: 1, id: "bleed-expansion", label: "bleed / expansion", effect: "pixelfx_bleed", profile: "arcade-neon", progress: 0.28, size: 50, rotation: -0.24, seed: 760019 },
  { schemaVersion: 1, id: "bleed-peak", label: "bleed / peak", effect: "pixelfx_bleed", profile: "arcade-neon", progress: 0.58, size: 50, rotation: -0.24, seed: 760019 },
  { schemaVersion: 1, id: "bleed-dissipation", label: "bleed / dissipation", effect: "pixelfx_bleed", profile: "arcade-neon", progress: 0.88, size: 50, rotation: -0.24, seed: 760019 },
  { schemaVersion: 1, id: "buff-contact", label: "buff / contact", effect: "pixelfx_buff", profile: "arcade-neon", progress: 0.04, size: 54, rotation: 0, seed: 770023 },
  { schemaVersion: 1, id: "buff-expansion", label: "buff / expansion", effect: "pixelfx_buff", profile: "arcade-neon", progress: 0.28, size: 54, rotation: 0, seed: 770023 },
  { schemaVersion: 1, id: "buff-peak", label: "buff / peak", effect: "pixelfx_buff", profile: "arcade-neon", progress: 0.58, size: 54, rotation: 0, seed: 770023 },
  { schemaVersion: 1, id: "buff-dissipation", label: "buff / dissipation", effect: "pixelfx_buff", profile: "arcade-neon", progress: 0.88, size: 54, rotation: 0, seed: 770023 },
  { schemaVersion: 1, id: "debuff-contact", label: "debuff / contact", effect: "pixelfx_debuff", profile: "sumi-e", progress: 0.04, size: 52, rotation: 0.16, seed: 780031 },
  { schemaVersion: 1, id: "debuff-expansion", label: "debuff / expansion", effect: "pixelfx_debuff", profile: "sumi-e", progress: 0.28, size: 52, rotation: 0.16, seed: 780031 },
  { schemaVersion: 1, id: "debuff-peak", label: "debuff / peak", effect: "pixelfx_debuff", profile: "sumi-e", progress: 0.58, size: 52, rotation: 0.16, seed: 780031 },
  { schemaVersion: 1, id: "debuff-dissipation", label: "debuff / dissipation", effect: "pixelfx_debuff", profile: "sumi-e", progress: 0.88, size: 52, rotation: 0.16, seed: 780031 },
  { schemaVersion: 1, id: "spawn-contact", label: "spawn / contact", effect: "pixelfx_spawn", profile: "arcade-neon", progress: 0.04, size: 62, rotation: -0.2, seed: 790033 },
  { schemaVersion: 1, id: "spawn-expansion", label: "spawn / expansion", effect: "pixelfx_spawn", profile: "arcade-neon", progress: 0.28, size: 62, rotation: -0.2, seed: 790033 },
  { schemaVersion: 1, id: "spawn-peak", label: "spawn / peak", effect: "pixelfx_spawn", profile: "arcade-neon", progress: 0.58, size: 62, rotation: -0.2, seed: 790033 },
  { schemaVersion: 1, id: "spawn-dissipation", label: "spawn / dissipation", effect: "pixelfx_spawn", profile: "arcade-neon", progress: 0.88, size: 62, rotation: -0.2, seed: 790033 },
  { schemaVersion: 1, id: "death-contact", label: "death / contact", effect: "pixelfx_death", profile: "sumi-e", progress: 0.04, size: 64, rotation: 0.12, seed: 800039 },
  { schemaVersion: 1, id: "death-expansion", label: "death / expansion", effect: "pixelfx_death", profile: "sumi-e", progress: 0.28, size: 64, rotation: 0.12, seed: 800039 },
  { schemaVersion: 1, id: "death-peak", label: "death / peak", effect: "pixelfx_death", profile: "sumi-e", progress: 0.58, size: 64, rotation: 0.12, seed: 800039 },
  { schemaVersion: 1, id: "death-dissipation", label: "death / dissipation", effect: "pixelfx_death", profile: "sumi-e", progress: 0.88, size: 64, rotation: 0.12, seed: 800039 },
  { schemaVersion: 1, id: "impact-contact", label: "impact / Contact", effect: "pixelfx_impact", profile: "arcade-neon", progress: 0.04, size: 48, rotation: 0, seed: 610001 },
  { schemaVersion: 1, id: "impact-expansion", label: "impact / Expansion", effect: "pixelfx_impact", profile: "arcade-neon", progress: 0.28, size: 48, rotation: 0, seed: 610001 },
  { schemaVersion: 1, id: "impact-peak", label: "impact / Peak", effect: "pixelfx_impact", profile: "arcade-neon", progress: 0.58, size: 48, rotation: 0, seed: 610001 },
  { schemaVersion: 1, id: "impact-dissipation", label: "impact / Dissipation", effect: "pixelfx_impact", profile: "arcade-neon", progress: 0.88, size: 48, rotation: 0, seed: 610001 },
  { schemaVersion: 1, id: "hitstun-contact", label: "hitstun / Contact", effect: "pixelfx_hitstun", profile: "arcade-neon", progress: 0.04, size: 44, rotation: 0.08, seed: 620003 },
  { schemaVersion: 1, id: "hitstun-expansion", label: "hitstun / Expansion", effect: "pixelfx_hitstun", profile: "arcade-neon", progress: 0.28, size: 44, rotation: 0.08, seed: 620003 },
  { schemaVersion: 1, id: "hitstun-peak", label: "hitstun / Peak", effect: "pixelfx_hitstun", profile: "arcade-neon", progress: 0.58, size: 44, rotation: 0.08, seed: 620003 },
  { schemaVersion: 1, id: "hitstun-dissipation", label: "hitstun / Dissipation", effect: "pixelfx_hitstun", profile: "arcade-neon", progress: 0.88, size: 44, rotation: 0.08, seed: 620003 },
  { schemaVersion: 1, id: "stagger-contact", label: "stagger / Contact", effect: "pixelfx_stagger", profile: "arcade-neon", progress: 0.04, size: 58, rotation: -0.22, seed: 630007 },
  { schemaVersion: 1, id: "stagger-expansion", label: "stagger / Expansion", effect: "pixelfx_stagger", profile: "arcade-neon", progress: 0.28, size: 58, rotation: -0.22, seed: 630007 },
  { schemaVersion: 1, id: "stagger-peak", label: "stagger / Peak", effect: "pixelfx_stagger", profile: "arcade-neon", progress: 0.58, size: 58, rotation: -0.22, seed: 630007 },
  { schemaVersion: 1, id: "stagger-dissipation", label: "stagger / Dissipation", effect: "pixelfx_stagger", profile: "arcade-neon", progress: 0.88, size: 58, rotation: -0.22, seed: 630007 },
  { schemaVersion: 1, id: "guard-break-contact", label: "guard break / Contact", effect: "pixelfx_guard_break", profile: "arcade-neon", progress: 0.04, size: 62, rotation: -0.2, seed: 640009 },
  { schemaVersion: 1, id: "guard-break-expansion", label: "guard break / Expansion", effect: "pixelfx_guard_break", profile: "arcade-neon", progress: 0.28, size: 62, rotation: -0.2, seed: 640009 },
  { schemaVersion: 1, id: "guard-break-peak", label: "guard break / Peak", effect: "pixelfx_guard_break", profile: "arcade-neon", progress: 0.58, size: 62, rotation: -0.2, seed: 640009 },
  { schemaVersion: 1, id: "guard-break-dissipation", label: "guard break / Dissipation", effect: "pixelfx_guard_break", profile: "arcade-neon", progress: 0.88, size: 62, rotation: -0.2, seed: 640009 },
  { schemaVersion: 1, id: "armor-break-contact", label: "armor break / Contact", effect: "pixelfx_armor_break", profile: "sumi-e", progress: 0.04, size: 64, rotation: 0.28, seed: 650011 },
  { schemaVersion: 1, id: "armor-break-expansion", label: "armor break / Expansion", effect: "pixelfx_armor_break", profile: "sumi-e", progress: 0.28, size: 64, rotation: 0.28, seed: 650011 },
  { schemaVersion: 1, id: "armor-break-peak", label: "armor break / Peak", effect: "pixelfx_armor_break", profile: "sumi-e", progress: 0.58, size: 64, rotation: 0.28, seed: 650011 },
  { schemaVersion: 1, id: "armor-break-dissipation", label: "armor break / Dissipation", effect: "pixelfx_armor_break", profile: "sumi-e", progress: 0.88, size: 64, rotation: 0.28, seed: 650011 },
  { schemaVersion: 1, id: "ricochet-contact", label: "ricochet / Contact", effect: "pixelfx_ricochet", profile: "arcade-neon", progress: 0.04, size: 46, rotation: -0.62, seed: 660013 },
  { schemaVersion: 1, id: "ricochet-expansion", label: "ricochet / Expansion", effect: "pixelfx_ricochet", profile: "arcade-neon", progress: 0.28, size: 46, rotation: -0.62, seed: 660013 },
  { schemaVersion: 1, id: "ricochet-peak", label: "ricochet / Peak", effect: "pixelfx_ricochet", profile: "arcade-neon", progress: 0.58, size: 46, rotation: -0.62, seed: 660013 },
  { schemaVersion: 1, id: "ricochet-dissipation", label: "ricochet / Dissipation", effect: "pixelfx_ricochet", profile: "arcade-neon", progress: 0.88, size: 46, rotation: -0.62, seed: 660013 },
  { schemaVersion: 1, id: "nova-contact", label: "Nova / contact", effect: "pixelfx_nova", profile: "arcade-neon", progress: 0.04, size: 62, rotation: 0.12, seed: 810043 },
  { schemaVersion: 1, id: "nova-expansion", label: "Nova / expansion", effect: "pixelfx_nova", profile: "arcade-neon", progress: 0.28, size: 62, rotation: 0.12, seed: 810043 },
  { schemaVersion: 1, id: "nova-peak", label: "Nova / peak", effect: "pixelfx_nova", profile: "arcade-neon", progress: 0.58, size: 62, rotation: 0.12, seed: 810043 },
  { schemaVersion: 1, id: "nova-dissipation", label: "Nova / dissipation", effect: "pixelfx_nova", profile: "arcade-neon", progress: 0.88, size: 62, rotation: 0.12, seed: 810043 },
  { schemaVersion: 1, id: "vortex-contact", label: "Vortex / contact", effect: "pixelfx_vortex", profile: "sumi-e", progress: 0.04, size: 60, rotation: -0.3, seed: 820051 },
  { schemaVersion: 1, id: "vortex-expansion", label: "Vortex / expansion", effect: "pixelfx_vortex", profile: "sumi-e", progress: 0.28, size: 60, rotation: -0.3, seed: 820051 },
  { schemaVersion: 1, id: "vortex-peak", label: "Vortex / peak", effect: "pixelfx_vortex", profile: "sumi-e", progress: 0.58, size: 60, rotation: -0.3, seed: 820051 },
  { schemaVersion: 1, id: "vortex-dissipation", label: "Vortex / dissipation", effect: "pixelfx_vortex", profile: "sumi-e", progress: 0.88, size: 60, rotation: -0.3, seed: 820051 },
  { schemaVersion: 1, id: "meteor-contact", label: "Meteor / contact", effect: "pixelfx_meteor", profile: "arcade-neon", progress: 0.04, size: 66, rotation: 0.72, seed: 830053 },
  { schemaVersion: 1, id: "meteor-expansion", label: "Meteor / expansion", effect: "pixelfx_meteor", profile: "arcade-neon", progress: 0.28, size: 66, rotation: 0.72, seed: 830053 },
  { schemaVersion: 1, id: "meteor-peak", label: "Meteor / peak", effect: "pixelfx_meteor", profile: "arcade-neon", progress: 0.58, size: 66, rotation: 0.72, seed: 830053 },
  { schemaVersion: 1, id: "meteor-dissipation", label: "Meteor / dissipation", effect: "pixelfx_meteor", profile: "arcade-neon", progress: 0.88, size: 66, rotation: 0.72, seed: 830053 },
  { schemaVersion: 1, id: "rift-contact", label: "Rift / contact", effect: "pixelfx_rift", profile: "sumi-e", progress: 0.04, size: 64, rotation: 0.08, seed: 840059 },
  { schemaVersion: 1, id: "rift-expansion", label: "Rift / expansion", effect: "pixelfx_rift", profile: "sumi-e", progress: 0.28, size: 64, rotation: 0.08, seed: 840059 },
  { schemaVersion: 1, id: "rift-peak", label: "Rift / peak", effect: "pixelfx_rift", profile: "sumi-e", progress: 0.58, size: 64, rotation: 0.08, seed: 840059 },
  { schemaVersion: 1, id: "rift-dissipation", label: "Rift / dissipation", effect: "pixelfx_rift", profile: "sumi-e", progress: 0.88, size: 64, rotation: 0.08, seed: 840059 },
  { schemaVersion: 1, id: "arc_chain-contact", label: "ArcChain / contact", effect: "pixelfx_arc_chain", profile: "arcade-neon", progress: 0.04, size: 58, rotation: -0.2, seed: 850061 },
  { schemaVersion: 1, id: "arc_chain-expansion", label: "ArcChain / expansion", effect: "pixelfx_arc_chain", profile: "arcade-neon", progress: 0.28, size: 58, rotation: -0.2, seed: 850061 },
  { schemaVersion: 1, id: "arc_chain-peak", label: "ArcChain / peak", effect: "pixelfx_arc_chain", profile: "arcade-neon", progress: 0.58, size: 58, rotation: -0.2, seed: 850061 },
  { schemaVersion: 1, id: "arc_chain-dissipation", label: "ArcChain / dissipation", effect: "pixelfx_arc_chain", profile: "arcade-neon", progress: 0.88, size: 58, rotation: -0.2, seed: 850061 },
  { schemaVersion: 1, id: "gravity_well-contact", label: "GravityWell / contact", effect: "pixelfx_gravity_well", profile: "sumi-e", progress: 0.04, size: 68, rotation: 0.18, seed: 860069 },
  { schemaVersion: 1, id: "gravity_well-expansion", label: "GravityWell / expansion", effect: "pixelfx_gravity_well", profile: "sumi-e", progress: 0.28, size: 68, rotation: 0.18, seed: 860069 },
  { schemaVersion: 1, id: "gravity_well-peak", label: "GravityWell / peak", effect: "pixelfx_gravity_well", profile: "sumi-e", progress: 0.58, size: 68, rotation: 0.18, seed: 860069 },
  { schemaVersion: 1, id: "gravity_well-dissipation", label: "GravityWell / dissipation", effect: "pixelfx_gravity_well", profile: "sumi-e", progress: 0.88, size: 68, rotation: 0.18, seed: 860069 },
  { schemaVersion: 1, id: "blade_dance-contact", label: "BladeDance / contact", effect: "pixelfx_blade_dance", profile: "arcade-neon", progress: 0.04, size: 64, rotation: -0.5, seed: 870071 },
  { schemaVersion: 1, id: "blade_dance-expansion", label: "BladeDance / expansion", effect: "pixelfx_blade_dance", profile: "arcade-neon", progress: 0.28, size: 64, rotation: -0.5, seed: 870071 },
  { schemaVersion: 1, id: "blade_dance-peak", label: "BladeDance / peak", effect: "pixelfx_blade_dance", profile: "arcade-neon", progress: 0.58, size: 64, rotation: -0.5, seed: 870071 },
  { schemaVersion: 1, id: "blade_dance-dissipation", label: "BladeDance / dissipation", effect: "pixelfx_blade_dance", profile: "arcade-neon", progress: 0.88, size: 64, rotation: -0.5, seed: 870071 },
  { schemaVersion: 1, id: "seismic_wave-contact", label: "SeismicWave / contact", effect: "pixelfx_seismic_wave", profile: "arcade-neon", progress: 0.04, size: 62, rotation: 0.05, seed: 880077 },
  { schemaVersion: 1, id: "seismic_wave-expansion", label: "SeismicWave / expansion", effect: "pixelfx_seismic_wave", profile: "arcade-neon", progress: 0.28, size: 62, rotation: 0.05, seed: 880077 },
  { schemaVersion: 1, id: "seismic_wave-peak", label: "SeismicWave / peak", effect: "pixelfx_seismic_wave", profile: "arcade-neon", progress: 0.58, size: 62, rotation: 0.05, seed: 880077 },
  { schemaVersion: 1, id: "seismic_wave-dissipation", label: "SeismicWave / dissipation", effect: "pixelfx_seismic_wave", profile: "arcade-neon", progress: 0.88, size: 62, rotation: 0.05, seed: 880077 },
  { schemaVersion: 1, id: "soul_reap-contact", label: "SoulReap / contact", effect: "pixelfx_soul_reap", profile: "arcade-neon", progress: 0.04, size: 66, rotation: 0.3, seed: 890083 },
  { schemaVersion: 1, id: "soul_reap-expansion", label: "SoulReap / expansion", effect: "pixelfx_soul_reap", profile: "arcade-neon", progress: 0.28, size: 66, rotation: 0.3, seed: 890083 },
  { schemaVersion: 1, id: "soul_reap-peak", label: "SoulReap / peak", effect: "pixelfx_soul_reap", profile: "arcade-neon", progress: 0.58, size: 66, rotation: 0.3, seed: 890083 },
  { schemaVersion: 1, id: "soul_reap-dissipation", label: "SoulReap / dissipation", effect: "pixelfx_soul_reap", profile: "arcade-neon", progress: 0.88, size: 66, rotation: 0.3, seed: 890083 },
  { schemaVersion: 1, id: "time_warp-contact", label: "TimeWarp / contact", effect: "pixelfx_time_warp", profile: "sumi-e", progress: 0.04, size: 60, rotation: -0.12, seed: 900089 },
  { schemaVersion: 1, id: "time_warp-expansion", label: "TimeWarp / expansion", effect: "pixelfx_time_warp", profile: "sumi-e", progress: 0.28, size: 60, rotation: -0.12, seed: 900089 },
  { schemaVersion: 1, id: "time_warp-peak", label: "TimeWarp / peak", effect: "pixelfx_time_warp", profile: "sumi-e", progress: 0.58, size: 60, rotation: -0.12, seed: 900089 },
  { schemaVersion: 1, id: "time_warp-dissipation", label: "TimeWarp / dissipation", effect: "pixelfx_time_warp", profile: "sumi-e", progress: 0.88, size: 60, rotation: -0.12, seed: 900089 },
  { schemaVersion: 1, id: "prism_burst-contact", label: "Prism Burst / contact", effect: "pixelfx_prism_burst", profile: "arcade-neon", progress: 0.04, size: 62, rotation: 0.18, seed: 910091 },
  { schemaVersion: 1, id: "prism_burst-expansion", label: "Prism Burst / expansion", effect: "pixelfx_prism_burst", profile: "arcade-neon", progress: 0.28, size: 62, rotation: 0.18, seed: 910091 },
  { schemaVersion: 1, id: "prism_burst-peak", label: "Prism Burst / peak", effect: "pixelfx_prism_burst", profile: "arcade-neon", progress: 0.58, size: 62, rotation: 0.18, seed: 910091 },
  { schemaVersion: 1, id: "prism_burst-dissipation", label: "Prism Burst / dissipation", effect: "pixelfx_prism_burst", profile: "arcade-neon", progress: 0.88, size: 62, rotation: 0.18, seed: 910091 },
  { schemaVersion: 1, id: "sonic_boom-contact", label: "Sonic Boom / contact", effect: "pixelfx_sonic_boom", profile: "arcade-neon", progress: 0.04, size: 58, rotation: -0.12, seed: 920093 },
  { schemaVersion: 1, id: "sonic_boom-expansion", label: "Sonic Boom / expansion", effect: "pixelfx_sonic_boom", profile: "arcade-neon", progress: 0.28, size: 58, rotation: -0.12, seed: 920093 },
  { schemaVersion: 1, id: "sonic_boom-peak", label: "Sonic Boom / peak", effect: "pixelfx_sonic_boom", profile: "arcade-neon", progress: 0.58, size: 58, rotation: -0.12, seed: 920093 },
  { schemaVersion: 1, id: "sonic_boom-dissipation", label: "Sonic Boom / dissipation", effect: "pixelfx_sonic_boom", profile: "arcade-neon", progress: 0.88, size: 58, rotation: -0.12, seed: 920093 },
  { schemaVersion: 1, id: "magnetic_surge-contact", label: "Magnetic Surge / contact", effect: "pixelfx_magnetic_surge", profile: "sumi-e", progress: 0.04, size: 60, rotation: 0.24, seed: 930097 },
  { schemaVersion: 1, id: "magnetic_surge-expansion", label: "Magnetic Surge / expansion", effect: "pixelfx_magnetic_surge", profile: "sumi-e", progress: 0.28, size: 60, rotation: 0.24, seed: 930097 },
  { schemaVersion: 1, id: "magnetic_surge-peak", label: "Magnetic Surge / peak", effect: "pixelfx_magnetic_surge", profile: "sumi-e", progress: 0.58, size: 60, rotation: 0.24, seed: 930097 },
  { schemaVersion: 1, id: "magnetic_surge-dissipation", label: "Magnetic Surge / dissipation", effect: "pixelfx_magnetic_surge", profile: "sumi-e", progress: 0.88, size: 60, rotation: 0.24, seed: 930097 },
  { schemaVersion: 1, id: "plasma_orbit-contact", label: "Plasma Orbit / contact", effect: "pixelfx_plasma_orbit", profile: "arcade-neon", progress: 0.04, size: 64, rotation: -0.28, seed: 940099 },
  { schemaVersion: 1, id: "plasma_orbit-expansion", label: "Plasma Orbit / expansion", effect: "pixelfx_plasma_orbit", profile: "arcade-neon", progress: 0.28, size: 64, rotation: -0.28, seed: 940099 },
  { schemaVersion: 1, id: "plasma_orbit-peak", label: "Plasma Orbit / peak", effect: "pixelfx_plasma_orbit", profile: "arcade-neon", progress: 0.58, size: 64, rotation: -0.28, seed: 940099 },
  { schemaVersion: 1, id: "plasma_orbit-dissipation", label: "Plasma Orbit / dissipation", effect: "pixelfx_plasma_orbit", profile: "arcade-neon", progress: 0.88, size: 64, rotation: -0.28, seed: 940099 },
  { schemaVersion: 1, id: "solar_flare-contact", label: "Solar Flare / contact", effect: "pixelfx_solar_flare", profile: "arcade-neon", progress: 0.04, size: 66, rotation: 0.08, seed: 950101 },
  { schemaVersion: 1, id: "solar_flare-expansion", label: "Solar Flare / expansion", effect: "pixelfx_solar_flare", profile: "arcade-neon", progress: 0.28, size: 66, rotation: 0.08, seed: 950101 },
  { schemaVersion: 1, id: "solar_flare-peak", label: "Solar Flare / peak", effect: "pixelfx_solar_flare", profile: "arcade-neon", progress: 0.58, size: 66, rotation: 0.08, seed: 950101 },
  { schemaVersion: 1, id: "solar_flare-dissipation", label: "Solar Flare / dissipation", effect: "pixelfx_solar_flare", profile: "arcade-neon", progress: 0.88, size: 66, rotation: 0.08, seed: 950101 },
  { schemaVersion: 1, id: "crystal_bloom-contact", label: "Crystal Bloom / contact", effect: "pixelfx_crystal_bloom", profile: "sumi-e", progress: 0.04, size: 58, rotation: 0.32, seed: 960103 },
  { schemaVersion: 1, id: "crystal_bloom-expansion", label: "Crystal Bloom / expansion", effect: "pixelfx_crystal_bloom", profile: "sumi-e", progress: 0.28, size: 58, rotation: 0.32, seed: 960103 },
  { schemaVersion: 1, id: "crystal_bloom-peak", label: "Crystal Bloom / peak", effect: "pixelfx_crystal_bloom", profile: "sumi-e", progress: 0.58, size: 58, rotation: 0.32, seed: 960103 },
  { schemaVersion: 1, id: "crystal_bloom-dissipation", label: "Crystal Bloom / dissipation", effect: "pixelfx_crystal_bloom", profile: "sumi-e", progress: 0.88, size: 58, rotation: 0.32, seed: 960103 },
  { schemaVersion: 1, id: "pulse_lance-contact", label: "Pulse Lance / contact", effect: "pixelfx_pulse_lance", profile: "arcade-neon", progress: 0.04, size: 56, rotation: -0.42, seed: 970111 },
  { schemaVersion: 1, id: "pulse_lance-expansion", label: "Pulse Lance / expansion", effect: "pixelfx_pulse_lance", profile: "arcade-neon", progress: 0.28, size: 56, rotation: -0.42, seed: 970111 },
  { schemaVersion: 1, id: "pulse_lance-peak", label: "Pulse Lance / peak", effect: "pixelfx_pulse_lance", profile: "arcade-neon", progress: 0.58, size: 56, rotation: -0.42, seed: 970111 },
  { schemaVersion: 1, id: "pulse_lance-dissipation", label: "Pulse Lance / dissipation", effect: "pixelfx_pulse_lance", profile: "arcade-neon", progress: 0.88, size: 56, rotation: -0.42, seed: 970111 },
  { schemaVersion: 1, id: "echo_shatter-contact", label: "Echo Shatter / contact", effect: "pixelfx_echo_shatter", profile: "sumi-e", progress: 0.04, size: 62, rotation: 0.14, seed: 980113 },
  { schemaVersion: 1, id: "echo_shatter-expansion", label: "Echo Shatter / expansion", effect: "pixelfx_echo_shatter", profile: "sumi-e", progress: 0.28, size: 62, rotation: 0.14, seed: 980113 },
  { schemaVersion: 1, id: "echo_shatter-peak", label: "Echo Shatter / peak", effect: "pixelfx_echo_shatter", profile: "sumi-e", progress: 0.58, size: 62, rotation: 0.14, seed: 980113 },
  { schemaVersion: 1, id: "echo_shatter-dissipation", label: "Echo Shatter / dissipation", effect: "pixelfx_echo_shatter", profile: "sumi-e", progress: 0.88, size: 62, rotation: 0.14, seed: 980113 },
  { schemaVersion: 1, id: "tidal_wave-contact", label: "Tidal Wave / contact", effect: "pixelfx_tidal_wave", profile: "arcade-neon", progress: 0.04, size: 64, rotation: 0.04, seed: 990119 },
  { schemaVersion: 1, id: "tidal_wave-expansion", label: "Tidal Wave / expansion", effect: "pixelfx_tidal_wave", profile: "arcade-neon", progress: 0.28, size: 64, rotation: 0.04, seed: 990119 },
  { schemaVersion: 1, id: "tidal_wave-peak", label: "Tidal Wave / peak", effect: "pixelfx_tidal_wave", profile: "arcade-neon", progress: 0.58, size: 64, rotation: 0.04, seed: 990119 },
  { schemaVersion: 1, id: "tidal_wave-dissipation", label: "Tidal Wave / dissipation", effect: "pixelfx_tidal_wave", profile: "arcade-neon", progress: 0.88, size: 64, rotation: 0.04, seed: 990119 },
  { schemaVersion: 1, id: "phase_collapse-contact", label: "Phase Collapse / contact", effect: "pixelfx_phase_collapse", profile: "sumi-e", progress: 0.04, size: 68, rotation: -0.18, seed: 1000121 },
  { schemaVersion: 1, id: "phase_collapse-expansion", label: "Phase Collapse / expansion", effect: "pixelfx_phase_collapse", profile: "sumi-e", progress: 0.28, size: 68, rotation: -0.18, seed: 1000121 },
  { schemaVersion: 1, id: "phase_collapse-peak", label: "Phase Collapse / peak", effect: "pixelfx_phase_collapse", profile: "sumi-e", progress: 0.58, size: 68, rotation: -0.18, seed: 1000121 },
  { schemaVersion: 1, id: "phase_collapse-dissipation", label: "Phase Collapse / dissipation", effect: "pixelfx_phase_collapse", profile: "sumi-e", progress: 0.88, size: 68, rotation: -0.18, seed: 1000121 },
{ schemaVersion: 1, id: "ember_cascade-contact", label: "Ember Cascade / contact", effect: "pixelfx_ember_cascade", profile: "arcade-neon", progress: 0.04, size: 62, rotation: 0.12, seed: 1010127 },
{ schemaVersion: 1, id: "ember_cascade-expansion", label: "Ember Cascade / expansion", effect: "pixelfx_ember_cascade", profile: "arcade-neon", progress: 0.28, size: 62, rotation: 0.12, seed: 1010127 },
{ schemaVersion: 1, id: "ember_cascade-peak", label: "Ember Cascade / peak", effect: "pixelfx_ember_cascade", profile: "arcade-neon", progress: 0.58, size: 62, rotation: 0.12, seed: 1010127 },
{ schemaVersion: 1, id: "ember_cascade-dissipation", label: "Ember Cascade / dissipation", effect: "pixelfx_ember_cascade", profile: "arcade-neon", progress: 0.88, size: 62, rotation: 0.12, seed: 1010127 },
{ schemaVersion: 1, id: "frost_lattice-contact", label: "Frost Lattice / contact", effect: "pixelfx_frost_lattice", profile: "sumi-e", progress: 0.04, size: 60, rotation: -0.18, seed: 1020133 },
{ schemaVersion: 1, id: "frost_lattice-expansion", label: "Frost Lattice / expansion", effect: "pixelfx_frost_lattice", profile: "sumi-e", progress: 0.28, size: 60, rotation: -0.18, seed: 1020133 },
{ schemaVersion: 1, id: "frost_lattice-peak", label: "Frost Lattice / peak", effect: "pixelfx_frost_lattice", profile: "sumi-e", progress: 0.58, size: 60, rotation: -0.18, seed: 1020133 },
{ schemaVersion: 1, id: "frost_lattice-dissipation", label: "Frost Lattice / dissipation", effect: "pixelfx_frost_lattice", profile: "sumi-e", progress: 0.88, size: 60, rotation: -0.18, seed: 1020133 },
{ schemaVersion: 1, id: "thorn_eruption-contact", label: "Thorn Eruption / contact", effect: "pixelfx_thorn_eruption", profile: "sumi-e", progress: 0.04, size: 64, rotation: 0.28, seed: 1030141 },
{ schemaVersion: 1, id: "thorn_eruption-expansion", label: "Thorn Eruption / expansion", effect: "pixelfx_thorn_eruption", profile: "sumi-e", progress: 0.28, size: 64, rotation: 0.28, seed: 1030141 },
{ schemaVersion: 1, id: "thorn_eruption-peak", label: "Thorn Eruption / peak", effect: "pixelfx_thorn_eruption", profile: "sumi-e", progress: 0.58, size: 64, rotation: 0.28, seed: 1030141 },
{ schemaVersion: 1, id: "thorn_eruption-dissipation", label: "Thorn Eruption / dissipation", effect: "pixelfx_thorn_eruption", profile: "sumi-e", progress: 0.88, size: 64, rotation: 0.28, seed: 1030141 },
{ schemaVersion: 1, id: "thunderclap-contact", label: "Thunderclap / contact", effect: "pixelfx_thunderclap", profile: "arcade-neon", progress: 0.04, size: 66, rotation: -0.35, seed: 1040149 },
{ schemaVersion: 1, id: "thunderclap-expansion", label: "Thunderclap / expansion", effect: "pixelfx_thunderclap", profile: "arcade-neon", progress: 0.28, size: 66, rotation: -0.35, seed: 1040149 },
{ schemaVersion: 1, id: "thunderclap-peak", label: "Thunderclap / peak", effect: "pixelfx_thunderclap", profile: "arcade-neon", progress: 0.58, size: 66, rotation: -0.35, seed: 1040149 },
{ schemaVersion: 1, id: "thunderclap-dissipation", label: "Thunderclap / dissipation", effect: "pixelfx_thunderclap", profile: "arcade-neon", progress: 0.88, size: 66, rotation: -0.35, seed: 1040149 },
{ schemaVersion: 1, id: "rune_ward-contact", label: "Rune Ward / contact", effect: "pixelfx_rune_ward", profile: "sumi-e", progress: 0.04, size: 62, rotation: 0.16, seed: 1050151 },
{ schemaVersion: 1, id: "rune_ward-expansion", label: "Rune Ward / expansion", effect: "pixelfx_rune_ward", profile: "sumi-e", progress: 0.28, size: 62, rotation: 0.16, seed: 1050151 },
{ schemaVersion: 1, id: "rune_ward-peak", label: "Rune Ward / peak", effect: "pixelfx_rune_ward", profile: "sumi-e", progress: 0.58, size: 62, rotation: 0.16, seed: 1050151 },
{ schemaVersion: 1, id: "rune_ward-dissipation", label: "Rune Ward / dissipation", effect: "pixelfx_rune_ward", profile: "sumi-e", progress: 0.88, size: 62, rotation: 0.16, seed: 1050151 },
{ schemaVersion: 1, id: "verdant_growth-contact", label: "Verdant Growth / contact", effect: "pixelfx_verdant_growth", profile: "sumi-e", progress: 0.04, size: 58, rotation: -0.08, seed: 1060157 },
{ schemaVersion: 1, id: "verdant_growth-expansion", label: "Verdant Growth / expansion", effect: "pixelfx_verdant_growth", profile: "sumi-e", progress: 0.28, size: 58, rotation: -0.08, seed: 1060157 },
{ schemaVersion: 1, id: "verdant_growth-peak", label: "Verdant Growth / peak", effect: "pixelfx_verdant_growth", profile: "sumi-e", progress: 0.58, size: 58, rotation: -0.08, seed: 1060157 },
{ schemaVersion: 1, id: "verdant_growth-dissipation", label: "Verdant Growth / dissipation", effect: "pixelfx_verdant_growth", profile: "sumi-e", progress: 0.88, size: 58, rotation: -0.08, seed: 1060157 },
{ schemaVersion: 1, id: "venom_miasma-contact", label: "Venom Miasma / contact", effect: "pixelfx_venom_miasma", profile: "arcade-neon", progress: 0.04, size: 64, rotation: 0.22, seed: 1070163 },
{ schemaVersion: 1, id: "venom_miasma-expansion", label: "Venom Miasma / expansion", effect: "pixelfx_venom_miasma", profile: "arcade-neon", progress: 0.28, size: 64, rotation: 0.22, seed: 1070163 },
{ schemaVersion: 1, id: "venom_miasma-peak", label: "Venom Miasma / peak", effect: "pixelfx_venom_miasma", profile: "arcade-neon", progress: 0.58, size: 64, rotation: 0.22, seed: 1070163 },
{ schemaVersion: 1, id: "venom_miasma-dissipation", label: "Venom Miasma / dissipation", effect: "pixelfx_venom_miasma", profile: "arcade-neon", progress: 0.88, size: 64, rotation: 0.22, seed: 1070163 },
{ schemaVersion: 1, id: "sand_devour-contact", label: "Sand Devour / contact", effect: "pixelfx_sand_devour", profile: "sumi-e", progress: 0.04, size: 66, rotation: 0.42, seed: 1080171 },
{ schemaVersion: 1, id: "sand_devour-expansion", label: "Sand Devour / expansion", effect: "pixelfx_sand_devour", profile: "sumi-e", progress: 0.28, size: 66, rotation: 0.42, seed: 1080171 },
{ schemaVersion: 1, id: "sand_devour-peak", label: "Sand Devour / peak", effect: "pixelfx_sand_devour", profile: "sumi-e", progress: 0.58, size: 66, rotation: 0.42, seed: 1080171 },
{ schemaVersion: 1, id: "sand_devour-dissipation", label: "Sand Devour / dissipation", effect: "pixelfx_sand_devour", profile: "sumi-e", progress: 0.88, size: 66, rotation: 0.42, seed: 1080171 },
{ schemaVersion: 1, id: "hydro_surge-contact", label: "Hydro Surge / contact", effect: "pixelfx_hydro_surge", profile: "arcade-neon", progress: 0.04, size: 64, rotation: -0.16, seed: 1090179 },
{ schemaVersion: 1, id: "hydro_surge-expansion", label: "Hydro Surge / expansion", effect: "pixelfx_hydro_surge", profile: "arcade-neon", progress: 0.28, size: 64, rotation: -0.16, seed: 1090179 },
{ schemaVersion: 1, id: "hydro_surge-peak", label: "Hydro Surge / peak", effect: "pixelfx_hydro_surge", profile: "arcade-neon", progress: 0.58, size: 64, rotation: -0.16, seed: 1090179 },
{ schemaVersion: 1, id: "hydro_surge-dissipation", label: "Hydro Surge / dissipation", effect: "pixelfx_hydro_surge", profile: "arcade-neon", progress: 0.88, size: 64, rotation: -0.16, seed: 1090179 },
{ schemaVersion: 1, id: "wind_shear-contact", label: "Wind Shear / contact", effect: "pixelfx_wind_shear", profile: "sumi-e", progress: 0.04, size: 60, rotation: 0.34, seed: 1100187 },
{ schemaVersion: 1, id: "wind_shear-expansion", label: "Wind Shear / expansion", effect: "pixelfx_wind_shear", profile: "sumi-e", progress: 0.28, size: 60, rotation: 0.34, seed: 1100187 },
{ schemaVersion: 1, id: "wind_shear-peak", label: "Wind Shear / peak", effect: "pixelfx_wind_shear", profile: "sumi-e", progress: 0.58, size: 60, rotation: 0.34, seed: 1100187 },
{ schemaVersion: 1, id: "wind_shear-dissipation", label: "Wind Shear / dissipation", effect: "pixelfx_wind_shear", profile: "sumi-e", progress: 0.88, size: 60, rotation: 0.34, seed: 1100187 },
{ schemaVersion: 1, id: "eclipse_veil-contact", label: "Eclipse Veil / contact", effect: "pixelfx_eclipse_veil", profile: "sumi-e", progress: 0.04, size: 68, rotation: 0.04, seed: 1110193 },
{ schemaVersion: 1, id: "eclipse_veil-expansion", label: "Eclipse Veil / expansion", effect: "pixelfx_eclipse_veil", profile: "sumi-e", progress: 0.28, size: 68, rotation: 0.04, seed: 1110193 },
{ schemaVersion: 1, id: "eclipse_veil-peak", label: "Eclipse Veil / peak", effect: "pixelfx_eclipse_veil", profile: "sumi-e", progress: 0.58, size: 68, rotation: 0.04, seed: 1110193 },
{ schemaVersion: 1, id: "eclipse_veil-dissipation", label: "Eclipse Veil / dissipation", effect: "pixelfx_eclipse_veil", profile: "sumi-e", progress: 0.88, size: 68, rotation: 0.04, seed: 1110193 },
{ schemaVersion: 1, id: "starfall-contact", label: "Starfall / contact", effect: "pixelfx_starfall", profile: "arcade-neon", progress: 0.04, size: 62, rotation: 0.56, seed: 1120199 },
{ schemaVersion: 1, id: "starfall-expansion", label: "Starfall / expansion", effect: "pixelfx_starfall", profile: "arcade-neon", progress: 0.28, size: 62, rotation: 0.56, seed: 1120199 },
{ schemaVersion: 1, id: "starfall-peak", label: "Starfall / peak", effect: "pixelfx_starfall", profile: "arcade-neon", progress: 0.58, size: 62, rotation: 0.56, seed: 1120199 },
{ schemaVersion: 1, id: "starfall-dissipation", label: "Starfall / dissipation", effect: "pixelfx_starfall", profile: "arcade-neon", progress: 0.88, size: 62, rotation: 0.56, seed: 1120199 },
{ schemaVersion: 1, id: "comet_shower-contact", label: "Comet Shower / contact", effect: "pixelfx_comet_shower", profile: "arcade-neon", progress: 0.04, size: 66, rotation: -0.24, seed: 1130207 },
{ schemaVersion: 1, id: "comet_shower-expansion", label: "Comet Shower / expansion", effect: "pixelfx_comet_shower", profile: "arcade-neon", progress: 0.28, size: 66, rotation: -0.24, seed: 1130207 },
{ schemaVersion: 1, id: "comet_shower-peak", label: "Comet Shower / peak", effect: "pixelfx_comet_shower", profile: "arcade-neon", progress: 0.58, size: 66, rotation: -0.24, seed: 1130207 },
{ schemaVersion: 1, id: "comet_shower-dissipation", label: "Comet Shower / dissipation", effect: "pixelfx_comet_shower", profile: "arcade-neon", progress: 0.88, size: 66, rotation: -0.24, seed: 1130207 },
{ schemaVersion: 1, id: "dimensional_gate-contact", label: "Dimensional Gate / contact", effect: "pixelfx_dimensional_gate", profile: "sumi-e", progress: 0.04, size: 68, rotation: 0.2, seed: 1140211 },
{ schemaVersion: 1, id: "dimensional_gate-expansion", label: "Dimensional Gate / expansion", effect: "pixelfx_dimensional_gate", profile: "sumi-e", progress: 0.28, size: 68, rotation: 0.2, seed: 1140211 },
{ schemaVersion: 1, id: "dimensional_gate-peak", label: "Dimensional Gate / peak", effect: "pixelfx_dimensional_gate", profile: "sumi-e", progress: 0.58, size: 68, rotation: 0.2, seed: 1140211 },
{ schemaVersion: 1, id: "dimensional_gate-dissipation", label: "Dimensional Gate / dissipation", effect: "pixelfx_dimensional_gate", profile: "sumi-e", progress: 0.88, size: 68, rotation: 0.2, seed: 1140211 },
{ schemaVersion: 1, id: "afterimage_dash-contact", label: "Afterimage Dash / contact", effect: "pixelfx_afterimage_dash", profile: "arcade-neon", progress: 0.04, size: 60, rotation: -0.42, seed: 1150217 },
{ schemaVersion: 1, id: "afterimage_dash-expansion", label: "Afterimage Dash / expansion", effect: "pixelfx_afterimage_dash", profile: "arcade-neon", progress: 0.28, size: 60, rotation: -0.42, seed: 1150217 },
{ schemaVersion: 1, id: "afterimage_dash-peak", label: "Afterimage Dash / peak", effect: "pixelfx_afterimage_dash", profile: "arcade-neon", progress: 0.58, size: 60, rotation: -0.42, seed: 1150217 },
{ schemaVersion: 1, id: "afterimage_dash-dissipation", label: "Afterimage Dash / dissipation", effect: "pixelfx_afterimage_dash", profile: "arcade-neon", progress: 0.88, size: 60, rotation: -0.42, seed: 1150217 },
{ schemaVersion: 1, id: "beam_lattice-contact", label: "Beam Lattice / contact", effect: "pixelfx_beam_lattice", profile: "arcade-neon", progress: 0.04, size: 64, rotation: 0.08, seed: 1160223 },
{ schemaVersion: 1, id: "beam_lattice-expansion", label: "Beam Lattice / expansion", effect: "pixelfx_beam_lattice", profile: "arcade-neon", progress: 0.28, size: 64, rotation: 0.08, seed: 1160223 },
{ schemaVersion: 1, id: "beam_lattice-peak", label: "Beam Lattice / peak", effect: "pixelfx_beam_lattice", profile: "arcade-neon", progress: 0.58, size: 64, rotation: 0.08, seed: 1160223 },
{ schemaVersion: 1, id: "beam_lattice-dissipation", label: "Beam Lattice / dissipation", effect: "pixelfx_beam_lattice", profile: "arcade-neon", progress: 0.88, size: 64, rotation: 0.08, seed: 1160223 },
{ schemaVersion: 1, id: "chain_reaction-contact", label: "Chain Reaction / contact", effect: "pixelfx_chain_reaction", profile: "sumi-e", progress: 0.04, size: 62, rotation: -0.28, seed: 1170231 },
{ schemaVersion: 1, id: "chain_reaction-expansion", label: "Chain Reaction / expansion", effect: "pixelfx_chain_reaction", profile: "sumi-e", progress: 0.28, size: 62, rotation: -0.28, seed: 1170231 },
{ schemaVersion: 1, id: "chain_reaction-peak", label: "Chain Reaction / peak", effect: "pixelfx_chain_reaction", profile: "sumi-e", progress: 0.58, size: 62, rotation: -0.28, seed: 1170231 },
{ schemaVersion: 1, id: "chain_reaction-dissipation", label: "Chain Reaction / dissipation", effect: "pixelfx_chain_reaction", profile: "sumi-e", progress: 0.88, size: 62, rotation: -0.28, seed: 1170231 },
{ schemaVersion: 1, id: "shrapnel_fan-contact", label: "Shrapnel Fan / contact", effect: "pixelfx_shrapnel_fan", profile: "arcade-neon", progress: 0.04, size: 66, rotation: 0.48, seed: 1180237 },
{ schemaVersion: 1, id: "shrapnel_fan-expansion", label: "Shrapnel Fan / expansion", effect: "pixelfx_shrapnel_fan", profile: "arcade-neon", progress: 0.28, size: 66, rotation: 0.48, seed: 1180237 },
{ schemaVersion: 1, id: "shrapnel_fan-peak", label: "Shrapnel Fan / peak", effect: "pixelfx_shrapnel_fan", profile: "arcade-neon", progress: 0.58, size: 66, rotation: 0.48, seed: 1180237 },
{ schemaVersion: 1, id: "shrapnel_fan-dissipation", label: "Shrapnel Fan / dissipation", effect: "pixelfx_shrapnel_fan", profile: "arcade-neon", progress: 0.88, size: 66, rotation: 0.48, seed: 1180237 },
{ schemaVersion: 1, id: "magma_fissure-contact", label: "Magma Fissure / contact", effect: "pixelfx_magma_fissure", profile: "sumi-e", progress: 0.04, size: 64, rotation: 0.02, seed: 1190241 },
{ schemaVersion: 1, id: "magma_fissure-expansion", label: "Magma Fissure / expansion", effect: "pixelfx_magma_fissure", profile: "sumi-e", progress: 0.28, size: 64, rotation: 0.02, seed: 1190241 },
{ schemaVersion: 1, id: "magma_fissure-peak", label: "Magma Fissure / peak", effect: "pixelfx_magma_fissure", profile: "sumi-e", progress: 0.58, size: 64, rotation: 0.02, seed: 1190241 },
{ schemaVersion: 1, id: "magma_fissure-dissipation", label: "Magma Fissure / dissipation", effect: "pixelfx_magma_fissure", profile: "sumi-e", progress: 0.88, size: 64, rotation: 0.02, seed: 1190241 },
{ schemaVersion: 1, id: "aurora_ribbon-contact", label: "Aurora Ribbon / contact", effect: "pixelfx_aurora_ribbon", profile: "sumi-e", progress: 0.04, size: 68, rotation: -0.14, seed: 1200247 },
{ schemaVersion: 1, id: "aurora_ribbon-expansion", label: "Aurora Ribbon / expansion", effect: "pixelfx_aurora_ribbon", profile: "sumi-e", progress: 0.28, size: 68, rotation: -0.14, seed: 1200247 },
{ schemaVersion: 1, id: "aurora_ribbon-peak", label: "Aurora Ribbon / peak", effect: "pixelfx_aurora_ribbon", profile: "sumi-e", progress: 0.58, size: 68, rotation: -0.14, seed: 1200247 },
{ schemaVersion: 1, id: "aurora_ribbon-dissipation", label: "Aurora Ribbon / dissipation", effect: "pixelfx_aurora_ribbon", profile: "sumi-e", progress: 0.88, size: 68, rotation: -0.14, seed: 1200247 },
];

export {
  VFX_LAB_JUICE_EVENTS,
  VFX_LAB_PRIMITIVE_BUDGET,
  applyVFXLabSimulationConfig,
  createVFXLabSimulation,
  drawVFXLabSimulationEntity,
  getVFXLabCameraShakeOffset,
  measureVFXDrawerPrimitives,
  renderVFXLabPostProcess,
  stepVFXLabSimulation,
  triggerVFXLabCatalogEvent,
  type VFXLabDrawerMetrics,
  type VFXLabJuiceCatalogEntry,
  type VFXLabMode,
  type VFXLabSimulationConfig,
  type VFXLabSimulationState,
  type VFXLabSimulationStepStats
} from "./VFXVisualLabSimulation";

const VFX_LAB_EFFECTS_BY_ID: ReadonlyMap<string, VFXLabEffect> = new Map(
  VFX_LAB_EFFECTS.map((effect) => [effect.id, effect])
);

export function findVFXLabEffectById(id: string): VFXLabEffect | undefined {
  return VFX_LAB_EFFECTS_BY_ID.get(id);
}

const SEMANTIC_ROLE_BY_FAMILY: Record<VFXFamily, VFXLabSemanticRole> = {
  combat: "warning",
  traversal: "energy",
  interaction: "reward",
  temporal: "accent"
};

export function getVFXLabEffect(id: VFXLabEffectId): VFXLabEffect {
  const effect = VFX_LAB_EFFECTS.find((candidate) => candidate.id === id);
  if (!effect) throw new Error(`Unknown VFX Lab effect: ${id}`);
  return effect;
}

export function createVFXLabDescriptor(
  effect: VFXLabEffect,
  profile: VFXVisualProfileId,
  rotation: number
): VFXEffectDescriptor {
  const base = { id: `visual-lab:${effect.id}`, primitive: effect.id, profile };
  switch (effect.family) {
    case "combat":
      return { ...base, family: "combat", context: { direction: rotation, impactX: 0, impactY: 0, material: "energy" } };
    case "traversal": {
      const phase: TraversalVFXContext["phase"] =
        effect.id === "pixelfx_teleport" ? "teleport" :
        effect.id === "pixelfx_surface_skid" ? "slide" :
        effect.id === "pixelfx_mechanical_motion" ? "mechanical" : "dash";
      const surface: TraversalVFXContext["surface"] =
        effect.id === "pixelfx_surface_skid" || effect.id === "pixelfx_mechanical_motion" ? "ground" : "air";
      return { ...base, family: "traversal", context: { velocityX: Math.cos(rotation), velocityY: Math.sin(rotation), surface, phase } };
    }
    case "interaction":
      return { ...base, family: "interaction", context: { medium: "pickup" } };
    case "temporal":
      return { ...base, family: "temporal", context: { phase: "hold", focalX: 0, focalY: 0 } };
    default: {
      const exhaustive: never = effect.family;
      throw new Error(`Unsupported VFX family: ${String(exhaustive)}`);
    }
  }
}

export function resolveVFXLabSemanticRole(family: VFXFamily): VFXLabSemanticRole {
  return SEMANTIC_ROLE_BY_FAMILY[family];
}

export function resolveVFXLabColor(
  effect: VFXLabEffect,
  profile: VFXVisualProfileId
): string {
  return resolveVFXSemanticColor(VFX_VISUAL_PROFILES[profile], effect.family);
}

export interface VFXLabPreviewPalette {
  readonly background: string;
  readonly grid: string;
  readonly gridAlpha: number;
}

/** Shared stage palette keeps the Canvas and Skia comparison surfaces identical. */
export function getVFXLabPreviewPalette(profile: VFXVisualProfileId): VFXLabPreviewPalette {
  return profile === "sumi-e"
    ? { background: "#E7DFCB", grid: "#77736B", gridAlpha: 0.12 }
    : { background: "#070B13", grid: "#26364D", gridAlpha: 0.18 };
}

export function createVFXLabPreset(label: string, settings: VFXLabSettings, id?: string): VFXLabPreset {
  const normalizedId = id ?? label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!normalizedId) throw new Error("Preset id must not be empty");
  return { schemaVersion: 1, id: normalizedId, label: label.trim() || normalizedId, ...settings };
}

export function serializeVFXLabPreset(preset: VFXLabPreset): string {
  return JSON.stringify(preset, null, 2);
}

/** Strict import: unknown effects, unsupported schema and non-finite/out-of-range values are rejected. */
export function parseVFXLabPreset(serialized: string): VFXLabPreset {
  const value: unknown = JSON.parse(serialized);
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Preset must be a JSON object");
  const candidate = value as Record<string, unknown>;
  const allowedKeys = new Set(["schemaVersion", "id", "label", "effect", "profile", "progress", "size", "rotation", "seed"]);
  if (Object.keys(candidate).some((key) => !allowedKeys.has(key))) throw new Error("Preset contains unknown fields");
  const effectExists = VFX_LAB_EFFECTS.some((effect) => effect.id === candidate.effect);
  if (
    candidate.schemaVersion !== 1 ||
    typeof candidate.id !== "string" || !candidate.id.trim() ||
    typeof candidate.label !== "string" || !candidate.label.trim() ||
    !effectExists ||
    (candidate.profile !== "arcade-neon" && candidate.profile !== "sumi-e") ||
    typeof candidate.progress !== "number" || !Number.isFinite(candidate.progress) || candidate.progress < 0 || candidate.progress > 0.99 ||
    typeof candidate.size !== "number" || !Number.isFinite(candidate.size) || candidate.size < 12 || candidate.size > 100 ||
    typeof candidate.rotation !== "number" || !Number.isFinite(candidate.rotation) ||
    typeof candidate.seed !== "number" || !Number.isInteger(candidate.seed) || candidate.seed < 0 || candidate.seed > 0xffffffff
  ) {
    throw new Error("Preset fields are invalid or unsupported (schemaVersion 1)");
  }
  return candidate as never as VFXLabPreset;
}
