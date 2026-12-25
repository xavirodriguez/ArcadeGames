import React from "react";
import * as ReactNative from "react-native";
import { Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 0, right: 0, bottom: 0, left: 0 })),
}));

jest.mock("../Layer", () => ({
  Layer: ({
    children,
    testID,
    style,
  }: {
    children?: React.ReactNode;
    testID?: string;
    style?: unknown;
  }) => {
    const flatStyle = Array.isArray(style)
      ? Object.assign({}, ...style.filter(Boolean))
      : style ?? {};
    const height =
      typeof (flatStyle as { height?: unknown }).height === "number"
        ? String((flatStyle as { height: number }).height)
        : undefined;
    return React.createElement(
      "div",
      { "data-testid": testID, "data-layer-height": height },
      children
    );
  },
}));

jest.mock("../OrientationGuard", () => ({
  OrientationGuard: ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}));

import {
  GameLayoutShell,
  parseSafeAreaInset,
  resolveBottomSlotHeight,
  useFieldRect,
} from "../GameLayoutShell";
import { FROGGER_CONTROLS_RESERVED_HEIGHT } from "../../../games/frogger/presentation/FroggerLayout";

describe("parseSafeAreaInset", () => {
  it("parses CSS px values and rejects non-numeric, empty, missing or negative values", () => {
    expect(parseSafeAreaInset("16px")).toBe(16);
    expect(parseSafeAreaInset("0")).toBe(0);
    expect(parseSafeAreaInset("47")).toBe(47);
    expect(parseSafeAreaInset("")).toBe(0);
    expect(parseSafeAreaInset(undefined)).toBe(0);
    expect(parseSafeAreaInset(null)).toBe(0);
    expect(parseSafeAreaInset("auto")).toBe(0);
    expect(parseSafeAreaInset("-8px")).toBe(0);
    expect(parseSafeAreaInset("NaN")).toBe(0);
  });
});

describe("GameLayoutShell controlsReservedHeight", () => {
  it("resolves valid custom heights and falls back to 130px for missing or invalid inputs", () => {
    expect(resolveBottomSlotHeight(undefined)).toBe(130);
    expect(resolveBottomSlotHeight(FROGGER_CONTROLS_RESERVED_HEIGHT)).toBe(212);
    expect(resolveBottomSlotHeight(0)).toBe(0);
    expect(resolveBottomSlotHeight(-10)).toBe(130);
    expect(resolveBottomSlotHeight(Number.NaN)).toBe(130);
    expect(resolveBottomSlotHeight(Number.POSITIVE_INFINITY)).toBe(130);
  });

  it("propagates controlsReservedHeight to fieldRect and the controls layer", () => {
    const dimSpy = jest.spyOn(ReactNative, "useWindowDimensions").mockReturnValue({
      width: 390,
      height: 844,
      scale: 1,
      fontScale: 1,
    });

    try {
      const Probe: React.FC = () => {
        const fieldRect = useFieldRect();
        return React.createElement(Text, null, `FIELD:${fieldRect.y}:${fieldRect.height}`);
      };

      const defaultHtml = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          canvasSlot: React.createElement(Probe),
          controlsSlot: React.createElement(Text, null, "controls"),
        })
      );
      const customHtml = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          controlsReservedHeight: FROGGER_CONTROLS_RESERVED_HEIGHT,
          canvasSlot: React.createElement(Probe),
          controlsSlot: React.createElement(Text, null, "controls"),
        })
      );

      expect(defaultHtml).toContain("FIELD:44:670");
      expect(customHtml).toContain("FIELD:44:588");
      expect(defaultHtml).toContain('data-testid="shell-controls-layer" data-layer-height="130"');
      expect(customHtml).toContain('data-testid="shell-controls-layer" data-layer-height="212"');
    } finally {
      dimSpy.mockRestore();
    }
  });

  it("reserves 0px bottom height when controlsSlot is absent and controlsReservedHeight is omitted", () => {
    const dimSpy = jest.spyOn(ReactNative, "useWindowDimensions").mockReturnValue({
      width: 1280,
      height: 720,
      scale: 1,
      fontScale: 1,
    });

    try {
      const Probe: React.FC = () => {
        const fieldRect = useFieldRect();
        return React.createElement(Text, null, `FIELD:${fieldRect.y}:${fieldRect.height}`);
      };

      const noControlsHtml = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          canvasSlot: React.createElement(Probe),
        })
      );
      const falseControlsHtml = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          canvasSlot: React.createElement(Probe),
          controlsSlot: false,
        })
      );
      const explicitReservedHtml = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          canvasSlot: React.createElement(Probe),
          controlsReservedHeight: 80,
        })
      );

      expect(noControlsHtml).toContain("FIELD:44:676");
      expect(falseControlsHtml).toContain("FIELD:44:676");
      expect(explicitReservedHtml).toContain("FIELD:44:596");
    } finally {
      dimSpy.mockRestore();
    }
  });

  it("keeps fieldRect coordinates local after the inset container applies safe areas", () => {
    const dimSpy = jest.spyOn(ReactNative, "useWindowDimensions").mockReturnValue({
      width: 390,
      height: 844,
      scale: 1,
      fontScale: 1,
    });
    const insetsSpy = jest.mocked(useSafeAreaInsets);
    insetsSpy.mockReturnValue({ top: 47, right: 12, bottom: 34, left: 12 });

    try {
      const Probe: React.FC = () => {
        const fieldRect = useFieldRect();
        return React.createElement(
          Text,
          null,
          `FIELD:${fieldRect.x}:${fieldRect.y}:${fieldRect.width}:${fieldRect.height}`
        );
      };
      const html = renderToStaticMarkup(
        React.createElement(GameLayoutShell, {
          canvasSlot: React.createElement(Probe),
        })
      );

      expect(html).toContain("FIELD:0:44:366:719");
    } finally {
      insetsSpy.mockReturnValue({ top: 0, right: 0, bottom: 0, left: 0 });
      dimSpy.mockRestore();
    }
  });
});
