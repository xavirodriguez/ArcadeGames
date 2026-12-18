import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

/**
 * ADR-011 static guard: the core public barrel must only expose intentional
 * public symbols, and the internal subpath entry must stay limited to its
 * explicit allowlist. Uses the TypeScript compiler API (AST), no regex over
 * source text.
 */

export interface SourceInput {
  file: string;
  text: string;
}

export interface CoreBarrelViolation {
  file: string;
  line: number;
  detail: string;
}

const FORBIDDEN_INTERNAL_MODULES = [
  "ecs/ComponentCloner",
  "ecs/storage",
  "snapshots/SnapshotInternalAccess"
] as const;

const FORBIDDEN_WILDCARD_MODULES = [
  "ecs/EntityBuilder",
  "runtime/GamePresentationShell"
] as const;

const INTERNAL_IDENTIFIERS = new Set<string>([
  "ComponentCloner",
  "ComponentStorage",
  "MapStorage",
  "SparseSetStorage",
  "createBuilderInstance",
  "bindWindowResizeListener",
  "unbindWindowResizeListener",
  "InternalWorldAccess"
]);

export const INTERNAL_ENTRY_ALLOWLIST: readonly string[] = ["createBuilderInstance"];

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function parseSource(source: SourceInput): ts.SourceFile {
  return ts.createSourceFile(
    source.file,
    source.text,
    ts.ScriptTarget.Latest,
    true,
    source.file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
}

function normalizeModulePath(specifier: string): string {
  return specifier
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\.(?:[cm]?[jt]sx?)$/, "");
}

function matchesModule(normalized: string, candidates: readonly string[]): string | null {
  for (const candidate of candidates) {
    if (normalized === candidate || normalized.startsWith(`${candidate}/`)) {
      return candidate;
    }
  }
  return null;
}

function moduleSpecifierText(moduleSpecifier: ts.Expression): string {
  return ts.isStringLiteral(moduleSpecifier) ? moduleSpecifier.text : moduleSpecifier.getText();
}

function exportedNameOf(specifier: ts.ExportSpecifier): string {
  return specifier.name.text;
}

function sourceNameOf(specifier: ts.ExportSpecifier): string {
  return specifier.propertyName?.text ?? specifier.name.text;
}

function hasExportModifier(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false)
  );
}

function declarationNames(statement: ts.Node): string[] {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.map((declaration) =>
      ts.isIdentifier(declaration.name) ? declaration.name.text : declaration.name.getText()
    );
  }
  if (
    (ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isEnumDeclaration(statement)) &&
    statement.name
  ) {
    return [statement.name.text];
  }
  return [];
}

/**
 * Finds leaks of internal modules/symbols through the public barrel
 * (`packages/core/src/index.ts`).
 */
export function findPublicBarrelViolations(source: SourceInput): CoreBarrelViolation[] {
  const sourceFile = parseSource(source);
  const violations: CoreBarrelViolation[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isExportDeclaration(node)) {
      const line = lineOf(sourceFile, node);
      const specifier = node.moduleSpecifier;
      const normalized = specifier ? normalizeModulePath(moduleSpecifierText(specifier)) : null;
      const forbiddenModule = normalized ? matchesModule(normalized, FORBIDDEN_INTERNAL_MODULES) : null;

      if (forbiddenModule) {
        violations.push({
          file: source.file,
          line,
          detail: `Re-exports internal module './${forbiddenModule}' from the public barrel; internal modules must stay out of index.ts (ADR-011).`
        });
      }

      if (!node.exportClause) {
        if (normalized) {
          const wildcardModule = matchesModule(normalized, FORBIDDEN_WILDCARD_MODULES);
          if (wildcardModule) {
            violations.push({
              file: source.file,
              line,
              detail: `Wildcard re-export 'export * from "./${wildcardModule}"' leaks @internal symbols; use explicit named exports of public symbols (ADR-011).`
            });
          }
        }
      } else if (ts.isNamespaceExport(node.exportClause)) {
        if (normalized) {
          const wildcardModule = matchesModule(normalized, FORBIDDEN_WILDCARD_MODULES);
          if (wildcardModule) {
            violations.push({
              file: source.file,
              line,
              detail: `Namespace re-export from './${wildcardModule}' leaks @internal symbols; use explicit named exports of public symbols (ADR-011).`
            });
          }
        }
      } else if (ts.isNamedExports(node.exportClause)) {
        for (const specifierNode of node.exportClause.elements) {
          const exportedName = exportedNameOf(specifierNode);
          const sourceName = sourceNameOf(specifierNode);
          if (INTERNAL_IDENTIFIERS.has(exportedName) || INTERNAL_IDENTIFIERS.has(sourceName)) {
            const leaked = INTERNAL_IDENTIFIERS.has(exportedName) ? exportedName : sourceName;
            violations.push({
              file: source.file,
              line: lineOf(sourceFile, specifierNode),
              detail: `Re-exports internal symbol '${leaked}' from the public barrel; keep it internal or expose it explicitly through src/internal.ts (ADR-011).`
            });
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return violations;
}

/**
 * Finds exports from the internal subpath entry (`packages/core/src/internal.ts`)
 * that are wildcards or outside the explicit allowlist.
 */
export function findInternalEntryViolations(
  source: SourceInput,
  allowlist: readonly string[] = INTERNAL_ENTRY_ALLOWLIST
): CoreBarrelViolation[] {
  const sourceFile = parseSource(source);
  const allowed = new Set(allowlist);
  const violations: CoreBarrelViolation[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isExportDeclaration(node)) {
      const line = lineOf(sourceFile, node);
      const specifier = node.moduleSpecifier;
      const specifierText = specifier ? moduleSpecifierText(specifier) : "<local>";

      if (!node.exportClause) {
        violations.push({
          file: source.file,
          line,
          detail: `Internal entry point uses wildcard export from '${specifierText}'; list allowed symbols explicitly (ADR-011).`
        });
      } else if (ts.isNamespaceExport(node.exportClause)) {
        violations.push({
          file: source.file,
          line,
          detail: `Internal entry point uses namespace export from '${specifierText}'; list allowed symbols explicitly (ADR-011).`
        });
      } else if (ts.isNamedExports(node.exportClause)) {
        for (const specifierNode of node.exportClause.elements) {
          const exportedName = exportedNameOf(specifierNode);
          const sourceName = sourceNameOf(specifierNode);
          if (!allowed.has(exportedName) || !allowed.has(sourceName)) {
            const offending = !allowed.has(exportedName) ? exportedName : sourceName;
            violations.push({
              file: source.file,
              line: lineOf(sourceFile, specifierNode),
              detail: `Internal entry point exports '${offending}' outside the allowlist [${[...allowed].join(", ")}] (ADR-011).`
            });
          }
        }
      }
      return;
    }

    if (ts.isExportAssignment(node)) {
      violations.push({
        file: source.file,
        line: lineOf(sourceFile, node),
        detail: "Internal entry point must not use a default or '=' export; only allowlisted named exports are permitted (ADR-011)."
      });
    }

    if (hasExportModifier(node)) {
      const names = declarationNames(node);
      for (const name of names) {
        if (!allowed.has(name)) {
          violations.push({
            file: source.file,
            line: lineOf(sourceFile, node),
            detail: `Internal entry point declares exported symbol '${name}' outside the allowlist [${[...allowed].join(", ")}] (ADR-011).`
          });
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return violations;
}

export function findCoreBarrelViolations(
  indexSource: SourceInput,
  internalSource: SourceInput
): CoreBarrelViolation[] {
  return [
    ...findPublicBarrelViolations(indexSource),
    ...findInternalEntryViolations(internalSource)
  ];
}

function runChecker(): void {
  const root = process.cwd();
  const indexSource: SourceInput = {
    file: "packages/core/src/index.ts",
    text: readFileSync(resolve(root, "packages/core/src/index.ts"), "utf8")
  };
  const internalSource: SourceInput = {
    file: "packages/core/src/internal.ts",
    text: readFileSync(resolve(root, "packages/core/src/internal.ts"), "utf8")
  };

  const publicViolations = findPublicBarrelViolations(indexSource);
  const internalViolations = findInternalEntryViolations(internalSource);
  const checks: ReadonlyArray<readonly [string, boolean]> = [
    [
      "packages/core/src/index.ts only re-exports intentional public API (no internal modules/symbols, no wildcard leaks)",
      publicViolations.length === 0
    ],
    [
      `packages/core/src/internal.ts only exports allowlisted internals [${INTERNAL_ENTRY_ALLOWLIST.join(", ")}]`,
      internalViolations.length === 0
    ]
  ];

  const failures = checks.filter(([, passed]) => !passed);
  for (const [name, passed] of checks) {
    process.stdout.write(`${passed ? "PASS" : "FAIL"} ${name}\n`);
  }
  for (const violation of [...publicViolations, ...internalViolations]) {
    process.stderr.write(`  - ${violation.file}:${violation.line} — ${violation.detail}\n`);
  }
  if (failures.length > 0) process.exitCode = 1;
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === resolve(__filename)) {
  runChecker();
}
