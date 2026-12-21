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
  missionRailQuota: number | null;
  missionRailCount: number;
  borderRect: HudBorderDebugInfo | null;
  worldRect: HudWorldDebugInfo | null;
  shipPosition: HudShipPositionInfo | null;
  shellTestIdsPresent: string[];
  controlsLayerPresent: boolean;
  controlsSlotPresent: boolean;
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
      "slot-top-left",
      "slot-center",
      "slot-top-right",
      "slot-canvas",
    ];
    const shellTestIdsPresent = requiredTestIds.filter((id) =>
      Boolean(document.querySelector(`[data-testid="${id}"]`))
    );
    const controlsLayerPresent = Boolean(document.querySelector('[data-testid="shell-controls-layer"]'));
    const controlsSlotPresent = Boolean(document.querySelector('[data-testid="slot-controls"]'));

    const nodes = Array.from(document.querySelectorAll("[data-hud-item]"));
    const slotMissionEl = document.querySelector('[data-testid="slot-mission"]');
    const missionRailQuotaAttr = slotMissionEl?.getAttribute("data-hud-rail-quota");
    const missionRailQuota = missionRailQuotaAttr ? Number(missionRailQuotaAttr) : null;
    const missionRailCount = slotMissionEl ? slotMissionEl.children.length : 0;
    const hudItems: HudItemMeasurement[] = [];
    for (const node of nodes) {
      if (slotMissionEl && slotMissionEl.contains(node)) continue;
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
      missionRailQuota,
      missionRailCount,
      borderRect: debug.getBorderRect(),
      worldRect: debug.getWorldRect(),
      shipPosition: debug.getShipPosition(),
      shellTestIdsPresent,
      controlsLayerPresent,
      controlsSlotPresent,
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
            missionRailQuota: geo.missionRailQuota,
            missionRailCount: geo.missionRailCount,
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
          "slot-top-left",
          "slot-center",
          "slot-top-right",
          "slot-canvas",
        ]);
      });


      test("optional controls layer matches the active controls slot", async () => {
        expect(geo.controlsLayerPresent).toBe(geo.controlsSlotPresent);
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
        expect(geo.hudOverlaps).toEqual([]);
      });

      if (game.id === "asteroids") {
        test("no internal HudPanel overlap (LIFE//01 vs ODISEA-7)", async () => {
          if (geo.internalModuleRect && geo.internalKickerRect) {
            expect(rectsIntersect(geo.internalModuleRect, geo.internalKickerRect)).toBe(false);
          } else {
            expect(geo.internalModuleRect).toBeNull();
            expect(geo.internalKickerRect).toBeNull();
          }
          const ids = geo.hudItems.map((item) => item.id);
          expect(ids).toContain("hud-lives");
          expect(ids).toContain("hud-score");
          expect(ids).toContain("back-button");
        });

        test("mission widget does not intersect any HUD panel", async () => {
          expect(geo.missionRect).not.toBeNull();
          if (!geo.missionRect) return;
          const cuts = geo.hudItems
            .filter((item) => rectsIntersect(geo.missionRect!, item.rect))
            .map((item) => item.id);
          expect(cuts).toEqual([]);
          if (geo.missionRailQuota !== null) {
            expect(geo.missionRailCount).toBeLessThanOrEqual(geo.missionRailQuota);
          }
        });

        test("ship spawns inside world bounds", async () => {
          expect(geo.shipPosition).not.toBeNull();
          if (!geo.shipPosition) return;
          expect(geo.shipPosition.inBounds).toBe(true);
          expect(geo.shipPosition.worldX).toBe(geo.shipPosition.worldWidth / 2);
          expect(geo.shipPosition.worldY).toBe(geo.shipPosition.worldHeight / 2);
        });
      }

      if (game.id === "tower-defense") {
        test("toast renders inside HudAlertRail without overlapping HUD items", async () => {
          const buildButton = page.getByText("CONSTRUIR", { exact: true });
          await expect(buildButton).toBeVisible();
          await buildButton.click();
          const toast = page.getByTestId("td-rail-toast");
          await expect(toast).toBeVisible();

          const toastCheck = await page.evaluate(() => {
            const slotMission = document.querySelector('[data-testid="slot-mission"]');
            const toastEl = document.querySelector('[data-testid="td-rail-toast"]');
            if (!slotMission || !toastEl) return null;
            const tr = toastEl.getBoundingClientRect();
            const sr = slotMission.getBoundingClientRect();
            const eps = 0.5;
            const overlaps: string[] = [];
            for (const item of Array.from(document.querySelectorAll("[data-hud-item]"))) {
              if (slotMission.contains(item)) continue;
              const r = item.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) continue;
              if (tr.left < r.right - eps && tr.right > r.left + eps && tr.top < r.bottom - eps && tr.bottom > r.top + eps) {
                overlaps.push(item.getAttribute("data-hud-item") ?? "unknown");
              }
            }
            return {
              insideRail: slotMission.contains(toastEl),
              toastHeight: tr.height,
              railTop: sr.top,
              overlaps,
            };
          });
          expect(toastCheck).not.toBeNull();
          expect(toastCheck?.insideRail).toBe(true);
          expect(toastCheck?.overlaps).toEqual([]);
        });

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

const NON_PILOT_GAMES: ReadonlyArray<{ id: string; path: string; startLabels: readonly string[] }> = [
  { id: "arkanoid", path: "/arkanoid", startLabels: ["Solo", "SOLO", "Play"] },
  { id: "centipede", path: "/centipede", startLabels: ["Solo", "SOLO", "Play"] },
  { id: "echorunner", path: "/echorunner", startLabels: ["INICIAR ARCHIVO", "START FILE"] },
  { id: "flappybird", path: "/flappybird", startLabels: ["Solo", "SOLO", "JUGAR"] },
  { id: "frogger", path: "/frogger", startLabels: ["Solo", "SOLO"] },
  { id: "galaxian", path: "/galaxian", startLabels: ["Solo", "SOLO"] },
  { id: "geometrywars", path: "/geometrywars", startLabels: ["Solo", "SOLO"] },
  { id: "hitandrun", path: "/hitandrun", startLabels: ["INICIAR ARCHIVO", "START FILE"] },
  { id: "outrun", path: "/outrun", startLabels: ["DRIVE"] },
  { id: "platformer", path: "/platformer", startLabels: ["INICIAR NIVEL", "START LEVEL"] },
  { id: "pong", path: "/pong", startLabels: ["Modo Local", "vs AI", "Local 2P"] },
  { id: "racing", path: "/racing", startLabels: ["RACE"] },
  { id: "space-invaders", path: "/space-invaders", startLabels: ["Solo", "SOLO"] },
  { id: "vertical-shmup", path: "/vertical-shmup", startLabels: ["START MISSION"] },
];

for (const vp of [VIEWPORTS[2], VIEWPORTS[0]]) {
  test(`report-only: measure header overlaps across the 14 non-pilot games @ ${vp.name}`, async ({
    browser,
  }) => {
    test.skip(
      process.env.HUD_REPORT_ALL_GAMES !== "true",
      "Report-only 14-game sweep runs when HUD_REPORT_ALL_GAMES=true"
    );
    test.setTimeout(360000);

    const report: Array<{
      game: string;
      viewport: string;
      slotOverlaps: string[];
      itemOverlaps: string[];
    }> = [];

    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.deviceScaleFactor,
    });
    const page = await context.newPage();

    for (const game of NON_PILOT_GAMES) {
      await page.goto(game.path, { waitUntil: "domcontentloaded", timeout: 120000 });
      for (let i = 0; i < 40; i++) {
        const headerVisible = await page
          .locator('[data-testid="shell-header-layer"]')
          .isVisible()
          .catch(() => false);
        const canvasVisible = await page.locator("canvas").first().isVisible().catch(() => false);
        if (headerVisible && canvasVisible) break;
        for (const label of game.startLabels) {
          const byRole = page.getByRole("button", { name: new RegExp(`^${label}$`, "i") }).first();
          if (await byRole.isVisible().catch(() => false)) {
            await byRole.scrollIntoViewIfNeeded().catch(() => {});
            await byRole.click();
            await page.waitForTimeout(300);
            break;
          }
          const byText = page.getByText(label, { exact: true }).first();
          if (await byText.isVisible().catch(() => false)) {
            await byText.scrollIntoViewIfNeeded().catch(() => {});
            await byText.click();
            await page.waitForTimeout(300);
            break;
          }
        }
        await page.waitForTimeout(250);
      }

      const measurement = await page.evaluate(() => {
        const intersect = (a: HudDebugRect, b: HudDebugRect): boolean =>
          a.left < b.right - 0.5 &&
          a.right > b.left + 0.5 &&
          a.top < b.bottom - 0.5 &&
          a.bottom > b.top + 0.5;
        const toRect = (el: Element): HudDebugRect => {
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        const slotIds = ["slot-top-left", "slot-center", "slot-top-right"];
        const slots: Array<{ id: string; rect: HudDebugRect }> = [];
        const items: Array<{ slot: string; label: string; rect: HudDebugRect }> = [];
        for (const id of slotIds) {
          const slotEl = document.querySelector(`[data-testid="${id}"]`);
          if (!slotEl) continue;
          const sr = toRect(slotEl);
          if (sr.width > 0 && sr.height > 0) slots.push({ id, rect: sr });
          for (const child of Array.from(slotEl.children)) {
            const cr = toRect(child);
            if (cr.width > 0 && cr.height > 0) {
              const txt = (child.textContent || "").trim().slice(0, 32).replace(/\s+/g, " ");
              items.push({ slot: id, label: txt || child.getAttribute("aria-label") || "node", rect: cr });
            }
          }
        }
        const slotOverlaps: string[] = [];
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            if (intersect(slots[i].rect, slots[j].rect)) slotOverlaps.push(`${slots[i].id} x ${slots[j].id}`);
          }
        }
        const itemOverlaps: string[] = [];
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            if (intersect(items[i].rect, items[j].rect)) {
              itemOverlaps.push(`${items[i].slot}:${items[i].label} x ${items[j].slot}:${items[j].label}`);
            }
          }
        }
        return { slotOverlaps, itemOverlaps };
      });
      report.push({ game: game.id, viewport: vp.name, ...measurement });
    }
    await context.close();

    console.log(`NON_PILOT_14_REPORT_${vp.name}>>>${JSON.stringify(report)}<<<`);
    expect(report).toHaveLength(NON_PILOT_GAMES.length);
  });
}


test("Asteroids renders its controls shell for coarse-pointer clients", async ({ browser }) => {
  test.setTimeout(120000);
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();

  try {
    await openPilotGame(page, GAMES[0], VIEWPORTS[0]);
    await expect(page.getByTestId("shell-controls-layer")).toBeVisible();
    await expect(page.getByTestId("slot-controls")).toBeVisible();
  } finally {
    await context.close();
  }
});
