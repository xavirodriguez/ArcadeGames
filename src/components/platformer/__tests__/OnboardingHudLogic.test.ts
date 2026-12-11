import {
  HIGH_CONTRAST_ONBOARDING_HUD_TOKENS,
  resolveOnboardingHudTokens,
  resolveOnboardingBackAction,
  resolveKeyPulseTargetAction,
  formatOnboardingControlsItems,
  isTouchControlAllowed,
  formatOnboardingProgressLabel,
  cycleOnboardingModalFocusIndex,
  formatOnboardingHintAnnouncement,
  formatOnboardingControlsSummary
} from "../OnboardingHudLogic";
import { classicTheme, sumiETheme } from "../../../games/platformer/mods/registry";

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = hexLuminance(fg);
  const l2 = hexLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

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

  describe("localized touch & keyboard glyphs", () => {
    it("uses localized labels for touch glyphs and custom spaceKey for keyboard", () => {
      const touchItems = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash", "slide"],
        "touch",
        LABELS
      );
      expect(touchItems.map((i) => i.glyph)).toEqual(["◀ ▶", "SALTAR", "IMPULSO", "DESLIZAR"]);

      const kbItems = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump"],
        "keyboard",
        { ...LABELS, spaceKey: "Espacio" }
      );
      expect(kbItems[1].glyph).toBe("↑ / Espacio");
    });

    it("maps key_pulse target actions across onboarding segments", () => {
      expect(resolveKeyPulseTargetAction("first_steps")).toBe("move");
      expect(resolveKeyPulseTargetAction("the_gap")).toBe("jump");
      expect(resolveKeyPulseTargetAction("the_dash")).toBe("dash");
      expect(resolveKeyPulseTargetAction("unknown_segment")).toBeNull();
    });
  });

  describe("Zona 4 focus trap & screen reader helpers", () => {
    it("wraps modal focus index cleanly in both directions", () => {
      expect(cycleOnboardingModalFocusIndex(0, 1, 2)).toBe(1);
      expect(cycleOnboardingModalFocusIndex(1, 1, 2)).toBe(0);
      expect(cycleOnboardingModalFocusIndex(0, -1, 2)).toBe(1);
      expect(cycleOnboardingModalFocusIndex(1, -1, 2)).toBe(0);
      expect(cycleOnboardingModalFocusIndex(0, 1, 0)).toBe(0);
    });

    it("formats localized hint announcements and controls summary", () => {
      expect(formatOnboardingHintAnnouncement("Hint", "Press Space to jump")).toBe(
        "Hint: Press Space to jump"
      );
      expect(formatOnboardingHintAnnouncement("Pista", "Pulsa Espacio para saltar")).toBe(
        "Pista: Pulsa Espacio para saltar"
      );
      const items = formatOnboardingControlsItems(["moveLeft", "moveRight", "jump"], "gamepad", LABELS);
      expect(formatOnboardingControlsSummary("Controles activos", items)).toBe(
        "Controles activos: Mover (D-Pad / L), Saltar (A)"
      );
    });
  });

  describe("WCAG AA contrast guardrails (Sumi-e & High-Contrast HUD tokens)", () => {
    it("guarantees >= 4.5:1 text contrast and >= 3:1 non-text UI contrast on Sumi-e parchment", () => {
      const h = sumiETheme.hud;
      expect(contrastRatio(h.touchText, h.touchSurface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(h.panelText, h.panelBackground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(h.panelMutedText, h.panelBackground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(h.accentPrimary, h.panelBackground)).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(h.accentPrimary, h.modalSurface)).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(h.progressFill, h.progressTrack)).toBeGreaterThanOrEqual(3.0);
    });

    it("guarantees >= 7:1 contrast in HIGH_CONTRAST_ONBOARDING_HUD_TOKENS", () => {
      const hc = HIGH_CONTRAST_ONBOARDING_HUD_TOKENS;
      expect(contrastRatio(hc.panelText, hc.panelBackground)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(hc.touchText, hc.touchSurface)).toBeGreaterThanOrEqual(7.0);
      expect(contrastRatio(hc.progressFill, hc.progressTrack)).toBeGreaterThanOrEqual(7.0);
    });
  });
});
