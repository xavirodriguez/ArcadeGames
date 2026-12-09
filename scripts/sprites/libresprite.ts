import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { AsepriteExportSchema, type AsepriteExport } from "./SpriteSourceSchemas";
import { readPngDimensions } from "../../src/games/shared/sprites/SpriteManifestValidator";

export const DEFAULT_MACOS_LIBRESPRITE_BIN =
  "/Applications/libresprite.app/Contents/MacOS/libresprite";
export const DEFAULT_MACOS_LIBRESPRITE_APP = "/Applications/libresprite.app";

export type LibreSpriteJsonFormat = "json-array" | "json-hash";
export type LibreSpriteSheetType =
  | "horizontal"
  | "vertical"
  | "rows"
  | "columns"
  | "packed";

export interface LibreSpriteCommandResult {
  stdout: string;
  stderr: string;
}

export type LibreSpriteRunner = (
  command: string,
  args: readonly string[]
) => LibreSpriteCommandResult;

export interface LibreSpriteExportOptions {
  inputPath: string;
  sheetPath: string;
  dataPath: string;
  format?: LibreSpriteJsonFormat;
  sheetType?: LibreSpriteSheetType;
  sheetWidth?: number;
  sheetHeight?: number;
  scale?: number;
  splitLayers?: boolean;
  layer?: string;
  allLayers?: boolean;
  frameTag?: string;
  frameRange?: readonly [number, number];
  ignoreEmpty?: boolean;
  borderPadding?: number;
  shapePadding?: number;
  innerPadding?: number;
  palettePath?: string;
}

export interface LibreSpriteConvertOptions {
  scale?: number;
  palettePath?: string;
}

export interface LibreSpriteBinaryLookupOptions {
  env?: Readonly<Record<string, string | undefined>>;
  platform?: NodeJS.Platform;
  exists?: (filePath: string) => boolean;
}

export interface LibreSpriteInspection {
  layers: string[];
  tags: string[];
  rawLines: string[];
}

export interface LibreSpriteExportResult {
  sheetPath: string;
  dataPath: string;
  width: number;
  height: number;
  metadata: AsepriteExport;
}

function defaultExists(filePath: string): boolean {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

/** Default synchronous process runner without shell interpolation. */
export const defaultLibreSpriteRunner: LibreSpriteRunner = (command, args) => {
  const stdout = execFileSync(command, [...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
  return { stdout, stderr: "" };
};

/** Resolve the local LibreSprite CLI executable path from env, macOS bundle, or PATH. */
export function resolveLibreSpriteBinary(
  options: LibreSpriteBinaryLookupOptions = {}
): string {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const exists = options.exists ?? defaultExists;

  const configuredBin = env.LIBRESPRITE_BIN?.trim();
  if (configuredBin) {
    if (!exists(configuredBin)) {
      throw new Error(
        "LIBRESPRITE_BIN points to a missing executable: " + configuredBin
      );
    }
    return configuredBin;
  }

  if (platform === "darwin" && exists(DEFAULT_MACOS_LIBRESPRITE_BIN)) {
    return DEFAULT_MACOS_LIBRESPRITE_BIN;
  }

  const executableName = platform === "win32" ? "libresprite.exe" : "libresprite";
  const pathEntries = (env.PATH ?? "").split(path.delimiter).filter(Boolean);
  for (const directory of pathEntries) {
    const candidate = path.join(directory, executableName);
    if (exists(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "LibreSprite executable not found. Install LibreSprite (on macOS at " +
    DEFAULT_MACOS_LIBRESPRITE_APP +
    ") or set LIBRESPRITE_BIN."
  );
}

function pushNumericFlag(
  args: string[],
  flag: string,
  value: number | undefined
): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Invalid numeric value for " + flag + ": " + String(value));
  }
  args.push(flag, String(value));
}

function pushPositiveIntegerFlag(
  args: string[],
  flag: string,
  value: number | undefined
): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error("Expected positive integer for " + flag + ": " + String(value));
  }
  args.push(flag, String(value));
}

/** Build CLI arguments to inspect layers and frame tags of a sprite file. */
export function buildInspectArgs(inputPath: string): string[] {
  return ["-b", "--list-layers", "--list-tags", inputPath];
}

/** Build CLI arguments to convert between PNG and .aseprite formats. */
export function buildConvertArgs(
  inputPath: string,
  outputPath: string,
  options: LibreSpriteConvertOptions = {}
): string[] {
  const args: string[] = ["-b"];
  if (options.palettePath) {
    args.push("--palette", options.palettePath);
  }
  args.push(inputPath);
  pushNumericFlag(args, "--scale", options.scale);
  args.push("--save-as", outputPath);
  return args;
}

/** Build CLI arguments to run a LibreSprite JavaScript script in batch mode. */
export function buildRunScriptArgs(
  scriptPath: string,
  inputPath?: string
): string[] {
  const args: string[] = ["-b"];
  if (inputPath) {
    args.push(inputPath);
  }
  args.push("--script", scriptPath);
  return args;
}

/** Build CLI arguments to export a sprite sheet PNG and Aseprite-compatible JSON. */
export function buildExportSheetArgs(options: LibreSpriteExportOptions): string[] {
  const args: string[] = ["-b"];
  if (options.palettePath) {
    args.push("--palette", options.palettePath);
  }
  args.push(options.inputPath);

  pushNumericFlag(args, "--scale", options.scale);
  if (options.splitLayers) {
    args.push("--split-layers");
  }
  if (options.layer) {
    args.push("--layer", options.layer);
  }
  if (options.allLayers) {
    args.push("--all-layers");
  }
  if (options.frameTag) {
    args.push("--frame-tag", options.frameTag);
  }
  if (options.frameRange) {
    const [from, to] = options.frameRange;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) {
      throw new Error("Invalid --frame-range: expected non-negative [from, to] with from <= to.");
    }
    args.push("--frame-range", `${from},${to}`);
  }
  if (options.ignoreEmpty) {
    args.push("--ignore-empty");
  }

  pushNumericFlag(args, "--border-padding", options.borderPadding);
  pushNumericFlag(args, "--shape-padding", options.shapePadding);
  pushNumericFlag(args, "--inner-padding", options.innerPadding);
  pushPositiveIntegerFlag(args, "--sheet-width", options.sheetWidth);
  pushPositiveIntegerFlag(args, "--sheet-height", options.sheetHeight);

  if (options.sheetType) {
    args.push("--sheet-type", options.sheetType);
  }

  args.push(
    "--list-layers",
    "--list-tags",
    "--format",
    options.format ?? "json-array",
    "--sheet",
    options.sheetPath,
    "--data",
    options.dataPath
  );

  return args;
}

/** Build command + args to open a sprite in the LibreSprite desktop UI. */
export function buildOpenGuiCommand(
  filePath: string,
  options: LibreSpriteBinaryLookupOptions = {}
): { command: string; args: string[] } {
  const platform = options.platform ?? process.platform;
  const exists = options.exists ?? defaultExists;
  if (platform === "darwin" && exists(DEFAULT_MACOS_LIBRESPRITE_APP)) {
    return {
      command: "open",
      args: ["-a", DEFAULT_MACOS_LIBRESPRITE_APP, filePath]
    };
  }
  return {
    command: resolveLibreSpriteBinary(options),
    args: [filePath]
  };
}

/** Parse layer/tag output emitted by `libresprite -b --list-layers --list-tags`. */
export function parseCliInspectionOutput(output: string): LibreSpriteInspection {
  const rawLines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (line.length === 0) return false;
      if (line.startsWith("LibreSprite ")) return false;
      if (line.startsWith("Loading file ")) return false;
      if (line.startsWith("Using loader for format ")) return false;
      return true;
    });

  return {
    layers: rawLines,
    tags: [],
    rawLines
  };
}

function assertFileExists(filePath: string, label: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(label + " does not exist: " + filePath);
  }
}

/** Inspect layers and tags of a sprite via LibreSprite batch CLI. */
export function inspectSprite(
  inputPath: string,
  runner: LibreSpriteRunner = defaultLibreSpriteRunner,
  lookupOptions: LibreSpriteBinaryLookupOptions = {}
): LibreSpriteInspection {
  assertFileExists(inputPath, "Input sprite");
  const binary = resolveLibreSpriteBinary(lookupOptions);
  const result = runner(binary, buildInspectArgs(inputPath));
  return parseCliInspectionOutput(result.stdout);
}

/** Convert an image between PNG and .aseprite formats via LibreSprite batch CLI. */
export function convertSpriteFormat(
  inputPath: string,
  outputPath: string,
  options: LibreSpriteConvertOptions = {},
  runner: LibreSpriteRunner = defaultLibreSpriteRunner,
  lookupOptions: LibreSpriteBinaryLookupOptions = {}
): void {
  assertFileExists(inputPath, "Input sprite");
  if (options.palettePath) {
    assertFileExists(options.palettePath, "Palette file");
  }
  fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
  const binary = resolveLibreSpriteBinary(lookupOptions);
  runner(binary, buildConvertArgs(inputPath, outputPath, options));
  assertFileExists(outputPath, "Converted output");
}

/** Run a LibreSprite JavaScript automation script in headless batch mode. */
export function runLibreSpriteScript(
  scriptPath: string,
  inputPath?: string,
  runner: LibreSpriteRunner = defaultLibreSpriteRunner,
  lookupOptions: LibreSpriteBinaryLookupOptions = {}
): LibreSpriteCommandResult {
  assertFileExists(scriptPath, "LibreSprite script");
  if (inputPath) {
    assertFileExists(inputPath, "Input sprite");
  }
  const binary = resolveLibreSpriteBinary(lookupOptions);
  return runner(binary, buildRunScriptArgs(scriptPath, inputPath));
}

/**
 * Export a `.aseprite` sprite into `sheet.png` + `sheet.json` compatible with
 * `SpritePipeline.ts` and validate PNG dimensions against JSON `meta.size`.
 */
export function exportSpriteSheet(
  options: LibreSpriteExportOptions,
  runner: LibreSpriteRunner = defaultLibreSpriteRunner,
  lookupOptions: LibreSpriteBinaryLookupOptions = {}
): LibreSpriteExportResult {
  assertFileExists(options.inputPath, "Input sprite");
  if (options.palettePath) {
    assertFileExists(options.palettePath, "Palette file");
  }

  fs.mkdirSync(path.dirname(path.resolve(options.sheetPath)), { recursive: true });
  fs.mkdirSync(path.dirname(path.resolve(options.dataPath)), { recursive: true });

  const binary = resolveLibreSpriteBinary(lookupOptions);
  runner(binary, buildExportSheetArgs(options));

  assertFileExists(options.sheetPath, "Exported PNG sheet");
  assertFileExists(options.dataPath, "Exported JSON metadata");

  const pngBytes = fs.readFileSync(options.sheetPath);
  const pngDimensions = readPngDimensions(pngBytes);
  if (!pngDimensions) {
    throw new Error(
      "Exported sheet is not a valid PNG with IHDR dimensions: " + options.sheetPath
    );
  }

  const rawJson: unknown = JSON.parse(fs.readFileSync(options.dataPath, "utf8"));
  const parsed = AsepriteExportSchema.safeParse(rawJson);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => issue.path.join(".") + ": " + issue.message)
      .join("; ");
    throw new Error("Exported JSON failed Aseprite schema validation: " + details);
  }

  const metaSize = parsed.data.meta.size;
  if (
    !metaSize ||
    metaSize.w !== pngDimensions.width ||
    metaSize.h !== pngDimensions.height
  ) {
    throw new Error(
      "Exported metadata size does not match PNG dimensions: JSON " +
      (metaSize ? `${metaSize.w}x${metaSize.h}` : "<missing>") +
      ` vs PNG ${pngDimensions.width}x${pngDimensions.height}.`
    );
  }

  return {
    sheetPath: options.sheetPath,
    dataPath: options.dataPath,
    width: pngDimensions.width,
    height: pngDimensions.height,
    metadata: parsed.data
  };
}

/** Launch LibreSprite GUI with the target file for manual visual editing. */
export function openInLibreSprite(
  filePath: string,
  runner: LibreSpriteRunner = defaultLibreSpriteRunner,
  lookupOptions: LibreSpriteBinaryLookupOptions = {}
): void {
  assertFileExists(filePath, "Sprite file");
  const { command, args } = buildOpenGuiCommand(filePath, lookupOptions);
  runner(command, args);
}
