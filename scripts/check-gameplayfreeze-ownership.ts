import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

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

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(file)) {
        getAllFiles(fullPath, arrayOfFiles);
      }
    } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// Authorized files that may directly set/delete the `GameplayFreeze` world resource.
// All other production code must go through `enterGameplayFreeze` / `requestHitStop`.
const ALLOWLIST = [
  "packages/core/src/runtime/GameplayFreezeMixin.ts",
  "packages/gameplay-kit/src/juice/HitStopSystem.ts",
  "packages/core/src/ecs/Schedule.ts",
];

function normalizePath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function isAllowedFile(relPath: string): boolean {
  const normalized = normalizePath(relPath);
  return ALLOWLIST.some((allowed) => normalized === allowed || normalized.endsWith(`/${allowed}`));
}

function isTestFile(relPath: string): boolean {
  const normalized = normalizePath(relPath);
  return (
    normalized.includes("/__tests__/") ||
    normalized.startsWith("__tests__/") ||
    normalized.endsWith(".test.ts") ||
    normalized.endsWith(".test.tsx") ||
    normalized.endsWith(".spec.ts")
  );
}

function getStringLiteralValue(node: ts.Expression | undefined): string | undefined {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return undefined;
}

function getCalleeName(expression: ts.LeftHandSideExpression): string | undefined {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

/**
 * Inspects a single source file via the TypeScript AST for unauthorized writes,
 * deletions, or `"juice"` owner spoofing on the `GameplayFreeze` resource.
 */
export function checkGameplayFreezeOwnershipOnSource(relPath: string, content: string): string[] {
  const normalized = normalizePath(relPath);
  if (normalized.startsWith("scripts/") || isTestFile(normalized) || isAllowedFile(normalized)) {
    return [];
  }

  const scriptKind = normalized.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(normalized, content, ts.ScriptTarget.Latest, true, scriptKind);
  const errors: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const calleeName = getCalleeName(node.expression);
      const lineNum = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;

      if (calleeName === "setResource" && getStringLiteralValue(node.arguments[0]) === "GameplayFreeze") {
        errors.push(
          `[GameplayFreezeOwnership] Direct 'setResource("GameplayFreeze", ...)' in '${normalized}' line ${lineNum}. ` +
            `Use 'enterGameplayFreeze' from 'packages/core/src/runtime/GameplayFreezeMixin.ts' or ` +
            `'requestHitStop' from 'packages/gameplay-kit/src/juice/HitStopSystem.ts' instead.`
        );
      }

      if (calleeName === "deleteResource" && getStringLiteralValue(node.arguments[0]) === "GameplayFreeze") {
        errors.push(
          `[GameplayFreezeOwnership] Direct 'deleteResource("GameplayFreeze")' in '${normalized}' line ${lineNum}. ` +
            `Use 'exitGameplayFreeze' from 'packages/core/src/runtime/GameplayFreezeMixin.ts' instead.`
        );
      }

      if (calleeName === "enterGameplayFreeze" && getStringLiteralValue(node.arguments[2]) === "juice") {
        errors.push(
          `[GameplayFreezeOwnership] Spoofed 'enterGameplayFreeze(..., "juice")' in '${normalized}' line ${lineNum}. ` +
            `Juice hit-stop freezes must go through 'requestHitStop' so JuiceHitStopPolicy arbitration applies.`
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return errors;
}

export function checkGameplayFreezeOwnership(rootDir: string = ROOT_DIR): string[] {
  const errors: string[] = [];
  const files = getAllFiles(rootDir);

  files.forEach((filePath) => {
    const relPath = path.relative(rootDir, filePath);
    const normalized = normalizePath(relPath);
    if (normalized.startsWith("scripts/") || isTestFile(normalized) || isAllowedFile(normalized)) {
      return;
    }

    const content = fs.readFileSync(filePath, "utf-8");
    errors.push(...checkGameplayFreezeOwnershipOnSource(normalized, content));
  });

  return errors;
}

function runCheck(): void {
  console.log("🔍 Checking GameplayFreeze ownership...\n");

  const errors = checkGameplayFreezeOwnership(ROOT_DIR);

  if (errors.length > 0) {
    console.error("❌ GameplayFreeze ownership violations detected:");
    errors.forEach((err) => console.error(`  - ${err}`));
    console.error(
      "\nOnly GameplayFreezeMixin.ts, HitStopSystem.ts and Schedule.ts may directly " +
        "set/delete the GameplayFreeze resource. All other code must use the canonical APIs."
    );
    process.exit(1);
  } else {
    console.log("✅ GameplayFreeze ownership: no direct setResource/deleteResource outside authorized files.");
    console.log("\n🎉 GameplayFreeze ownership check passed!");
  }
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) {
  runCheck();
}
