import type { CompactInputFrame, Renderer } from "@arcadekernel/core";
import { ASTEROIDS_SECTOR_SPECS } from "@arcadekernel/games";
import { en } from "../../../../locales/en";
import { es } from "../../../../locales/es";
import {
  AsteroidsCampaignGame,
  ASTEROIDS_CAMPAIGN_SCENARIOS,
  ASTEROIDS_INPUT_BITS,
  registerAsteroidsCampaignVisuals,
  type AsteroidsComponentRegistry,
} from "../index";

const EXPECTED_SHAPE_IDS = [
  "asteroids_field",
  "asteroids_portal",
  "asteroids_structure",
  "asteroids_interactable",
  "asteroids_enemy",
  "asteroids_ship",
  "asteroids_rock",
  "asteroids_bullet",
  "asteroids_enemy_bullet",
  "asteroids_saucer",
  "asteroids_shard",
  "asteroids_vfx",
] as const;

type CampaignRenderer = Renderer<AsteroidsComponentRegistry, CanvasRenderingContext2D>;

function createMockRenderer(type: "canvas" | "skia") {
  const registerBackgroundEffect = jest.fn();
  const registerForegroundEffect = jest.fn();
  const registerShape = jest.fn();
  const renderer: Pick<
    CampaignRenderer,
    "type" | "registerBackgroundEffect" | "registerForegroundEffect" | "registerShape"
  > = {
    type,
    registerBackgroundEffect,
    registerForegroundEffect,
    registerShape,
  };
  return {
    renderer: renderer as CampaignRenderer,
    registerBackgroundEffect,
    registerForegroundEffect,
    registerShape,
  };
}

class TestableCampaignGame extends AsteroidsCampaignGame {
  public applyFrame(frame: CompactInputFrame): void {
    this.onApplyInputFrame(frame);
  }
}

describe("Asteroids campaign20 visuals, input, and i18n contracts", () => {
  it("registers background, foreground, and all 12 shape drawers with draw functions", () => {
    const mock = createMockRenderer("canvas");

    registerAsteroidsCampaignVisuals(mock.renderer);

    expect(mock.registerBackgroundEffect).toHaveBeenCalledWith(
      "asteroids_bg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );
    expect(mock.registerForegroundEffect).toHaveBeenCalledWith(
      "asteroids_fg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );

    for (const shapeId of EXPECTED_SHAPE_IDS) {
      expect(mock.registerShape).toHaveBeenCalledWith(
        shapeId,
        expect.objectContaining({ draw: expect.any(Function) }),
      );
    }
  });

  it("initializeRenderer registers visuals on both canvas and skia backends (Track A + Track B)", () => {
    const game = new AsteroidsCampaignGame({ headless: true, manualLoop: true });
    const canvasMock = createMockRenderer("canvas");
    const skiaMock = createMockRenderer("skia");

    game.initializeRenderer(canvasMock.renderer);
    expect(canvasMock.registerBackgroundEffect).toHaveBeenCalledWith(
      "asteroids_bg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );
    expect(canvasMock.registerForegroundEffect).toHaveBeenCalledWith(
      "asteroids_fg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );
    expect(canvasMock.registerShape).toHaveBeenCalledTimes(EXPECTED_SHAPE_IDS.length);

    game.initializeRenderer(skiaMock.renderer);
    expect(skiaMock.registerBackgroundEffect).toHaveBeenCalledWith(
      "asteroids_bg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );
    expect(skiaMock.registerForegroundEffect).toHaveBeenCalledWith(
      "asteroids_fg",
      expect.objectContaining({ draw: expect.any(Function) }),
    );
    expect(skiaMock.registerShape).toHaveBeenCalledTimes(EXPECTED_SHAPE_IDS.length);
  });

  it("clears held buttons when onApplyInputFrame receives bits === 0", () => {
    const game = new TestableCampaignGame({ headless: true, manualLoop: true });

    game.applyFrame({
      t: 1,
      b: ASTEROIDS_INPUT_BITS.FIRE | ASTEROIDS_INPUT_BITS.THRUST | ASTEROIDS_INPUT_BITS.SHIELD,
    });
    expect(game.getTouchInput().getButton("fire")).toBe(true);
    expect(game.getTouchInput().getButton("thrust")).toBe(true);
    expect(game.getTouchInput().getButton("shield")).toBe(true);

    game.applyFrame({ t: 2, b: 0 });
    expect(game.getTouchInput().getButton("fire")).toBe(false);
    expect(game.getTouchInput().getButton("thrust")).toBe(false);
    expect(game.getTouchInput().getButton("shield")).toBe(false);
  });

  it("provides ES and EN i18n entries for all 10 sectors and all 20 campaign scenarios", () => {
    expect(ASTEROIDS_SECTOR_SPECS).toHaveLength(10);
    for (const sector of ASTEROIDS_SECTOR_SPECS) {
      const key = String(sector.id) as keyof typeof es.asteroids.sectors.items;
      expect(es.asteroids.sectors.items[key]?.name.length).toBeGreaterThan(0);
      expect(en.asteroids.sectors.items[key]?.name.length).toBeGreaterThan(0);
      expect(es.asteroids.sectors.items[key]?.subtitle.length).toBeGreaterThan(0);
      expect(en.asteroids.sectors.items[key]?.subtitle.length).toBeGreaterThan(0);
    }

    expect(es.asteroids.campaign.families_short.physics.length).toBeGreaterThan(0);
    expect(en.asteroids.campaign.families_short.physics.length).toBeGreaterThan(0);

    expect(ASTEROIDS_CAMPAIGN_SCENARIOS).toHaveLength(20);
    for (const scenario of ASTEROIDS_CAMPAIGN_SCENARIOS) {
      const key = String(scenario.level) as keyof typeof es.asteroids.campaign.scenarios;
      const esCopy = es.asteroids.campaign.scenarios[key];
      const enCopy = en.asteroids.campaign.scenarios[key];
      expect(esCopy?.name.length).toBeGreaterThan(0);
      expect(enCopy?.name.length).toBeGreaterThan(0);
      expect(esCopy?.objective.length).toBeGreaterThan(0);
      expect(enCopy?.objective.length).toBeGreaterThan(0);
      expect(esCopy?.tags.length).toBeGreaterThan(0);
      expect(enCopy?.tags.length).toBe(esCopy?.tags.length);
    }
  });
});
