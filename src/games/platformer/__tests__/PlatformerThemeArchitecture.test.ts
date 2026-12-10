import fs from "fs";
import path from "path";
import { resolvePlatformerTheme, classicTheme, sumiETheme } from "../mods/registry";
import { DEFAULT_ECHO_PALETTE } from "../../shared/rendering/PlatformerSharedVisualUtils";
import { SUMI_E_SEMANTIC_TOKENS } from "../../../theme/sumi-e";

describe("Platformer theme presentation (Lote C)", () => {
  it("resolves classic theme by default without overwriting its shared palette", () => {
    expect(resolvePlatformerTheme()).toBe(classicTheme);
    expect(resolvePlatformerTheme("classic")).toBe(classicTheme);
    expect(classicTheme.tokens).toBe(DEFAULT_ECHO_PALETTE);
  });

  it("resolves the independent sumi-e theme mod without mutating classic", () => {
    expect(resolvePlatformerTheme("sumi-e")).toBe(sumiETheme);
    expect(sumiETheme.id).toBe("sumi-e");
    expect(sumiETheme.hud.panelBackground).toBe(SUMI_E_SEMANTIC_TOKENS.surface.paper);
    expect(sumiETheme.hud.panelText).toBe(SUMI_E_SEMANTIC_TOKENS.text.primary);
    expect(classicTheme.hud.panelBackground).not.toBe(sumiETheme.hud.panelBackground);
  });

  it("does not depend on the echorunner game package", () => {
    const modsRoot = path.resolve(__dirname, "../mods");
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) out.push(...walk(full));
        else out.push(fs.readFileSync(full, "utf-8"));
      }
      return out;
    };
    const sources = walk(modsRoot).join("\n");
    expect(sources).not.toMatch(/games\/echorunner/);
    expect(sources).not.toMatch(/registerSystems/);
  });
});
