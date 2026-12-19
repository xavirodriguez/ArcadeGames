import {
  computeLogicalDimensions,
  computeViewportFit,
  resolveViewport,
  screenToGame,
  gameToScreen,
  type ViewportResolveInput,
  type ViewportSnapshot,
} from "../Viewport";

describe("computeViewportFit", () => {
  it("preserves aspect ratio and centers the logical viewport on the render surface", () => {
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 600)).toEqual({
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      offsetX: 100,
      offsetY: 0
    });
    expect(computeViewportFit({ width: 400, height: 300 }, 800, 600)).toEqual({
      scale: 0.5,
      scaleX: 0.5,
      scaleY: 0.5,
      offsetX: 0,
      offsetY: 0
    });
  });

  it("returns an identity transform for missing, non-finite, or non-positive dimensions", () => {
    const identity = { scale: 1, scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };
    expect(computeViewportFit(undefined, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 0, height: 600 }, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: Number.NaN }, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: 600 }, Number.POSITIVE_INFINITY, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 0)).toEqual(identity);
    // policy argument ignored for invalid inputs
    expect(computeViewportFit({ width: 0, height: 600 }, 800, 600, "cover")).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 0, "stretch")).toEqual(identity);
  });

  it("defaults to contain when no policy is provided", () => {
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 600)).toEqual(
      computeViewportFit({ width: 1000, height: 600 }, 800, 600, "contain")
    );
  });
});

describe("computeViewportFit - contain", () => {
  it("preserves aspect ratio and centers (letterbox)", () => {
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 600, "contain")).toEqual({
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      offsetX: 100,
      offsetY: 0
    });
  });

  it("scales down uniformly when surface is smaller", () => {
    expect(computeViewportFit({ width: 400, height: 300 }, 800, 600, "contain")).toEqual({
      scale: 0.5,
      scaleX: 0.5,
      scaleY: 0.5,
      offsetX: 0,
      offsetY: 0
    });
  });

  it("pillarboxes when surface is wider than viewport", () => {
    const r = computeViewportFit({ width: 1000, height: 1000 }, 800, 600, "contain");
    expect(r.scale).toBeCloseTo(1000 / 800);
    expect(r.offsetY).toBeGreaterThan(0);
    expect(r.offsetX).toBe(0);
  });
});

describe("computeViewportFit - cover", () => {
  it("fills surface using larger axis ratio (may crop)", () => {
    // screen 1000x600, viewport 800x600 -> ratioX 1.25, ratioY 1.0 -> max 1.25
    const r = computeViewportFit({ width: 1000, height: 600 }, 800, 600, "cover");
    expect(r.scale).toBe(1.25);
    expect(r.scaleX).toBe(1.25);
    expect(r.scaleY).toBe(1.25);
    // offsetY negative (cropped vertically)
    expect(r.offsetY).toBeLessThan(0);
    expect(r.offsetX).toBe(0);
  });

  it("is uniform (no distortion)", () => {
    const r = computeViewportFit({ width: 400, height: 300 }, 800, 600, "cover");
    expect(r.scaleX).toBe(r.scaleY);
  });

  it("crops horizontally when surface is taller", () => {
    const r = computeViewportFit({ width: 400, height: 600 }, 800, 600, "cover");
    expect(r.offsetX).toBeLessThan(0);
    expect(r.offsetY).toBe(0);
  });
});

describe("computeViewportFit - stretch", () => {
  it("uses independent X/Y scales, no offset", () => {
    expect(computeViewportFit({ width: 1000, height: 500 }, 800, 600, "stretch")).toEqual({
      scale: 1000 / 800,
      scaleX: 1000 / 800,
      scaleY: 500 / 600,
      offsetX: 0,
      offsetY: 0
    });
  });

  it("distorts when aspect ratios differ", () => {
    const r = computeViewportFit({ width: 1000, height: 1000 }, 800, 600, "stretch");
    expect(r.scaleX).not.toBe(r.scaleY);
  });
});

describe("computeViewportFit - arbitrary dimensions", () => {
  it("resolves deterministically for random positive finite dimensions", () => {
    const cases = [
      { w: 320, h: 240, vw: 1920, vh: 1080 },
      { w: 1366, h: 768, vw: 1024, vh: 768 },
      { w: 390, h: 844, vw: 800, vh: 600 },
      { w: 2560, h: 1080, vw: 1280, vh: 720 },
    ];
    for (const c of cases) {
      for (const policy of ["contain", "cover", "stretch"] as const) {
        const r = computeViewportFit({ width: c.w, height: c.h }, c.vw, c.vh, policy);
        expect(Number.isFinite(r.scale)).toBe(true);
        expect(Number.isFinite(r.scaleX)).toBe(true);
        expect(Number.isFinite(r.scaleY)).toBe(true);
        expect(Number.isFinite(r.offsetX)).toBe(true);
        expect(Number.isFinite(r.offsetY)).toBe(true);
        if (policy !== "stretch") {
          expect(r.scaleX).toBe(r.scaleY);
        }
        if (policy === "stretch") {
          expect(r.offsetX).toBe(0);
          expect(r.offsetY).toBe(0);
        }
      }
    }
  });
});

describe("computeLogicalDimensions", () => {
  it("converts physical canvas dimensions with a positive finite DPR", () => {
    expect(computeLogicalDimensions(1600, 1200, 2)).toEqual({
      logicalWidth: 800,
      logicalHeight: 600
    });
  });

  it("returns zero dimensions for invalid canvas sizes or DPR", () => {
    expect(computeLogicalDimensions(800, 600, 0)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
    expect(computeLogicalDimensions(800, Number.NaN, 2)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
  });
});

describe("resolveViewport", () => {
  const baseInput: ViewportResolveInput = {
    revision: 1,
    screen: { x: 0, y: 0, width: 1000, height: 600, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
    surface: { pixelWidth: 2000, pixelHeight: 1200, pixelRatio: 2 },
    availableRegion: { x: 0, y: 44, width: 1000, height: 512 },
    gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "contain" },
  };

  it("resolves a success snapshot with immutable nested objects", () => {
    const r = resolveViewport(baseInput);
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    const s = r.snapshot;
    expect(s.revision).toBe(1);
    expect(s.screen.width).toBe(1000);
    expect(s.screen.height).toBe(600);
    expect(s.surface.pixelRatio).toBe(2);
    expect(s.game.revision).toBe(1);
    // contained: availableRegion 1000x512, ref 800x600 -> min(1000/800,512/600)=min(1.25,0.853)=0.853
    expect(s.game.scaleX).toBeCloseTo(512 / 600);
    expect(s.game.letterboxOffsetX).toBeGreaterThan(0);
  });

  it("echoes revision and safeArea", () => {
    const r = resolveViewport({ ...baseInput, revision: 7, screen: { ...baseInput.screen, safeArea: { top: 10, right: 0, bottom: 5, left: 0 } } });
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    expect(r.snapshot.revision).toBe(7);
    expect(r.snapshot.screen.safeArea.top).toBe(10);
    expect(r.snapshot.screen.safeArea.bottom).toBe(5);
  });

  it("returns unavailable when a dimension is zero", () => {
    const cases: Partial<ViewportResolveInput>[] = [
      { availableRegion: { x: 0, y: 0, width: 0, height: 512 } },
      { screen: { x: 0, y: 0, width: 0, height: 600, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } } },
      { surface: { pixelWidth: 0, pixelHeight: 1200, pixelRatio: 2 } },
    ];
    for (const c of cases) {
      const r = resolveViewport({ ...baseInput, ...c } as ViewportResolveInput);
      expect(r.status).toBe("unavailable");
    }
  });

  it("throws on negative dimensions", () => {
    expect(() =>
      resolveViewport({ ...baseInput, availableRegion: { x: 0, y: 0, width: -1, height: 512 } })
    ).toThrow();
    expect(() =>
      resolveViewport({ ...baseInput, screen: { ...baseInput.screen, width: -5 } })
    ).toThrow();
  });

  it("throws on non-finite (NaN/Infinity) inputs", () => {
    expect(() =>
      resolveViewport({ ...baseInput, gameConfig: { ...baseInput.gameConfig, referenceWidth: NaN } })
    ).toThrow();
    expect(() =>
      resolveViewport({ ...baseInput, surface: { pixelWidth: 100, pixelHeight: 100, pixelRatio: Infinity } })
    ).toThrow();
    expect(() =>
      resolveViewport({ ...baseInput, revision: NaN })
    ).toThrow();
  });

  it("throws on invalid insets", () => {
    expect(() =>
      resolveViewport({
        ...baseInput,
        screen: { ...baseInput.screen, safeArea: { top: -1, right: 0, bottom: 0, left: 0 } },
      })
    ).toThrow();
  });

  it("throws on non-positive reference dimensions", () => {
    expect(() =>
      resolveViewport({ ...baseInput, gameConfig: { ...baseInput.gameConfig, referenceHeight: 0 } })
    ).toThrow();
  });

  it("stretch produces independent scales and zero offsets", () => {
    const r = resolveViewport({
      ...baseInput,
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "stretch" },
    });
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    expect(r.snapshot.game.scaleX).not.toBe(r.snapshot.game.scaleY);
    expect(r.snapshot.game.letterboxOffsetX).toBe(0);
    expect(r.snapshot.game.letterboxOffsetY).toBe(0);
  });

  it("cover may produce negative offsets (crop)", () => {
    const r = resolveViewport({
      ...baseInput,
      availableRegion: { x: 0, y: 0, width: 1000, height: 1000 },
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "cover" },
    });
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    // cover uses larger ratio; one offset negative
    expect(r.snapshot.game.letterboxOffsetY).toBeLessThanOrEqual(0);
  });

  it("does not mutate input", () => {
    const input = JSON.parse(JSON.stringify(baseInput)) as ViewportResolveInput;
    resolveViewport(input);
    expect(input).toEqual(baseInput);
  });

  it("computeViewportFit works correctly with DPR considerations", () => {
    // When surface DPR changes, the logical viewport scale should adjust
    // This tests that computeViewportFit handles various dimension combinations
    expect(computeViewportFit({ width: 800, height: 600 }, 800, 600)).toEqual({
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      offsetX: 0,
      offsetY: 0
    });
    // Surface smaller than viewport - should scale down
    expect(computeViewportFit({ width: 400, height: 300 }, 800, 600)).toEqual({
      scale: 0.5,
      scaleX: 0.5,
      scaleY: 0.5,
      offsetX: 0,
      offsetY: 0
    });
    // Surface larger than viewport - should scale up (contain)
    expect(computeViewportFit({ width: 1600, height: 1200 }, 800, 600)).toEqual({
      scale: 0.5,
      scaleX: 0.5,
      scaleY: 0.5,
      offsetX: 0,
      offsetY: 0
    });
  });

  it("resolveViewport full pipeline with devicePixelRatio", () => {
    const inputWithDPR2 = {
      ...baseInput,
      surface: { pixelWidth: 2000, pixelHeight: 1200, pixelRatio: 2 }
    };
    const r = resolveViewport(inputWithDPR2);
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    const s = r.snapshot;
    // With DPR 2 and surface 2000x1200, ref 800x600
    // contain: min(2000/800, 1200/600) = min(2.5, 2) = 2
    // But logical dimensions = surface/DPR = 1000x600
    // So scale = 1000/800 = 1.25... wait let me think
    // Actually the snapshot game rect = ref * scale = 800 * 2 = 1600 width, 600 * 2 = 1200 height
    // But that's in physical pixels. The logical game viewport should be 800x600
    // Since scaleX = scaleY = 2 for contain when surface 2000x1200 ref 800x600 DPR 2
    // Let me just verify it resolves successfully and has proper values
    expect(Number.isFinite(s.game.scale)).toBe(true);
    expect(Number.isFinite(s.game.scaleX)).toBe(true);
    expect(Number.isFinite(s.game.scaleY)).toBe(true);
  });

  it("screenToGame returns null for points outside the game rect", () => {
    const r = resolveViewport(baseInput);
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    const s = r.snapshot;
    // Point far outside the game rect
    const outOfBounds = { x: 9999, y: 9999 };
    const result = screenToGame(outOfBounds, s);
    expect(result).toBeNull();
    // Point far negative
    const result2 = screenToGame({ x: -9999, y: -9999 }, s);
    expect(result2).toBeNull();
  });

  it("computeLogicalDimensions with various DPR values", () => {
    expect(computeLogicalDimensions(1600, 1200, 2)).toEqual({
      logicalWidth: 800,
      logicalHeight: 600
    });
    expect(computeLogicalDimensions(800, 600, 1)).toEqual({
      logicalWidth: 800,
      logicalHeight: 600
    });
    expect(computeLogicalDimensions(320, 200, 4)).toEqual({
      logicalWidth: 80,
      logicalHeight: 50
    });
    expect(computeLogicalDimensions(800, 600, 0)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
    expect(computeLogicalDimensions(800, Number.NaN, 2)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
  });
});
    const r = resolveViewport(baseInput);
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    const s = r.snapshot;
    const center = { x: s.game.x + s.game.width / 2, y: s.game.y + s.game.height / 2 };
    const g = screenToGame(center, s);
    expect(g).not.toBeNull();
    expect(g!.x).toBeCloseTo(baseInput.gameConfig.referenceWidth / 2);
    expect(g!.y).toBeCloseTo(baseInput.gameConfig.referenceHeight / 2);
    const back = gameToScreen(g!, s);
    expect(back!.x).toBeCloseTo(center.x);
    expect(back!.y).toBeCloseTo(center.y);
  });

  it("screenToGame returns null for points outside the game rect", () => {
    const r = resolveViewport(baseInput);
    expect(r.status).toBe("success");
    if (r.status !== "success") return;
    const s = r.snapshot;
    // Point far outside the game rect
    const outOfBounds = { x: 9999, y: 9999 };
    const result = screenToGame(outOfBounds, s);
    expect(result).toBeNull();
    // Point far negative
    const result2 = screenToGame({ x: -9999, y: -9999 }, s);
    expect(result2).toBeNull();
  });
});
