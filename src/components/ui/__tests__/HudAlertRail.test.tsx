import React from "react";
import { Text } from "react-native";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("react-native-reanimated", () => ({
  useSharedValue: (val: number) => ({ value: val }),
  useAnimatedStyle: (fn: () => Record<string, number>) => fn(),
  withTiming: (val: number) => val,
  withSpring: (val: number) => val,
  withSequence: (...vals: number[]) => vals[vals.length - 1] ?? 0,
  runOnJS: (fn: () => void) => fn,
  default: {
    View: "AnimatedView",
    Text: "AnimatedText",
  },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../Layer", () => ({
  Layer: ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}));

jest.mock("../OrientationGuard", () => ({
  OrientationGuard: ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}));

import {
  HudAlertRail,
  flattenAlertRailItems,
  resolveAlertRailQuota,
} from "../hud/HudAlertRail";
import { resolveHeaderOverflowCompact } from "../GameLayoutShell";

describe("HudAlertRail & header compact helpers", () => {
  it("flattens fragments and filters falsy alert children", () => {
    const items = flattenAlertRailItems(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(Text, { key: "a" }, "Alert A"),
        null,
        false,
        React.createElement(Text, { key: "b" }, "Alert B"),
        React.createElement(
          React.Fragment,
          null,
          React.createElement(Text, { key: "c" }, "Alert C")
        )
      )
    );
    expect(items).toHaveLength(3);
  });

  it("enforces quota of 1 in compact and 2 in regular mode", () => {
    expect(resolveAlertRailQuota(true)).toBe(1);
    expect(resolveAlertRailQuota(false)).toBe(2);
    expect(resolveAlertRailQuota(false, 1)).toBe(1);
    expect(resolveAlertRailQuota(true, -3)).toBe(0);
  });

  it("limits rendered items by compact/regular quota and returns null when empty", () => {
    const alerts = [
      React.createElement(Text, { key: "1" }, "AlertOne"),
      React.createElement(Text, { key: "2" }, "AlertTwo"),
      React.createElement(Text, { key: "3" }, "AlertThree"),
    ];

    const compactHtml = renderToStaticMarkup(
      React.createElement(HudAlertRail, { compact: true }, alerts)
    );
    expect(compactHtml).toContain("AlertOne");
    expect(compactHtml).not.toContain("AlertTwo");
    expect(compactHtml).not.toContain("AlertThree");
    expect(compactHtml).toContain("data-hud-rail-quota=\"1\"");

    const regularHtml = renderToStaticMarkup(
      React.createElement(HudAlertRail, { compact: false }, alerts)
    );
    expect(regularHtml).toContain("AlertOne");
    expect(regularHtml).toContain("AlertTwo");
    expect(regularHtml).not.toContain("AlertThree");
    expect(regularHtml).toContain("data-hud-rail-quota=\"2\"");

    const emptyHtml = renderToStaticMarkup(
      React.createElement(HudAlertRail, { compact: false }, null)
    );
    expect(emptyHtml).toBe("");
  });

  it("detects narrow header overflow with hysteresis", () => {
    // Plenty of room on 844px wide row: stays non-compact
    expect(resolveHeaderOverflowCompact(844, 180, 380, 44, true, false)).toBe(false);
    // Cramped row where left + right + minCenter + gap exceed usable width (320 - 32 = 288)
    expect(resolveHeaderOverflowCompact(320, 160, 80, 44, true, false)).toBe(true);
    // Hysteresis keeps compact active at exact threshold boundary until +16px room returns
    expect(resolveHeaderOverflowCompact(372, 160, 120, 44, true, true)).toBe(true);
    // Wide enough again (> required + hysteresis): switches back to regular
    expect(resolveHeaderOverflowCompact(420, 160, 160, 44, true, true)).toBe(false);
  });
});
