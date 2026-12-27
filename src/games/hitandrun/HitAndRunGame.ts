/**
 * Hit&Run — fantasy belt-scroll beat'em-up (melee + ranged) on @arcadekernel/core.
 */
import {
  BaseGame,
  CoreComponentRegistry,
  EventRegistry,
  RenderContext,
  AssetLoader,
  WebAudioPlayer,
  Renderer,
  HealthComponent,
  RunState,
  SegmentTemplate,
  SegmentGenerator,
  LevelPlan,
  SystemPhase,
  preloadSharedAudioWithTimeout,
  generateBackdrop,
  BlueprintDefinition,
  Theme,
  World,
  resolveViewportDimensions
} from "@arcadekernel/core";
import { updateRunProgress } from "@arcadekernel/gameplay-kit";
import { PlatformerArcadeGame, setupArcadeRunState } from "../shared/PlatformerArcadeGame";
import type { IAssetProvider } from "@arcadekernel/core";
import type { Asset } from "expo-asset";
import {
  createSamuraiAssetProvider,
  loadSamuraiSpritesheetAsset,
  SAMURAI_ASSET_KEY,
  SAMURAI_SPRITE_READY_RESOURCE
} from "./rendering/SamuraiVisualAssets";
import {
  SUMI_E_PLAYER_ASSET_KEY,
  SUMI_E_PLAYER_READY_RESOURCE,
  SUMI_E_THEME_RESOURCE,
  loadSumiEPlayerSpritesheetAsset,
  loadSumiESamuraiSpritesheetAsset
} from "./rendering/SumiEVisualAssets";
import { registerHitRunSamuraiAnimationSystems } from "./rendering/SamuraiAnimationSystems";
import type {
  HitAndRunGameState,
  HitAndRunInput
} from "./types/HitAndRunTypes";
import {
  createMainCamera2D,
  registerPresentationSystems,
  syncLevelWorldDimensions,
} from "../shared/componentBuilders";
import {
  drawHitRunMonoTilemap,
  drawHitRunMonoFragment,
  drawHitRunMonoCore,
} from "./rendering/HitRunPlaceholderVisuals";
import { DEFAULT_HIT_AND_RUN_CONFIG } from "./types/HitAndRunConfigSchema";
import hitRunLevelData from "./levels/level-01.json";
import { registerHitRunMelee } from "./melee/registerHitRunMelee";
import { registerHitRunFeedback } from "./systems/registerHitRunFeedback";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";
import { registerHitRunHurt } from "./hurt/registerHitRunHurt";
import { registerHitRunWeapons } from "./weapons/registerHitRunWeapons";
import { registerHitRunWaves } from "./waves/registerHitRunWaves";
import { registerHitRunDeathFlow } from "./systems/HitRunDeathFlowSystem";
import { registerHitRunScoreSystem, HIT_RUN_SCORE_RESOURCE, type HitRunScoreState } from "./systems/HitRunScoreSystem";
import { registerBeltSystems } from "./belt/registerBeltSystems";
import {
  resolveBeltMovementConfigForLevel,
  type BeltLevelDepthDefinition
} from "./belt/BeltWalkableDepth";
import {
  registerBeltPlayerBlueprint,
  DEFAULT_BELT_PLAYER_SPAWN
} from "./belt/registerBeltPlayerBlueprint";
import { mutateBeltInputState } from "./belt/mutateBeltInputState";
import { registerHitRunAI } from "./ai/registerHitRunAI";
import {
  DEFAULT_COMBO_MELEE_CONFIG,
  COMBO_MELEE_CONFIG_RESOURCE
} from "./melee/ComboMeleeTypes";
import {
  WAVE_DIRECTOR_RESOURCE,
  WAVE_SCRIPT_RESOURCE,
  type WaveDirectorState,
  type WaveScript
} from "./waves/HitRunWaveTypes";
import type { HitRunWeaponState } from "./weapons/HitRunWeaponTypes";
import { HIT_RUN_BACKDROP_THEME } from "./rendering/HitAndRunPalette";
import { HIT_RUN_BACKDROP_RESOURCE, drawHitRunProceduralBackdrop } from "./rendering/HitRunBackdropCanvas";
import { drawHitRunProceduralBackdropSkia } from "./rendering/HitRunBackdropSkia";
import {
  drawHitRunWalkableFloor,
  drawHitRunWalkableFloorSkia
} from "./rendering/HitRunWalkableFloor";
import {
  drawHitRunSpriteShadows,
  drawHitRunSpriteShadowsSkia
} from "./rendering/HitRunSpriteShadows";
import { HitRunBeltSpriteVisualSystem } from "./rendering/HitRunBeltSpriteVisualSystem";
import {
  drawHitRunPlayer,
  drawHitRunPopcorn,
  drawHitRunWallTrooper,
  drawHitRunHopper,
  drawHitRunCharger,
  drawHitRunElite,
  drawHitRunSamuraiFallback,
  drawHitRunBullet,
  drawHitRunRocket,
  drawHitRunPlayerSkia,
  drawHitRunPopcornSkia,
  drawHitRunWallTrooperSkia,
  drawHitRunHopperSkia,
  drawHitRunChargerSkia,
  drawHitRunEliteSkia,
  drawHitRunSamuraiFallbackSkia,
  drawHitRunBulletSkia,
  drawHitRunRocketSkia
} from "./rendering/HitRunCanvasVisuals";
import { drawHitRunHud, drawHitRunHudSkia } from "./rendering/HitRunHudCanvas";
import {
  drawHitRunDebugOverlay,
  drawHitRunDebugWorldOverlay
} from "./rendering/HitRunDebugOverlay";
import { registerHitRunDebugMetrics } from "./rendering/HitRunDebugMetrics";
import {
  drawLanceroSpriteCanvas,
  drawSkiaLanceroSprite,
  LANCERO_SHAPE
} from "../shared/sprites/LanceroSpriteVisuals";
import { SpriteRegistry, loadSpriteSheetWithAssetLoader, preloadAllSpriteSheets } from "../shared/sprites";
import { getHitRunCharacterSpriteSheet, HIT_RUN_SUMI_E_SAMURAI_SHEET_ID } from "./rendering/HitRunSpriteAtlas";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import { runWithUnlockedRandomAndMutators } from "../shared/configHelper";
import { resolveThemeIdFromConfig } from "./rendering/theme/ThemeRegistry";
import { resolveHitAndRunTheme } from "./mods/registry";
import {
  createHitRunPresentationSession,
  HIT_RUN_PRESENTATION_SESSION_RESOURCE,
  type HitRunPresentationSession
} from "./rendering/theme/HitRunPresentationSession";
import { storePreviousTransforms } from "./rendering/HitRunRenderInterpolation";
import { registerPixelFxProceduralVFX } from "../shared/rendering/PixelFxProceduralVFX";
import {
  registerSumiEAmbientSystem,
  registerSumiEVFX
} from "../shared/rendering/sumi-e";

export interface HitRunLevelData extends BeltLevelDepthDefinition {
  templates: SegmentTemplate[];
  grammar: string[];
}

export interface HitAndRunConfig {
  seed?: number;
  gameOptions?: Record<string, unknown>;
  levelData?: HitRunLevelData;
}

export type HitAndRunBlueprintMap = Record<
  string,
  BlueprintDefinition<CoreComponentRegistry, EventRegistry, unknown>
>;

export function registerHitRunRenderers(
  renderer: Renderer<CoreComponentRegistry, RenderContext>
): void {
  // The walkable floor is world geometry: it must share the exact camera
  // transform applied to entities. Fail loudly instead of silently dropping
  // the floor on a renderer without the world-effect pass.
  if (!renderer.registerWorldEffect) {
    throw new Error(
      "[HitAndRun] Renderer '" + renderer.type + "' does not implement registerWorldEffect; " +
      "the walkable floor requires the world-space pass (CanvasRenderer/SkiaRenderer provide it)."
    );
  }
  if (renderer.type === "skia") {
    renderer.registerBackgroundEffect("hit_run_procedural_backdrop", drawHitRunProceduralBackdropSkia);
    renderer.registerBackgroundEffect("hit_run_hud", drawHitRunHudSkia);
    renderer.registerWorldEffect("hit_run_walkable_floor", drawHitRunWalkableFloorSkia);
    renderer.registerWorldEffect("hit_run_sprite_shadows", drawHitRunSpriteShadowsSkia);
  } else {
    renderer.registerBackgroundEffect(
      "hit_run_procedural_backdrop",
      drawHitRunProceduralBackdrop as import("@arcadekernel/core").EffectDrawer<RenderContext, CoreComponentRegistry>
    );
    renderer.registerBackgroundEffect("hit_run_hud", drawHitRunHud);
    renderer.registerWorldEffect(
      "hit_run_walkable_floor",
      drawHitRunWalkableFloor as import("@arcadekernel/core").EffectDrawer<RenderContext, CoreComponentRegistry>
    );
    renderer.registerWorldEffect(
      "hit_run_sprite_shadows",
      drawHitRunSpriteShadows
    );
  }
  renderer.registerBackgroundEffect("hit_run_debug_overlay", drawHitRunDebugOverlay);
  renderer.registerWorldEffect(
    "hit_run_debug_world",
    drawHitRunDebugWorldOverlay as import("@arcadekernel/core").EffectDrawer<RenderContext, CoreComponentRegistry>
  );

  if (renderer.type === "skia") {
    renderer.registerShape("player", drawHitRunPlayerSkia);
    renderer.registerShape("popcorn", drawHitRunPopcornSkia);
    renderer.registerShape("wall_trooper", drawHitRunWallTrooperSkia);
    renderer.registerShape("hopper", drawHitRunHopperSkia);
    renderer.registerShape("charger", drawHitRunChargerSkia);
    renderer.registerShape("elite", drawHitRunEliteSkia);
    renderer.registerShape("samurai", drawHitRunSamuraiFallbackSkia);
    renderer.registerShape("bullet_hmg", drawHitRunBulletSkia);
    renderer.registerShape("bullet_shotgun", drawHitRunBulletSkia);
    renderer.registerShape("bullet_rocket", drawHitRunRocketSkia);
    renderer.registerShape("enemy_bullet", drawHitRunBulletSkia);
    renderer.registerShape("arrow", drawHitRunBulletSkia);
    renderer.registerShape("bolt", drawHitRunBulletSkia);
    renderer.registerShape("fireball", drawHitRunBulletSkia);
  } else {
    renderer.registerShape("player", drawHitRunPlayer);
    renderer.registerShape("popcorn", drawHitRunPopcorn);
    renderer.registerShape("wall_trooper", drawHitRunWallTrooper);
    renderer.registerShape("hopper", drawHitRunHopper);
    renderer.registerShape("charger", drawHitRunCharger);
    renderer.registerShape("elite", drawHitRunElite);
    renderer.registerShape("samurai", drawHitRunSamuraiFallback);
    renderer.registerShape("bullet_hmg", drawHitRunBullet);
    renderer.registerShape("bullet_shotgun", drawHitRunBullet);
    renderer.registerShape("bullet_rocket", drawHitRunRocket);
    renderer.registerShape("enemy_bullet", drawHitRunBullet);
    renderer.registerShape("arrow", drawHitRunBullet);
    renderer.registerShape("bolt", drawHitRunBullet);
    renderer.registerShape("fireball", drawHitRunBullet);
  }

  renderer.registerShape("tilemap", drawHitRunMonoTilemap);
  renderer.registerShape("fragment", drawHitRunMonoFragment);
  renderer.registerShape("core", drawHitRunMonoCore);

  SpriteRegistry.init();
  void preloadAllSpriteSheets(["lancero"], renderer.type === "canvas" ? "canvas" : "skia");
  renderer.registerShape(
    LANCERO_SHAPE,
    renderer.type === "skia" ? (drawSkiaLanceroSprite) : drawLanceroSpriteCanvas
  );
}

export class HitAndRunGame extends BaseGame<
  HitAndRunGameState,
  HitAndRunInput,
  CoreComponentRegistry,
  EventRegistry,
  HitAndRunBlueprintMap
> {
  public readonly gameId = "hitandrun";
  private gameOver = false;
  private levelPlan!: LevelPlan;
  private customLevelData?: HitRunLevelData;
  private readonly samuraiAssetLoader: AssetLoader;
  private readonly activeThemeId: string;
  private presentationSession: HitRunPresentationSession | undefined;

  constructor(config: HitAndRunConfig = {}) {
    const seed = (config.gameOptions?.seed as number) || config.seed;
    const configuredThemeId = typeof config.gameOptions?.theme === "string"
      ? config.gameOptions.theme
      : "sumi-e";
    const requestedThemeId = resolveThemeIdFromConfig(configuredThemeId);
    super({
      isMultiplayer: false,
      headless: false,
      theme: createThemeFromGameAccents("hitandrun"),
      gameOptions: { ...config.gameOptions, seed },
      audio: new WebAudioPlayer(),
    });
    this.activeThemeId = resolveHitAndRunTheme(requestedThemeId).id;
    this.samuraiAssetLoader = new AssetLoader();
    this.customLevelData = config.levelData;
  }

  public override update(dt: number): void {
    storePreviousTransforms(this.world);
    this.runDeterministicStep(dt);
  }

  protected override onTeardown(): void {
    const session = this.presentationSession;
    this.presentationSession = undefined;
    if (session) {
      this.world.deleteResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE);
      session.dispose();
    }
  }

  public getPresentationSession(): HitRunPresentationSession | undefined {
    return this.presentationSession;
  }

  protected override async onPreloadAssets(): Promise<void> {
    this.samuraiAssetLoader.setProvider(createSamuraiAssetProvider());

    if (this.activeThemeId === "sumi-e") {
      await Promise.all([
        this.preloadSpriteAsset(
          SUMI_E_PLAYER_ASSET_KEY,
          SUMI_E_PLAYER_ASSET_KEY,
          loadSumiEPlayerSpritesheetAsset,
          SUMI_E_PLAYER_READY_RESOURCE,
          "Sumi-e player"
        ),
        this.preloadSpriteAsset(
          SAMURAI_ASSET_KEY,
          HIT_RUN_SUMI_E_SAMURAI_SHEET_ID,
          loadSumiESamuraiSpritesheetAsset,
          SAMURAI_SPRITE_READY_RESOURCE,
          "Sumi-e samurai"
        )
      ]);
    } else {
      await this.preloadSpriteAsset(
        SAMURAI_ASSET_KEY,
        SAMURAI_ASSET_KEY,
        loadSamuraiSpritesheetAsset,
        SAMURAI_SPRITE_READY_RESOURCE,
        "samurai"
      );
    }

    if (this.audio) {
      await preloadSharedAudioWithTimeout(this.audio);
    }
  }

  private async preloadSpriteAsset(
    assetKey: string,
    sheetId: string,
    loadAsset: () => Promise<Asset>,
    readyResource: string,
    label: string
  ): Promise<void> {
    try {
      const sheet = getHitRunCharacterSpriteSheet(sheetId);
      if (!sheet) {
        throw new Error(`No canonical sprite metadata registered for "${sheetId}".`);
      }

      const asset = await loadAsset();
      await loadSpriteSheetWithAssetLoader(
        this.samuraiAssetLoader,
        sheet,
        assetKey,
        { uri: asset.uri, localUri: asset.localUri }
      );
      this.world.setResource(readyResource, true);
    } catch (error) {
      this.world.setResource(readyResource, false);
      console.warn(
        `[HitAndRunGame] Failed to load ${label}; using procedural fallback.`,
        error
      );
    }
  }

  protected override async onRegisterSystems(): Promise<void> {
    await super.onRegisterSystems();

    this.presentationSession?.dispose();
    this.presentationSession = createHitRunPresentationSession(
      this.activeThemeId,
      this.sessionId,
      this.getSeed() || 41873
    );
    this.world.setResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE, this.presentationSession);

    // Register the loader before entities or renderer drawers need it.
    this.world.setResource("AssetLoader", this.samuraiAssetLoader);
    this.world.setResource(SAMURAI_SPRITE_READY_RESOURCE, false);
    this.world.setResource(SUMI_E_PLAYER_READY_RESOURCE, false);
    this.world.setResource(SUMI_E_THEME_RESOURCE, this.activeThemeId === "sumi-e");

    // Sumi-e ambient particles live with Hit & Run (not Asteroids).
    if (this.activeThemeId === "sumi-e") {
      registerSumiEAmbientSystem(this.world, { region: "village", poolSize: 80 });
    }

    this.setupCommonArcadeResources();
    this.world.deleteResource("IsPaused");

    // Authoritative Juice hit-stop registration at game boot (headless parity).
    registerSharedJuiceSystems(this.world, { kineticFlow: false });

    setupArcadeRunState(this.world, this.audio);

    registerBeltSystems(this.world, {
      movement: resolveBeltMovementConfigForLevel(this.customLevelData ?? hitRunLevelData)
    });
    registerHitRunAI(this.world);
    registerHitRunFeedback(this.world);
    registerHitRunHurt(this.world);
    registerHitRunMelee(this.world);
    registerHitRunWeapons(this.world);
    registerHitRunWaves(this.world, {
      defaultSpawnX: 350,
      defaultSpawnY: 400
    });
    registerHitRunDeathFlow(this.world);
    registerHitRunScoreSystem(this.world);
    registerHitRunDebugMetrics(this.world);

    this.world.setResource(COMBO_MELEE_CONFIG_RESOURCE, {
      ...DEFAULT_COMBO_MELEE_CONFIG
    });

    registerPresentationSystems(this.world);
    registerHitRunSamuraiAnimationSystems(this.world);
    this.world.addSystem(new HitRunBeltSpriteVisualSystem(), {
      phase: SystemPhase.Presentation,
      priority: 35
    });
  }

  public getLevelPlan(): LevelPlan {
    return this.levelPlan;
  }

  protected override async onInitializeEntities(): Promise<void> {
    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      registerBeltPlayerBlueprint(this.blueprints);

      const rawLevelData = this.customLevelData ?? hitRunLevelData;
      const levelSeed = this.getSeed() || 41873;
      this.levelPlan = SegmentGenerator.generatePlan(
        rawLevelData.templates as SegmentTemplate[],
        rawLevelData.grammar,
        levelSeed
      );
      syncLevelWorldDimensions(this.world, this.levelPlan, DEFAULT_HIT_AND_RUN_CONFIG);
      this.world.setResource("LevelPlan", this.levelPlan);
      this.world.setResource("PlayerStartPoint", DEFAULT_BELT_PLAYER_SPAWN);

      const playerEntity = this.world.createEntity();
      const playerBp = this.blueprints.get("player");
      if (playerBp) {
        playerBp.spawn(this.world, playerEntity, {
          x: DEFAULT_BELT_PLAYER_SPAWN.x,
          y: DEFAULT_BELT_PLAYER_SPAWN.y,
          weaponId: "longbow",
          health: 5
        } as import("./belt/registerBeltPlayerBlueprint").BeltPlayerSpawnArgs);
      } else {
        throw new Error("[HitAndRunGame] Blueprint 'player' is not registered.");
      }

      createMainCamera2D(this.world, playerEntity, {
        lookAheadX: 60,
        smoothingX: 5.0,
        smoothingY: 5.0,
        verticalDeadzone: 40
      });

      const { viewportWidth, viewportHeight } = resolveViewportDimensions(
        this.world.getResource<{ viewportWidth?: number; viewportHeight?: number }>("GameConfig"),
        this.world.getResource<{ width?: number; height?: number }>("ScreenConfig")
      );
      this.installProceduralBackdrop(viewportWidth, viewportHeight);

      this.world.flush();
    });
  }

  public override setInputState(input: Partial<HitAndRunInput>): void {
    mutateBeltInputState(this.getWorld(), input);
  }

  public initializeRenderer(
    renderer: Renderer<CoreComponentRegistry, RenderContext>
  ): void {
    if (renderer.type === "canvas" || renderer.type === "skia") {
      registerHitRunRenderers(renderer);
      registerPixelFxProceduralVFX(renderer);
      // Shared Sumi-e juice primitives (ink_splash, brush_stroke, …) for this theme only.
      if (this.activeThemeId === "sumi-e") {
        registerSumiEVFX(renderer);
      }
      if (renderer.type === "skia") {
        console.info(
          "[HitAndRunGame] Skia: using canvas-compatible drawers (Phase 4 parity)."
        );
      }
    }
  }

  private installProceduralBackdrop(viewportWidth: number, viewportHeight: number): void {
    try {
      const backdrop = generateBackdrop({
        viewportWidth,
        viewportHeight,
        theme: HIT_RUN_BACKDROP_THEME,
        seed: this.getSeed() || 41873,
      });
      this.world.setResource(HIT_RUN_BACKDROP_RESOURCE, backdrop);
      this.world.setResource("BackgroundEffect", "hit_run_procedural_backdrop");
    } catch (err) {
      console.warn("[HitAndRunGame] Failed to install procedural backdrop", err);
    }
  }

  public getGameState(): HitAndRunGameState {
    const rs = this.world.getResource<RunState>("RunState");
    const wave = this.world.getResource<WaveDirectorState>(WAVE_DIRECTOR_RESOURCE);
    const script = this.world.getResource<WaveScript>(WAVE_SCRIPT_RESOURCE);
    const scoreState = this.world.getResource<HitRunScoreState>(HIT_RUN_SCORE_RESOURCE);
    const players = this.world.query("BeltInput", "Health");
    const player = players[0];
    const health =
      player !== undefined
        ? (this.world.getComponent(player, "Health") as HealthComponent | undefined)
        : undefined;
    const weapon =
      player !== undefined
        ? (this.world.getComponent(player, "HitRunWeapon") as HitRunWeaponState | undefined)
        : undefined;

    return {
      type: "HitAndRunGameState",
      score: scoreState?.score ?? (rs
        ? rs.collectedTemporalIds.length * 10 +
          rs.collectedPermanentIds.length * 100
        : 0),
      isGameOver: this.gameOver,
      attempts: rs?.attempt ?? 1,
      deaths: rs?.deaths ?? 0,
      fragments: rs?.collectedTemporalIds.length ?? 0,
      cores: rs?.collectedPermanentIds.length ?? 0,
      activeCheckpoint: rs?.activeCheckpoint ?? null,
      elapsedTime: rs?.elapsedTime ?? 0,
      waveId: script?.id ?? wave?.scriptId,
      waveElapsed: wave?.elapsed,
      enemiesSpawned: wave?.totalSpawned,
      weaponId: weapon?.weaponId,
      health: health?.current,
      maxHealth: health?.max
    };
  }

  public isGameOver(): boolean {
    return this.gameOver;
  }
}

export const HitAndRunDefinition = {
  name: "hitandrun",
  createSimulation: (seed: number) => {
    return new HitAndRunGame({ seed });
  },
  inputSchema: {
    actions: [
      "left",
      "right",
      "up",
      "down",
      "jump",
      "attack",
      "fire",
      "special"
    ]
  },
  assets: {
    sprites: [],
    sounds: []
  }
};

export type { HitAndRunGameState, HitAndRunInput };
