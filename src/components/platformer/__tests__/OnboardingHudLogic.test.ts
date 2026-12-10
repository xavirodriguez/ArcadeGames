import {
  HIGH_CONTRAST_ONBOARDING_HUD_TOKENS,
  resolveOnboardingHudTokens,
  resolveOnboardingBackAction,
  formatOnboardingControlsItems,
  isTouchControlAllowed,
  formatOnboardingProgressLabel
} from "../OnboardingHudLogic";
import { classicTheme, sumiETheme } from "../../../games/platformer/mods/registry";

const LABELS = {
  move: "Mover",
  jump: "Saltar",
  dash: "Impulso",
  slide: "Deslizar"
};

describe("OnboardingHudLogic", () => {
  describe("resolveOnboardingHudTokens", () => {
    it("returns active theme HUD tokens without hardcoding a single aesthetic", () => {
      expect(resolveOnboardingHudTokens(classicTheme, false)).toBe(classicTheme.hud);
      expect(resolveOnboardingHudTokens(sumiETheme, false)).toBe(sumiETheme.hud);
    });

    it("returns high-contrast tokens when highContrast is enabled", () => {
      expect(resolveOnboardingHudTokens(classicTheme, true)).toBe(
        HIGH_CONTRAST_ONBOARDING_HUD_TOKENS
      );
      expect(resolveOnboardingHudTokens(sumiETheme, true)).toBe(
        HIGH_CONTRAST_ONBOARDING_HUD_TOKENS
      );
    });
  });

  describe("resolveOnboardingBackAction (Zona 4 modal priority)", () => {
    it("cancels skip modal instead of opening pause when skip modal is open", () => {
      expect(resolveOnboardingBackAction("skip")).toBe("close_skip");
    });

    it("closes pause modal when pause modal is open", () => {
      expect(resolveOnboardingBackAction("pause")).toBe("close_pause");
    });

    it("opens pause modal during active gameplay", () => {
      expect(resolveOnboardingBackAction("none")).toBe("open_pause");
    });
  });

  describe("formatOnboardingControlsItems", () => {
    it("shows only inputs unlocked by the current segment for keyboard", () => {
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump"],
        "keyboard",
        LABELS
      );
      expect(items.map((i) => i.id)).toEqual(["move", "jump"]);
      expect(items[0].glyph).toBe("← →");
      expect(items[1].glyph).toBe("↑ / Space");
      expect(items.every((i) => !i.isPulsing)).toBe(true);
    });

    it("adapts glyphs for gamepad and pulses target action on key_pulse hint", () => {
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash"],
        "gamepad",
        LABELS,
        { type: "key_pulse", segmentId: "the_dash" }
      );
      expect(items.map((i) => i.id)).toEqual(["move", "jump", "dash"]);
      expect(items[2]).toEqual({
        id: "dash",
        glyph: "X",
        label: "Impulso",
        isPulsing: true
      });
      expect(items[1].isPulsing).toBe(false);
    });

    it("falls back to base movement + jump when allowedInputs is empty or missing", () => {
      const items = formatOnboardingControlsItems(undefined, "keyboard", LABELS);
      expect(items.map((i) => i.id)).toEqual(["move", "jump"]);
    });
  });

  describe("isTouchControlAllowed", () => {
    it("hides locked actions during onboarding and shows unlocked ones", () => {
      const segment1Inputs = ["moveLeft", "moveRight", "jump"];
      expect(isTouchControlAllowed(segment1Inputs, "jump", true)).toBe(true);
      expect(isTouchControlAllowed(segment1Inputs, "dash", true)).toBe(false);
      expect(isTouchControlAllowed(segment1Inputs, "slide", true)).toBe(false);

      const segment5Inputs = ["moveLeft", "moveRight", "jump", "dash"];
      expect(isTouchControlAllowed(segment5Inputs, "dash", true)).toBe(true);
    });

    it("allows all touch buttons outside onboarding", () => {
      expect(isTouchControlAllowed([], "dash", false)).toBe(true);
      expect(isTouchControlAllowed([], "slide", false)).toBe(true);
      expect(isTouchControlAllowed([], "jump", false)).toBe(true);
    });
  });

  describe("formatOnboardingProgressLabel", () => {
    it("formats segment number and mechanic label", () => {
      expect(
        formatOnboardingProgressLabel("Segmento {current} de {total}", 3, 10, "Salto en Pared")
      ).toBe("Segmento 4 de 10 · Salto en Pared");
    });

    it("omits mechanic suffix cleanly when mechanic label is missing", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 0, 10, undefined)).toBe(
        "Segmento 1 de 10"
      );
    });
  });
});
