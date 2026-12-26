import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

/**
 * Guard #2 — Single ownership of `ViewportSnapshot` and `ScreenConfig` world resources.
 *
 * `CanvasRenderer.tsx` (and `GamePresentationShell.ts` / `BaseGame.handleScreenResize`)
 * own publishing `ScreenConfig` and `ViewportSnapshot` from the live surface. Screens
 * under `src/app/**` or game logic modules writing these resources introduce competing
 * writers that desynchronize rendering and pointer coordinate mapping.
 */

const ROOT_DIR = path.resolve(__dirname, "..");

const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "compiled-js",
  ".turbo",
  "temp",
  "coverage",
  ".expo",
]);

export type ViewportResourceName = "ViewportSnapshot" | "ScreenConfig";

export const AUTHORIZED_VIEWPORT_SNAPSHOT_WRITERS = new Set([
  "components/CanvasRenderer.tsx",
  "packages/core/src/runtime/GamePresentationShell.ts",
]);

export const AUTHORIZED_SCREEN_CONFIG_WRITERS = new Set([
  "components/CanvasRenderer.tsx",
  "packages/core/src/runtime/GamePresentationShell.ts",
  "packages/core/src/runtime/BaseGame.ts",
]);

/**
 * Temporary explicit allowlist for pre-existing scene/campaign `ScreenConfig` writers
 * outside `src/app/**`. Removal condition: migrate each legacy scene to rely strictly on
 * `GameConfig.viewportWidth`/`viewportHeight` and `CanvasRenderer` surface publishing.
 */
export const LEGACY_SCREEN_CONFIG_ALLOWLIST = new Set([
  "packages/games/src/geometrywars/scenes/GeometryWarsGameScene.ts",
  "packages/games/src/space-invaders/scenes/SpaceInvadersGameScene.ts",
  "src/games/asteroids/campaign20/AsteroidsCampaignGame.ts",
  "src/games/vertical-shmup/scenes/ShmupGameScene.ts",
]);

export interface ViewportOwnershipViolation {
  file: string;
  line: number;
  resource: ViewportResourceName;
  detail: string;
}

export interface SourceInput {
  file: string;
  text: string;
}

function normalizePath(file: string): string {
  return file.split(path.sep).join("/");
}

function isTestSource(file: string): boolean {
  const normalized = normalizePath(file);
  return (
    normalized.includes("/__tests__/") ||
    normalized.endsWith(".test.ts") ||
    normalized.endsWith(".test.tsx") ||
    normalized.endsWith(".spec.ts") ||
    normalized.endsWith(".spec.tsx")
  );
}

function isAllowedWriter(file: string, resource: ViewportResourceName): boolean {
  if (resource === "ViewportSnapshot") {
    return AUTHORIZED_VIEWPORT_SNAPSHOT_WRITERS.has(file);
  }
  return (
    AUTHORIZED_SCREEN_CONFIG_WRITERS.has(file) ||
    LEGACY_SCREEN_CONFIG_ALLOWLIST.has(file)
  );
}

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

export function findViewportOwnershipViolations(sources: SourceInput[]): ViewportOwnershipViolation[] {
  const violations: ViewportOwnershipViolation[] = [];

  for (const source of sources) {
    const normalizedFile = normalizePath(source.file);
    const kind = normalizedFile.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(
      source.file,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      kind
    );

    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "setResource" &&
        node.arguments.length >= 1
      ) {
        const firstArg = node.arguments[0];
        if (ts.isStringLiteral(firstArg) || ts.isNoSubstitutionTemplateLiteral(firstArg)) {
          const resourceName = firstArg.text;
          if (resourceName === "ViewportSnapshot" || resourceName === "ScreenConfig") {
            if (!isAllowedWriter(normalizedFile, resourceName)) {
              violations.push({
                file: normalizedFile,
                line: lineOf(sourceFile, node),
                resource: resourceName,
                detail:
                  `Unauthorized setResource("${resourceName}", …); only CanvasRenderer / ` +
                  `GamePresentationShell may publish live viewport resources.`,
              });
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return violations;
}

function getAllSourceFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  for (const entry of fs.readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, entry);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry)) {
        getAllSourceFiles(fullPath, arrayOfFiles);
      }
    } else if (fullPath.endsWith(".ts") || fullPath.endsWith(".tsx")) {
      arrayOfFiles.push(fullPath);
    }
  }
  return arrayOfFiles;
}

export function checkRepository(rootDir: string): { violations: ViewportOwnershipViolation[]; fileCount: number } {
  const roots = ["src", "packages", "components"].map((dir) => path.join(rootDir, dir));
  const files = roots
    .flatMap((dir) => getAllSourceFiles(dir))
    .filter((filePath) => !isTestSource(path.relative(rootDir, filePath)));

  const sources: SourceInput[] = files.map((filePath) => ({
    file: normalizePath(path.relative(rootDir, filePath)),
    text: fs.readFileSync(filePath, "utf-8"),
  }));

  return { violations: findViewportOwnershipViolations(sources), fileCount: sources.length };
}

function runChecker(): void {
  const { violations, fileCount } = checkRepository(ROOT_DIR);
  if (violations.length > 0) {
    console.error("❌ Viewport resource ownership violations:");
    for (const violation of violations) {
      console.error(`  - ${violation.file}:${violation.line} [${violation.resource}] — ${violation.detail}`);
    }
    process.exit(1);
  }
  console.log(
    `✅ Viewport resource ownership contract: no unauthorized ViewportSnapshot/ScreenConfig writes in ${fileCount} source file(s) scanned.`
  );
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) {
  runChecker();
}
