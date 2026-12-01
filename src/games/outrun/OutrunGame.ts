import {
  BaseGame,
  ConfigService,
  SystemPhase,
  Renderer,
  World,
  System,
  preloadSharedAudioManifest,
  SHARED_AUDIO_MANIFEST,
  WebAudioPlayer,
  NullAudioPlayer
} from "@tiny-aster/core";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import { loadAndMutateConfig, runWithUnlockedRandomAndMutators } from "../shared/configHelper";

import { OutrunConfigSchema, OutrunConfig } from "./types/OutrunConfigSchema";
import {
  OutrunComponentRegistry,
  OutrunEventRegistry,
  OutrunInput,
  RaceStateComponent,
  RoadSegment,
  RoadData
} from "./types/OutrunTypes";

import { RacerInputSystem } from "./systems/RacerInputSystem";
import { RoadAdvanceSystem } from "./systems/RoadAdvanceSystem";
import { TrafficSystem } from "./systems/TrafficSystem";
import { ColorScriptSystem } from "./systems/ColorScriptSystem";
import { ParallaxSystem } from "./systems/ParallaxSystem";
import { OutrunAudioSystem } from "./systems/OutrunAudioSystem";
import { scenarioHash } from "./rendering/OutrunPalettes";
import { expandStretch, type StretchDescriptor } from "./rendering/RoadStretch";
import { applyVisualMod } from "./mods/applyVisualMod";
import { classicTheme } from "./mods/classic/ClassicTheme";
import type { OutrunThemeModule } from "./mods/types";
import { initializeOutrunRenderer } from "./rendering/OutrunRendererManager";

import outrunConfigRaw from "./config/outrun.json";

/**
 * Pseudo-3D Out Run style racing game.
 * Simulation is fully deterministic and independent of Canvas/Skia.
 */
export class OutrunGame extends BaseGame<
  RaceStateComponent,
  OutrunInput,
  OutrunComponentRegistry,
  OutrunEventRegistry,
  Record<string, never>
> {
  public readonly gameId = "outrun";
  private config: OutrunConfig;
  private baseConfig: OutrunConfig;
  private audioSystem: OutrunAudioSystem | null = null;

  constructor(
    options: {
      seed?: number;
      gameOptions?: Record<string, unknown>;
      audio?: import("@tiny-aster/core").IAudioPlayer;
      headless?: boolean;
    } = {}
  ) {
    super({
      pauseKey: "Escape",
      theme: createThemeFromGameAccents("racing"),
      gameOptions: { ...options.gameOptions, seed: options.gameOptions?.seed ?? options.seed },
      audio: options.audio ?? (options.headless ? new NullAudioPlayer() : new WebAudioPlayer()),
      headless: options.headless
    });
    this.baseConfig = ConfigService.load<OutrunConfig>(
      this.gameId,
      OutrunConfigSchema,
      outrunConfigRaw
    );
    this.config = this.baseConfig;
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(
      this.gameId,
      OutrunConfigSchema,
      outrunConfigRaw,
      this._config.gameOptions
    );
    this.world.setResource("GameConfig", this.config);

    applyVisualMod(this.world, this.config, this._config.gameOptions, this._config.theme);

    let segments: RoadSegment[] = [];
    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      segments = this.generateRoad(this.config, this.world);
    });
    if (!segments || segments.length === 0) {
      throw new Error("[OutrunGame] Failed to generate road segments: segments array is empty.");
    }
    const trackLength = segments.reduce((sum, s) => sum + s.length, 0);
    if (trackLength <= 0) {
      throw new Error(`[OutrunGame] Invalid track length calculated: ${trackLength}. Must be greater than 0.`);
    }
    const checkpoints: number[] = [];
    let distanceFromStart = 0;
    for (const segment of segments) {
      if (segment.sprites?.some(
        (sprite) => sprite.kind === "banner" && sprite.text === "CHECKPOINT"
      )) {
        checkpoints.push(distanceFromStart);
      }
      distanceFromStart += segment.length;
    }
    const roadData: RoadData = { segments, trackLength, checkpoints };
    this.world.setResource("RoadData", roadData);

    this.unifiedInput.bind("accelerate", ["ArrowUp", "KeyW", "Space"]);
    this.unifiedInput.bind("brake", ["ArrowDown", "KeyS"]);
    this.unifiedInput.bind("left", ["ArrowLeft", "KeyA"]);
    this.unifiedInput.bind("right", ["ArrowRight", "KeyD"]);

    if (this.unifiedInput instanceof System) {
      this.world.addSystem(
        this.unifiedInput as System<OutrunComponentRegistry, OutrunEventRegistry>,
        { phase: SystemPhase.Input }
      );
    }

    this.world.addSystem(new RacerInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new RoadAdvanceSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new TrafficSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ColorScriptSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new ParallaxSystem(), { phase: SystemPhase.Presentation });

    this.audioSystem = new OutrunAudioSystem(this.audio);
    this.world.addSystem(this.audioSystem, { phase: SystemPhase.Presentation });

    // Listen for collision events
    this.world.getEventBus().on("outrun:collision", () => {
      if (this.audio) {
        this.audio.playSFX("car_crash");
      }
    });
  }

  protected override async onInitializeEntities(): Promise<void> {
    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      const createDefaultTransform = () => ({
        type: "Transform" as const,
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

      const stateEntity = this.world.createEntity();
      const startsWithCountdown = this._config.gameOptions?.startCountdown === true;
      this.world.addComponent(stateEntity, {
        type: "RaceState",
        playerZ: 0,
        playerX: 0,
        speed: 0,
        lapTime: 0,
        isGameOver: false,
        position: 1,
        currentSegment: 0,
        racePhase: startsWithCountdown ? "countdown" : "racing",
        countdownTime: startsWithCountdown ? this.config.countdownDurationSeconds : 0,
        timeLeft: this.config.raceTimeLimitSeconds,
        checkpointsPassed: 0,
        checkpointsTotal: this.world.getResource<RoadData>("RoadData")?.checkpoints?.length ?? 0
      } satisfies RaceStateComponent);

      const roadEntity = this.world.createEntity();
      this.world.addComponent(roadEntity, { type: "RoadRoot" });
      this.world.addComponent(roadEntity, {
        type: "Render",
        shape: "road",
        order: -10,
        visible: true,
        opacity: 1,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        ignoreCamera: true
      });
      this.world.addComponent(roadEntity, createDefaultTransform());

      const carEntity = this.world.createEntity();
      this.world.addComponent(carEntity, {
        type: "Render",
        shape: "outrun_car",
        order: 10,
        visible: true,
        opacity: 1,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        color: "#e63946",
        ignoreCamera: true
      });
      this.world.addComponent(carEntity, createDefaultTransform());

      const rng = this.world.gameplayRandom;
      const roadData = this.world.getResource<RoadData>("RoadData");
      if (!roadData) {
        throw new Error("[OutrunGame] RoadData resource not found during entity initialization.");
      }
      const numTraffic = 8;
      for (let i = 0; i < numTraffic; i++) {
        const z = (i + 1) * (roadData.trackLength / (numTraffic + 2));
        const lateralX = (rng.next() - 0.5) * 1.4;
        const speed = this.config.maxSpeed * (0.35 + rng.next() * 0.4);
        // One RNG draw still determines the full visual identity (archetype + palette).
        const colorIndex = Math.floor(rng.next() * 64);

        const ent = this.world.createEntity();
        this.world.addComponent(ent, {
          type: "Racer",
          z,
          lateralX,
          speed,
          colorIndex,
          active: true
        });
        this.world.addComponent(ent, {
          type: "Render",
          shape: "outrun_racer",
          order: 5,
          visible: true,
          opacity: 1,
          rotation: 0,
          angularVelocity: 0,
          hitFlashFrames: 0,
          ignoreCamera: true
        });
        this.world.addComponent(ent, createDefaultTransform());
      }
    });
  }

  private generateRoad(
    config: OutrunConfig,
    world: World<OutrunComponentRegistry, OutrunEventRegistry>
  ): RoadSegment[] {
    const segments: RoadSegment[] = [];
    const segLen = config.segmentLength;
    const rng = world.gameplayRandom;
    const visualMod = world.getResource<OutrunThemeModule>("OutrunThemeModule") ?? classicTheme;

    const add = (count: number, curve: number, hill: number) => {
      for (let i = 0; i < count; i++) {
        segments.push({
          index: segments.length,
          length: segLen,
          curve,
          hill
        });
      }
    };

    const addStretch = (desc: StretchDescriptor) => {
      const { curves, hills } = expandStretch(desc);
      for (let i = 0; i < curves.length; i++) {
        segments.push({
          index: segments.length,
          length: segLen,
          curve: curves[i],
          hill: hills[i]
        });
      }
    };

    add(40, 0, 0);
    addStretch({ enter: 8, hold: 14, leave: 8, curve: 2 });
    add(25, 0, 1.5);
    addStretch({ enter: 10, hold: 15, leave: 10, curve: -3, hill: -1 });
    add(20, 0, 0);
    addStretch({ enter: 5, hold: 10, leave: 5, curve: 4 });
    addStretch({ enter: 5, hold: 10, leave: 5, curve: -4 });
    add(30, 0, 3);
    addStretch({ enter: 6, hold: 13, leave: 6, curve: 2, hill: -2 });
    add(50, 0, 0);

    for (let k = 0; k < 4; k++) {
      const curve = (rng.next() - 0.5) * 6;
      const hill = (rng.next() - 0.5) * 4;
      const len = 15 + Math.floor(rng.next() * 25);
      const enter = Math.max(0, Math.floor(len * 0.25));
      const leave = Math.max(0, Math.floor(len * 0.25));
      const hold = Math.max(1, len - enter - leave);
      addStretch({ enter, hold, leave, curve, hill });
      add(10 + Math.floor(rng.next() * 15), 0, 0);
    }

    const total = segments.length;
    const cpInterval = Math.floor(total / 4);

    for (let i = 0; i < total; i++) {
      const seg = segments[i];
      seg.index = i;

      let scenarioId: import("./types/OutrunTypes").RoadSegment["scenarioId"] = "classic_coast";
      const ratio = i / total;
      if (ratio >= 0.83) {
        scenarioId = "mountain";
      } else if (ratio >= 0.66) {
        scenarioId = "classic_mountain";
      } else if (ratio >= 0.50) {
        scenarioId = "desert";
      } else if (ratio >= 0.33) {
        scenarioId = "classic_desert";
      } else if (ratio >= 0.16) {
        scenarioId = "coast";
      } else {
        scenarioId = "classic_coast";
      }
      seg.scenarioId = scenarioId;

      const sprites: import("./types/OutrunTypes").RoadSegmentSprite[] = [];

      if (i === 0) {
        sprites.push({ offset: 0, side: 1, kind: "arch", text: "OUT RUN 2049" });
      }

      if (i > 0 && cpInterval > 0 && i % cpInterval === 0 && i < total - 10) {
        sprites.push({ offset: 0, side: 1, kind: "banner", text: "CHECKPOINT" });
      }

      if (Math.abs(seg.curve) >= 2.0 && i % 2 === 0) {
        const outerSide: -1 | 1 = seg.curve > 0 ? -1 : 1;
        sprites.push({ offset: 1.35, side: outerSide, kind: "chevron" });
      }

      if (i === 18 || i === Math.floor(total * 0.48) || i === Math.floor(total * 0.82)) {
        const words = ["DRIFT", "NORTH", "2049", "SPEED"];
        const text = words[i % words.length];
        sprites.push({ offset: 2.2, side: 1, kind: "billboard", text });
      }

      if (i % 4 === 0 && i !== 0) {
        const side: -1 | 1 = scenarioHash(scenarioId, i * 7) > 0.5 ? 1 : -1;
        const offset = 1.4 + scenarioHash(scenarioId, i * 11) * 1.5;
        const val = scenarioHash(scenarioId, i * 13);

        const kind = visualMod.resolveScenarioDecorKind(scenarioId, val);

        sprites.push({ offset, side, kind });
      }

      if (sprites.length > 0) {
        seg.sprites = sprites;
      }
    }

    return segments;
  }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  protected override onPause(): void {
    super.onPause();
    if (this.audioSystem) {
      this.audioSystem.onPause();
    }
  }

  protected override onResume(): void {
    super.onResume();
    if (this.audioSystem) {
      const state = this.world.getSingleton("RaceState");
      if (state) {
        this.audioSystem.onResume(state);
      }
    }
  }

  protected override async onBeforeRestart(): Promise<void> {
    if (this.audioSystem) {
      this.audioSystem.onRestart();
    }
  }

  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  public initializeRenderer(renderer: Renderer<OutrunComponentRegistry, any>): void {
    const themeModule = this.world.getResource<OutrunThemeModule>("OutrunThemeModule");
    initializeOutrunRenderer(renderer, themeModule);
  }

  public getGameState(): RaceStateComponent {
    const state = this.world.getSingleton("RaceState");
    return state
      ? { ...state }
      : {
          type: "RaceState",
          playerZ: 0,
          playerX: 0,
          speed: 0,
          lapTime: 0,
          isGameOver: false,
          position: 1,
          currentSegment: 0,
          racePhase: "racing",
          countdownTime: 0,
          timeLeft: this.config.raceTimeLimitSeconds,
          checkpointsPassed: 0,
          checkpointsTotal: 0
        };
  }

  public override isGameOver(): boolean {
    const state = this.world.getSingleton("RaceState");
    return state?.isGameOver ?? false;
  }

  protected override async onPreloadAssets(): Promise<void> {
    await preloadSharedAudioManifest(this.audio);
  }
}

export const OutrunDefinition = {
  name: "outrun",
  createSimulation: (seed: number) => {
    return new OutrunGame({ seed, headless: true });
  },
  inputSchema: {
    actions: ["accelerate", "brake", "left", "right"],
    axes: ["steer", "throttle"]
  },
  assets: {
    sprites: [],
    sounds: SHARED_AUDIO_MANIFEST
  }
};
