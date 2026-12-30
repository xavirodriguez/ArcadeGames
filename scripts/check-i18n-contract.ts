import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";

/**
 * ADR-026 guard:
 * - keeps locale dictionaries structurally aligned (with a narrow legacy ratchet);
 * - prevents app-i18n dependencies from entering engine/game source.
 *
 * It intentionally does not pretend to detect every hardcoded UI string. Those
 * require focused presentation review and game-level tests.
 */

const ROOT_DIR = path.resolve(__dirname, "..");
const SOURCE_ROOTS = ["packages", "src/games"];
const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".turbo",
  ".expo",
  "temp",
  "compiled-js",
  "generated",
]);

const LEGACY_EN_ONLY_KEYS = [
  "missions.doble_amenaza.title",
  "missions.doble_amenaza.description",
  "missions.escudo_ofensivo.title",
  "missions.escudo_ofensivo.description",
] as const;

const LEGACY_ES_ONLY_KEYS = [
  "missions.chaos_king.title",
  "missions.chaos_king.description",
  "missions.extreme_survival.title",
  "missions.extreme_survival.description",
  "missions.close_hunt.title",
  "missions.close_hunt.description",
  "missions.against_clock.title",
  "missions.against_clock.description",
  "missions.mult_master.title",
  "missions.mult_master.description",
  "missions.precision_pressure.title",
  "missions.precision_pressure.description",
  "missions.core_hunter.title",
  "missions.core_hunter.description",
  "missions.ghost_ship.title",
  "missions.ghost_ship.description",
  "missions.space_dancer.title",
  "missions.space_dancer.description",
  "missions.double_threat.title",
  "missions.double_threat.description",
  "missions.perfect_shield.title",
  "missions.perfect_shield.description",
  "missions.offensive_shield.title",
  "missions.offensive_shield.description",
  "missions.completed",
  "missions.failed",
  "missions.title_label",
] as const;

const LEGACY_PARITY_EXCEPTIONS = new Set([
  ...LEGACY_EN_ONLY_KEYS.map((key) => `en-only:${key}`),
  ...LEGACY_ES_ONLY_KEYS.map((key) => `es-only:${key}`),
]);

export interface LocaleShape {
  keys: Set<string>;
  errors: string[];
}

export interface SourceInput {
  file: string;
  text: string;
}

export interface LocalizationImportViolation {
  file: string;
  line: number;
  specifier: string;
}

export interface I18nContractReport {
  issues: string[];
  sourceFileCount: number;
  legacyKeyDriftCount: number;
}

function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function getPropertyName(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  if (
    ts.isComputedPropertyName(name) &&
    (ts.isStringLiteralLike(name.expression) || ts.isNumericLiteral(name.expression))
  ) {
    return name.expression.text;
  }
  return undefined;
}

export function extractLocaleShape(sourceText: string, exportName: "en" | "es"): LocaleShape {
  const sourceFile = ts.createSourceFile(
    `${exportName}.ts`,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const errors: string[] = [];
  let initializer: ts.Expression | undefined;

  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === exportName) {
        initializer = declaration.initializer;
        break;
      }
    }
    if (initializer !== undefined) break;
  }

  if (initializer === undefined) {
    return { keys: new Set(), errors: [`Missing exported dictionary "${exportName}".`] };
  }

  const root = unwrapExpression(initializer);
  if (!ts.isObjectLiteralExpression(root)) {
    return { keys: new Set(), errors: [`Dictionary "${exportName}" must be an object literal.`] };
  }

  const keys = new Set<string>();
  const visit = (object: ts.ObjectLiteralExpression, prefix: string): void => {
    for (const member of object.properties) {
      if (!ts.isPropertyAssignment(member)) {
        const line = sourceFile.getLineAndCharacterOfPosition(member.getStart(sourceFile)).line + 1;
        errors.push(`Unsupported locale member in ${exportName}.ts:${line}; use explicit key/value entries.`);
        continue;
      }

      const key = getPropertyName(member.name);
      const line = sourceFile.getLineAndCharacterOfPosition(member.name.getStart(sourceFile)).line + 1;
      if (key === undefined) {
        errors.push(`Unsupported computed locale key in ${exportName}.ts:${line}.`);
        continue;
      }

      const fullKey = prefix.length > 0 ? `${prefix}.${key}` : key;
      const value = unwrapExpression(member.initializer);
      if (ts.isObjectLiteralExpression(value)) {
        if (value.properties.length === 0) keys.add(fullKey);
        else visit(value, fullKey);
      } else {
        keys.add(fullKey);
      }
    }
  };

  visit(root, "");
  const transpiled = ts.transpileModule(sourceText, {
    fileName: `${exportName}.ts`,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.Latest,
      module: ts.ModuleKind.ESNext,
    },
  });
  for (const diagnostic of transpiled.diagnostics ?? []) {
    const line = diagnostic.file?.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line;
    errors.push(`Could not parse ${exportName}.ts${line === undefined ? "" : `:${line + 1}`}.`);
  }

  return { keys, errors };
}

export function findLocaleKeyParityViolations(
  enKeys: ReadonlySet<string>,
  esKeys: ReadonlySet<string>,
): string[] {
  const issues: string[] = [];
  for (const key of enKeys) {
    if (!esKeys.has(key) && !LEGACY_PARITY_EXCEPTIONS.has(`en-only:${key}`)) {
      issues.push(`en-only:${key}`);
    }
  }
  for (const key of esKeys) {
    if (!enKeys.has(key) && !LEGACY_PARITY_EXCEPTIONS.has(`es-only:${key}`)) {
      issues.push(`es-only:${key}`);
    }
  }
  return issues.sort((a, b) => a.localeCompare(b));
}

function isLocalizationModule(specifier: string): boolean {
  const normalized = specifier.replace(/\\/g, "/").toLowerCase();
  const segments = normalized.split("/").filter(Boolean);
  return (
    normalized === "i18next" ||
    normalized === "react-i18next" ||
    normalized === "expo-localization" ||
    normalized === "react-native-localize" ||
    segments.some((segment) =>
      segment === "locales" ||
      segment === "i18n" ||
      segment === "i18nservice" ||
      segment === "usetranslation"
    )
  );
}

function isStringModuleSpecifier(node: ts.Node | undefined): node is ts.StringLiteralLike {
  return node !== undefined && ts.isStringLiteralLike(node);
}

export function findLocalizationImportViolations(
  sources: readonly SourceInput[],
): LocalizationImportViolation[] {
  const violations: LocalizationImportViolation[] = [];

  for (const source of sources) {
    const scriptKind = source.file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(
      source.file,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      scriptKind,
    );

    const record = (specifierNode: ts.Node | undefined): void => {
      if (!isStringModuleSpecifier(specifierNode) || !isLocalizationModule(specifierNode.text)) return;
      const line = sourceFile.getLineAndCharacterOfPosition(specifierNode.getStart(sourceFile)).line + 1;
      violations.push({ file: source.file, line, specifier: specifierNode.text });
    };

    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        record(node.moduleSpecifier);
      } else if (ts.isCallExpression(node)) {
        const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
        const isRequire =
          ts.isIdentifier(node.expression) && node.expression.text === "require";
        if ((isDynamicImport || isRequire) && node.arguments.length > 0) {
          record(node.arguments[0]);
        }
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument)
      ) {
        record(node.argument.literal);
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return violations;
}

function normalizePath(file: string): string {
  return file.split(path.sep).join("/");
}

function isTestSource(file: string): boolean {
  const normalized = normalizePath(file);
  return (
    /(^|\/)(__tests__|tests)(\/|$)/.test(normalized) ||
    /\.(test|spec)\.[cm]?[jt]sx?$/i.test(normalized)
  );
}

function getSourceFiles(dirPath: string, files: string[] = []): string[] {
  if (!fs.existsSync(dirPath)) return files;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) getSourceFiles(fullPath, files);
    } else if (
      entry.isFile() &&
      /\.[jt]sx?$/i.test(entry.name) &&
      !/\.d\.[jt]sx?$/i.test(entry.name)
    ) {
      files.push(fullPath);
    }
  }
  return files;
}

export function checkI18nContract(rootDir: string): I18nContractReport {
  const issues: string[] = [];
  const files = SOURCE_ROOTS
    .flatMap((root) => getSourceFiles(path.join(rootDir, root)))
    .filter((file) => !isTestSource(path.relative(rootDir, file)));

  const importViolations = findLocalizationImportViolations(
    files.map((file) => ({
      file: normalizePath(path.relative(rootDir, file)),
      text: fs.readFileSync(file, "utf8"),
    })),
  );
  for (const violation of importViolations) {
    issues.push(
      `Forbidden i18n import: ${violation.file}:${violation.line} -> "${violation.specifier}". ` +
      "Move locale access to src/app composition and pass translated data into presentation.",
    );
  }

  const enPath = path.join(rootDir, "src/locales/en.ts");
  const esPath = path.join(rootDir, "src/locales/es.ts");
  if (!fs.existsSync(enPath) || !fs.existsSync(esPath)) {
    issues.push("Both src/locales/en.ts and src/locales/es.ts must exist.");
    return { issues, sourceFileCount: files.length, legacyKeyDriftCount: 0 };
  }

  const en = extractLocaleShape(fs.readFileSync(enPath, "utf8"), "en");
  const es = extractLocaleShape(fs.readFileSync(esPath, "utf8"), "es");
  issues.push(...en.errors, ...es.errors);
  if (en.errors.length === 0 && es.errors.length === 0) {
    issues.push(
      ...findLocaleKeyParityViolations(en.keys, es.keys).map(
        (key) => `New locale key drift: ${key}. Add the same nested key to en.ts and es.ts.`,
      ),
    );
  }

  const enOnly = [...en.keys].filter((key) => !es.keys.has(key));
  const esOnly = [...es.keys].filter((key) => !en.keys.has(key));
  const legacyKeyDriftCount = enOnly.length + esOnly.length;

  return { issues, sourceFileCount: files.length, legacyKeyDriftCount };
}

function runChecker(): void {
  const report = checkI18nContract(ROOT_DIR);
  if (report.issues.length > 0) {
    console.error("❌ ADR-026 localization contract violations:");
    for (const issue of report.issues) console.error(`  - ${issue}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `✅ ADR-026 localization contract: no forbidden imports in ${report.sourceFileCount} production source file(s); ` +
    `no new locale-key drift (${report.legacyKeyDriftCount} legacy key difference(s) remain documented).`,
  );
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) runChecker();
