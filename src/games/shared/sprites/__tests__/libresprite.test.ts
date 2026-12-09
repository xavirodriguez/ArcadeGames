import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildConvertArgs,
  buildExportSheetArgs,
  buildInspectArgs,
  buildOpenGuiCommand,
  buildRunScriptArgs,
  convertSpriteFormat,
  DEFAULT_MACOS_LIBRESPRITE_APP,
  DEFAULT_MACOS_LIBRESPRITE_BIN,
  exportSpriteSheet,
  inspectSprite,
  parseCliInspectionOutput,
  resolveLibreSpriteBinary
} from "../../../../../scripts/sprites/libresprite";

// Valid 1x1 RGBA PNG generated once so export tests need no duplicate PNG encoder.
const ONE_BY_ONE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";

function writeTempFile(directory: string, name: string, content: string | Buffer): string {
  const filePath = path.join(directory, name);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
  return filePath;
}

describe("LibreSprite CLI bridge", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "libresprite-bridge-"));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe("resolveLibreSpriteBinary", () => {
    it("prefers LIBRESPRITE_BIN when set and present", () => {
      const customBin = "/custom/bin/libresprite";
      const resolved = resolveLibreSpriteBinary({
        env: { LIBRESPRITE_BIN: customBin },
        platform: "darwin",
        exists: (candidate) => candidate === customBin
      });

      expect(resolved).toBe(customBin);
    });

    it("throws when LIBRESPRITE_BIN points to a missing path", () => {
      expect(() =>
        resolveLibreSpriteBinary({
          env: { LIBRESPRITE_BIN: "/missing/libresprite" },
          platform: "darwin",
          exists: () => false
        })
      ).toThrow("LIBRESPRITE_BIN points to a missing executable");
    });

    it("falls back to macOS .app bundle binary before PATH", () => {
      const resolved = resolveLibreSpriteBinary({
        env: { PATH: "/usr/local/bin" },
        platform: "darwin",
        exists: (candidate) => candidate === DEFAULT_MACOS_LIBRESPRITE_BIN
      });

      expect(resolved).toBe(DEFAULT_MACOS_LIBRESPRITE_BIN);
    });

    it("resolves executable from PATH on Linux", () => {
      const resolved = resolveLibreSpriteBinary({
        env: { PATH: "/usr/bin:/opt/bin" },
        platform: "linux",
        exists: (candidate) => candidate === "/opt/bin/libresprite"
      });

      expect(resolved).toBe("/opt/bin/libresprite");
    });

    it("throws an actionable error when binary is absent", () => {
      expect(() =>
        resolveLibreSpriteBinary({
          env: { PATH: "/usr/bin" },
          platform: "darwin",
          exists: () => false
        })
      ).toThrow("LibreSprite executable not found");
    });
  });

  describe("argument builders", () => {
    it("builds batch inspect, convert, and script arguments", () => {
      expect(buildInspectArgs("hero.aseprite")).toEqual([
        "-b",
        "--list-layers",
        "--list-tags",
        "hero.aseprite"
      ]);

      expect(
        buildConvertArgs("hero.png", "hero.aseprite", {
          scale: 2,
          palettePath: "db16.gpl"
        })
      ).toEqual([
        "-b",
        "--palette",
        "db16.gpl",
        "hero.png",
        "--scale",
        "2",
        "--save-as",
        "hero.aseprite"
      ]);

      expect(buildRunScriptArgs("draw.js", "hero.aseprite")).toEqual([
        "-b",
        "hero.aseprite",
        "--script",
        "draw.js"
      ]);
      expect(buildRunScriptArgs("draw.js")).toEqual(["-b", "--script", "draw.js"]);
    });

    it("builds batch export arguments defaulting to json-array", () => {
      const args = buildExportSheetArgs({
        inputPath: "bird.aseprite",
        sheetPath: "out/sheet.png",
        dataPath: "out/sheet.json",
        sheetType: "horizontal",
        frameTag: "flap",
        allLayers: true,
        shapePadding: 2
      });

      expect(args).toEqual([
        "-b",
        "bird.aseprite",
        "--all-layers",
        "--frame-tag",
        "flap",
        "--shape-padding",
        "2",
        "--sheet-type",
        "horizontal",
        "--list-layers",
        "--list-tags",
        "--format",
        "json-array",
        "--sheet",
        "out/sheet.png",
        "--data",
        "out/sheet.json"
      ]);
    });

    it("rejects invalid frame ranges and negative numeric flags", () => {
      expect(() =>
        buildExportSheetArgs({
          inputPath: "bird.aseprite",
          sheetPath: "sheet.png",
          dataPath: "sheet.json",
          frameRange: [4, 2]
        })
      ).toThrow("Invalid --frame-range");

      expect(() =>
        buildConvertArgs("a.png", "a.aseprite", { scale: -1 })
      ).toThrow("Invalid numeric value for --scale");
    });

    it("uses macOS open -a when LibreSprite.app exists", () => {
      const command = buildOpenGuiCommand("bird.aseprite", {
        platform: "darwin",
        exists: (candidate) => candidate === DEFAULT_MACOS_LIBRESPRITE_APP
      });

      expect(command).toEqual({
        command: "open",
        args: ["-a", DEFAULT_MACOS_LIBRESPRITE_APP, "bird.aseprite"]
      });
    });
  });

  describe("CLI runners and validation", () => {
    const fakeLookup = {
      env: { LIBRESPRITE_BIN: "/fake/libresprite" },
      exists: () => true
    };

    it("filters LibreSprite loader noise when parsing layer inspection output", () => {
      const parsed = parseCliInspectionOutput(
        [
          "LibreSprite 1.3",
          'Loading file "/Users/test/default.ase" (ase)',
          "Using loader for format ase,aseprite",
          "body",
          "outline"
        ].join("\n")
      );

      expect(parsed.layers).toEqual(["body", "outline"]);
    });

    it("inspects sprite and returns filtered layers", () => {
      const inputPath = writeTempFile(tempDir, "bird.aseprite", "stub");
      const inspection = inspectSprite(
        inputPath,
        () => ({ stdout: "Loading file x\nLayer\nVFX\n", stderr: "" }),
        fakeLookup
      );

      expect(inspection.layers).toEqual(["Layer", "VFX"]);
    });

    it("exports sheet.png + sheet.json and validates schema and PNG dimensions", () => {
      const inputPath = writeTempFile(tempDir, "bird.aseprite", "stub");
      const sheetPath = path.join(tempDir, "out/sheet.png");
      const dataPath = path.join(tempDir, "out/sheet.json");

      const result = exportSpriteSheet(
        { inputPath, sheetPath, dataPath },
        () => {
          fs.writeFileSync(sheetPath, Buffer.from(ONE_BY_ONE_PNG_BASE64, "base64"));
          fs.writeFileSync(
            dataPath,
            JSON.stringify({
              frames: [
                {
                  filename: "bird.aseprite",
                  frame: { x: 0, y: 0, w: 1, h: 1 },
                  rotated: false,
                  trimmed: false,
                  duration: 100
                }
              ],
              meta: {
                size: { w: 1, h: 1 },
                frameTags: []
              }
            })
          );
          return { stdout: "", stderr: "" };
        },
        fakeLookup
      );

      expect(result.width).toBe(1);
      expect(result.height).toBe(1);
      expect(result.metadata.meta.size).toEqual({ w: 1, h: 1 });
    });

    it("fails when exported JSON meta.size mismatches PNG dimensions", () => {
      const inputPath = writeTempFile(tempDir, "bird.aseprite", "stub");
      const sheetPath = path.join(tempDir, "out/sheet.png");
      const dataPath = path.join(tempDir, "out/sheet.json");

      expect(() =>
        exportSpriteSheet(
          { inputPath, sheetPath, dataPath },
          () => {
            fs.writeFileSync(sheetPath, Buffer.from(ONE_BY_ONE_PNG_BASE64, "base64"));
            fs.writeFileSync(
              dataPath,
              JSON.stringify({
                frames: [],
                meta: { size: { w: 32, h: 32 } }
              })
            );
            return { stdout: "", stderr: "" };
          },
          fakeLookup
        )
      ).toThrow("does not match PNG dimensions");
    });

    it("fails when exported PNG is corrupt or missing", () => {
      const inputPath = writeTempFile(tempDir, "bird.aseprite", "stub");
      const sheetPath = path.join(tempDir, "out/sheet.png");
      const dataPath = path.join(tempDir, "out/sheet.json");

      expect(() =>
        exportSpriteSheet(
          { inputPath, sheetPath, dataPath },
          () => {
            fs.writeFileSync(sheetPath, Buffer.from("not-a-png"));
            fs.writeFileSync(dataPath, "{}");
            return { stdout: "", stderr: "" };
          },
          fakeLookup
        )
      ).toThrow("not a valid PNG");
    });

    it("converts format and verifies output file exists", () => {
      const inputPath = writeTempFile(tempDir, "in.png", Buffer.from(ONE_BY_ONE_PNG_BASE64, "base64"));
      const outputPath = path.join(tempDir, "nested/out.aseprite");

      convertSpriteFormat(
        inputPath,
        outputPath,
        {},
        () => {
          fs.writeFileSync(outputPath, "aseprite-bytes");
          return { stdout: "", stderr: "" };
        },
        fakeLookup
      );

      expect(fs.existsSync(outputPath)).toBe(true);
    });
  });
});
