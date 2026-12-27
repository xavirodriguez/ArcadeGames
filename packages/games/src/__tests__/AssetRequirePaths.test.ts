import * as fs from "fs";
import * as path from "path";

/**
 * Regression guard for asset references inside @arcadekernel/games.
 *
 * E2E broke when `AsteroidsGame.ts` was moved from `src/games/asteroids/` into
 * `packages/games/src/asteroids/` without updating its relative
 * `require("../../../assets/ship.png")`: Metro failed to bundle the web app and
 * all Playwright groups timed out waiting for the dev server.
 *
 * This test statically resolves every relative `require()` of a media asset in
 * `packages/games/src` and fails when the target file does not exist.
 */

const SRC_ROOT = path.resolve(__dirname, "..");
const ASSET_EXTENSIONS = /\.(png|jpe?g|gif|webp|svg|wav|mp3|ogg|m4a|ttf|otf|woff2?)$/i;
const RELATIVE_ASSET_REQUIRE = /require\(\s*["'](\.[^"']+\.(?:png|jpe?g|gif|webp|svg|wav|mp3|ogg|m4a|ttf|otf|woff2?))["']\s*\)/gi;

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "__tests__") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.tsx?$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe("packages/games asset require paths", () => {
  it("every relative asset require resolves to an existing file", () => {
    const missing: string[] = [];
    for (const file of collectSourceFiles(SRC_ROOT)) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(RELATIVE_ASSET_REQUIRE)) {
        const raw = match[1];
        if (!ASSET_EXTENSIONS.test(raw)) continue;
        const resolved = path.resolve(path.dirname(file), raw);
        if (!fs.existsSync(resolved)) {
          missing.push(`${path.relative(SRC_ROOT, file)} -> ${raw}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
