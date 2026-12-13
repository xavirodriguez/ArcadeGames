import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

/**
 * ST-010 — BaseGame lifecycle extension contract.
 *
 * `restart()` runs `teardownSimulation()` + `onTeardown()` and never calls
 * `destroy()`. A game subclass that overrides `destroy()` to clean up
 * simulation-owned state (pools, presentation sessions, ...) would silently
 * skip that cleanup on restart, reintroducing the original defect. This
 * checker fails CI when a production subclass of `BaseGame` (directly or
 * through an intermediate class such as `PlatformerArcadeGame`) defines a
 * `destroy` method or property. Simulation cleanup belongs in `onTeardown()`.
 *
 * Analysis is AST-based (TypeScript compiler API) and name-based across
 * files: class names are treated as unique identifiers across the scanned
 * production sources, which holds for game classes in this repo.
 */

const ROOT_DIR = path.resolve(__dirname, "..");

/** Class names that seed the subclass closure. */
const SEED_BASE_NAMES = new Set(["BaseGame", "PlatformerArcadeGame"]);

/** The class that owns `destroy()`; never flagged for defining it. */
const DEFINING_CLASS_NAME = "BaseGame";

/**
 * Explicit, reviewed exceptions as `"relative/path.ts::ClassName"`.
 * Intentionally empty for ST-010: no production subclass may override
 * `destroy()`. Adding an entry requires justifying why the cleanup is
 * final-destroy-only and cannot live in `onTeardown()`.
 */
const ALLOWLIST: string[] = [];

const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "compiled-js",
  ".turbo",
  "temp",
  "coverage",
  ".expo"
]);

export interface DestroyMember {
  kind: "method" | "property";
  line: number;
}

export interface ClassInfo {
  name: string;
  baseName: string | null;
  file: string;
  destroyMembers: DestroyMember[];
}

export interface DestroyOverrideViolation {
  file: string;
  className: string;
  kind: "method" | "property";
  line: number;
}

export interface SourceInput {
  file: string;
  text: string;
}

function getBaseClassName(node: ts.ClassDeclaration): string | null {
  const extendsClause = node.heritageClauses?.find(
    (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword
  );
  const firstType = extendsClause?.types[0];
  if (!firstType) return null;
  return getExpressionRootName(firstType.expression);
}

function getExpressionRootName(expression: ts.Expression): string | null {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return null;
}

function getMemberName(node: ts.ClassElement): string | null {
  if (!node.name) return null;
  return ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null;
}

export function collectClasses(file: string, text: string): ClassInfo[] {
  const sourceFile = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const classes: ClassInfo[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isClassDeclaration(node)) {
      const destroyMembers: DestroyMember[] = [];
      for (const member of node.members) {
        if (getMemberName(member) !== "destroy") continue;
        const kind = ts.isPropertyDeclaration(member) ? "property" : "method";
        const line = sourceFile.getLineAndCharacterOfPosition(member.getStart(sourceFile)).line + 1;
        destroyMembers.push({ kind, line });
      }
      classes.push({
        name: node.name?.text ?? "<anonymous>",
        baseName: getBaseClassName(node),
        file,
        destroyMembers
      });
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return classes;
}

/**
 * Computes the set of class names that are `BaseGame` subclasses (directly
 * or transitively) across all given sources, by fixpoint over base names.
 */
export function collectSubclassNames(classes: ClassInfo[]): Set<string> {
  const subclassNames = new Set<string>(SEED_BASE_NAMES);
  let changed = true;
  while (changed) {
    changed = false;
    for (const cls of classes) {
      if (cls.baseName !== null && subclassNames.has(cls.baseName) && !subclassNames.has(cls.name)) {
        subclassNames.add(cls.name);
        changed = true;
      }
    }
  }
  return subclassNames;
}

export function findDestroyOverrides(sources: SourceInput[]): DestroyOverrideViolation[] {
  const classes = sources.flatMap((source) => collectClasses(source.file, source.text));
  const subclassNames = collectSubclassNames(classes);

  const violations: DestroyOverrideViolation[] = [];
  for (const cls of classes) {
    if (cls.name === DEFINING_CLASS_NAME) continue;
    if (cls.baseName === null || !subclassNames.has(cls.baseName)) continue;
    if (ALLOWLIST.includes(`${cls.file}::${cls.name}`)) continue;
    for (const member of cls.destroyMembers) {
      violations.push({
        file: cls.file,
        className: cls.name,
        kind: member.kind,
        line: member.line
      });
    }
  }
  return violations;
}

export function isTestSource(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  return (
    normalized.includes("__tests__") ||
    normalized.includes("__mocks__") ||
    normalized.endsWith(".test.ts") ||
    normalized.endsWith(".test.tsx") ||
    normalized.endsWith(".spec.ts") ||
    normalized.endsWith(".spec.tsx")
  );
}

function getAllSourceFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  const entries = fs.readdirSync(dirPath);
  for (const entry of entries) {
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

export function checkRepository(rootDir: string): { violations: DestroyOverrideViolation[]; subclassCount: number } {
  const files = getAllSourceFiles(rootDir).filter((filePath) => {
    const relPath = path.relative(rootDir, filePath);
    return !relPath.startsWith(`scripts${path.sep}`) && !isTestSource(relPath);
  });
  const sources: SourceInput[] = files.map((filePath) => ({
    file: path.relative(rootDir, filePath),
    text: fs.readFileSync(filePath, "utf-8")
  }));

  const classes = sources.flatMap((source) => collectClasses(source.file, source.text));
  const subclassNames = collectSubclassNames(classes);
  const subclassCount = classes.filter(
    (cls) => cls.name !== DEFINING_CLASS_NAME && cls.baseName !== null && subclassNames.has(cls.baseName)
  ).length;

  return { violations: findDestroyOverrides(sources), subclassCount };
}

function runChecker(): void {
  const { violations, subclassCount } = checkRepository(ROOT_DIR);
  if (violations.length > 0) {
    console.error("❌ BaseGame lifecycle violations (ST-010):");
    for (const violation of violations) {
      console.error(
        `  - ${violation.file}:${violation.line} — class '${violation.className}' defines a '${violation.kind}' named 'destroy'. ` +
        `Subclasses must not override destroy(): restart() never calls it. Move simulation cleanup to onTeardown().`
      );
    }
    process.exit(1);
  }
  console.log(`✅ BaseGame lifecycle contract: no destroy() overrides in ${subclassCount} BaseGame subclass(es) scanned.`);
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) {
  runChecker();
}
