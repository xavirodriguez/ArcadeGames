import { SHARED_AUDIO_MANIFEST } from "../AudioEventMap";
import * as fs from "fs";
import * as path from "path";

describe("SHARED_AUDIO_MANIFEST", () => {
  it("has no paths with /public/ prefix", () => {
    for (const asset of SHARED_AUDIO_MANIFEST) {
      expect(asset.path).not.toContain("/public/");
    }
  });

  it("all paths start with /assets/audio/", () => {
    for (const asset of SHARED_AUDIO_MANIFEST) {
      expect(asset.path).toMatch(/^\/assets\/audio\//);
    }
  });

  it("has no duplicate IDs", () => {
    const ids = SHARED_AUDIO_MANIFEST.map((a) => a.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it("includes all 11 racing sounds", () => {
    const racingIds = [
      "engine_idle", "engine_rev", "skid_loop", "nitro_boost", "gear_shift",
      "car_crash", "car_scrape", "car_explosion",
      "race_countdown", "race_go", "checkpoint",
    ];
    const manifestIds = SHARED_AUDIO_MANIFEST.map((a) => a.id);
    for (const id of racingIds) {
      expect(manifestIds).toContain(id);
    }
  });

  it("racing sound assets exist on disk", () => {
    const publicRoot = path.resolve(__dirname, "../../../../../public");
    const racingIds = [
      "engine_idle", "engine_rev", "skid_loop", "nitro_boost", "gear_shift",
      "car_crash", "car_scrape", "car_explosion",
      "race_countdown", "race_go", "checkpoint",
    ];
    const manifest = SHARED_AUDIO_MANIFEST.filter((a) => racingIds.includes(a.id));
    for (const asset of manifest) {
      const relativePath = asset.path.replace(/^\//, "");
      const fullPath = path.join(publicRoot, relativePath);
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(0);
    }
  });

  it("every SHARED_AUDIO_MANIFEST path exists on disk under public/", () => {
    const publicRoot = path.resolve(__dirname, "../../../../../public");
    const missing: string[] = [];
    for (const asset of SHARED_AUDIO_MANIFEST) {
      const relativePath = asset.path.replace(/^\//, "");
      const fullPath = path.join(publicRoot, relativePath);
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).size === 0) {
        missing.push(asset.path);
      }
    }
    expect(missing).toEqual([]);
  });
});
