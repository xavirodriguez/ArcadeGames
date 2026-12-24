import { ShogunGame } from "../../shogun/ShogunGame";
import { SHOGUN_INPUT_BITS } from "../../shogun/types/ShogunTypes";
import { StreetsGame } from "../../streets/StreetsGame";
import { STREETS_INPUT_BITS } from "../../streets/types/StreetsTypes";
import { en } from "../../../locales/en";
import { es } from "../../../locales/es";

describe("EP-010 Shogun & Streets registration, i18n, and smoke tests (ST-038 AC-01, AC-04, AC-08)", () => {
  it("exposes localized product titles and HUD strings for shogun and streets in es and en", () => {
    expect(es.menu.shogun).toBe("SENDA DEL SAMURÁI");
    expect(es.menu.streets).toBe("FURIA URBANA");
    expect(en.menu.shogun).toBe("SAMURAI'S PATH");
    expect(en.menu.streets).toBe("URBAN FURY");
    expect(Object.keys(es.shogunHud).sort()).toEqual(Object.keys(en.shogunHud).sort());
    expect(Object.keys(es.streetsHud).sort()).toEqual(Object.keys(en.streetsHud).sort());
  });

  it("boots ShogunGame and StreetsGame, steps 180 ticks with synthetic input, and tears down cleanly", async () => {
    const shogun = new ShogunGame({ seed: 1600, headless: true });
    await shogun.init();
    shogun.start();
    for (let t = 0; t < 180; t++) {
      shogun.step({ t, b: SHOGUN_INPUT_BITS.ACCELERATE });
    }
    expect(shogun.getGameState().playerZ).toBeGreaterThan(0);
    shogun.stop();

    const streets = new StreetsGame({ seed: 1992, headless: true });
    await streets.init();
    streets.start();
    for (let t = 0; t < 180; t++) {
      streets.step({
        t,
        b: STREETS_INPUT_BITS.RIGHT | (t % 20 === 0 ? STREETS_INPUT_BITS.ATTACK : 0),
      });
    }
    // Note: HitStopSystem may freeze simulation ticks briefly on melee hit
    expect(streets.world.getSingleton("MetaState")?.tick).toBeGreaterThan(150);
    streets.stop();
  });
});
