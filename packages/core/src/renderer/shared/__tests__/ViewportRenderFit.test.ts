import {
  resolveViewport,
  resolveRenderViewportFit,
  screenToGame,
  computeViewportFit,
  type ViewportResolveInput,
  type ViewportSnapshot,
} from "../Viewport";
import { World } from "../../../ecs/World";

/**
 * Regression tests for the renderer snapshot-freshness guard
 * (`resolveRenderViewportFit`) and the `screenToGame` bounds contract.
 *
 * Failure class (TECHNICAL_AUDIT_REPORT.md → Fallo #1 / half-right canvas):
 * renderers consumed `ViewportSnapshot.game` scale/offsets without checking
 * that the snapshot was resolved for the current surface, so a stale snapshot
 * after a resize could clip the game area outside the canvas. The shared
 * resolver now validates screen dimensions + DPR and falls back to
 * `computeViewportFit` when the snapshot is stale.
 */

const baseInput: ViewportResolveInput = {
  revision: 1,
  screen: { x: 0, y: 0, width: 1000, height: 600, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
  surface: { pixelWidth: 2000, pixelHeight: 1200, pixelRatio: 2 },
  availableRegion: { x: 0, y: 44, width: 1000, height: 512 },
  gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "contain" },
};

function resolvedSnapshot(): ViewportSnapshot {
  const result = resolveViewport(baseInput);
  if (result.status !== "success") throw new Error("fixture: expected a successful snapshot");
  return result.snapshot;
}

describe("resolveRenderViewportFit", () => {
  const screenConfig = { width: 1000, height: 600 };
  const viewportWidth = 800;
  const viewportHeight = 600;

  it("uses the snapshot transform when the snapshot is fresh (matching screen dims and DPR)", () => {
    const snapshot = resolvedSnapshot();
    const fit = resolveRenderViewportFit(snapshot, screenConfig, viewportWidth, viewportHeight, 2);

    expect(fit.scale).toBe(snapshot.game.scale);
    expect(fit.scaleX).toBe(snapshot.game.scaleX);
    expect(fit.scaleY).toBe(snapshot.game.scaleY);
    expect(fit.offsetX).toBe(snapshot.game.letterboxOffsetX);
    expect(fit.offsetY).toBe(snapshot.game.letterboxOffsetY);
  });

  it("preserves the snapshot's aspect-ratio policy (cover/stretch) while fresh", () => {
    const cover = resolveViewport({
      ...baseInput,
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "cover" },
    });
    if (cover.status !== "success") throw new Error("fixture: cover snapshot");
    const fit = resolveRenderViewportFit(cover.snapshot, screenConfig, viewportWidth, viewportHeight, 2);
    // Cover may crop vertically; a rebuild from screenConfig would default to contain.
    expect(fit).toEqual({
      scale: cover.snapshot.game.scale,
      scaleX: cover.snapshot.game.scaleX,
      scaleY: cover.snapshot.game.scaleY,
      offsetX: cover.snapshot.game.letterboxOffsetX,
      offsetY: cover.snapshot.game.letterboxOffsetY,
    });
    expect(fit.offsetY).toBeLessThanOrEqual(0);
  });

  it("falls back to computeViewportFit when the snapshot screen width no longer matches", () => {
    const stale = resolvedSnapshot();
    const resized = { width: 960, height: 600 };
    const fit = resolveRenderViewportFit(stale, resized, viewportWidth, viewportHeight, 2);

    expect(fit).toEqual(computeViewportFit(resized, viewportWidth, viewportHeight));
    expect(fit.offsetX).not.toBe(stale.game.letterboxOffsetX);
  });

  it("falls back when the snapshot screen height no longer matches", () => {
    const stale = resolvedSnapshot();
    const resized = { width: 1000, height: 560 };
    const fit = resolveRenderViewportFit(stale, resized, viewportWidth, viewportHeight, 2);

    expect(fit).toEqual(computeViewportFit(resized, viewportWidth, viewportHeight));
  });

  it("falls back when the device pixel ratio changed (retina move)", () => {
    const stale = resolvedSnapshot();
    const fit = resolveRenderViewportFit(stale, screenConfig, viewportWidth, viewportHeight, 1);

    expect(fit).toEqual(computeViewportFit(screenConfig, viewportWidth, viewportHeight));
  });

  it("falls back when the snapshot is missing", () => {
    expect(resolveRenderViewportFit(undefined, screenConfig, viewportWidth, viewportHeight, 2)).toEqual(
      computeViewportFit(screenConfig, viewportWidth, viewportHeight)
    );
  });

  it("falls back when screenConfig is missing or invalid", () => {
    const snapshot = resolvedSnapshot();
    const identity = { scale: 1, scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };

    expect(resolveRenderViewportFit(snapshot, undefined, viewportWidth, viewportHeight, 2)).toEqual(
      computeViewportFit(undefined, viewportWidth, viewportHeight)
    );
    expect(resolveRenderViewportFit(snapshot, { width: 0, height: 600 }, viewportWidth, viewportHeight, 2)).toEqual(
      identity
    );
    expect(resolveRenderViewportFit(snapshot, screenConfig, viewportWidth, viewportHeight, Number.NaN)).toEqual(
      computeViewportFit(screenConfig, viewportWidth, viewportHeight)
    );
  });

  it("falls back when the snapshot carries zero/invalid screen dimensions", () => {
    const snapshot = resolvedSnapshot();
    const zeroed: ViewportSnapshot = {
      ...snapshot,
      screen: { ...snapshot.screen, width: 0 },
    };
    expect(resolveRenderViewportFit(zeroed, screenConfig, viewportWidth, viewportHeight, 2)).toEqual(
      computeViewportFit(screenConfig, viewportWidth, viewportHeight)
    );
  });

  it("treats sub-half-pixel layout differences as fresh and larger ones as stale", () => {
    const snapshot = resolvedSnapshot();
    const near = resolveRenderViewportFit(snapshot, { width: 1000.4, height: 600 }, viewportWidth, viewportHeight, 2);
    expect(near.offsetX).toBe(snapshot.game.letterboxOffsetX);

    const far = resolveRenderViewportFit(snapshot, { width: 1001, height: 600 }, viewportWidth, viewportHeight, 2);
    expect(far).toEqual(computeViewportFit({ width: 1001, height: 600 }, viewportWidth, viewportHeight));
  });

  it("drops the snapshot's cover policy once it is stale and rebuilds with contain", () => {
    const cover = resolveViewport({
      ...baseInput,
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "cover" },
    });
    if (cover.status !== "success") throw new Error("fixture: cover snapshot");

    const freshFit = resolveRenderViewportFit(cover.snapshot, screenConfig, viewportWidth, viewportHeight, 2);
    expect(freshFit.scaleX).toBe(cover.snapshot.game.scaleX);
    expect(freshFit.scaleY).toBe(cover.snapshot.game.scaleY);

    const staleFit = resolveRenderViewportFit(
      cover.snapshot,
      { width: 960, height: 600 },
      viewportWidth,
      viewportHeight,
      2
    );
    // The fallback has no policy argument, so it always rebuilds with "contain"
    // even though the stale snapshot was resolved with "cover".
    expect(staleFit).toEqual(computeViewportFit({ width: 960, height: 600 }, viewportWidth, viewportHeight));
    expect(staleFit.scale).not.toBe(freshFit.scale);
  });

  it("honors the configured policy on the fallback when stale (cover and stretch)", () => {
    const staleScreen = { width: 960, height: 600 };

    const cover = resolveViewport({
      ...baseInput,
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "cover" },
    });
    if (cover.status !== "success") throw new Error("fixture: cover snapshot");
    const staleCover = resolveRenderViewportFit(
      cover.snapshot,
      staleScreen,
      viewportWidth,
      viewportHeight,
      2,
      "cover"
    );
    expect(staleCover).toEqual(computeViewportFit(staleScreen, viewportWidth, viewportHeight, "cover"));
    expect(staleCover.scale).toBe(Math.max(staleScreen.width / viewportWidth, staleScreen.height / viewportHeight));

    const stretch = resolveViewport({
      ...baseInput,
      gameConfig: { referenceWidth: 800, referenceHeight: 600, aspectRatioPolicy: "stretch" },
    });
    if (stretch.status !== "success") throw new Error("fixture: stretch snapshot");
    const staleStretch = resolveRenderViewportFit(
      stretch.snapshot,
      staleScreen,
      viewportWidth,
      viewportHeight,
      2,
      "stretch"
    );
    expect(staleStretch).toEqual(computeViewportFit(staleScreen, viewportWidth, viewportHeight, "stretch"));
    expect(staleStretch.scaleX).not.toBe(staleStretch.scaleY);
  });

  it("resolves each world's fit from its own ScreenConfig during a scene transition", () => {
    const gameWorld = new World();
    const activeWorld = new World();
    gameWorld.setResource("ScreenConfig", { width: 1000, height: 600, pixelRatio: 2 });
    activeWorld.setResource("ScreenConfig", { width: 960, height: 540, pixelRatio: 2 });

    const gameScreen = gameWorld.getResource<{ width: number; height: number; pixelRatio?: number }>("ScreenConfig");
    const activeScreen = activeWorld.getResource<{ width: number; height: number; pixelRatio?: number }>("ScreenConfig");
    const snapshotFromGameWorld = resolvedSnapshot();

    const gameFit = resolveRenderViewportFit(snapshotFromGameWorld, gameScreen, viewportWidth, viewportHeight, 2);
    const activeFit = resolveRenderViewportFit(snapshotFromGameWorld, activeScreen, viewportWidth, viewportHeight, 2);

    expect(gameFit).toEqual({
      scale: snapshotFromGameWorld.game.scale,
      scaleX: snapshotFromGameWorld.game.scaleX,
      scaleY: snapshotFromGameWorld.game.scaleY,
      offsetX: snapshotFromGameWorld.game.letterboxOffsetX,
      offsetY: snapshotFromGameWorld.game.letterboxOffsetY,
    });
    expect(activeFit).toEqual(computeViewportFit(activeScreen, viewportWidth, viewportHeight));
    expect(activeFit).not.toEqual(gameFit);
  });

  it("treats a re-published old ScreenConfig as stale against the resized/DPR-changed surface", () => {
    // Model: after a resize the snapshot is resolved for 960x540 @ dpr 2, but a
    // cached canvasSizeRef from before the resize is re-published as ScreenConfig.
    const resized = resolveViewport({
      ...baseInput,
      screen: { x: 0, y: 0, width: 960, height: 540, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
      surface: { pixelWidth: 1920, pixelHeight: 1080, pixelRatio: 2 },
      availableRegion: { x: 0, y: 0, width: 960, height: 540 },
    });
    if (resized.status !== "success") throw new Error("fixture: resized snapshot");

    const oldScreenConfig = { width: 1000, height: 600 };
    expect(resolveRenderViewportFit(resized.snapshot, oldScreenConfig, viewportWidth, viewportHeight, 2)).toEqual(
      computeViewportFit(oldScreenConfig, viewportWidth, viewportHeight)
    );

    // Same dimensions but a stale retained pixel ratio after a monitor move.
    expect(resolveRenderViewportFit(resolvedSnapshot(), screenConfig, viewportWidth, viewportHeight, 1.5)).toEqual(
      computeViewportFit(screenConfig, viewportWidth, viewportHeight)
    );
  });
});

describe("screenToGame bounds contract", () => {
  it("maps points inside the game rect and round-trips through the snapshot transform", () => {
    const snapshot = resolvedSnapshot();
    // game.x = 0 + offsetX, game.y = 44 + offsetY, scale = 512/600 for the fixture.
    const g = snapshot.game;
    const inside = { x: g.x + 100 * g.scaleX, y: g.y + 50 * g.scaleY };

    const local = screenToGame(inside, snapshot);
    expect(local).not.toBeNull();
    expect(local!.x).toBeCloseTo(100);
    expect(local!.y).toBeCloseTo(50);
  });

  it("accepts the game-rect borders inclusively", () => {
    const snapshot = resolvedSnapshot();
    const g = snapshot.game;

    const topLeft = screenToGame({ x: g.x, y: g.y }, snapshot);
    expect(topLeft).not.toBeNull();
    expect(topLeft!.x).toBeCloseTo(0);
    expect(topLeft!.y).toBeCloseTo(0);

    const bottomRight = screenToGame(
      { x: g.x + g.referenceWidth * g.scaleX, y: g.y + g.referenceHeight * g.scaleY },
      snapshot
    );
    expect(bottomRight).not.toBeNull();
    expect(bottomRight!.x).toBeCloseTo(g.referenceWidth);
    expect(bottomRight!.y).toBeCloseTo(g.referenceHeight);
  });

  it("returns null for points in letterbox bands and beyond each edge", () => {
    const snapshot = resolvedSnapshot();
    const g = snapshot.game;

    // Letterbox band to the left of the game rect (game.x > 0 for this fixture).
    expect(g.x).toBeGreaterThan(0);
    expect(screenToGame({ x: g.x - 1, y: g.y + 10 }, snapshot)).toBeNull();
    // Past the right edge.
    expect(screenToGame({ x: g.x + g.referenceWidth * g.scaleX + 1, y: g.y + 10 }, snapshot)).toBeNull();
    // Above the game rect (availableRegion y offset = 44).
    expect(screenToGame({ x: g.x + 10, y: g.y - 1 }, snapshot)).toBeNull();
    // Below the bottom edge.
    expect(screenToGame({ x: g.x + 10, y: g.y + g.referenceHeight * g.scaleY + 1 }, snapshot)).toBeNull();
  });

  it("returns null for non-finite input points or unusable scales", () => {
    const snapshot = resolvedSnapshot();
    const g = snapshot.game;
    const inside = { x: g.x + 10, y: g.y + 10 };

    expect(screenToGame({ x: Number.NaN, y: 0 }, snapshot)).toBeNull();
    expect(screenToGame({ x: 0, y: Number.POSITIVE_INFINITY }, snapshot)).toBeNull();
    expect(screenToGame(inside, { ...snapshot, game: { ...g, scaleX: 0 } })).toBeNull();
    expect(screenToGame(inside, { ...snapshot, game: { ...g, scaleY: -1 } })).toBeNull();
  });
});
