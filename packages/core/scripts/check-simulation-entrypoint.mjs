import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const args = process.argv.slice(2);
function getArg(flag, fallback) {
  const index = args.indexOf(flag);
  return index !== -1 && args[index + 1] ? args[index + 1] : fallback;
}

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entryLabel = getArg("--label", "simulation-boundary");
const sourceEntry = resolve(packageRoot, getArg("--entry", "src/simulation.ts"));
const esmEntry = resolve(packageRoot, getArg("--dist", "dist/simulation.js"));

const forbiddenPackages = [
  "zod",
  "msgpackr",
  "react-native",
  "@react-native",
  "@expo",
  "expo",
  "@shopify/react-native-skia",
  "@colyseus"
];

const nodeBuiltinRoots = new Set(
  builtinModules.map((name) => name.replace(/^node:/, "").split("/")[0])
);

function isRelativeSpecifier(specifier) {
  return specifier.startsWith("./") || specifier.startsWith("../");
}

function isForbiddenSpecifier(specifier) {
  if (specifier.startsWith("node:")) return true;
  if (specifier.startsWith("expo-") || specifier.startsWith("@react-native-")) return true;
  if (nodeBuiltinRoots.has(specifier.split("/")[0])) return true;

  return forbiddenPackages.some(
    (packageName) => specifier === packageName || specifier.startsWith(packageName + "/")
  );
}

function isRuntimeImport(node) {
  const clause = node.importClause;
  if (!clause) return true;
  if (clause.isTypeOnly) return false;
  if (clause.name) return true;
  if (!clause.namedBindings) return true;
  if (ts.isNamespaceImport(clause.namedBindings)) return true;
  return clause.namedBindings.elements.some((specifier) => !specifier.isTypeOnly);
}

function isRuntimeExport(node) {
  if (node.isTypeOnly) return false;
  if (!node.exportClause) return true;
  if (ts.isNamespaceExport(node.exportClause)) return true;
  return node.exportClause.elements.some((specifier) => !specifier.isTypeOnly);
}

function collectModuleSpecifiers(sourceFile) {
  const specifiers = new Set();

  const visit = (node) => {
    if (ts.isImportDeclaration(node) && isRuntimeImport(node) && node.moduleSpecifier !== undefined) {
      if (ts.isStringLiteralLike(node.moduleSpecifier)) {
        specifiers.add(node.moduleSpecifier.text);
      }
    } else if (ts.isExportDeclaration(node) && isRuntimeExport(node) && node.moduleSpecifier !== undefined) {
      if (ts.isStringLiteralLike(node.moduleSpecifier)) {
        specifiers.add(node.moduleSpecifier.text);
      }
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require")) &&
      node.arguments.length > 0 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      specifiers.add(node.arguments[0].text);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return [...specifiers];
}

function isFile(filePath) {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveRelativeModule(fromFile, specifier, sourceGraph) {
  const base = resolve(dirname(fromFile), specifier);
  const extension = extname(base);
  const withoutJsExtension = [".js", ".jsx", ".mjs", ".cjs"].includes(extension)
    ? base.slice(0, -extension.length)
    : base;

  const candidates = sourceGraph
    ? [
        base,
        withoutJsExtension + ".ts",
        withoutJsExtension + ".tsx",
        withoutJsExtension + ".mts",
        withoutJsExtension + ".cts",
        withoutJsExtension + ".js",
        resolve(withoutJsExtension, "index.ts"),
        resolve(withoutJsExtension, "index.tsx"),
        resolve(withoutJsExtension, "index.js")
      ]
    : [
        base,
        base + ".js",
        base + ".mjs",
        base + ".cjs",
        resolve(base, "index.js")
      ];

  return candidates.find(isFile);
}

async function inspectGraph(label, entry, sourceGraph) {
  if (!existsSync(entry)) {
    throw new Error(
      "[simulation-boundary] Missing " + label + " entry: " + entry +
      '. Run "pnpm --filter=@arcadekernel/core build" first.'
    );
  }

  const pending = [entry];
  const visited = new Set();
  const externalModules = new Set();
  const violations = [];

  while (pending.length > 0) {
    const filePath = pending.pop();
    if (filePath === undefined || visited.has(filePath)) continue;
    visited.add(filePath);

    const sourceText = await readFile(filePath, "utf8");
    const sourceFile = ts.createSourceFile(
      filePath,
      sourceText,
      ts.ScriptTarget.Latest,
      true,
      sourceGraph ? ts.ScriptKind.TS : ts.ScriptKind.JS
    );

    for (const specifier of collectModuleSpecifiers(sourceFile)) {
      if (isRelativeSpecifier(specifier)) {
        const resolved = resolveRelativeModule(filePath, specifier, sourceGraph);
        if (!resolved) {
          violations.push(
            label + ": unresolved relative import \"" + specifier + "\" from " + filePath
          );
        } else {
          pending.push(resolved);
        }
      } else {
        externalModules.add(specifier);
        if (isForbiddenSpecifier(specifier)) {
          violations.push(
            label + ": forbidden runtime dependency \"" + specifier + "\" from " + filePath
          );
        }
      }
    }
  }

  return {
    label,
    visitedFiles: visited.size,
    externalModules: [...externalModules].sort(),
    violations
  };
}

async function main() {
  const sourceResult = await inspectGraph("source graph", sourceEntry, true);
  const bundleResult = await inspectGraph("ESM bundle", esmEntry, false);
  const violations = [...sourceResult.violations, ...bundleResult.violations];

  process.stdout.write(
    `[${entryLabel}] Source graph: ` + sourceResult.visitedFiles +
    " files; ESM graph: " + bundleResult.visitedFiles + " files.\n"
  );
  process.stdout.write(
    `[${entryLabel}] External ESM imports: ` +
    (bundleResult.externalModules.length > 0
      ? bundleResult.externalModules.join(", ")
      : "none") + "\n"
  );

  if (violations.length > 0) {
    process.stderr.write(
      `[${entryLabel}] ` + violations.length + " violation(s):\n" +
      violations.map((violation) => " - " + violation).join("\n") +
      "\n"
    );
    process.exitCode = 1;
    return;
  }

  process.stdout.write(
    `[${entryLabel}] PASS: entrypoint excludes Zod, msgpackr, ` +
    "Node built-ins, Expo, React Native, Skia and Colyseus.\n"
  );
}

await main();
