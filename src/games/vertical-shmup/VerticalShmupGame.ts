/* eslint-disable @typescript-eslint/no-require-imports */
import { BaseGame, ConfigService, NetworkManager, NetworkController, NullBaseGame, WebAudioPlayer, preloadSharedAudioManifest, SHARED_AUDIO_MANIFEST, GameDefinition, BaseGameConfig, World, AssetLoader } from "@arcadekernel/core";
import type { AssetSource } from "@arcadekernel/core";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import { loadAndMutateConfig } from "../shared/configHelper";
import { registerMutatorHook } from "../../utils/MutatorRegistry";
import { ShmupConfigSchema, ShmupConfig } from "./types/ShmupConfigSchema";
import { ShmupComponentRegistry, ShmupEventRegistry, ShmupInputState, ShmupInputUpdate, ShmupKeyboardInputState, ShmupGameStateComponent } from "./types/ShmupTypes";
import { PlayerBulletPool, EnemyBulletPool } from "./EntityPool";
import { grantPlayerPower as grantPowerToPlayer, applyPlayerPowerLoss as applyPowerLossToPlayer } from "./EntityFactory";
import type { PowerLossResult, PowerPickupResult } from "./player/powerMath";
import { ScoringSystem } from "./systems/ScoringSystem";
import { initializeShmupRenderer } from "./rendering/ShmupRenderer";
import { registerSharedVFX } from "../shared/rendering/SharedVFX";
import { Renderer, RenderContext } from "@arcadekernel/core";
import { ShmupGameScene } from "./scenes/ShmupGameScene";
import { SpriteRegistry, preloadAllSpriteSheets } from "../shared/sprites";
import { SHMUP_SPRITE_ASSET_ENTRIES, SHMUP_SPRITE_IDS } from "./rendering/ShmupSpriteAssets";
import configRaw from "./config/vertical-shmup.json";

export class VerticalShmupGame extends BaseGame<ShmupGameStateComponent, ShmupInputState, ShmupComponentRegistry, ShmupEventRegistry> {
  public readonly gameId = "vertical-shmup";
  private config: ShmupConfig;
  private readonly network: NetworkController<ShmupComponentRegistry>;
  private readonly assetLoader: AssetLoader;

  constructor(config: BaseGameConfig<ShmupComponentRegistry, ShmupEventRegistry, ShmupInputState> = {}) {
    const loaded = ConfigService.load<ShmupConfig>("vertical-shmup", ShmupConfigSchema, config.gameOptions?.rawConfig ?? configRaw);
    super({ pauseKey: "Escape", restartKey: "KeyR", isMultiplayer: config.isMultiplayer, headless: config.headless, theme: config.theme ?? createThemeFromGameAccents("vertical-shmup"), gameOptions: config.gameOptions, audio: config.audio ?? new WebAudioPlayer() });
    this.config = loaded;
    this.assetLoader = new AssetLoader({
      async loadImage(source: AssetSource): Promise<unknown> {
        if (source !== "shmup_sumi_e_player") return undefined;
        const { Asset } = require("expo-asset") as typeof import("expo-asset");
        const asset = Asset.fromModule(require("../../../assets/shmup/sumi-e/player_ship.png"));
        await asset.downloadAsync();
        return { uri: asset.localUri ?? asset.uri };
      },
      async loadAudio(source: AssetSource): Promise<unknown> { return source; },
      async loadFont(source: AssetSource): Promise<unknown> { return source; }
    });
    this.network = new NetworkController<ShmupComponentRegistry>(this.world);
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(this.gameId, ShmupConfigSchema, configRaw, this._config.gameOptions);
    this.world.setResource("GameConfig", this.config);
    this.world.setResource("IsHeadless", this.isHeadless);
    NetworkManager.registerGame(this.gameId, this, {});
    new ShmupGameScene(this.config, new PlayerBulletPool(), new EnemyBulletPool(), this.world, this._config.gameOptions).onEnter();
  }

  protected override async onPreloadAssets(): Promise<void> {
    this.world.setResource("AssetLoader", this.assetLoader);
    if (!this.isHeadless) {
      try {
        await this.assetLoader.load([{ id: "shmup_sumi_e_player", type: "image", path: "shmup_sumi_e_player" }]);
        this.world.setResource("ShmupSumiEPlayerSpriteReady", true);
      } catch {
        this.world.setResource("ShmupSumiEPlayerSpriteReady", false);
      }
    }
    await preloadSharedAudioManifest(this.audio);
  }

  public setInputState(input: ShmupInputUpdate): void {
    const player = this.world.query("ShmupPlayer", "Input")[0];
    if (player === undefined) return;

    const hasStructuredInput = "axes" in input || "actions" in input;
    const structuredAxes = "axes" in input ? input.axes : undefined;
    const structuredActions = "actions" in input ? input.actions : undefined;
    // ST-099A: local extension (ShmupTypes.ts is owned elsewhere) so desktop
    // pause can route through the same canonical "pause" action as touch.
    const keyboardInput = input as ShmupKeyboardInputState & { pause?: boolean };

    this.world.mutateComponent(player, "Input", i => {
      if (hasStructuredInput) {
        if (structuredAxes) i.axes = { ...i.axes, ...structuredAxes };
        if (structuredActions !== undefined) i.actions = [...structuredActions];
        return;
      }

      if (typeof keyboardInput.moveX === "number") {
        i.axes.moveX = keyboardInput.moveX;
      } else if (keyboardInput.moveLeft !== undefined || keyboardInput.moveRight !== undefined) {
        i.axes.moveX = (keyboardInput.moveRight ? 1 : 0) - (keyboardInput.moveLeft ? 1 : 0);
      }

      if (typeof keyboardInput.moveY === "number") {
        i.axes.moveY = keyboardInput.moveY;
      } else if (keyboardInput.moveUp !== undefined || keyboardInput.moveDown !== undefined) {
        i.axes.moveY = (keyboardInput.moveDown ? 1 : 0) - (keyboardInput.moveUp ? 1 : 0);
      }

      let acts = Array.isArray(i.actions) ? [...i.actions] : [];
      if (typeof keyboardInput.shoot === "boolean") {
        acts = keyboardInput.shoot
          ? (acts.includes("shoot") ? acts : [...acts, "shoot"])
          : acts.filter((action: string) => action !== "shoot");
      }
      if (typeof keyboardInput.bomb === "boolean") {
        acts = keyboardInput.bomb
          ? (acts.includes("bomb") ? acts : [...acts, "bomb"])
          : acts.filter((action: string) => action !== "bomb");
      }
      if (typeof keyboardInput.pause === "boolean") {
        acts = keyboardInput.pause
          ? (acts.includes("pause") ? acts : [...acts, "pause"])
          : acts.filter((action) => action !== "pause");
      }
      i.actions = acts;
    });

    // Focus flag read-path (ST-092A minimal seam; ST-099A owns arbitration):
    // mirrors the held state onto the snapshot-safe ShmupPower component.
    if (typeof keyboardInput.focus === "boolean" && this.world.getComponent(player, "ShmupPower")) {
      this.world.mutateComponent(player, "ShmupPower", (p) => {
        p.focused = keyboardInput.focus === true;
        p.hitboxVisible = keyboardInput.focus === true;
      });
    }
  }

  /** Grants power pickups to the player; overflow beyond L4 converts to score (ST-092A seam for ST-093A/ST-096A). */
  public grantPlayerPower(amount: number): PowerPickupResult | undefined {
    const player = this.world.query("ShmupPlayer", "ShmupPower")[0];
    if (player === undefined) return undefined;
    return grantPowerToPlayer(this.world, player, amount);
  }

  /** Applies the miss power-loss level transition (floor L2); full miss pipeline is ST-097A. */
  public applyPlayerPowerLoss(): PowerLossResult | undefined {
    const player = this.world.query("ShmupPlayer", "ShmupPower")[0];
    if (player === undefined) return undefined;
    return applyPowerLossToPlayer(this.world, player);
  }

  /**
   * ST-097A continue seam: resets score (via ScoringSystem.useContinue), sets
   * lives 3, bombs 3, power L2, marks the run as CONTINUE, and restores the
   * player to life. Emits shmup:continue_used for ST-102A/ST-103A. Full
   * continue UI is ST-102A.
   */
  public useContinue(): void {
    const scoringSystem = this.world.schedule
      .getSystems()
      .find((s) => s instanceof ScoringSystem) as ScoringSystem | undefined;
    if (scoringSystem) {
      scoringSystem.useContinue(this.world);
    }

    const state = this.world.getSingleton("ShmupGameState");
    const config = this.world.getResource<ShmupConfig>("GameConfig");
    if (!state) return;

    const startLives = config?.PLAYER_START_LIVES ?? 3;
    const startBombs = config?.BOMB_STOCK_INITIAL ?? 3;
    const powerL2 = config?.POWER_THRESHOLD_L2 ?? 8;

    this.world.mutateSingleton("ShmupGameState", (s) => {
      s.lives = startLives;
      s.bombsRemaining = startBombs;
      s.deathbombPending = false;
      s.deathbombPendingTick = 0;
    });

    const player = this.world.query("ShmupPlayer", "ShmupPower", "Health")[0];
    if (player) {
      this.world.mutateComponent(player, "ShmupPower", (p) => {
        p.powerCount = powerL2;
        p.level = 2 as const;
      });
      this.world.mutateComponent(player, "Health", (h) => {
        h.current = startLives;
        h.invulnerableRemaining = config?.RESPAWN_IFRAME_SECONDS ?? 2;
      });
      this.world.mutateComponent(player, "ShmupPlayer", (p) => {
        p.deathPending = false;
      });
      this.world.removeComponent(player, "Dead");
    }
  }

  public getGameState(): ShmupGameStateComponent {
    return this.world.getSingleton("ShmupGameState") ?? {
      type: "ShmupGameState",
      score: 0,
      wave: 1,
      lives: 3,
      scrollDistance: 0,
      isGameOver: false,
      spawnTimer: 0,
      grazeCount: 0,
      bombsRemaining: 3
    };
  }

  public isGameOver(): boolean { return this.getGameState().isGameOver; }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  public initializeRenderer(renderer: Renderer<ShmupComponentRegistry, RenderContext>): void {
    registerSharedVFX(renderer);
    initializeShmupRenderer(renderer);
    SpriteRegistry.init();
    void preloadAllSpriteSheets(
      SHMUP_SPRITE_IDS,
      renderer.type === "canvas" ? "canvas" : "skia"
    );
  }
}

export class NullVerticalShmupGame extends NullBaseGame<ShmupGameStateComponent, ShmupInputState, ShmupComponentRegistry> {
  public readonly gameId = "vertical-shmup";
  public getGameState(): ShmupGameStateComponent {
    return { type: "ShmupGameState", score: 0, wave: 1, lives: 3, scrollDistance: 0, isGameOver: false, spawnTimer: 0, bombsRemaining: 3 };
  }
}

export const VerticalShmupDefinition: GameDefinition = {
  name: "vertical-shmup",
  createSimulation: (seed: number) => new VerticalShmupGame({ gameOptions: { seed } }),
  inputSchema: { actions: ["shoot", "pause", "bomb"], axes: ["moveX", "moveY"] },
  assets: { sprites: SHMUP_SPRITE_ASSET_ENTRIES, sounds: SHARED_AUDIO_MANIFEST }
};

registerMutatorHook("shmup_speed", (world: World<ShmupComponentRegistry>) => {
  const state = world.getSingleton("ShmupGameState");
  if (state) state.wave += 1;
});
