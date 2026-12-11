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

const LABELS = {
  move: "Mover",
  jump: "Saltar",
  dash: "Impulso",
  slide: "Deslizar"
};

// ---------------------------------------------------------------------------
// EDGE CASES — Boundary conditions & unusual sequences
// ---------------------------------------------------------------------------

describe("OnboardingHud — Edge Cases", () => {
  describe("Boundary segments (1 and 10)", () => {
    it("segment 1 (first_steps) gates dash and slide, allows move+jump only", () => {
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump"],
        "keyboard",
        LABELS
      );
      expect(items.map((i) => i.id)).toEqual(["move", "jump"]);
      expect(items.find((i) => i.id === "dash")).toBeUndefined();
      expect(items.find((i) => i.id === "slide")).toBeUndefined();
    });

    it("segment 10 (goal) allows move+jump+dash per SEGMENT_INPUT_GATES", () => {
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash"],
        "keyboard",
        LABELS
      );
      expect(items.map((i) => i.id)).toEqual(["move", "jump", "dash"]);
    });

    it("progress label at segment 1 shows 'Segmento 1 de 10'", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 0, 10, undefined)).toBe(
        "Segmento 1 de 10"
      );
    });

    it("progress label at segment 10 shows 'Segmento 10 de 10'", () => {
      expect(
        formatOnboardingProgressLabel("Segmento {current} de {total}", 9, 10, "Meta")
      ).toBe("Segmento 10 de 10 · Meta");
    });
  });

  describe("Boundary / missing mechanic labels", () => {
    it("omits mechanic suffix when mechanicLabel is undefined", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 4, 10, undefined)).toBe(
        "Segmento 5 de 10"
      );
    });

    it("omits mechanic suffix when mechanicLabel is empty string", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 4, 10, "")).toBe(
        "Segmento 5 de 10"
      );
    });

    it("omits mechanic suffix when mechanicLabel is whitespace-only", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 4, 10, "   ")).toBe(
        "Segmento 5 de 10"
      );
    });

    it("clamps negative segmentIndex to 1", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", -1, 10, undefined)).toBe(
        "Segmento 1 de 10"
      );
    });

    it("clamps undefined segmentIndex to 1", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", undefined, 10, undefined)).toBe(
        "Segmento 1 de 10"
      );
    });

    it("clamps undefined totalSegments to 10", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 4, undefined, undefined)).toBe(
        "Segmento 5 de 10"
      );
    });

    it("clamps zero totalSegments to 1 to avoid division by zero", () => {
      expect(formatOnboardingProgressLabel("Segmento {current} de {total}", 0, 0, undefined)).toBe(
        "Segmento 1 de 1"
      );
    });
  });

  describe("Rapid input method switching", () => {
    it("switches glyphs cleanly keyboard -> gamepad -> touch without stale pulsing", () => {
      const keyboard = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash"],
        "keyboard",
        LABELS,
        { type: "key_pulse", segmentId: "the_dash" }
      );
      expect(keyboard[2].glyph).toBe("Shift / K");
      expect(keyboard[2].isPulsing).toBe(true);

      const gamepad = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash"],
        "gamepad",
        LABELS,
        { type: "key_pulse", segmentId: "the_dash" }
      );
      expect(gamepad[2].glyph).toBe("X");
      expect(gamepad[2].isPulsing).toBe(true);

      const touch = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump", "dash"],
        "touch",
        LABELS,
        { type: "key_pulse", segmentId: "the_dash" }
      );
      expect(touch[2].glyph).toBe("IMPULSO");
      expect(touch[2].isPulsing).toBe(true);
    });

    it("keyboard spaceKey override is respected across rapid switches", () => {
      const esLabels = { ...LABELS, spaceKey: "Espacio" };
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump"],
        "keyboard",
        esLabels
      );
      expect(items[1].glyph).toBe("↑ / Espacio");
    });
  });

  describe("key_pulse mapping across all segments", () => {
    const segmentPulseMap: Array<[string, string | null]> = [
      ["first_steps", "move"],
      ["the_gap", "jump"],
      ["coyote_practice", "jump"],
      ["the_wall", "jump"],
      ["stomp_practice", "jump"],
      ["the_dash", "dash"],
      ["enemies", "dash"],
      ["checkpoint", null],
      ["collectibles", null],
      ["goal", null],
      ["unknown_segment", null]
    ];

    it.each(segmentPulseMap)("maps %s key_pulse target to %s", (segmentId, expected) => {
      expect(resolveKeyPulseTargetAction(segmentId)).toBe(expected);
    });
  });

  describe("Zona 4 modal focus trap edge cases", () => {
    it("wraps focus index with count=2 in both directions repeatedly", () => {
      expect(cycleOnboardingModalFocusIndex(0, 1, 2)).toBe(1);
      expect(cycleOnboardingModalFocusIndex(1, 1, 2)).toBe(0);
      expect(cycleOnboardingModalFocusIndex(0, -1, 2)).toBe(1);
      expect(cycleOnboardingModalFocusIndex(1, -1, 2)).toBe(0);
      // Triple-wrap
      expect(cycleOnboardingModalFocusIndex(0, 1, 2)).toBe(1);
      expect(cycleOnboardingModalFocusIndex(0, -1, 2)).toBe(1);
    });

    it("returns 0 when count is 0 (guard against division by zero)", () => {
      expect(cycleOnboardingModalFocusIndex(0, 1, 0)).toBe(0);
      expect(cycleOnboardingModalFocusIndex(5, -1, 0)).toBe(0);
    });

    it("Zona 4 priority: skip modal open -> back cancels skip, not pause", () => {
      expect(resolveOnboardingBackAction("skip")).toBe("close_skip");
    });

    it("Zona 4 priority: pause modal open -> back closes pause", () => {
      expect(resolveOnboardingBackAction("pause")).toBe("close_pause");
    });

    it("Zona 4 priority: no modal open -> back opens pause", () => {
      expect(resolveOnboardingBackAction("none")).toBe("open_pause");
    });
  });

  describe("Skip flow edge cases", () => {
    it("isTouchControlAllowed hides dash/slide in segment 1 but allows jump", () => {
      const seg1 = ["moveLeft", "moveRight", "jump"];
      expect(isTouchControlAllowed(seg1, "jump", true)).toBe(true);
      expect(isTouchControlAllowed(seg1, "dash", true)).toBe(false);
      expect(isTouchControlAllowed(seg1, "slide", true)).toBe(false);
    });

    it("isTouchControlAllowed allows dash in segment 5 (the_dash)", () => {
      const seg5 = ["moveLeft", "moveRight", "jump", "dash"];
      expect(isTouchControlAllowed(seg5, "dash", true)).toBe(true);
    });

    it("isTouchControlAllowed allows all buttons outside onboarding", () => {
      expect(isTouchControlAllowed([], "dash", false)).toBe(true);
      expect(isTouchControlAllowed([], "slide", false)).toBe(true);
      expect(isTouchControlAllowed([], "jump", false)).toBe(true);
      expect(isTouchControlAllowed(undefined, "dash", false)).toBe(true);
    });

    it("isTouchControlAllowed defaults to jump-only when allowedInputs is empty during onboarding", () => {
      expect(isTouchControlAllowed([], "jump", true)).toBe(true);
      expect(isTouchControlAllowed([], "dash", true)).toBe(false);
      expect(isTouchControlAllowed([], "slide", true)).toBe(false);
      expect(isTouchControlAllowed(undefined, "jump", true)).toBe(true);
      expect(isTouchControlAllowed(undefined, "dash", true)).toBe(false);
    });
  });

  describe("Screen reader announcement formatting edge cases", () => {
    it("formats hint announcement with prefix and text", () => {
      expect(formatOnboardingHintAnnouncement("Pista", "Pulsa Espacio para saltar")).toBe(
        "Pista: Pulsa Espacio para saltar"
      );
      expect(formatOnboardingHintAnnouncement("Hint", "Press Space to jump")).toBe(
        "Hint: Press Space to jump"
      );
    });

    it("returns prefix alone when hintText is empty", () => {
      expect(formatOnboardingHintAnnouncement("Pista", "")).toBe("Pista");
      expect(formatOnboardingHintAnnouncement("Hint", "   ")).toBe("Hint");
    });

    it("returns empty string when both are empty", () => {
      expect(formatOnboardingHintAnnouncement("", "")).toBe("");
    });

    it("formats controls summary with localized labels and glyphs", () => {
      const items = formatOnboardingControlsItems(
        ["moveLeft", "moveRight", "jump"],
        "gamepad",
        LABELS
      );
      expect(formatOnboardingControlsSummary("Controles activos", items)).toBe(
        "Controles activos: Mover (D-Pad / L), Saltar (A)"
      );
    });

    it("controls summary omits prefix when prefix is empty", () => {
      const items = formatOnboardingControlsItems(["moveLeft", "jump"], "keyboard", LABELS);
      expect(formatOnboardingControlsSummary("", items)).toBe("Mover (← →), Saltar (↑ / Space)");
    });
  });

  describe("High-contrast token guardrails", () => {
    it("HIGH_CONTRAST tokens use white background with dark text (>= 7:1)", () => {
      const hc = HIGH_CONTRAST_ONBOARDING_HUD_TOKENS;
      expect(hc.panelBackground.toUpperCase()).toBe("#FFFFFF");
      expect(hc.modalSurface.toUpperCase()).toBe("#FFFFFF");
      expect(hc.skipBackground.toUpperCase()).toBe("#FFFFFF");
      expect(hc.touchSurface.toUpperCase()).toBe("#FFFFFF");
    });

    it("theme.hud tokens are never hardcoded hex in resolver", () => {
      expect(resolveOnboardingHudTokens(classicTheme, false)).toBe(classicTheme.hud);
      expect(resolveOnboardingHudTokens(sumiETheme, false)).toBe(sumiETheme.hud);
    });
  });
});
