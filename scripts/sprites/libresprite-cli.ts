import {
  convertSpriteFormat,
  exportSpriteSheet,
  inspectSprite,
  openInLibreSprite,
  resolveLibreSpriteBinary,
  runLibreSpriteScript,
  type LibreSpriteJsonFormat,
  type LibreSpriteSheetType
} from "./libresprite";

function readFlagValue(args: readonly string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  for (let index = 0; index < args.length; index++) {
    const current = args[index] ?? "";
    if (current.startsWith(prefix)) {
      return current.slice(prefix.length);
    }
    if (current === `--${name}`) {
      const next = args[index + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`--${name} requires a value.`);
      }
      return next;
    }
  }
  return undefined;
}

function hasFlag(args: readonly string[], name: string): boolean {
  return args.includes(`--${name}`);
}

function parseOptionalNumber(value: string | undefined, flag: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric value for --${flag}: ${value}`);
  }
  return parsed;
}

function parseFormat(value: string | undefined): LibreSpriteJsonFormat | undefined {
  if (value === undefined) return undefined;
  if (value === "json-array" || value === "json-hash") return value;
  throw new Error(`Unsupported --format "${value}". Use json-array or json-hash.`);
}

function parseSheetType(value: string | undefined): LibreSpriteSheetType | undefined {
  if (value === undefined) return undefined;
  if (
    value === "horizontal" ||
    value === "vertical" ||
    value === "rows" ||
    value === "columns" ||
    value === "packed"
  ) {
    return value;
  }
  throw new Error(`Unsupported --sheet-type "${value}".`);
}

function requireFlag(args: readonly string[], name: string): string {
  const value = readFlagValue(args, name);
  if (!value || value.trim().length === 0) {
    throw new Error(`--${name} is required.`);
  }
  return value;
}

function printUsage(): void {
  console.log(
    [
      "Usage: pnpm run sprites:export -- <subcommand> [options]",
      "",
      "Subcommands:",
      "  which                                    Print resolved LibreSprite binary path",
      "  inspect --in <file.aseprite>             List layers and tags",
      "  export  --in <file> --sheet <out.png> --data <out.json> [--format json-array|json-hash] [--scale N] [--sheet-type packed|horizontal|vertical|rows|columns] [--frame-tag name] [--layer name] [--all-layers] [--palette file.gpl]",
      "  convert --in <file> --out <file> [--scale N] [--palette file.gpl]",
      "  script  --script <file.js> [--in <file>]",
      "  open    --in <file.aseprite>"
    ].join("\n")
  );
}

function main(): void {
  try {
    const rawArgs = process.argv.slice(2).filter((arg) => arg !== "--");
    const subcommand = rawArgs[0];
    const args = rawArgs.slice(1);

    if (!subcommand || subcommand === "--help" || subcommand === "-h") {
      printUsage();
      return;
    }

    switch (subcommand) {
      case "which": {
        console.log(resolveLibreSpriteBinary());
        return;
      }
      case "inspect": {
        const inputPath = requireFlag(args, "in");
        const inspection = inspectSprite(inputPath);
        console.log(JSON.stringify(inspection, null, 2));
        return;
      }
      case "convert": {
        const inputPath = requireFlag(args, "in");
        const outputPath = requireFlag(args, "out");
        convertSpriteFormat(inputPath, outputPath, {
          scale: parseOptionalNumber(readFlagValue(args, "scale"), "scale"),
          palettePath: readFlagValue(args, "palette")
        });
        console.log(`[sprites:export] Converted ${inputPath} -> ${outputPath}`);
        return;
      }
      case "script": {
        const scriptPath = requireFlag(args, "script");
        const inputPath = readFlagValue(args, "in");
        const result = runLibreSpriteScript(scriptPath, inputPath);
        if (result.stdout.trim().length > 0) {
          console.log(result.stdout.trim());
        }
        return;
      }
      case "open": {
        const inputPath = requireFlag(args, "in");
        openInLibreSprite(inputPath);
        console.log(`[sprites:export] Opened ${inputPath} in LibreSprite.`);
        return;
      }
      case "export": {
        const inputPath = requireFlag(args, "in");
        const sheetPath = requireFlag(args, "sheet");
        const dataPath = requireFlag(args, "data");
        const result = exportSpriteSheet({
          inputPath,
          sheetPath,
          dataPath,
          format: parseFormat(readFlagValue(args, "format")),
          sheetType: parseSheetType(readFlagValue(args, "sheet-type")),
          scale: parseOptionalNumber(readFlagValue(args, "scale"), "scale"),
          layer: readFlagValue(args, "layer"),
          allLayers: hasFlag(args, "all-layers"),
          frameTag: readFlagValue(args, "frame-tag"),
          palettePath: readFlagValue(args, "palette")
        });
        console.log(
          `[sprites:export] Exported ${result.sheetPath} (${result.width}x${result.height}) + ${result.dataPath}`
        );
        return;
      }
      default:
        throw new Error(`Unknown subcommand: ${subcommand}`);
    }
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("[sprites:export] " + detail);
    process.exitCode = 1;
  }
}

main();
