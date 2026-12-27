import { resolveViewport } from "@arcadekernel/core";
import {
  buildViewportInput,
  buildViewportInputKey,
  type ViewportInputSource,
} from "../../../components/viewportInput";

const FIELD_RECT = { x: 0, y: 44, width: 800, height: 556 };
const INSETS = { top: 47, right: 0, bottom: 34, left: 0 };

function source(overrides: Partial<ViewportInputSource> = {}): ViewportInputSource {
  return { fieldRect: FIELD_RECT, insets: INSETS, dpr: 2, ...overrides };
}

describe("buildViewportInput", () => {
  it("propagates GameLayoutShell safe-area insets into screen.safeArea", () => {
    const input = buildViewportInput(source());
    expect(input.screen.safeArea).toEqual(INSETS);
    expect(input.screen.safeArea).not.toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("maps fieldRect and dpr into screen, surface and availableRegion", () => {
    const input = buildViewportInput(source());
    expect(input.screen).toEqual({
      x: 0,
      y: 44,
      width: 800,
      height: 556,
      safeArea: INSETS,
    });
    expect(input.surface).toEqual({ pixelWidth: 1600, pixelHeight: 1112, pixelRatio: 2 });
    expect(input.availableRegion).toEqual(FIELD_RECT);
  });

  it("uses explicit GameConfig reference dimensions and aspectRatioPolicy", () => {
    const input = buildViewportInput(
      source({ gameConfig: { viewportWidth: 480, viewportHeight: 270, aspectRatioPolicy: "cover" } })
    );
    expect(input.gameConfig).toEqual({
      referenceWidth: 480,
      referenceHeight: 270,
      aspectRatioPolicy: "cover",
    });
  });

  it("falls back to fieldRect dimensions and contain policy without GameConfig", () => {
    expect(buildViewportInput(source()).gameConfig).toEqual({
      referenceWidth: 800,
      referenceHeight: 556,
      aspectRatioPolicy: "contain",
    });
  });

  it("ignores non-positive GameConfig reference dimensions", () => {
    const input = buildViewportInput(source({ gameConfig: { viewportWidth: 0, viewportHeight: -10 } }));
    expect(input.gameConfig.referenceWidth).toBe(800);
    expect(input.gameConfig.referenceHeight).toBe(556);
    expect(input.gameConfig.aspectRatioPolicy).toBe("contain");
  });

  it("produces input accepted by resolveViewport with insets preserved in the snapshot", () => {
    const input = buildViewportInput(source());
    const result = resolveViewport({ revision: 1, ...input });
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.snapshot.screen.safeArea).toEqual(INSETS);
    expect(result.snapshot.game.referenceWidth).toBe(800);
    expect(result.snapshot.game.referenceHeight).toBe(556);
  });
});

describe("buildViewportInputKey", () => {
  it("is stable for identical inputs and the same world", () => {
    const world = {};
    const a = buildViewportInput(source());
    const b = buildViewportInput(source());
    expect(buildViewportInputKey(a, world)).toBe(buildViewportInputKey(b, world));
  });

  it("changes when insets, dpr, bounds or the target world change", () => {
    const worldA = {};
    const worldB = {};
    const base = buildViewportInput(source());
    const baseKey = buildViewportInputKey(base, worldA);

    expect(buildViewportInputKey(base, worldB)).not.toBe(baseKey);
    expect(
      buildViewportInputKey(buildViewportInput(source({ insets: { ...INSETS, bottom: 0 } })), worldA)
    ).not.toBe(baseKey);
    expect(buildViewportInputKey(buildViewportInput(source({ dpr: 1 })), worldA)).not.toBe(baseKey);
    expect(
      buildViewportInputKey(
        buildViewportInput(source({ fieldRect: { ...FIELD_RECT, height: 500 } })),
        worldA
      )
    ).not.toBe(baseKey);
  });
});
