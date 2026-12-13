import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

/**
 * ST-012 — cached World references contract.
 *
 * `BaseGame.restart()` swaps the World instance (`this.world = new World(...)`)
 * without changing the `game` reference. Screen code must therefore never
 * hand a *captured* world to long-lived consumers:
 *
 * 1. Renderer props (`world={game.getWorld()}` on CanvasRenderer/GameRenderer):
 *    the render subscription captures the prop value evaluated at render time
 *    and keeps drawing the torn-down world after a restart until the next
 *    (throttled, asynchronous) re-render. Screens must pass a memoized getter
 *    (`world={getActiveWorld}` with `useCallback(() => game.getWorld(), [game])`),
 *    which both renderers resolve per frame.
 * 2. Inline `setResource("TouchInputState", …)` registrations in screens: the
 *    effect that ran once against the initial world leaves the swapped-in
 *    world without touch input forever. Screens must use
 *    `useTouchInputStateResource(game, touchStateRef)`, which re-registers when
 *    the world identity changes.
 *
 * Analysis is AST-based (TypeScript compiler API) over `src/app/**` sources.
 * Known limitation: aliasing (`const w = game.getWorld(); world={w}`) evades
 * the syntactic check — this guard ratchets the exact patterns migrated in
 * ST-012 and is not a data-flow proof.
 */

const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Screens allowed to keep passing the world by value: verified in the ST-012
 * audit (`production/qa/evidence/ST-012/audit-report.md` §3) to have no
 * reachable `restart()` call, so the World identity is constant for the
 * screen's lifetime. Adding an entry requires re-verifying that no restart
 * path exists (or wiring one through the getter pattern).
 */
export const VALUE_WORLD_PROP_ALLOWLIST = new Set([
  "src/app/echorunner/index.tsx",
  "src/app/outrun/index.tsx",
  "src/app/space-invaders/index.tsx",
]);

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

export type CachedWorldViolationKind = "renderer-world-value" | "touch-input-inline";

export interface CachedWorldViolation {
  file: string;
  line: number;
  kind: CachedWorldViolationKind;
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
  return (
    file.includes(`${path.sep}__tests__${path.sep}`) ||
    file.endsWith(".test.ts") ||
    file.endsWith(".test.tsx") ||
    file.endsWith(".spec.ts") ||
    file.endsWith(".spec.tsx")
  );
}

/** True when the expression is a `*.getWorld()` call or a `*.world` access. */
function isCapturedWorldExpression(node: ts.Expression): boolean {
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    return node.expression.name.text === "getWorld";
  }
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === "world";
  }
  return false;
}

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

export function findCachedWorldViolations(sources: SourceInput[]): CachedWorldViolation[] {
  const violations: CachedWorldViolation[] = [];

  for (const source of sources) {
    const normalizedFile = normalizePath(source.file);
    const sourceFile = ts.createSourceFile(
      source.file,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );

    const visit = (node: ts.Node): void => {
      // Rule 1: `world={game.getWorld()}` / `world={game.world}` JSX props.
      if (
        ts.isJsxAttribute(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === "world" &&
        node.initializer &&
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression &&
        isCapturedWorldExpression(node.initializer.expression) &&
        !VALUE_WORLD_PROP_ALLOWLIST.has(normalizedFile)
      ) {
        violations.push({
          file: source.file,
          line: lineOf(sourceFile, node),
          kind: "renderer-world-value",
          detail:
            "world prop receives a captured World value; pass a memoized getter " +
            "(() => game.getWorld()) so the renderer resolves the current world per frame (ST-012).",
        });
      }

      // Rule 2: inline TouchInputState registrations in screens.
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "setResource" &&
        node.arguments.length >= 1 &&
        ts.isStringLiteral(node.arguments[0]) &&
        node.arguments[0].text === "TouchInputState"
      ) {
        violations.push({
          file: source.file,
          line: lineOf(sourceFile, node),
          kind: "touch-input-inline",
          detail:
            'inline setResource("TouchInputState", …) registers only on the initial World; ' +
            "use useTouchInputStateResource(game, touchStateRef) so the resource is " +
            "re-registered when restart() swaps the World (ST-012).",
        });
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return violations;
}

function getAllSourceFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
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

export function checkRepository(rootDir: string): { violations: CachedWorldViolation[]; fileCount: number } {
  const appDir = path.join(rootDir, "src", "app");
  const files = getAllSourceFiles(appDir).filter((filePath) => !isTestSource(path.relative(rootDir, filePath)));
  const sources: SourceInput[] = files.map((filePath) => ({
    file: normalizePath(path.relative(rootDir, filePath)),
    text: fs.readFileSync(filePath, "utf-8"),
  }));

  return { violations: findCachedWorldViolations(sources), fileCount: sources.length };
}

function runChecker(): void {
  const { violations, fileCount } = checkRepository(ROOT_DIR);
  if (violations.length > 0) {
    console.error("❌ Cached World reference violations (ST-012):");
    for (const violation of violations) {
      console.error(`  - ${violation.file}:${violation.line} — ${violation.detail}`);
    }
    process.exit(1);
  }
  console.log(
    `✅ Cached World references contract: no captured-world renderer props or inline TouchInputState registrations in ${fileCount} app source file(s) scanned.`,
  );
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) {
  runChecker();
}
