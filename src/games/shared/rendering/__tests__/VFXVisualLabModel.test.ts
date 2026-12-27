import { World, type CoreComponentRegistry, type Renderer, type RenderContext } from "@arcadekernel/core";
import { colors } from "../../../../theme/colors";
import { registerPixelFxProceduralVFX } from "../PixelFxProceduralVFX";
import {
  applyVFXLabSimulationConfig,
  createVFXLabDescriptor,
  createVFXLabPreset,
  createVFXLabSimulation,
  getVFXLabEffect,
  getVFXLabPreviewPalette,
  measureVFXDrawerPrimitives,
  parseVFXLabPreset,
  renderVFXLabPostProcess,
  resolveVFXLabColor,
  resolveVFXLabSemanticRole,
  serializeVFXLabPreset,
  stepVFXLabSimulation,
  triggerVFXLabCatalogEvent,
  VFX_LAB_EFFECTS,
  VFX_LAB_JUICE_EVENTS,
  VFX_LAB_PRIMITIVE_BUDGET,
  VFX_LAB_PRESETS,
  VFX_COMBAT_QUALITY_EFFECT_IDS,
  VFX_COMBAT_QUALITY_PHASES
} from "../VFXVisualLabModel";
import type { IDrawAdapter } from "../DrawAdapter";

describe("VFX Visual Lab model", () => {
  it("exposes every production PixelFX drawer exactly once", () => {
    const ids = VFX_LAB_EFFECTS.map((effect) => effect.id);
    expect(ids).toHaveLength(79);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VFX_LAB_EFFECTS.every((effect) => typeof effect.draw === "function")).toBe(true);
    expect(ids).toEqual(expect.arrayContaining([
      "pixelfx_heal", "pixelfx_poison", "pixelfx_burn", "pixelfx_frost", "pixelfx_electric",
      "pixelfx_bleed", "pixelfx_buff", "pixelfx_debuff", "pixelfx_spawn", "pixelfx_death",
      "pixelfx_nova", "pixelfx_vortex", "pixelfx_meteor", "pixelfx_rift", "pixelfx_arc_chain",
      "pixelfx_gravity_well", "pixelfx_blade_dance", "pixelfx_seismic_wave", "pixelfx_soul_reap", "pixelfx_time_warp", "pixelfx_prism_burst", "pixelfx_sonic_boom", "pixelfx_magnetic_surge", "pixelfx_plasma_orbit", "pixelfx_solar_flare", "pixelfx_crystal_bloom", "pixelfx_pulse_lance", "pixelfx_echo_shatter", "pixelfx_tidal_wave", "pixelfx_phase_collapse", "pixelfx_ember_cascade", "pixelfx_frost_lattice", "pixelfx_thorn_eruption", "pixelfx_thunderclap", "pixelfx_rune_ward", "pixelfx_verdant_growth", "pixelfx_venom_miasma", "pixelfx_sand_devour", "pixelfx_hydro_surge", "pixelfx_wind_shear", "pixelfx_eclipse_veil", "pixelfx_starfall", "pixelfx_comet_shower", "pixelfx_dimensional_gate", "pixelfx_afterimage_dash", "pixelfx_beam_lattice", "pixelfx_chain_reaction", "pixelfx_shrapnel_fan", "pixelfx_magma_fissure", "pixelfx_aurora_ribbon"
    ]));
  });

  it("stays aligned with the production Canvas and Skia registration names", () => {
    for (const type of ["canvas", "skia"] as const) {
      const registerShape = jest.fn();
      const renderer: Renderer<CoreComponentRegistry, RenderContext> = {
        type,
        render: jest.fn(),
        registerShape,
        registerBackgroundEffect: jest.fn()
      };
      registerPixelFxProceduralVFX(renderer);
      expect(registerShape.mock.calls.map(([name]) => name)).toEqual(
        VFX_LAB_EFFECTS.map((effect) => effect.id)
      );
    }
  });

  it("provides four deterministic temporal review presets for every new effect", () => {
    const newEffects = [
      "pixelfx_heal", "pixelfx_poison", "pixelfx_burn", "pixelfx_frost", "pixelfx_electric",
      "pixelfx_bleed", "pixelfx_buff", "pixelfx_debuff", "pixelfx_spawn", "pixelfx_death",
      "pixelfx_nova", "pixelfx_vortex", "pixelfx_meteor", "pixelfx_rift", "pixelfx_arc_chain",
      "pixelfx_gravity_well", "pixelfx_blade_dance", "pixelfx_seismic_wave", "pixelfx_soul_reap", "pixelfx_time_warp", "pixelfx_prism_burst", "pixelfx_sonic_boom", "pixelfx_magnetic_surge", "pixelfx_plasma_orbit", "pixelfx_solar_flare", "pixelfx_crystal_bloom", "pixelfx_pulse_lance", "pixelfx_echo_shatter", "pixelfx_tidal_wave", "pixelfx_phase_collapse", "pixelfx_ember_cascade", "pixelfx_frost_lattice", "pixelfx_thorn_eruption", "pixelfx_thunderclap", "pixelfx_rune_ward", "pixelfx_verdant_growth", "pixelfx_venom_miasma", "pixelfx_sand_devour", "pixelfx_hydro_surge", "pixelfx_wind_shear", "pixelfx_eclipse_veil", "pixelfx_starfall", "pixelfx_comet_shower", "pixelfx_dimensional_gate", "pixelfx_afterimage_dash", "pixelfx_beam_lattice", "pixelfx_chain_reaction", "pixelfx_shrapnel_fan", "pixelfx_magma_fissure", "pixelfx_aurora_ribbon"
    ];
    for (const effect of newEffects) {
      const presets = VFX_LAB_PRESETS.filter((preset) => preset.effect === effect);
      expect(presets.map((preset) => preset.progress)).toEqual([0.04, 0.28, 0.58, 0.88]);
      expect(new Set(presets.map((preset) => preset.seed)).size).toBe(1);
      expect(new Set(presets.map((preset) => preset.profile)).size).toBe(1);
    }
  });

  it("creates family-correct descriptors without inventing a second effect lifecycle", () => {
    for (const effect of VFX_LAB_EFFECTS) {
      const descriptor = createVFXLabDescriptor(effect, "arcade-neon", Math.PI / 4);
      expect(descriptor.primitive).toBe(effect.id);
      expect(descriptor.family).toBe(effect.family);
      expect(descriptor.profile).toBe("arcade-neon");
    }
  });

  it("resolves traversal-specific phases and surfaces for PR5 effects", () => {
    const teleport = VFX_LAB_EFFECTS.find((effect) => effect.id === "pixelfx_teleport");
    const skid = VFX_LAB_EFFECTS.find((effect) => effect.id === "pixelfx_surface_skid");
    const mechanical = VFX_LAB_EFFECTS.find((effect) => effect.id === "pixelfx_mechanical_motion");
    if (!teleport || !skid || !mechanical) throw new Error("Traversal drawer missing from Visual Lab catalog");
    expect(createVFXLabDescriptor(teleport, "arcade-neon", 0).context).toMatchObject({ phase: "teleport", surface: "air" });
    expect(createVFXLabDescriptor(skid, "arcade-neon", 0).context).toMatchObject({ phase: "slide", surface: "ground" });
    expect(createVFXLabDescriptor(mechanical, "arcade-neon", 0).context).toMatchObject({ phase: "mechanical", surface: "ground" });
  });

  it("resolves semantic family roles and profile colors", () => {
    const expectedRoles = { combat: "warning", traversal: "energy", interaction: "reward", temporal: "accent" };
    for (const effect of VFX_LAB_EFFECTS) {
      expect(resolveVFXLabSemanticRole(effect.family)).toBe(expectedRoles[effect.family]);
    }
    const impact = VFX_LAB_EFFECTS.find((effect) => effect.id === "pixelfx_impact");
    if (!impact) throw new Error("Impact drawer missing from Visual Lab catalog");
    expect(resolveVFXLabColor(impact, "arcade-neon")).not.toBe(
      resolveVFXLabColor(impact, "sumi-e")
    );
  });

  it("uses the same stage palette and grid opacity for both renderer previews", () => {
    expect(getVFXLabPreviewPalette("arcade-neon")).toEqual({
      background: "#070B13",
      grid: "#26364D",
      gridAlpha: 0.18
    });
    expect(getVFXLabPreviewPalette("sumi-e")).toEqual({
      background: "#E7DFCB",
      grid: "#77736B",
      gridAlpha: 0.12
    });
  });

  it("round-trips a complete reproducible preset", () => {
    const preset = createVFXLabPreset("Impact test", {
      effect: "pixelfx_impact",
      profile: "sumi-e",
      progress: 0.42,
      size: 64,
      rotation: -0.75,
      seed: 0xdecafbad
    });
    expect(parseVFXLabPreset(serializeVFXLabPreset(preset))).toEqual(preset);
  });

  it("ships at least one reproducible baseline preset for every production drawer", () => {
    const effectsWithPresets = new Set(VFX_LAB_PRESETS.map((preset) => preset.effect));
    for (const effect of VFX_LAB_EFFECTS) {
      expect(effectsWithPresets.has(effect.id)).toBe(true);
    }
  });

  it("provides four reproducible temporal checkpoints for each of the six combat quality effects", () => {
    expect(VFX_COMBAT_QUALITY_PHASES.map((phase) => phase.progress)).toEqual([0.04, 0.28, 0.58, 0.88]);
    for (const effect of VFX_COMBAT_QUALITY_EFFECT_IDS) {
      const samples = VFX_LAB_PRESETS.filter((preset) =>
        ["-contact", "-expansion", "-peak", "-dissipation"].some((suffix) =>
          preset.id.endsWith(suffix)
        ) && preset.effect === effect
      );
      expect(samples.map((preset) => preset.progress)).toEqual([0.04, 0.28, 0.58, 0.88]);
      expect(samples.every((preset) => preset.effect === effect)).toBe(true);
    }
  });

  it("ships stable preset ids and complete versioned settings", () => {
    expect(new Set(VFX_LAB_PRESETS.map((preset) => preset.id)).size).toBe(VFX_LAB_PRESETS.length);
    for (const preset of VFX_LAB_PRESETS) {
      expect(preset.schemaVersion).toBe(1);
      expect(parseVFXLabPreset(serializeVFXLabPreset(preset))).toEqual(preset);
    }
  });

  it("rejects unknown effects, unsupported schemas and invalid ranges", () => {
    const valid = VFX_LAB_PRESETS[0];
    expect(() => parseVFXLabPreset(JSON.stringify({ ...valid, effect: "pixelfx_unknown" }))).toThrow();
    expect(() => parseVFXLabPreset(JSON.stringify({ ...valid, schemaVersion: 2 }))).toThrow();
    expect(() => parseVFXLabPreset(JSON.stringify({ ...valid, progress: 1.5 }))).toThrow();
    expect(() => parseVFXLabPreset(JSON.stringify({ ...valid, size: Number.NaN }))).toThrow();
    expect(() => parseVFXLabPreset(JSON.stringify({ ...valid, injected: true }))).toThrow();
    expect(() => parseVFXLabPreset("[]")).toThrow();
  });

  it("measures drawer primitives within the 60-primitive budget and drives live simulation events", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, { type: "TTL", remaining: 0.25, timeLeft: 0.5 });
    world.addComponent(entity, {
      type: "Render",
      shape: "pixelfx_impact",
      size: 48,
      color: colors.cyan,
      rotation: 0,
      angularVelocity: 0,
      opacity: 1,
      visible: true,
      order: 1,
      hitFlashFrames: 0
    });
    world.addComponent(entity, {
      type: "Transform",
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 0,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
    const impact = getVFXLabEffect("pixelfx_impact");
    const metrics = measureVFXDrawerPrimitives(impact.draw, world, entity);
    expect(metrics.budgetLimit).toBe(VFX_LAB_PRIMITIVE_BUDGET);
    expect(metrics.primitiveCount).toBeGreaterThan(0);
    expect(metrics.primitiveCount).toBeLessThanOrEqual(VFX_LAB_PRIMITIVE_BUDGET);

    expect(VFX_LAB_JUICE_EVENTS.length).toBeGreaterThanOrEqual(25);

    const sim = createVFXLabSimulation({
      profile: "arcade-neon",
      juiceLevel: 1.0,
      lowStimulation: false,
      simulateMotion: true
    });
    triggerVFXLabCatalogEvent(sim, "vertical-shmup", "boss:telegraph", 12, -8);
    const stats = stepVFXLabSimulation(sim, 1 / 60, true);
    expect(stats.activeEntities).toBeGreaterThanOrEqual(2);
    expect(stats.activeTrails).toBe(1);

    // Low Stimulation suppresses telegraphs and clears orbit trails when motion is paused.
    applyVFXLabSimulationConfig(sim, {
      profile: "sumi-e",
      juiceLevel: 0.5,
      lowStimulation: true,
      simulateMotion: false
    });
    expect(sim.world.getComponent(sim.carrierEntity, "Trail")?.count).toBe(0);

    const mockAdapter: IDrawAdapter = {
      save: jest.fn(),
      restore: jest.fn(),
      setBlendMode: jest.fn(),
      fillCircle: jest.fn(),
      strokeCircle: jest.fn(),
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      drawLine: jest.fn(),
      drawArc: jest.fn(),
      drawText: jest.fn(),
      drawGlow: jest.fn()
    };
    renderVFXLabPostProcess(mockAdapter, 480, 240, "arcade-neon");
    expect(mockAdapter.setBlendMode).toHaveBeenCalledWith("lighter");
    expect(mockAdapter.drawGlow).toHaveBeenCalledTimes(1);
    (mockAdapter.setBlendMode as jest.Mock).mockClear();
    renderVFXLabPostProcess(mockAdapter, 480, 240, "sumi-e");
    expect(mockAdapter.setBlendMode).not.toHaveBeenCalledWith("lighter");
  });
});
