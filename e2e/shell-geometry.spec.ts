import { test, expect, type BrowserContext, type CDPSession, type Page } from "@playwright/test";
import type {
  HudBorderDebugInfo,
  HudDebugRect,
  HudE2EDebugApi,
  HudShipPositionInfo,
  HudTapCellInfo,
  HudWorldDebugInfo,
} from "../src/debug/HudE2EDebug";
import { createIsoConfig, worldToIso } from "../src/games/tower-defense/rendering/IsoProjection";
import { cellCenter } from "../src/games/tower-defense/MapUtils";
import towerDefenseConfigRaw from "../src/games/tower-defense/config/tower-defense.json";
import type { TowerDefenseConfig } from "../src/games/tower-defense/types/TowerDefenseConfigSchema";

interface HudDebugWindow extends Window {
  __hudDebug?: HudE2EDebugApi;
}

interface ViewportSpec {
  name: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
}

interface GameSpec {
  id: "asteroids" | "tower-defense";
  url: string;
  needsStartClick: boolean;
}

interface HudItemMeasurement {
  id: string;
  rect: HudDebugRect;
}

interface ShellGeometrySnapshot {
  innerWidth: number;
  innerHeight: number;
  scrollWidth: number;
  canvasRect: HudDebugRect | null;
  insetRect: HudDebugRect | null;
  hudItems: HudItemMeasurement[];
  hudOverlaps: Array<{ a: string; b: string }>;
  internalModuleRect: HudDebugRect | null;
  internalKickerRect: HudDebugRect | null;
  missionRect: HudDebugRect | null;
  borderRect: HudBorderDebugInfo | null;
  worldRect: HudWorldDebugInfo | null;
  shipPosition: HudShipPositionInfo | null;
  shellTestIdsPresent: string[];
}

const VIEWPORTS: readonly ViewportSpec[] = [
  { name: "844x390", width: 844, height: 390, deviceScaleFactor: 1 },
  { name: "1288x612@2x", width: 1288, height: 612, deviceScaleFactor: 2 },
  { name: "1440x900", width: 1440, height: 900, deviceScaleFactor: 1 },
  { name: "2560x1080", width: 2560, height: 1080, deviceScaleFactor: 1 },
];

const GAMES: readonly GameSpec[] = [
  {
    id: "asteroids",
    url: "/asteroids?seed=12345&isDaily=true",
    needsStartClick: false,
  },
  {
    id: "tower-defense",
    url: "/tower-defense?seed=12345",
    needsStartClick: true,
  },
];

const TD_CONFIG = towerDefenseConfigRaw as TowerDefenseConfig;
const TD_LAYOUT = {
  stepX: TD_CONFIG.CELL_SIZE,
  stepY: TD_CONFIG.CELL_SIZE,
  offsetX: TD_CONFIG.GRID_OFFSET_X,
  offsetY: TD_CONFIG.GRID_OFFSET_Y,
};
const TD_ISO = createIsoConfig(TD_CONFIG);

function rectsIntersect(a: HudDebugRect, b: HudDebugRect): boolean {
  const epsilon = 0.5;
  return (
    a.left < b.right - epsilon &&
    a.right > b.left + epsilon &&
    a.top < b.bottom - epsilon &&
    a.bottom > b.top + epsilon
  );
}

async function waitForRenderedFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
}

async function openPilotGame(
  page: Page,
  game: GameSpec,
  viewport: ViewportSpec
): Promise<void> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(game.url, { waitUntil: "domcontentloaded" });

  if (game.needsStartClick) {
    const startButton = page.getByText("JUGAR", { exact: true });
    await expect(startButton).toBeVisible({ timeout: 30000 });
    await startButton.click();
  }

  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 30000 });
  await page.waitForFunction(
    () => typeof (window as HudDebugWindow).__hudDebug?.getWorldRect === "function",
    undefined,
    { timeout: 30000 }
  );
  await waitForRenderedFrames(page);
}

async function collectShellGeometry(page: Page): Promise<ShellGeometrySnapshot> {
  return page.evaluate(() => {
    const debug = (window as HudDebugWindow).__hudDebug!;
    const toRect = (el: Element | null): HudDebugRect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };

    const requiredTestIds = [
      "shell-inset-container",
      "shell-canvas-layer",
      "shell-header-layer",
      "shell-controls-layer",
      "slot-top-left",
      "slot-center",
      "slot-top-right",
      "slot-canvas",
      "slot-controls",
    ];
    const shellTestIdsPresent = requiredTestIds.filter((id) =>
      Boolean(document.querySelector(`[data-testid="${id}"]`))
    );

    const nodes = Array.from(document.querySelectorAll("[data-hud-item]"));
    const hudItems: HudItemMeasurement[] = [];
    for (const node of nodes) {
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      hudItems.push({
        id: node.getAttribute("data-hud-item") ?? "unknown",
        rect: {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        },
      });
    }

    const hudOverlaps: Array<{ a: string; b: string }> = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[i].contains(nodes[j]) || nodes[j].contains(nodes[i])) continue;
        const ra = nodes[i].getBoundingClientRect();
        const rb = nodes[j].getBoundingClientRect();
        if (ra.width <= 0 || ra.height <= 0 || rb.width <= 0 || rb.height <= 0) continue;
        const eps = 0.5;
        const overlaps =
          ra.left < rb.right - eps &&
          ra.right > rb.left + eps &&
          ra.top < rb.bottom - eps &&
          ra.bottom > rb.top + eps;
        if (overlaps) {
          hudOverlaps.push({
            a: nodes[i].getAttribute("data-hud-item") ?? String(i),
            b: nodes[j].getAttribute("data-hud-item") ?? String(j),
          });
        }
      }
    }

    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      canvasRect: toRect(document.querySelector("canvas")),
      insetRect: toRect(document.querySelector('[data-testid="shell-inset-container"]')),
      hudItems,
      hudOverlaps,
      internalModuleRect: toRect(document.querySelector('[data-testid="hud-module-LIFE//01"]')),
      internalKickerRect: toRect(document.querySelector('[data-testid="hud-kicker"]')),
      missionRect: debug.getMissionHudRect(),
      borderRect: debug.getBorderRect(),
      worldRect: debug.getWorldRect(),
      shipPosition: debug.getShipPosition(),
      shellTestIdsPresent,
    };
  });
}

for (const game of GAMES) {
  for (const viewport of VIEWPORTS) {
    test.describe(`${game.id} @ ${viewport.name}`, () => {
      let context: BrowserContext;
      let page: Page;
      let geo: ShellGeometrySnapshot;

      test.beforeAll(async ({ browser }, testInfo) => {
        testInfo.setTimeout(120000);
        context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          deviceScaleFactor: viewport.deviceScaleFactor,
        });
        page = await context.newPage();
        await openPilotGame(page, game, viewport);
        geo = await collectShellGeometry(page);

        console.log(
          `SHELL_GEO_${game.id}_${viewport.name}>>>${JSON.stringify({
            innerWidth: geo.innerWidth,
            innerHeight: geo.innerHeight,
            scrollWidth: geo.scrollWidth,
            canvasRect: geo.canvasRect,
            insetRect: geo.insetRect,
            hudItems: geo.hudItems,
            hudOverlaps: geo.hudOverlaps,
            internalModuleRect: geo.internalModuleRect,
            internalKickerRect: geo.internalKickerRect,
            missionRect: geo.missionRect,
            borderRect: geo.borderRect,
            worldRect: geo.worldRect,
            shipPosition: geo.shipPosition,
          })}<<<`
        );
      });

      test.afterAll(async () => {
        await context?.close();
      });

      test("shell testids present", async () => {
        expect(geo.shellTestIdsPresent).toEqual([
          "shell-inset-container",
          "shell-canvas-layer",
          "shell-header-layer",
          "shell-controls-layer",
          "slot-top-left",
          "slot-center",
          "slot-top-right",
          "slot-canvas",
          "slot-controls",
        ]);
      });

      test("scrollWidth <= innerWidth", async () => {
        // Known failure F1: tower-defense canvas container overflows horizontally across viewports.
        test.fail(
          game.id === "tower-defense",
          "F1: tower-defense canvas overflow inflates scrollWidth > innerWidth"
        );
        expect(geo.scrollWidth).toBeLessThanOrEqual(geo.innerWidth);
      });

      test("canvas inside viewport", async () => {
        // Known failure F1: tower-defense canvas right edge extends past innerWidth across viewports.
        test.fail(
          game.id === "tower-defense",
          "F1: tower-defense canvas extends beyond viewport right edge"
        );
        expect(geo.canvasRect).not.toBeNull();
        if (!geo.canvasRect) return;
        expect(geo.canvasRect.left).toBeGreaterThanOrEqual(0);
        expect(geo.canvasRect.top).toBeGreaterThanOrEqual(0);
        expect(geo.canvasRect.right).toBeLessThanOrEqual(geo.innerWidth);
        expect(geo.canvasRect.bottom).toBeLessThanOrEqual(geo.innerHeight);
      });

      test("no data-hud-item pair intersects", async () => {
        if (game.id === "asteroids") {
          // Known failure F2: MENU (back-button) overlaps ODISEA-7 (LIFE//01) in asteroids across all viewports.
          test.fail(true, "F2: MENU (back-button) intersects ODISEA-7 (LIFE//01 HudPanel)");
        }
        if (game.id === "tower-defense") {
          // Known failure F1/F2: MENU (back-button) overlaps ENEMIGOS (td-stat-enemies) in tower-defense across all viewports.
          test.fail(true, "F1/F2: MENU (back-button) intersects ENEMIGOS (td-stat-enemies)");
        }
        expect(geo.hudOverlaps).toEqual([]);
      });

      if (game.id === "asteroids") {
        test("no internal HudPanel overlap (LIFE//01 vs ODISEA-7)", async () => {
          // Known failure F2: HudPanel label LIFE//01 intersects absolute moduleCode ODISEA-7 across all viewports.
          test.fail(true, "F2: LIFE//01 intersects ODISEA-7 inside HudPanel");
          expect(geo.internalModuleRect).not.toBeNull();
          expect(geo.internalKickerRect).not.toBeNull();
          if (!geo.internalModuleRect || !geo.internalKickerRect) return;
          expect(rectsIntersect(geo.internalModuleRect, geo.internalKickerRect)).toBe(false);
        });

        test("mission widget does not intersect any HUD panel", async () => {
          // Known failure F2: SharedMissionHUD canvas widget cuts NAV//03 (1288x612@2x) and SCR//02 + NAV//03 (844x390).
          test.fail(
            viewport.name === "844x390" || viewport.name === "1288x612@2x",
            "F2: mission widget intersects HUD panel at 844x390 and 1288x612@2x"
          );
          expect(geo.missionRect).not.toBeNull();
          if (!geo.missionRect) return;
          const cuts = geo.hudItems
            .filter((item) => rectsIntersect(geo.missionRect!, item.rect))
            .map((item) => item.id);
          expect(cuts).toEqual([]);
        });

        test("ship spawns inside world bounds", async () => {
          // Known failure F3: ship spawns from ScreenConfig outside 800x600 world bounds at 2560x1080.
          test.fail(
            viewport.name === "2560x1080",
            "F3: Asteroids ship spawns outside 800x600 world bounds at 2560x1080"
          );
          expect(geo.shipPosition).not.toBeNull();
          if (!geo.shipPosition) return;
          expect(geo.shipPosition.inBounds).toBe(true);
        });
      }

      if (game.id === "tower-defense") {
        test("tap on map corners resolves expected cells", async () => {
          // Known failure F1: tower-defense tap-to-cell projection mismatches actual grid cells across viewports.
          test.fail(true, "F1: tower-defense map corner tap resolves wrong grid cell");
          expect(geo.worldRect).not.toBeNull();
          if (!geo.worldRect) return;

          const corners = [
            { col: 0, row: 0 },
            { col: (TD_CONFIG.GRID_COLS ?? 16) - 1, row: 0 },
            { col: 0, row: (TD_CONFIG.GRID_ROWS ?? 12) - 1 },
            { col: (TD_CONFIG.GRID_COLS ?? 16) - 1, row: (TD_CONFIG.GRID_ROWS ?? 12) - 1 },
          ];

          const mismatches: Array<{
            expected: { col: number; row: number };
            actual: HudTapCellInfo | null;
            clickPoint: { x: number; y: number };
          }> = [];

          for (const expected of corners) {
            const center = cellCenter(expected.col, expected.row, TD_LAYOUT);
            const iso = worldToIso(TD_ISO, center.x, center.y);
            const clickX = geo.worldRect.left + iso.x * geo.worldRect.scale;
            const clickY = geo.worldRect.top + iso.y * geo.worldRect.scale;

            await page.mouse.click(clickX, clickY);
            await waitForRenderedFrames(page);
            const actual = await page.evaluate(
              () => (window as HudDebugWindow).__hudDebug!.getLastTapCell()
            );

            if (!actual || actual.col !== expected.col || actual.row !== expected.row) {
              mismatches.push({
                expected,
                actual,
                clickPoint: { x: clickX, y: clickY },
              });
            }
          }

          console.log(
            `TD_TAP_${viewport.name}>>>${JSON.stringify({ worldRect: geo.worldRect, mismatches })}<<<`
          );
          expect(mismatches).toEqual([]);
        });
      }
    });
  }
}

type SafeAreaInsetsCdpSession = CDPSession & {
  send(
    method: "Emulation.setSafeAreaInsetsOverride",
    params: { insets: { top: number; bottom: number; left: number; right: number } }
  ): Promise<void>;
};

function supportsSafeAreaOverride(cdp: CDPSession): cdp is SafeAreaInsetsCdpSession {
  return typeof cdp.send === "function";
}

test("CDP safe-area insets (47/34) baseline diagnostic on asteroids @ 1440x900", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "CDP safe-area override is Chromium-only");
  test.setTimeout(120000);

  const cdp = await page.context().newCDPSession(page);
  if (!supportsSafeAreaOverride(cdp)) {
    test.skip(true, "CDP session does not expose send()");
    return;
  }
  try {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("wasn't found")) {
      test.skip(true, `CDP Emulation.setSafeAreaInsetsOverride unavailable in this Chromium build: ${message}`);
    }
    throw err;
  }

  await openPilotGame(page, GAMES[0], VIEWPORTS[2]);
  const geo = await collectShellGeometry(page);
  console.log(
    `CDP_INSETS_47_34>>>${JSON.stringify({
      insetRect: geo.insetRect,
      canvasRect: geo.canvasRect,
    })}<<<`
  );
  expect(geo.insetRect).not.toBeNull();
  expect(geo.canvasRect).not.toBeNull();
});
