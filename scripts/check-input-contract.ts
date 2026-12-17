import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import ts from "typescript";

export interface SourceInput {
  file: string;
  text: string;
}

export interface InputValidatorViolation {
  file: string;
  line: number;
  detail: string;
}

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

const FORBIDDEN_STATIC_ACCESSES = new Set([
  "validActions",
  "allowedActions",
  "validateFrame",
  "sanitizeFrame",
]);

function isTestSource(file: string): boolean {
  const normalized = file.split(sep).join("/");
  return (
    normalized.includes("__tests__") ||
    normalized.includes("__mocks__") ||
    normalized.endsWith(".test.ts") ||
    normalized.endsWith(".test.tsx") ||
    normalized.endsWith(".spec.ts") ||
    normalized.endsWith(".spec.tsx")
  );
}

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function getMemberName(member: ts.ClassElement): string | null {
  if (!member.name) return null;
  return ts.isIdentifier(member.name) || ts.isStringLiteral(member.name) ? member.name.text : null;
}

function hasStaticModifier(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword) ?? false)
  );
}

/**
 * ADR-006 static guard: InputValidator must keep allowed actions per instance
 * (per room) and must never expose mutable static action state or static
 * validation entry points again.
 */
export function findInputValidatorViolations(sources: SourceInput[]): InputValidatorViolation[] {
  const violations: InputValidatorViolation[] = [];

  for (const source of sources) {
    const sourceFile = ts.createSourceFile(
      source.file,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      source.file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    const visit = (node: ts.Node): void => {
      if (ts.isClassDeclaration(node) && node.name?.text === "InputValidator") {
        for (const member of node.members) {
          if (!hasStaticModifier(member)) continue;
          const memberName = getMemberName(member) ?? "<anonymous>";
          const isMethod = ts.isMethodDeclaration(member);
          violations.push({
            file: source.file,
            line: lineOf(sourceFile, member),
            detail: isMethod
              ? `InputValidator declares static method '${memberName}'; validation is instance-scoped per room (ADR-006).`
              : `InputValidator declares static member '${memberName}'; allowed actions must be per-instance/per-room, never process-global mutable state (ADR-006).`,
          });
        }
      }

      if (
        ts.isPropertyAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "InputValidator" &&
        FORBIDDEN_STATIC_ACCESSES.has(node.name.text)
      ) {
        violations.push({
          file: source.file,
          line: lineOf(sourceFile, node),
          detail: `Static access 'InputValidator.${node.name.text}' is forbidden; construct a per-room InputValidator instead (ADR-006).`,
        });
      }

      if (
        ts.isElementAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "InputValidator" &&
        node.argumentExpression &&
        ts.isStringLiteralLike(node.argumentExpression) &&
        FORBIDDEN_STATIC_ACCESSES.has(node.argumentExpression.text)
      ) {
        violations.push({
          file: source.file,
          line: lineOf(sourceFile, node),
          detail: `Static access 'InputValidator["${node.argumentExpression.text}"]' is forbidden; construct a per-room InputValidator instead (ADR-006).`,
        });
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return violations;
}

function getAllSourceFiles(dirPath: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dirPath)) {
    if (SKIPPED_DIRECTORIES.has(entry)) continue;
    const fullPath = resolve(dirPath, entry);
    if (statSync(fullPath).isDirectory()) {
      getAllSourceFiles(fullPath, files);
    } else if (fullPath.endsWith(".ts") || fullPath.endsWith(".tsx")) {
      files.push(fullPath);
    }
  }
  return files;
}

export function collectProductionSources(rootDir: string): SourceInput[] {
  const scanDirs = [
    resolve(rootDir, "packages"),
    resolve(rootDir, "server", "src"),
    resolve(rootDir, "src"),
  ];
  const files: string[] = [];
  for (const dir of scanDirs) {
    getAllSourceFiles(dir, files);
  }
  return files
    .map((filePath) => ({
      file: relative(rootDir, filePath).split(sep).join("/"),
      text: readFileSync(filePath, "utf8"),
    }))
    .filter((source) => !isTestSource(source.file));
}

function runChecker(): void {
  const root = process.cwd();
  const canonicalInput = readFileSync(resolve(root, "packages/core/src/input/CanonicalInput.ts"), "utf8");
  const ledger = readFileSync(resolve(root, "docs/agents/types-ledger.md"), "utf8");
  const stateDeclaration = canonicalInput.match(/export interface CanonicalInputState[\s\S]*?\n}/)?.[0] ?? "";
  const serializerDeclaration = canonicalInput.match(/export function canonicalToInputFrame[\s\S]*?\n}/)?.[0] ?? "";
  const sources = collectProductionSources(root);
  const validatorViolations = findInputValidatorViolations(sources);

  const checks: ReadonlyArray<readonly [string, boolean]> = [
    ["CanonicalInputState.actions is a readonly CanonicalActionName array", /actions:\s*readonly CanonicalActionName<TExtra>\[\];/.test(stateDeclaration)],
    ["CanonicalInputState.actions is not represented as a Set or any", !/actions:\s*(?:Set<|any\b)/.test(stateDeclaration)],
    ["canonicalToInputFrame sorts action names before serialization", /actions:\s*\[\.\.\.state\.actions\]\.sort\(\)/.test(serializerDeclaration)],
    ["types-ledger protects Input.actions", ledger.includes("Input.actions") && ledger.includes("Protegido") && ledger.includes("Fully justified")],
    ["InputValidator has no static action state or static validation API (per-room scoped)", validatorViolations.length === 0],
  ];

  const failures = checks.filter(([, passed]) => !passed);
  for (const [name, passed] of checks) {
    process.stdout.write(`${passed ? "PASS" : "FAIL"} ${name}\n`);
  }
  for (const violation of validatorViolations) {
    process.stderr.write(`  - ${violation.file}:${violation.line} — ${violation.detail}\n`);
  }
  if (failures.length > 0) process.exitCode = 1;
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === resolve(__filename)) {
  runChecker();
}
