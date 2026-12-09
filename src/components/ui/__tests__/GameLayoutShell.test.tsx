import React from "react";
import * as ReactNative from "react-native";
import { Text } from "react-native";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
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
  resolveBottomSlotHeight,
  useFieldRect,
} from "../GameLayoutShell";
import { FROGGER_CONTROLS_RESERVED_HEIGHT } from "../../../games/frogger/presentation/FroggerLayout";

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
});
