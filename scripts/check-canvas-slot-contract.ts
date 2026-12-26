import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

/**
 * Guard #1 — CanvasRenderer / GameRenderer slot wrapper contract.
 *
 * `CanvasRenderer` positions itself using `position: "absolute"` with `fieldRect`
 * coordinates (`left: fieldRect.x, top: fieldRect.y, width: fieldRect.width,
 * height: fieldRect.height`) computed by `GameLayoutShell`. Nesting `<CanvasRenderer>`
 * or `<GameRenderer>` inside a centered, fixed-size, or `onLayout`-measured wrapper
 * shifts the canvas off-center (causing split-screen rendering and clipped maps).
 *
 * Interactive pointer/touch handlers must live in a sibling overlay positioned at
 * `fieldRect` (using `screenToGame`), never in a parent box that constrains the
 * renderer.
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

const RENDERER_NAMES = new Set(["CanvasRenderer", "GameRenderer"]);

export type CanvasSlotViolationKind =
  | "canvas-slot-on-layout"
  | "canvas-slot-centered-wrapper"
  | "canvas-slot-fixed-size";

export interface CanvasSlotViolation {
  file: string;
  line: number;
  kind: CanvasSlotViolationKind;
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

function lineOf(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function unwrapExpr(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function getTagNameText(tagName: ts.JsxTagNameExpression): string | null {
  if (ts.isIdentifier(tagName)) return tagName.text;
  if (ts.isPropertyAccessExpression(tagName)) return tagName.name.text;
  return null;
}

function containsRendererDescendant(node: ts.Node): boolean {
  if (ts.isJsxSelfClosingElement(node)) {
    const name = getTagNameText(node.tagName);
    if (name && RENDERER_NAMES.has(name)) return true;
  } else if (ts.isJsxElement(node)) {
    const name = getTagNameText(node.openingElement.tagName);
    if (name && RENDERER_NAMES.has(name)) return true;
  }

  let found = false;
  ts.forEachChild(node, (child) => {
    if (!found && containsRendererDescendant(child)) {
      found = true;
    }
  });
  return found;
}

/** Extracts `StyleSheet.create({ key: { ... } })` style maps from a file. */
function collectStyleSheets(sourceFile: ts.SourceFile): Map<string, Map<string, ts.ObjectLiteralExpression>> {
  const sheets = new Map<string, Map<string, ts.ObjectLiteralExpression>>();

  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      const init = unwrapExpr(node.initializer);
      if (
        ts.isCallExpression(init) &&
        ts.isPropertyAccessExpression(init.expression) &&
        ts.isIdentifier(init.expression.expression) &&
        init.expression.expression.text === "StyleSheet" &&
        init.expression.name.text === "create" &&
        init.arguments.length >= 1
      ) {
        const arg = unwrapExpr(init.arguments[0]);
        if (ts.isObjectLiteralExpression(arg)) {
          const styleMap = new Map<string, ts.ObjectLiteralExpression>();
          for (const prop of arg.properties) {
            if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
              const value = unwrapExpr(prop.initializer);
              if (ts.isObjectLiteralExpression(value)) {
                styleMap.set(prop.name.text, value);
              }
            }
          }
          sheets.set(node.name.text, styleMap);
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return sheets;
}

function getStringLiteralValue(expr: ts.Expression): string | null {
  const unwrapped = unwrapExpr(expr);
  if (ts.isStringLiteral(unwrapped) || ts.isNoSubstitutionTemplateLiteral(unwrapped)) {
    return unwrapped.text;
  }
  return null;
}

function collectStyleObjects(
  expr: ts.Expression,
  sheets: Map<string, Map<string, ts.ObjectLiteralExpression>>
): ts.ObjectLiteralExpression[] {
  const unwrapped = unwrapExpr(expr);
  if (ts.isObjectLiteralExpression(unwrapped)) {
    return [unwrapped];
  }
  if (ts.isArrayLiteralExpression(unwrapped)) {
    const collected: ts.ObjectLiteralExpression[] = [];
    for (const el of unwrapped.elements) {
      if (ts.isExpression(el)) {
        collected.push(...collectStyleObjects(el, sheets));
      }
    }
    return collected;
  }
  if (ts.isPropertyAccessExpression(unwrapped) && ts.isIdentifier(unwrapped.expression)) {
    const sheet = sheets.get(unwrapped.expression.text);
    const obj = sheet?.get(unwrapped.name.text);
    if (obj) return [obj];
  }
  if (ts.isConditionalExpression(unwrapped)) {
    return [
      ...collectStyleObjects(unwrapped.whenTrue, sheets),
      ...collectStyleObjects(unwrapped.whenFalse, sheets),
    ];
  }
  return [];
}

function inspectWrapperAttributes(
  opening: ts.JsxOpeningElement,
  file: string,
  sourceFile: ts.SourceFile,
  sheets: Map<string, Map<string, ts.ObjectLiteralExpression>>,
  violations: CanvasSlotViolation[]
): void {
  const tagName = getTagNameText(opening.tagName) ?? "<element>";
  for (const attr of opening.attributes.properties) {
    if (!ts.isJsxAttribute(attr) || !ts.isIdentifier(attr.name)) continue;
    const attrName = attr.name.text;

    if (attrName === "onLayout") {
      violations.push({
        file,
        line: lineOf(sourceFile, attr),
        kind: "canvas-slot-on-layout",
        detail:
          `Ancestor <${tagName}> wrapping CanvasRenderer/GameRenderer sets onLayout; ` +
          `GameLayoutShell owns canvas dimensions via fieldRect.`,
      });
      continue;
    }

    if (attrName === "style" && attr.initializer && ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
      const objects = collectStyleObjects(attr.initializer.expression, sheets);
      for (const obj of objects) {
        for (const prop of obj.properties) {
          if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) continue;
          const propName = ts.isIdentifier(prop.name)
            ? prop.name.text
            : ts.isStringLiteral(prop.name)
              ? prop.name.text
              : null;
          if (!propName) continue;

          if (propName === "alignItems" || propName === "justifyContent") {
            const val = ts.isPropertyAssignment(prop) ? getStringLiteralValue(prop.initializer) : null;
            if (val === "center") {
              violations.push({
                file,
                line: lineOf(sourceFile, prop),
                kind: "canvas-slot-centered-wrapper",
                detail:
                  `Ancestor <${tagName}> wrapping CanvasRenderer/GameRenderer uses ${propName}: "center", ` +
                  `which offsets absolute-positioned renderers into split-screen rendering.`,
              });
            }
          } else if (propName === "width" || propName === "height") {
            const val = ts.isPropertyAssignment(prop) ? getStringLiteralValue(prop.initializer) : null;
            if (val !== "100%") {
              violations.push({
                file,
                line: lineOf(sourceFile, prop),
                kind: "canvas-slot-fixed-size",
                detail:
                  `Ancestor <${tagName}> wrapping CanvasRenderer/GameRenderer sets explicit ${propName}; ` +
                  `let GameLayoutShell fieldRect size the renderer or use a sibling overlay.`,
              });
            }
          }
        }
      }
    }
  }
}

export function findCanvasSlotViolations(sources: SourceInput[]): CanvasSlotViolation[] {
  const violations: CanvasSlotViolation[] = [];

  for (const source of sources) {
    const sourceFile = ts.createSourceFile(
      source.file,
      source.text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    const sheets = collectStyleSheets(sourceFile);

    const inspectSlotNode = (node: ts.Node): void => {
      if (ts.isJsxElement(node)) {
        const name = getTagNameText(node.openingElement.tagName);
        if (name && RENDERER_NAMES.has(name)) {
          return;
        }
        if (containsRendererDescendant(node)) {
          inspectWrapperAttributes(node.openingElement, source.file, sourceFile, sheets, violations);
        }
        for (const child of node.children) {
          inspectSlotNode(child);
        }
        return;
      }

      if (ts.isJsxFragment(node)) {
        for (const child of node.children) {
          inspectSlotNode(child);
        }
        return;
      }

      if (ts.isJsxExpression(node) && node.expression) {
        inspectSlotNode(node.expression);
        return;
      }

      if (ts.isConditionalExpression(node)) {
        inspectSlotNode(node.whenTrue);
        inspectSlotNode(node.whenFalse);
        return;
      }

      if (ts.isBinaryExpression(node)) {
        inspectSlotNode(node.right);
        return;
      }

      if (ts.isParenthesizedExpression(node)) {
        inspectSlotNode(node.expression);
      }
    };

    const visit = (node: ts.Node): void => {
      if (
        ts.isJsxAttribute(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === "canvasSlot" &&
        node.initializer &&
        ts.isJsxExpression(node.initializer) &&
        node.initializer.expression
      ) {
        inspectSlotNode(node.initializer.expression);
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

export function checkRepository(rootDir: string): { violations: CanvasSlotViolation[]; fileCount: number } {
  const appDir = path.join(rootDir, "src", "app");
  const files = getAllSourceFiles(appDir).filter((filePath) => !isTestSource(path.relative(rootDir, filePath)));
  const sources: SourceInput[] = files.map((filePath) => ({
    file: normalizePath(path.relative(rootDir, filePath)),
    text: fs.readFileSync(filePath, "utf-8"),
  }));

  return { violations: findCanvasSlotViolations(sources), fileCount: sources.length };
}

function runChecker(): void {
  const { violations, fileCount } = checkRepository(ROOT_DIR);
  if (violations.length > 0) {
    console.error("❌ Canvas slot wrapper violations:");
    for (const violation of violations) {
      console.error(`  - ${violation.file}:${violation.line} [${violation.kind}] — ${violation.detail}`);
    }
    process.exit(1);
  }
  console.log(
    `✅ Canvas slot contract: no centered, fixed-size, or onLayout renderer wrappers in ${fileCount} app source file(s) scanned.`
  );
}

const entryPoint = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entryPoint === path.resolve(__filename)) {
  runChecker();
}
