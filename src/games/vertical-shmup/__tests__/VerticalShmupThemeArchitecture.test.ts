import { resolveVerticalShmupTheme, classicTheme } from "../mods/registry";
import { SHMUP_COLOR_TOKENS } from "../rendering/ShmupColorTokens";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SHMUP_THEME_OPTIONS } from "../presentation/themeOptions";

describe("Vertical Shmup theme tokens (Lote C)", () => {
  it("wraps existing SHMUP_COLOR_TOKENS", () => {
    expect(resolveVerticalShmupTheme()).toBe(classicTheme);
    expect(classicTheme.tokens).toBe(SHMUP_COLOR_TOKENS);
    expect(classicTheme.tokens.player.primary).toBeDefined();
    expect(classicTheme.tokens.bullet.warm).toBeDefined();
  });

  it("is presentation-only", () => {
    expect("registerSystems" in classicTheme).toBe(false);
  });
});

describe("Vertical Shmup presentation architecture", () => {
  it("uses the platform-aware shadow helper instead of deprecated React Native Web props", () => {
    const styleFiles = [
      "ShmupHUD.tsx",
      "ShmupTitleScreen.tsx",
      "ShmupPauseOverlay.tsx",
      "ShmupResultsScreen.tsx",
    ];
    const legacyProperties = ["textShadowColor:", "textShadowOffset:", "textShadowRadius:"];

    for (const file of styleFiles) {
      const source = readFileSync(resolve(__dirname, "../presentation", file), "utf8");
      for (const property of legacyProperties) {
        expect(source).not.toContain(property);
      }
    }
  });

  it("keeps non-screen theme data outside the Expo Router route directory", () => {
    const routeModule = resolve(__dirname, "../../../app/vertical-shmup/themeOptions.ts");
    expect(existsSync(routeModule)).toBe(false);
    expect(SHMUP_THEME_OPTIONS.map((option) => option.key)).toEqual(["sumi-e", "aerial-fantasy"]);
  });

  it("keeps presentation components decoupled from app localization hooks (ADR-026)", () => {
    const presentationFiles = [
      "ShmupHUD.tsx",
      "ShmupModeSelect.tsx",
      "ShmupPauseOverlay.tsx",
      "ShmupRankingScreen.tsx",
      "ShmupResultsScreen.tsx",
      "ShmupSettingsScreen.tsx",
      "ShmupTitleScreen.tsx",
    ];

    for (const file of presentationFiles) {
      const source = readFileSync(resolve(__dirname, "../presentation", file), "utf8");
      expect(source).not.toContain("useTranslation");
      expect(source).not.toContain("I18nService");
    }
  });
});
