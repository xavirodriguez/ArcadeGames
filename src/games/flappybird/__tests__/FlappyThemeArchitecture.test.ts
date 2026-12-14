import fs from "fs";
import path from "path";
import { OFFICE_PAPER_THEME_ID } from "../theme/FlappyThemeShared";
import {
  resolveFlappyTheme,
  resolveFlappyCanvasVisuals,
  resolveFlappySkiaVisuals,
  neonThemeModule,
  officePaperThemeModule
} from "../mods/registry";
import { drawOfficePaperBird } from "../mods/officePaper/OfficePaperCanvasVisuals";
import { drawSkiaOfficePaperBird } from "../mods/officePaper/OfficePaperSkiaVisuals";
import { drawFlappyBird } from "../rendering/FlappyBirdCanvasVisuals";
import { drawSkiaFlappyBird } from "../rendering/FlappyBirdSkiaVisuals";

describe("Flappy Bird theme presentation separation", () => {
  it("resolves neon as default and office-paper by concept-pack id", () => {
    expect(resolveFlappyTheme(undefined)).toBe(neonThemeModule);
    expect(resolveFlappyTheme("default")).toBe(neonThemeModule);
    expect(resolveFlappyTheme("neon")).toBe(neonThemeModule);
    expect(resolveFlappyTheme(OFFICE_PAPER_THEME_ID)).toBe(officePaperThemeModule);
    expect(resolveFlappyTheme({ conceptPack: { id: OFFICE_PAPER_THEME_ID } } as never)).toBe(
      officePaperThemeModule
    );
  });

  it("provides complete independent background effects for both themes and backends", () => {
    for (const module of [neonThemeModule, officePaperThemeModule]) {
      expect(typeof module.canvas.screenBackground.draw).toBe("function");
      expect(typeof module.canvas.viewportBackground.draw).toBe("function");
      expect(typeof module.skia.screenBackground.draw).toBe("function");
      expect(typeof module.skia.viewportBackground.draw).toBe("function");
      expect(module.canvas.screenBackground).not.toBe(module.canvas.viewportBackground);
      expect(module.skia.screenBackground).not.toBe(module.skia.viewportBackground);
    }
  });

  it("preserves legacy resolveFlappyCanvasVisuals / resolveFlappySkiaVisuals APIs", () => {
    expect(resolveFlappyCanvasVisuals(OFFICE_PAPER_THEME_ID).drawBird).toBe(drawOfficePaperBird);
    expect(resolveFlappySkiaVisuals(OFFICE_PAPER_THEME_ID).drawBird).toBe(drawSkiaOfficePaperBird);
    expect(resolveFlappyCanvasVisuals("neon").drawBird).toBe(drawFlappyBird);
    expect(resolveFlappySkiaVisuals(undefined).drawBird).toBe(drawSkiaFlappyBird);
    expect(resolveFlappyCanvasVisuals(OFFICE_PAPER_THEME_ID).scrollingBackground).toBe(
      officePaperThemeModule.canvas.viewportBackground
    );
    expect(resolveFlappySkiaVisuals("neon").scrollingBackground).toBe(
      neonThemeModule.skia.viewportBackground
    );
  });

  it("updates the shared visual particle pool only from the viewport passes", () => {
    const passPairs = [
      ["../rendering/FlappyBirdCanvasVisuals.ts", "scrollingScreenBackgroundEffect", "scrollingViewportBackgroundEffect"],
      ["../rendering/FlappyBirdSkiaVisuals.ts", "scrollingSkiaScreenBackgroundEffect", "scrollingSkiaViewportBackgroundEffect"],
      ["../mods/officePaper/OfficePaperCanvasVisuals.ts", "scrollingOfficePaperScreenBackgroundEffect", "scrollingOfficePaperViewportBackgroundEffect"],
      ["../mods/officePaper/OfficePaperSkiaVisuals.ts", "scrollingSkiaOfficePaperScreenBackgroundEffect", "scrollingSkiaOfficePaperViewportBackgroundEffect"]
    ] as const;

    for (const [file, screenEffect, viewportEffect] of passPairs) {
      const source = fs.readFileSync(path.resolve(__dirname, file), "utf8");
      const screenStart = source.indexOf(`export const ${screenEffect}`);
      const viewportStart = source.indexOf(`export const ${viewportEffect}`);
      expect(screenStart).toBeGreaterThanOrEqual(0);
      expect(viewportStart).toBeGreaterThan(screenStart);

      const screenPass = source.slice(screenStart, viewportStart);
      const viewportPass = source.slice(viewportStart);
      expect(screenPass).not.toContain("updateVisualParticles()");
      expect(screenPass).not.toMatch(/draw(?:Canvas|Skia)VisualParticles|draw(?:Canvas|Skia)GlideEnergyBar/);
      expect(viewportPass.match(/updateVisualParticles\(\)/g)).toHaveLength(1);
    }
  });

  it("keeps theme modules free of gameplay system registration", () => {
    expect("registerSystems" in neonThemeModule).toBe(false);
    expect("registerSystems" in officePaperThemeModule).toBe(false);
    const officeSource = fs.readFileSync(
      path.resolve(__dirname, "../mods/officePaper/OfficePaperTheme.ts"),
      "utf-8"
    );
    expect(officeSource).not.toMatch(/System|registerSystems|WorldCommand/);
    const neonSource = fs.readFileSync(
      path.resolve(__dirname, "../mods/neon/NeonTheme.ts"),
      "utf-8"
    );
    expect(neonSource).not.toMatch(/System|registerSystems|WorldCommand/);
  });

  it("does not invent an empty GameplayMod for a pure-presentation aesthetic", () => {
    const officeDir = path.resolve(__dirname, "../mods/officePaper");
    const files = fs.readdirSync(officeDir);
    expect(files.some((f) => /Gameplay/i.test(f))).toBe(false);
  });
});
