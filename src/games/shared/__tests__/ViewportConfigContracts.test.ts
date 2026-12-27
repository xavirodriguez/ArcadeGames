import * as fs from "fs";
import * as path from "path";
import { World, CoreComponentRegistry } from "@arcadekernel/core";
import { AsteroidConfigSchema } from "../../../../packages/games/src/asteroids/types/AsteroidConfigSchema";
import { GeometryWarsConfigSchema } from "../../../../packages/games/src/geometrywars/config/GeometryWarsConfig";
import { SpaceInvadersConfigSchema } from "../../../../packages/games/src/space-invaders/types/SpaceInvadersConfigSchema";
import { ArkanoidConfigSchema, DEFAULT_ARKANOID_CONFIG } from "../../arkanoid/types/ArkanoidConfigSchema";
import { CentipedeConfigSchema, DEFAULT_CENTIPEDE_CONFIG } from "../../centipede/types/CentipedeConfigSchema";
import centipedeConfigRaw from "../../centipede/config/centipede.json";
import { EchoRunnerConfigSchema } from "../../echorunner/types/EchoRunnerConfigSchema";
import { FlappyBirdConfigSchema } from "../../flappybird/types/FlappyBirdConfigSchema";
import { FroggerConfigSchema, DEFAULT_FROGGER_CONFIG } from "../../frogger/types/FroggerConfigSchema";
import { GalaxianConfigSchema } from "../../galaxian/types/GalaxianConfigSchema";
import galaxianConfigRaw from "../../galaxian/config/galaxian.json";
import { HitAndRunConfigSchema } from "../../hitandrun/types/HitAndRunConfigSchema";
import { OutrunConfigSchema, DEFAULT_OUTRUN_CONFIG } from "../../outrun/types/OutrunConfigSchema";
import { PlatformerConfigSchema } from "../../platformer/types/PlatformerConfigSchema";
import { PongConfigSchema } from "../../pong/types/PongConfigSchema";
import { RacingConfigSchema, DEFAULT_RACING_CONFIG } from "../../racing/types/RacingConfigSchema";
import { SHOGUN_VIEW_HEIGHT, SHOGUN_VIEW_WIDTH } from "../../shogun/shogunRules";
import { STREET_VIEW_HEIGHT, STREET_VIEW_WIDTH } from "../../streets/streetsRules";
import { TowerDefenseConfigSchema } from "../../tower-defense/types/TowerDefenseConfigSchema";
import towerDefenseConfigRaw from "../../tower-defense/config/tower-defense.json";
import { ShmupConfigSchema } from "../../vertical-shmup/types/ShmupConfigSchema";
import { syncLevelWorldDimensions } from "../componentBuilders";

type GameViewportEntry =
  | {
      readonly kind: "fixed-schema";
      readonly resolve: () => { viewportWidth: number; viewportHeight: number; aspectRatioPolicy?: string };
      readonly expectedWidth: number;
      readonly expectedHeight: number;
      readonly expectPolicyContain?: boolean;
    }
  | {
      readonly kind: "fixed-level-sync";
      readonly resolveBase: () => { worldWidth: number; worldHeight: number; TILE_SIZE: number };
      readonly expectedWidth: number;
      readonly expectedHeight: number;
    }
  | {
      readonly kind: "fixed-scene";
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly kind: "dynamic-screen-config";
      readonly resolve: () => { viewportWidth?: number; viewportHeight?: number };
    };

const shmupDefaults = ShmupConfigSchema.parse({});

const GAME_VIEWPORT_CONTRACTS: Record<string, GameViewportEntry> = {
  arkanoid: {
    kind: "fixed-schema",
    resolve: () => ArkanoidConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  asteroids: {
    kind: "fixed-schema",
    resolve: () => AsteroidConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
  },
  centipede: {
    kind: "fixed-schema",
    resolve: () => CentipedeConfigSchema.parse(centipedeConfigRaw),
    expectedWidth: 300,
    expectedHeight: 320,
    expectPolicyContain: true,
  },
  echorunner: {
    kind: "fixed-level-sync",
    resolveBase: () => EchoRunnerConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
  },
  flappybird: {
    kind: "fixed-schema",
    resolve: () => FlappyBirdConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
  },
  frogger: {
    kind: "fixed-schema",
    resolve: () => FroggerConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  galaxian: {
    kind: "fixed-schema",
    resolve: () => GalaxianConfigSchema.parse(galaxianConfigRaw),
    expectedWidth: 480,
    expectedHeight: 640,
    expectPolicyContain: true,
  },
  geometrywars: {
    kind: "fixed-schema",
    resolve: () => GeometryWarsConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  hitandrun: {
    kind: "fixed-level-sync",
    resolveBase: () => HitAndRunConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
  },
  outrun: {
    kind: "fixed-schema",
    resolve: () => OutrunConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  platformer: {
    kind: "fixed-level-sync",
    resolveBase: () => PlatformerConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
  },
  pong: {
    kind: "fixed-schema",
    resolve: () => PongConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  racing: {
    kind: "dynamic-screen-config",
    resolve: () => RacingConfigSchema.parse({}),
  },
  shogun: {
    kind: "fixed-scene",
    width: SHOGUN_VIEW_WIDTH,
    height: SHOGUN_VIEW_HEIGHT,
  },
  "space-invaders": {
    kind: "fixed-schema",
    resolve: () => SpaceInvadersConfigSchema.parse({}),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  streets: {
    kind: "fixed-scene",
    width: STREET_VIEW_WIDTH,
    height: STREET_VIEW_HEIGHT,
  },
  "tower-defense": {
    kind: "fixed-schema",
    resolve: () => TowerDefenseConfigSchema.parse(towerDefenseConfigRaw),
    expectedWidth: 800,
    expectedHeight: 600,
    expectPolicyContain: true,
  },
  "vertical-shmup": {
    kind: "fixed-scene",
    width: shmupDefaults.WORLD_WIDTH,
    height: shmupDefaults.WORLD_HEIGHT,
  },
};

function discoverAppRendererGames(): string[] {
  const appDir = path.resolve(__dirname, "../../../app");
  return fs
    .readdirSync(appDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => {
      const screenFile = path.join(appDir, entry.name, "index.tsx");
      if (!fs.existsSync(screenFile)) return false;
      const content = fs.readFileSync(screenFile, "utf-8");
      return /<(CanvasRenderer|GameRenderer)\b/.test(content);
    })
    .map((entry) => entry.name)
    .sort();
}

describe("Viewport config contracts across fixed and camera games", () => {
  it("classifies every renderer-backed game route in src/app/ as fixed or dynamic viewport", () => {
    const discovered = discoverAppRendererGames();
    expect(discovered.length).toBeGreaterThanOrEqual(18);
    expect(Object.keys(GAME_VIEWPORT_CONTRACTS).sort()).toEqual(discovered);

    for (const [gameId, entry] of Object.entries(GAME_VIEWPORT_CONTRACTS)) {
      if (entry.kind === "fixed-schema") {
        const resolved = entry.resolve();
        expect({ gameId, w: resolved.viewportWidth, h: resolved.viewportHeight }).toEqual({
          gameId,
          w: entry.expectedWidth,
          h: entry.expectedHeight,
        });
        if (entry.expectPolicyContain) {
          expect({ gameId, policy: resolved.aspectRatioPolicy }).toEqual({
            gameId,
            policy: "contain",
          });
        }
      } else if (entry.kind === "fixed-level-sync") {
        const base = entry.resolveBase();
        const world = new World<CoreComponentRegistry>();
        world.setResource("GameConfig", base);
        syncLevelWorldDimensions(world, { totalWidth: 100, totalHeight: 20 }, base);
        const updated = world.getResource<{
          viewportWidth: number;
          viewportHeight: number;
          aspectRatioPolicy: string;
        }>("GameConfig");
        expect({ gameId, w: updated?.viewportWidth, h: updated?.viewportHeight, policy: updated?.aspectRatioPolicy }).toEqual({
          gameId,
          w: entry.expectedWidth,
          h: entry.expectedHeight,
          policy: "contain",
        });
      } else if (entry.kind === "fixed-scene") {
        expect(entry.width).toBeGreaterThan(0);
        expect(entry.height).toBeGreaterThan(0);
      } else {
        const resolved = entry.resolve();
        expect(resolved.viewportWidth).toBeUndefined();
        expect(resolved.viewportHeight).toBeUndefined();
      }
    }
  });

  it("preserves the concrete game config type and custom fields during level dimension sync", () => {
    const base = {
      TILE_SIZE: 40,
      worldWidth: 800,
      worldHeight: 600,
      viewportWidth: 640,
      viewportHeight: 360,
      aspectRatioPolicy: "cover" as const,
      campaignMode: "challenge" as const,
    };
    const world = new World<CoreComponentRegistry>();
    world.setResource("GameConfig", base);

    syncLevelWorldDimensions(world, { totalWidth: 100, totalHeight: 20 }, base);

    const updated = world.getResource<typeof base & { worldWidth: number; worldHeight: number }>("GameConfig");
    expect(updated).toMatchObject({
      TILE_SIZE: 40,
      campaignMode: "challenge",
      worldWidth: 4000,
      worldHeight: 800,
      viewportWidth: 640,
      viewportHeight: 360,
      aspectRatioPolicy: "cover",
    });
  });

  it("derives viewportWidth/Height and contain policy for Arkanoid, Frogger, Centipede, Galaxian, and Tower Defense", () => {
    expect(DEFAULT_ARKANOID_CONFIG.viewportWidth).toBe(800);
    expect(DEFAULT_ARKANOID_CONFIG.viewportHeight).toBe(600);
    expect(DEFAULT_ARKANOID_CONFIG.aspectRatioPolicy).toBe("contain");

    expect(DEFAULT_FROGGER_CONFIG.viewportWidth).toBe(800);
    expect(DEFAULT_FROGGER_CONFIG.viewportHeight).toBe(600);
    expect(DEFAULT_FROGGER_CONFIG.aspectRatioPolicy).toBe("contain");

    expect(DEFAULT_CENTIPEDE_CONFIG.viewportWidth).toBe(800);
    expect(DEFAULT_CENTIPEDE_CONFIG.viewportHeight).toBe(600);
    const centipedeParsed = CentipedeConfigSchema.parse(centipedeConfigRaw);
    expect(centipedeParsed.viewportWidth).toBe(300);
    expect(centipedeParsed.viewportHeight).toBe(320);
    expect(centipedeParsed.aspectRatioPolicy).toBe("contain");

    const galaxianParsed = GalaxianConfigSchema.parse(galaxianConfigRaw);
    expect(galaxianParsed.viewportWidth).toBe(480);
    expect(galaxianParsed.viewportHeight).toBe(640);
    expect(galaxianParsed.aspectRatioPolicy).toBe("contain");

    const tdParsed = TowerDefenseConfigSchema.parse(towerDefenseConfigRaw);
    expect(tdParsed.viewportWidth).toBe(800);
    expect(tdParsed.viewportHeight).toBe(600);
    expect(tdParsed.aspectRatioPolicy).toBe("contain");

    expect(ArkanoidConfigSchema.safeParse({ viewportWidth: 0 }).success).toBe(false);
    expect(FroggerConfigSchema.safeParse({ viewportHeight: -10 }).success).toBe(false);
    expect(TowerDefenseConfigSchema.safeParse({ viewportWidth: -1 }).success).toBe(false);
  });

  it("derives OutRun logical viewport from WIDTH/HEIGHT and defaults policy to contain", () => {
    expect(DEFAULT_OUTRUN_CONFIG.viewportWidth).toBe(800);
    expect(DEFAULT_OUTRUN_CONFIG.viewportHeight).toBe(600);
    expect(DEFAULT_OUTRUN_CONFIG.aspectRatioPolicy).toBe("contain");
    const overridden = OutrunConfigSchema.parse({ WIDTH: 960, HEIGHT: 540, aspectRatioPolicy: "cover" });
    expect(overridden.viewportWidth).toBe(960);
    expect(overridden.viewportHeight).toBe(540);
    expect(overridden.aspectRatioPolicy).toBe("cover");
  });

  it("keeps RacingConfigSchema free of static viewportWidth/Height so camera tracks live ScreenConfig", () => {
    expect(DEFAULT_RACING_CONFIG.viewportWidth).toBeUndefined();
    expect(DEFAULT_RACING_CONFIG.viewportHeight).toBeUndefined();
    expect(RacingConfigSchema.safeParse({ viewportWidth: 0 }).success).toBe(false);
  });
});
