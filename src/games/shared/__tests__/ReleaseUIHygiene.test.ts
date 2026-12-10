import fs from "node:fs";
import path from "node:path";
import { en } from "../../../locales/en";
import { es } from "../../../locales/es";

const ROOT_DIR = path.resolve(__dirname, "../../../..");

describe("Release UI & i18n hygiene", () => {
  it("gates the VFX Visual Lab developer tool button behind __DEV__ in the home menu", () => {
    const homeSource = fs.readFileSync(path.join(ROOT_DIR, "src/app/index.tsx"), "utf8");
    expect(homeSource).toMatch(/\{__DEV__\s*&&\s*\([\s\S]*VFX VISUAL LAB/);
    expect(homeSource).not.toContain("accessibilityHint={`Launches the ");
  });

  it("does not hardcode Spanish tutorial or level-set copy in the platformer screen", () => {
    const platformerSource = fs.readFileSync(path.join(ROOT_DIR, "src/app/platformer/index.tsx"), "utf8");
    expect(platformerSource).not.toContain("¿Seguro? Saltarás el tutorial");
    expect(platformerSource).not.toContain(">SALTAR TUTORIAL<");
    expect(platformerSource).not.toContain("TUTORIAL · SEGMENTO");
    expect(platformerSource).not.toContain('title: "CAMPAÑA (1–4)"');
  });

  it("provides matching en and es locale entries for platformer onboarding, level sets, and launch hint", () => {
    const requiredPlatformerKeys = [
      "start_run_hint",
      "onboarding_segment",
      "skip_confirm_prompt",
      "skip_confirm_yes",
      "skip_confirm_no",
      "skip_confirm_yes_label",
      "skip_confirm_no_label",
      "skip_tutorial",
      "skip_tutorial_label",
    ] as const;

    for (const key of requiredPlatformerKeys) {
      expect(en.platformer[key].trim().length).toBeGreaterThan(0);
      expect(es.platformer[key].trim().length).toBeGreaterThan(0);
    }

    const levelSetKeys = Object.keys(en.platformer.level_sets) as Array<keyof typeof en.platformer.level_sets>;
    expect(levelSetKeys.length).toBe(14);
    for (const key of levelSetKeys) {
      expect(en.platformer.level_sets[key].trim().length).toBeGreaterThan(0);
      expect(es.platformer.level_sets[key].trim().length).toBeGreaterThan(0);
    }

    expect(en.accessibility.launch_game_hint).toContain("{game}");
    expect(es.accessibility.launch_game_hint).toContain("{game}");
  });
});
