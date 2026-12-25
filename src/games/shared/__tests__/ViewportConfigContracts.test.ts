import { World, CoreComponentRegistry } from "@tiny-aster/core";
import { ArkanoidConfigSchema, DEFAULT_ARKANOID_CONFIG } from "../../arkanoid/types/ArkanoidConfigSchema";
import { FroggerConfigSchema, DEFAULT_FROGGER_CONFIG } from "../../frogger/types/FroggerConfigSchema";
import { CentipedeConfigSchema, DEFAULT_CENTIPEDE_CONFIG } from "../../centipede/types/CentipedeConfigSchema";
import { GalaxianConfigSchema } from "../../galaxian/types/GalaxianConfigSchema";
import galaxianConfigRaw from "../../galaxian/config/galaxian.json";
import centipedeConfigRaw from "../../centipede/config/centipede.json";
import { OutrunConfigSchema, DEFAULT_OUTRUN_CONFIG } from "../../outrun/types/OutrunConfigSchema";
import { RacingConfigSchema, DEFAULT_RACING_CONFIG } from "../../racing/types/RacingConfigSchema";
import { syncLevelWorldDimensions } from "../componentBuilders";

describe("Viewport config contracts across fixed and camera games", () => {
  it("derives viewportWidth/Height and contain policy for Arkanoid, Frogger, Centipede, and Galaxian", () => {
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

    expect(ArkanoidConfigSchema.safeParse({ viewportWidth: 0 }).success).toBe(false);
    expect(FroggerConfigSchema.safeParse({ viewportHeight: -10 }).success).toBe(false);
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

  it("preserves logical 800x600 viewport and contain policy when syncLevelWorldDimensions expands worldWidth/Height", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource("GameConfig", { TILE_SIZE: 40, worldWidth: 800, worldHeight: 600 });

    syncLevelWorldDimensions(world, { totalWidth: 100, totalHeight: 20 }, { TILE_SIZE: 40 });

    const updated = world.getResource<{
      viewportWidth: number;
      viewportHeight: number;
      aspectRatioPolicy: string;
      worldWidth: number;
      worldHeight: number;
    }>("GameConfig");
    expect(updated?.viewportWidth).toBe(800);
    expect(updated?.viewportHeight).toBe(600);
    expect(updated?.aspectRatioPolicy).toBe("contain");
    expect(updated?.worldWidth).toBe(4000);
    expect(updated?.worldHeight).toBe(800);
  });
});
