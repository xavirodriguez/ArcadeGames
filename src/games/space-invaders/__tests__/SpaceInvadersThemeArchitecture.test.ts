import fs from "fs";
import path from "path";
import type { RenderContext, Renderer } from "@arcadekernel/core";
import { aquiHayDragonesConceptPack } from "../../../theme/conceptPacks/aquiHayDragonesConceptPack";
import {
  resolveSpaceInvadersGameplayMod,
  resolveSpaceInvadersMod,
  resolveSpaceInvadersTheme
} from "../mods";
import { classicTheme } from "../mods/classic/ClassicTheme";
import { classicGameplayMod } from "@arcadekernel/games";
import { nauticalTheme } from "../mods/nautical/NauticalTheme";
import { nauticalGameplayMod } from "@arcadekernel/games";
import { SpaceInvadersGame } from "@arcadekernel/games";
import { SpaceInvadersGameClient } from "../SpaceInvadersGameClient";
import type { SpaceInvadersComponentRegistry } from "@arcadekernel/games";

describe("Space Invaders theme/gameplay separation", () => {
  it("keeps classic and nautical modules independently resolvable", () => {
    expect(resolveSpaceInvadersTheme("classic")).toBe(classicTheme);
    expect(resolveSpaceInvadersTheme("nautical")).toBe(nauticalTheme);
    expect(resolveSpaceInvadersTheme("aqui_hay_dragones")).toBe(nauticalTheme);
    expect(resolveSpaceInvadersTheme("nautical-chart")).toBe(nauticalTheme);
    expect(resolveSpaceInvadersGameplayMod("classic")).toBe(classicGameplayMod);
    expect(resolveSpaceInvadersGameplayMod("nautical")).toBe(nauticalGameplayMod);
    expect(resolveSpaceInvadersGameplayMod(aquiHayDragonesConceptPack)).toBe(nauticalGameplayMod);
  });

  it("preserves the legacy combined mod resolver", () => {
    expect(resolveSpaceInvadersMod("nautical").id).toBe("nautical");
    expect(resolveSpaceInvadersMod(aquiHayDragonesConceptPack).theme).toBe(nauticalTheme);
    expect(resolveSpaceInvadersMod("classic").gameplay).toBe(classicGameplayMod);
  });

  it("keeps presentation modules free of simulation-system registration", () => {
    expect("registerSystems" in nauticalTheme).toBe(false);
    expect("registerDrawers" in nauticalGameplayMod).toBe(false);
    const source = fs.readFileSync(path.resolve(__dirname, "../mods/nautical/NauticalTheme.ts"), "utf-8");
    expect(source).not.toContain("NauticalWindSystem");
    expect(source).not.toContain("IslandErosionSystem");
  });

  it("leaves Nautical simulation systems in the gameplay module", () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, "../../../../packages/games/src/space-invaders/mods/nautical/NauticalGameplayMod.ts"),
      "utf-8"
    );
    expect(source).toContain("NauticalWindSystem");
    expect(source).toContain("IslandErosionSystem");
    expect(source).not.toContain("registerNauticalChartCanvasEffects");
  });

  it("keeps SpaceInvadersGame and gameplayRegistry free of static presentation/sprite imports", () => {
    const gameSource = fs.readFileSync(
      path.resolve(__dirname, "../../../../packages/games/src/space-invaders/SpaceInvadersGame.ts"),
      "utf-8"
    );
    expect(gameSource).toContain('from "./mods/gameplayRegistry"');
    expect(gameSource).not.toMatch(/import\s+\{[^}]*\}\s+from\s+["']\.\/mods["']/);
    expect(gameSource).not.toContain("NauticalTheme");

    const gameplayRegistrySource = fs.readFileSync(
      path.resolve(__dirname, "../../../../packages/games/src/space-invaders/mods/gameplayRegistry.ts"),
      "utf-8"
    );
    expect(gameplayRegistrySource).not.toContain("NauticalTheme");
    expect(gameplayRegistrySource).not.toContain("SpriteRegistry");
    expect(gameplayRegistrySource).not.toContain("rendering/");
  });

  it("skips SpaceInvadersThemeModule in headless mode while resolving it in non-headless mode and initializeRenderer", async () => {
    const headlessGame = new SpaceInvadersGame({
      headless: true,
      gameOptions: { seed: 1234, mod: "nautical" }
    });
    await headlessGame.init();
    expect(headlessGame.getWorld().getResource("GameplayMod")).toBe(nauticalGameplayMod);
    expect(headlessGame.getWorld().getResource("SpaceInvadersThemeModule")).toBeUndefined();

    const registeredShapes = new Set<string>();
    const registeredEffects = new Set<string>();
    const fakeRenderer: Renderer<SpaceInvadersComponentRegistry, RenderContext> = {
      type: "canvas",
      render: () => {},
      registerShape: (shape: string) => {
        registeredShapes.add(shape);
      },
      registerBackgroundEffect: (name: string) => {
        registeredEffects.add(name);
      }
    };

    // Simulación pura (sin hook de presentación registrado): no-op por diseño.
    await headlessGame.initializeRenderer(fakeRenderer);
    expect(registeredShapes.has("sea_dragon")).toBe(false);
    expect(registeredEffects.has("parchment_chart")).toBe(false);
    headlessGame.destroy();

    const visualGame = new SpaceInvadersGameClient({
      headless: false,
      gameOptions: { seed: 1234, mod: "nautical" }
    });
    await visualGame.init();
    expect(visualGame.getWorld().getResource("GameplayMod")).toBe(nauticalGameplayMod);
    expect(visualGame.getWorld().getResource("SpaceInvadersThemeModule")).toBe(nauticalTheme);

    await visualGame.initializeRenderer(fakeRenderer);
    expect(registeredShapes.has("sea_dragon")).toBe(true);
    expect(registeredEffects.has("parchment_chart")).toBe(true);
    visualGame.destroy();
  });
});
