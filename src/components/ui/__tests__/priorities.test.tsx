import React from "react";
import { Text } from "react-native";
import { renderToStaticMarkup } from "react-dom/server";

let mockProfile: "compact" | "regular" = "regular";

jest.mock("@/hooks", () => ({
  useHudProfile: () => mockProfile,
}));

import {
  HUD_ELEMENT_PRIORITIES,
  HudSlot,
  resolveHudPriority,
  shouldRenderHudPriority,
} from "../hud/priorities";

describe("HUD Priority System", () => {
  it("maps canonical HUD elements to P0-P3 priorities", () => {
    expect(HUD_ELEMENT_PRIORITIES.lives).toBe("P0");
    expect(HUD_ELEMENT_PRIORITIES.pause).toBe("P0");
    expect(HUD_ELEMENT_PRIORITIES.score).toBe("P1");
    expect(HUD_ELEMENT_PRIORITIES.combo).toBe("P1");
    expect(HUD_ELEMENT_PRIORITIES.level).toBe("P2");
    expect(HUD_ELEMENT_PRIORITIES.highScore).toBe("P3");
    expect(resolveHudPriority(undefined, "lives")).toBe("P0");
    expect(resolveHudPriority("P2", "lives")).toBe("P2");
    expect(resolveHudPriority(undefined, "unknown")).toBe("P1");
  });

  it("evaluates shouldRenderHudPriority across compact and regular profiles", () => {
    expect(shouldRenderHudPriority("P0", "compact")).toBe(true);
    expect(shouldRenderHudPriority("P1", "compact")).toBe(true);
    expect(shouldRenderHudPriority("P2", "compact")).toBe(true);
    expect(shouldRenderHudPriority("P2", "compact", { overflow: true })).toBe(false);
    expect(shouldRenderHudPriority("P3", "compact")).toBe(false);

    expect(shouldRenderHudPriority("P3", "regular")).toBe(true);
    expect(shouldRenderHudPriority("P3", "regular", { overflow: true })).toBe(false);
  });

  it("HudSlot renders P0-P3 in regular and hides P3 (and P2 on overflow) in compact", () => {
    mockProfile = "regular";
    const regularHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(HudSlot, { element: "lives" }, React.createElement(Text, null, "LIVES")),
        React.createElement(HudSlot, { element: "level" }, React.createElement(Text, null, "LEVEL")),
        React.createElement(HudSlot, { element: "highScore" }, React.createElement(Text, null, "HIGH"))
      )
    );
    expect(regularHtml).toContain("LIVES");
    expect(regularHtml).toContain("LEVEL");
    expect(regularHtml).toContain("HIGH");

    mockProfile = "compact";
    const compactHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(HudSlot, { element: "lives" }, React.createElement(Text, null, "LIVES")),
        React.createElement(HudSlot, { element: "level" }, React.createElement(Text, null, "LEVEL")),
        React.createElement(HudSlot, { element: "level", overflow: true }, React.createElement(Text, null, "LEVEL_OVF")),
        React.createElement(HudSlot, { element: "highScore" }, React.createElement(Text, null, "HIGH"))
      )
    );
    expect(compactHtml).toContain("LIVES");
    expect(compactHtml).toContain("LEVEL");
    expect(compactHtml).not.toContain("LEVEL_OVF");
    expect(compactHtml).not.toContain("HIGH");
  });
});
