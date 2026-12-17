import { Project, SyntaxKind, type Node, type SourceFile } from "ts-morph";
import * as fs from "fs";
import * as path from "path";

/**
 * F0 — Reproducible AST inventory of TypeScript type debt.
 *
 * Usage:
 *   pnpm exec tsx scripts/typecast-inventory.ts
 *
 * Writes docs/audit/type-debt-inventory.md and docs/audit/type-debt-inventory.json.
 * The report is deterministic: it contains no timestamps and rows are sorted.
 * It never mutates the typecast ratchet or its baseline.
 *
 * Detected patterns (each construction is counted once):
 *   asAny                  - `x as any` / `<any>x` (AsExpression / TypeAssertionExpression).
 *   asUnknownAs            - `x as unknown as T` (only the outer double assertion).
 *   explicitAny            - `: any` annotations and `any` in composite type annotations.
 *   genericAny             - `any` used as a type argument (`Foo<any>`, `fn<any>()`, `new Foo<any>()`).
 *   nonNullAssertion       - postfix `!` (NonNullExpression).
 *   tsSuppressions         - `@ts-ignore` / `@ts-expect-error` in comments.
 *   eslintTypeSuppressions - `eslint-disable*` naming a type-related rule.
 *
 * Out of scope by design: `unknown` on its own (not debt), standalone `as unknown`
 * without a second assertion, `any` inside string literals, generated files,
 * node_modules, dist/.turbo/compiled-js and *.d.ts. Comments are scanned line-wise;
 * a suppression inside a string literal is not detected.
 */

type Area = "production" | "tests" | "scripts";

const CATEGORIES = [
  "asAny",
  "asUnknownAs",
  "explicitAny",
  "genericAny",
  "nonNullAssertion",
  "tsSuppressions",
  "eslintTypeSuppressions"
] as const;

type Category = (typeof CATEGORIES)[number];
type Counts = Record<Category, number>;

function emptyCounts(): Counts {
  return {
    asAny: 0,
    asUnknownAs: 0,
    explicitAny: 0,
    genericAny: 0,
    nonNullAssertion: 0,
    tsSuppressions: 0,
    eslintTypeSuppressions: 0
  };
}

const project = new Project({
  skipAddingFilesFromTsConfig: true,
  compilerOptions: { allowJs: false }
});

project.addSourceFilesAtPaths([
  "packages/**/*.ts",
  "packages/**/*.tsx",
  "src/**/*.ts",
  "src/**/*.tsx",
  "server/**/*.ts",
  "scripts/**/*.ts",
  "components/**/*.ts",
  "components/**/*.tsx"
]);

function classifyArea(rel: string): Area | null {
  if (
    rel.includes("node_modules") ||
    rel.includes("/dist/") ||
    rel.includes("/dist") ||
    rel.includes(".turbo") ||
    rel.includes("compiled-js") ||
    rel.endsWith(".d.ts")
  ) {
    return null;
  }
  if (rel.startsWith("scripts/")) return "scripts";
  if (
    rel.includes("/__tests__/") ||
    rel.includes("/tests/") ||
    /\.test\.(ts|tsx)$/.test(rel) ||
    /\.spec\.(ts|tsx)$/.test(rel)
  ) {
    return "tests";
  }
  return "production";
}

function packageOf(rel: string): string {
  if (rel.startsWith("packages/")) {
    const parts = rel.split("/");
    return `${parts[0]}/${parts[1]}`;
  }
  if (rel.startsWith("src/")) return "app/src";
  if (rel.startsWith("server/")) return "server";
  if (rel.startsWith("scripts/")) return "scripts";
  if (rel.startsWith("components/")) return "components";
  return "other";
}

const TYPE_RULES = [
  "@typescript-eslint/no-explicit-any",
  "@typescript-eslint/no-unsafe-",
  "@typescript-eslint/no-non-null-assertion",
  "@typescript-eslint/consistent-type-assertions",
  "no-explicit-any"
];

function countCommentSuppressions(sourceFile: SourceFile): Pick<Counts, "tsSuppressions" | "eslintTypeSuppressions"> {
  let tsSuppressions = 0;
  let eslintTypeSuppressions = 0;

  for (const line of sourceFile.getFullText().split(/\r?\n/)) {
    const trimmed = line.trim();
    const comment =
      trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")
        ? line
        : line.slice(line.indexOf("//") >= 0 ? line.indexOf("//") : line.length);

    tsSuppressions += (comment.match(/@ts-(?:ignore|expect-error)/g) ?? []).length;

    if (/eslint-disable/.test(comment) && TYPE_RULES.some((rule) => comment.includes(rule))) {
      eslintTypeSuppressions += 1;
    }
  }

  return { tsSuppressions, eslintTypeSuppressions };
}

const ANNOTATION_DECLARATIONS = new Set<SyntaxKind>([
  SyntaxKind.Parameter,
  SyntaxKind.VariableDeclaration,
  SyntaxKind.PropertyDeclaration,
  SyntaxKind.PropertySignature,
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.MethodSignature,
  SyntaxKind.ArrowFunction,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
  SyntaxKind.TypeAliasDeclaration,
  SyntaxKind.IndexSignature,
  SyntaxKind.CallSignature,
  SyntaxKind.ConstructSignature
]);

const GENERIC_CONTAINERS = new Set<SyntaxKind>([
  SyntaxKind.TypeReference,
  SyntaxKind.CallExpression,
  SyntaxKind.NewExpression,
  SyntaxKind.TaggedTemplateExpression,
  SyntaxKind.TypeParameter
]);

function classifyAnyKeyword(node: Node): "explicitAny" | "genericAny" {
  const parent = node.getParent();
  if (!parent) return "explicitAny";
  const parentKind = parent.getKind();
  if (GENERIC_CONTAINERS.has(parentKind)) return "genericAny";
  if (ANNOTATION_DECLARATIONS.has(parentKind)) {
    const owner = parent as Node & { getTypeNode?: () => Node | undefined };
    if (owner.getTypeNode?.() === node) return "explicitAny";
  }
  return "explicitAny";
}

interface FileRow {
  file: string;
  area: Area;
  pkg: string;
  counts: Counts;
  total: number;
}

const byArea: Record<Area, Counts> = {
  production: emptyCounts(),
  tests: emptyCounts(),
  scripts: emptyCounts()
};
const byPackage: Record<string, Record<Area, Counts>> = {};
const rows: FileRow[] = [];

for (const sourceFile of project.getSourceFiles()) {
  const rel = path.relative(process.cwd(), sourceFile.getFilePath()).replace(/\\/g, "/");
  const area = classifyArea(rel);
  if (!area) continue;

  const counts = emptyCounts();
  const assertionTypeStarts = new Set<number>();

  sourceFile.forEachDescendant((node) => {
    const kind = node.getKind();

    if (kind === SyntaxKind.NonNullExpression) {
      counts.nonNullAssertion++;
      return;
    }

    let assertedType: Node | undefined;
    if (kind === SyntaxKind.AsExpression) {
      assertedType = node.asKindOrThrow(SyntaxKind.AsExpression).getTypeNode();
    } else if (kind === SyntaxKind.TypeAssertionExpression) {
      assertedType = node.asKindOrThrow(SyntaxKind.TypeAssertionExpression).getTypeNode();
    }

    if (assertedType) {
      const text = assertedType.getText().trim();
      const parent = node.getParent();
      const isNestedAssertion =
        parent?.getKind() === SyntaxKind.AsExpression &&
        (parent as Node & { getExpression?: () => Node }).getExpression?.() === node;

      if (text === "any") {
        counts.asAny++;
        assertionTypeStarts.add(assertedType.getStart());
      } else if (text === "unknown" && isNestedAssertion) {
        // `x as unknown as T`: count the construction once, at the inner assertion.
        counts.asUnknownAs++;
        assertionTypeStarts.add(assertedType.getStart());
      }
      return;
    }

    if (kind === SyntaxKind.AnyKeyword && !assertionTypeStarts.has(node.getStart())) {
      counts[classifyAnyKeyword(node)]++;
    }
  });

  const comments = countCommentSuppressions(sourceFile);
  counts.tsSuppressions += comments.tsSuppressions;
  counts.eslintTypeSuppressions += comments.eslintTypeSuppressions;

  const total = CATEGORIES.reduce((sum, category) => sum + counts[category], 0);
  if (total === 0) continue;

  const pkg = packageOf(rel);
  rows.push({ file: rel, area, pkg, counts, total });
  for (const category of CATEGORIES) {
    byArea[area][category] += counts[category];
  }
  byPackage[pkg] ??= { production: emptyCounts(), tests: emptyCounts(), scripts: emptyCounts() };
  for (const category of CATEGORIES) {
    byPackage[pkg][area][category] += counts[category];
  }
}

rows.sort((a, b) => a.file.localeCompare(b.file));

const totals = emptyCounts();
for (const area of ["production", "tests", "scripts"] as Area[]) {
  for (const category of CATEGORIES) totals[category] += byArea[area][category];
}

const HEADERS: Record<Category, string> = {
  asAny: "as any",
  asUnknownAs: "as unknown as",
  explicitAny: ": any",
  genericAny: "generic any",
  nonNullAssertion: "non-null !",
  tsSuppressions: "@ts-ignore/@ts-expect-error",
  eslintTypeSuppressions: "ESLint type suppressions"
};

function totalsLine(label: string, counts: Counts): string {
  const cells = CATEGORIES.map((category) => counts[category]);
  const total = cells.reduce((sum, value) => sum + value, 0);
  return `| ${label} | ${cells.join(" | ")} | ${total} |`;
}

const headerRow = `| Scope | ${CATEGORIES.map((category) => HEADERS[category]).join(" | ")} | Total |`;
const separatorRow = `| --- | ${CATEGORIES.map(() => "---:").join(" | ")} | ---: |`;

const markdown = [
  "# TypeScript type-debt inventory (AST)",
  "",
  "Generated by `pnpm exec tsx scripts/typecast-inventory.ts`. Deterministic; no timestamps.",
  "",
  "Scope: `packages/**/*.ts(x)`, `src/**/*.ts(x)`, `server/**/*.ts`, `scripts/**/*.ts`, `components/**/*.ts(x)`.",
  "Excluded: `node_modules`, `dist`, `.turbo`, `compiled-js`, `*.d.ts`.",
  "",
  "## Patterns",
  "",
  "| Metric | Detection | Notes |",
  "| --- | --- | --- |",
  "| as any | `AsExpression` / `TypeAssertionExpression` with type `any` | same rule as the ratchet |",
  "| as unknown as | nested assertion `as unknown as T` | counted once; standalone `as unknown` excluded |",
  "| : any | `AnyKeyword` in declaration annotations / composite type nodes | assertion `any` excluded |",
  "| generic any | `AnyKeyword` in type arguments | `Foo<any>`, `fn<any>()`, `new Foo<any>()` |",
  "| non-null ! | `NonNullExpression` | includes `foo!` and `foo!.bar` once |",
  "| @ts suppressions | `@ts-ignore` / `@ts-expect-error` in comment lines | string literals excluded |",
  "| ESLint suppressions | `eslint-disable*` naming a type rule | `no-explicit-any`, `no-unsafe-*`, `no-non-null-assertion`, `consistent-type-assertions` |",
  "",
  "`unknown` by itself is not debt and is not counted.",
  "",
  "## Relationship to the typecast ratchet",
  "",
  "The ratchet counts `as any` and standalone `as unknown` in every `.ts`/`.tsx` file, including `*.d.ts`. This inventory excludes declaration files and counts only the `as unknown as` construction, so its totals are intentionally not identical. Both use the same `AsExpression`/`TypeAssertionExpression` rule for `as any`.",
  "",
  "## Totals by area",
  "",
  headerRow,
  separatorRow,
  ...(["production", "tests", "scripts"] as Area[]).map((area) => totalsLine(area, byArea[area])),
  totalsLine("TOTAL", totals),
  "",
  "## Totals by package",
  "",
  headerRow,
  separatorRow,
  ...Object.keys(byPackage)
    .sort()
    .map((pkg) => {
      const aggregated = emptyCounts();
      for (const area of ["production", "tests", "scripts"] as Area[]) {
        for (const category of CATEGORIES) aggregated[category] += byPackage[pkg][area][category];
      }
      return totalsLine(pkg, aggregated);
    }),
  "",
  "## Files with type debt",
  "",
  `| File | Area | ${CATEGORIES.map((category) => HEADERS[category]).join(" | ")} | Total |`,
  `| --- | --- | ${CATEGORIES.map(() => "---:").join(" | ")} | ---: |`,
  ...rows.map(
    (row) =>
      `| ${row.file} | ${row.area} | ${CATEGORIES.map((category) => row.counts[category]).join(" | ")} | ${row.total} |`
  ),
  ""
].join("\n");

const json = {
  scope:
    "packages/**/*.ts(x), src/**/*.ts(x), server/**/*.ts, scripts/**/*.ts, components/**/*.ts(x)",
  excluded: ["node_modules", "dist", ".turbo", "compiled-js", "*.d.ts"],
  patterns: Object.fromEntries(CATEGORIES.map((category) => [category, HEADERS[category]])),
  byArea,
  byPackage,
  totals,
  files: rows
};

const outDir = path.join(process.cwd(), "docs", "audit");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "type-debt-inventory.md"), markdown, "utf-8");
fs.writeFileSync(path.join(outDir, "type-debt-inventory.json"), JSON.stringify(json, null, 2) + "\n", "utf-8");

console.log("=== F0 Type-debt inventory (AST) ===");
console.log(headerRow);
console.log(separatorRow);
for (const area of ["production", "tests", "scripts"] as Area[]) {
  console.log(totalsLine(area, byArea[area]));
}
console.log(totalsLine("TOTAL", totals));
console.log(`\nFiles with debt: ${rows.length}`);
console.log("Wrote docs/audit/type-debt-inventory.md and docs/audit/type-debt-inventory.json");
