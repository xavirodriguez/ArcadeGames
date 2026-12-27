import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import ts from "typescript";
import type { SpriteSheetDefinition } from "@arcadekernel/core";
import {
  checkSpriteArtifacts,
  generateSpriteArtifacts,
  writeSpriteArtifacts
} from "../../../../../scripts/sprites/SpritePipeline";

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) === 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, checksum]);
}

function makePng(width: number, height: number): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const scanline = Buffer.alloc(width * 4 + 1);
  const rawPixels = Buffer.concat(Array.from({ length: height }, () => scanline));
  return Buffer.concat([
    signature,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(rawPixels)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function writeSource(
  repositoryRoot: string,
  category: string,
  id: string,
  config: Record<string, unknown>,
  imageName: string,
  imageBytes: Buffer
): string {
  const directory = path.join(repositoryRoot, "assets/sprites/sources", category, id);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "config.json"), JSON.stringify(config, null, 2));
  fs.writeFileSync(path.join(directory, imageName), imageBytes);
  return directory;
}

describe("SpritePipeline", () => {
  let repositoryRoot: string;

  beforeEach(() => {
    repositoryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "sprite-pipeline-"));
  });

  afterEach(() => {
    fs.rmSync(repositoryRoot, { recursive: true, force: true });
  });

  it("generates Aseprite PNG, canonical typed definition and a sorted registry index", () => {
    const fixturePath = path.resolve(
      __dirname,
      "../../../../../scripts/sprites/fixtures/aseprite-sample.json"
    );
    const fixtureContent = fs.readFileSync(fixturePath, "utf8");
    const fixture: { meta: { size: { w: number; h: number } } } = JSON.parse(fixtureContent);
    const directory = writeSource(
      repositoryRoot,
      "enemies",
      "sample_samurai",
      {
        id: "sample_samurai",
        frameWidth: 48,
        frameHeight: 64,
        anchor: { x: 0.5, y: 1 }
      },
      "sheet.png",
      makePng(fixture.meta.size.w, fixture.meta.size.h)
    );
    fs.writeFileSync(path.join(directory, "sheet.json"), fixtureContent);
    fs.writeFileSync(
      path.join(directory, "events.json"),
      JSON.stringify({
        animations: {
          attack: [{ frame: 2, type: "sfx", payload: { cue: "slash" } }]
        }
      })
    );

    const result = generateSpriteArtifacts({ repositoryRoot });
    const paths = result.artifacts.map((artifact) => artifact.path);

    expect(result.sheets).toHaveLength(1);
    expect(result.sheets[0]?.animationNames).toEqual(["attack", "idle"]);
    expect(paths).toContain("assets/sprites/generated/enemies/sample_samurai.atlas.png");
    expect(paths).toContain("src/games/shared/sprites/generated/sample_samurai.generated.ts");
    expect(paths).toContain("src/games/shared/sprites/generated/index.generated.ts");

    const definitionArtifact = result.artifacts.find((artifact) =>
      artifact.path.endsWith("sample_samurai.generated.ts")
    );
    expect(definitionArtifact?.content).toContain("require(");
    expect(definitionArtifact?.content).toContain("sample_samurai.atlas.png");
    expect(definitionArtifact?.content).toContain('"cue": "slash"');

    const pngArtifact = result.artifacts.find((artifact) =>
      artifact.path.endsWith("sample_samurai.atlas.png")
    );
    expect(Buffer.isBuffer(pngArtifact?.content)).toBe(true);
  });

  it("supports static full-image sources without inventing source rectangles", () => {
    writeSource(
      repositoryRoot,
      "props",
      "tower_basic_art",
      {
        id: "tower_basic_art",
        frameWidth: 34,
        frameHeight: 34,
        sourceMode: "full-image",
        anchor: { x: 0.5, y: 0.5 }
      },
      "image.png",
      makePng(2, 2)
    );

    const result = generateSpriteArtifacts({ repositoryRoot });
    const definition = result.artifacts.find((artifact) =>
      artifact.path.endsWith("tower_basic_art.generated.ts")
    );

    expect(definition?.content).toContain('"sourceMode": "full-image"');
    expect(definition?.content).toContain('"frames": []');
  });

  it("writes deterministically and check mode detects drift without repairing it", () => {
    writeSource(
      repositoryRoot,
      "props",
      "simple_prop",
      {
        id: "simple_prop",
        frameWidth: 16,
        frameHeight: 16,
        sourceMode: "full-image"
      },
      "image.png",
      makePng(3, 3)
    );

    const result = generateSpriteArtifacts({ repositoryRoot });
    expect(checkSpriteArtifacts(repositoryRoot, result).length).toBeGreaterThan(0);

    writeSpriteArtifacts(repositoryRoot, result);
    expect(checkSpriteArtifacts(repositoryRoot, result)).toEqual([]);

    const definitionPath = path.join(
      repositoryRoot,
      "src/games/shared/sprites/generated/simple_prop.generated.ts"
    );
    const original = fs.readFileSync(definitionPath, "utf8");
    fs.writeFileSync(definitionPath, original + "// drift\n");

    const issues = checkSpriteArtifacts(repositoryRoot, result);
    expect(issues).toContain(
      "Generated artifact is out of date: src/games/shared/sprites/generated/simple_prop.generated.ts"
    );
    expect(fs.readFileSync(definitionPath, "utf8")).toBe(original + "// drift\n");
  });

  it("rejects missing source configuration and mismatched Aseprite PNG dimensions", () => {
    const directory = path.join(
      repositoryRoot,
      "assets/sprites/sources/enemies/broken_sheet"
    );
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, "sheet.json"), "{}");
    fs.writeFileSync(path.join(directory, "sheet.png"), makePng(8, 8));

    expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/no config\.json/i);

    fs.rmSync(directory, { recursive: true, force: true });
    writeSource(
      repositoryRoot,
      "enemies",
      "broken_sheet",
      {
        id: "broken_sheet",
        frameWidth: 16,
        frameHeight: 16
      },
      "sheet.png",
      makePng(8, 8)
    );
    fs.writeFileSync(
      path.join(directory, "sheet.json"),
      JSON.stringify({
        frames: [{ frame: { x: 0, y: 0, w: 8, h: 8 }, duration: 100 }],
        meta: { size: { w: 9, h: 8 } }
      })
    );

    expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/does not match its PNG/i);
  });

  it("reports unknown sheet ids and stale generated artifacts", () => {
    expect(() => generateSpriteArtifacts({
      repositoryRoot,
      sheetId: "missing_sheet"
    })).toThrow(/unknown sprite sheet id/i);

    const stalePath = path.join(
      repositoryRoot,
      "assets/sprites/generated/props/removed.atlas.png"
    );
    fs.mkdirSync(path.dirname(stalePath), { recursive: true });
    fs.writeFileSync(stalePath, makePng(1, 1));

    const result = generateSpriteArtifacts({ repositoryRoot });
    expect(result.stalePaths).toContain("assets/sprites/generated/props/removed.atlas.png");
    expect(checkSpriteArtifacts(repositoryRoot, result)).toContain(
      "Stale generated artifact should be removed: assets/sprites/generated/props/removed.atlas.png"
    );
    writeSpriteArtifacts(repositoryRoot, result);
    expect(fs.existsSync(stalePath)).toBe(false);
  });

  it("guards PNG SyntaxError in generated definitions while preserving resolved assets and rethrowing missing files", () => {
    writeSource(
      repositoryRoot,
      "props",
      "node_safe_prop",
      {
        id: "node_safe_prop",
        frameWidth: 16,
        frameHeight: 16,
        sourceMode: "full-image"
      },
      "image.png",
      makePng(4, 4)
    );

    const result = generateSpriteArtifacts({ repositoryRoot });
    const definition = result.artifacts.find((artifact) =>
      artifact.path.endsWith("node_safe_prop.generated.ts")
    );
    expect(typeof definition?.content).toBe("string");

    const compiled = ts.transpileModule(String(definition?.content), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020
      }
    }).outputText;

    const evaluateGenerated = (mockRequire: (id: string) => unknown): SpriteSheetDefinition => {
      const moduleExports: Record<string, unknown> = {};
      const evaluator = new Function("require", "exports", compiled) as (
        req: (id: string) => unknown,
        exp: Record<string, unknown>
      ) => void;
      evaluator(mockRequire, moduleExports);
      return moduleExports["NODE_SAFE_PROP_SPRITE_SHEET"] as SpriteSheetDefinition;
    };

    // 1. Metro / Jest stub / validate-sprites resolves PNG require cleanly.
    const resolvedSheet = evaluateGenerated(() => 42);
    expect(resolvedSheet.imageSource).toBe(42);

    // 2. Plain Node SyntaxError (binary PNG parsed as JS) returns null instead of crashing.
    const syntaxErrorSheet = evaluateGenerated(() => {
      throw new SyntaxError("Invalid or unexpected token");
    });
    expect(syntaxErrorSheet.imageSource).toBeNull();

    // 3. Cross-realm SyntaxError (e.g. Jest VM boundary) also returns null cleanly.
    const crossRealmSyntaxSheet = evaluateGenerated(() => {
      throw { name: "SyntaxError", message: "Invalid or unexpected token" };
    });
    expect(crossRealmSyntaxSheet.imageSource).toBeNull();

    // 4. Missing asset path (MODULE_NOT_FOUND) is re-thrown rather than silently masked.
    expect(() =>
      evaluateGenerated(() => {
        const missing = new Error("Cannot find module 'missing.atlas.png'");
        missing.name = "Error";
        throw missing;
      })
    ).toThrow(/Cannot find module/);
  });

  it("expands declarative manual rows using the legacy spacing step and preserves explicit rectangles", () => {
    const assetPath = "assets/sprites/manual-fixtures/manual-atlas.png";
    const assetFile = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(assetFile), { recursive: true });
    fs.writeFileSync(assetFile, makePng(40, 30));

    const config = {
      id: "manual_mixed_frames",
      definitionSource: "manual",
      assetPath,
      frameWidth: 12,
      frameHeight: 14,
      sourceMode: "frames",
      anchor: { x: 0.25, y: 0.75 },
      animations: {
        row: {
          frameDuration: 0.125,
          loop: true,
          frames: { type: "row", x: 2, y: 3, w: 4, h: 5, count: 3, spacing: 6 }
        },
        explicit: {
          frameDuration: 0.2,
          loop: false,
          frames: {
            type: "rectangles",
            rects: [
              { x: 1, y: 10, w: 7, h: 8 },
              { x: 20, y: 2, w: 9, h: 6 }
            ]
          }
        }
      }
    };
    writeSource(repositoryRoot, "enemies", "manual_mixed_frames", config, "unused.png", makePng(1, 1));
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_mixed_frames", "unused.png"));

    const result = generateSpriteArtifacts({ repositoryRoot });
    const definition = result.artifacts.find((artifact) =>
      artifact.path.endsWith("manual_mixed_frames.generated.ts")
    );
    const source = String(definition?.content);

    expect(result.sheets[0]).toMatchObject({
      id: "manual_mixed_frames",
      definitionSource: "manual",
      sourceMode: "frames"
    });
    expect(result.artifacts.map((artifact) => artifact.path)).not.toContain(
      "assets/sprites/generated/enemies/manual_mixed_frames.atlas.png"
    );
    expect(source).toContain('"assetPath": "assets/sprites/manual-fixtures/manual-atlas.png"');
    expect(source).toContain('"x": 2,\n          "y": 3,\n          "w": 4,\n          "h": 5');
    expect(source).toContain('"x": 8,\n          "y": 3,\n          "w": 4,\n          "h": 5');
    expect(source).toContain('"x": 14,\n          "y": 3,\n          "w": 4,\n          "h": 5');
    expect(source).toContain('"x": 20,\n          "y": 2,\n          "w": 9,\n          "h": 6');
    expect(source).toContain('"x": 0.25');
    expect(source).toContain('"y": 0.75');
    expect(source).toContain('"frameDuration": 0.125');
    expect(source).toContain('"loop": false');
    expect(source).toContain("manual-atlas.png");
  });

  it("preserves the makeRowFrames default spacing when a manual row omits spacing", () => {
    const assetPath = "assets/sprites/manual-fixtures/default-spacing.png";
    const assetFile = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(assetFile), { recursive: true });
    fs.writeFileSync(assetFile, makePng(220, 20));
    writeSource(
      repositoryRoot,
      "enemies",
      "manual_default_spacing",
      {
        id: "manual_default_spacing",
        definitionSource: "manual",
        assetPath,
        frameWidth: 10,
        frameHeight: 10,
        sourceMode: "frames",
        animations: {
          idle: {
            frameDuration: 0.1,
            loop: true,
            frames: { type: "row", x: 0, y: 0, w: 10, h: 10, count: 3 }
          }
        }
      },
      "unused.png",
      makePng(1, 1)
    );
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_default_spacing", "unused.png"));

    const result = generateSpriteArtifacts({ repositoryRoot });
    const source = String(result.artifacts.find((artifact) =>
      artifact.path.endsWith("manual_default_spacing.generated.ts")
    )?.content);
    expect(source).toContain('"x": 0,');
    expect(source).toContain('"x": 96,');
    expect(source).toContain('"x": 192,');
  });

  it("rejects manual frames outside PNG bounds and inconsistent full-image manifests", () => {
    const assetPath = "assets/sprites/manual-fixtures/bounds.png";
    const assetFile = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(assetFile), { recursive: true });
    fs.writeFileSync(assetFile, makePng(16, 16));

    writeSource(
      repositoryRoot,
      "enemies",
      "manual_out_of_bounds",
      {
        id: "manual_out_of_bounds",
        definitionSource: "manual",
        assetPath,
        frameWidth: 8,
        frameHeight: 8,
        sourceMode: "frames",
        animations: {
          idle: {
            frameDuration: 0.1,
            loop: true,
            frames: { type: "rectangles", rects: [{ x: 12, y: 12, w: 8, h: 8 }] }
          }
        }
      },
      "unused.png",
      makePng(1, 1)
    );
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_out_of_bounds", "unused.png"));

    expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/exceeds the 16x16 image/i);
  });

  it("rejects repository-external paths and symlinks that resolve outside the repository", () => {
    const outsidePath = path.join(os.tmpdir(), "sprite-pipeline-outside.png");
    fs.writeFileSync(outsidePath, makePng(4, 4));
    try {
      writeSource(
        repositoryRoot,
        "enemies",
        "manual_external_path",
        {
          id: "manual_external_path",
          definitionSource: "manual",
          assetPath: "../sprite-pipeline-outside.png",
          frameWidth: 4,
          frameHeight: 4,
          sourceMode: "full-image",
          animations: {
            idle: { frameDuration: 1, loop: true, frames: { type: "rectangles", rects: [] } }
          }
        },
        "unused.png",
        makePng(1, 1)
      );
      fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_external_path", "unused.png"));
      expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/invalid repository-relative assetPath/i);
      fs.rmSync(
        path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_external_path"),
        { recursive: true, force: true }
      );

      const symlinkAsset = path.join(repositoryRoot, "assets/sprites/manual-fixtures/external.png");
      fs.mkdirSync(path.dirname(symlinkAsset), { recursive: true });
      fs.symlinkSync(outsidePath, symlinkAsset);
      writeSource(
        repositoryRoot,
        "enemies",
        "manual_external_symlink",
        {
          id: "manual_external_symlink",
          definitionSource: "manual",
          assetPath: "assets/sprites/manual-fixtures/external.png",
          frameWidth: 4,
          frameHeight: 4,
          sourceMode: "full-image",
          animations: {
            idle: { frameDuration: 1, loop: true, frames: { type: "rectangles", rects: [] } }
          }
        },
        "unused.png",
        makePng(1, 1)
      );
      fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_external_symlink", "unused.png"));
      expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/resolves outside the repository/i);
    } finally {
      fs.rmSync(outsidePath, { force: true });
    }
  });

  it("rejects corrupt PNG chunks and duplicate manual ids", () => {
    const assetPath = "assets/sprites/manual-fixtures/corrupt.png";
    const assetFile = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(assetFile), { recursive: true });
    const corrupt = makePng(8, 8);
    corrupt[corrupt.length - 1] = (corrupt[corrupt.length - 1] ?? 0) ^ 0xff;
    fs.writeFileSync(assetFile, corrupt);
    writeSource(
      repositoryRoot,
      "enemies",
      "manual_corrupt_png",
      {
        id: "manual_corrupt_png",
        definitionSource: "manual",
        assetPath,
        frameWidth: 8,
        frameHeight: 8,
        sourceMode: "full-image",
        animations: {
          idle: { frameDuration: 1, loop: true, frames: { type: "rectangles", rects: [] } }
        }
      },
      "unused.png",
      makePng(1, 1)
    );
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/manual_corrupt_png", "unused.png"));
    expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/CRC mismatch/i);

    fs.rmSync(repositoryRoot, { recursive: true, force: true });
    fs.mkdirSync(repositoryRoot, { recursive: true });
    const duplicateConfig = {
      id: "duplicate_manual",
      definitionSource: "manual",
      assetPath: "assets/sprites/manual-fixtures/valid.png",
      frameWidth: 4,
      frameHeight: 4,
      sourceMode: "full-image",
      animations: {
        idle: { frameDuration: 1, loop: true, frames: { type: "rectangles", rects: [] } }
      }
    };
    const validPath = path.join(repositoryRoot, "assets/sprites/manual-fixtures/valid.png");
    fs.mkdirSync(path.dirname(validPath), { recursive: true });
    fs.writeFileSync(validPath, makePng(4, 4));
    writeSource(repositoryRoot, "enemies", "duplicate_manual", duplicateConfig, "unused.png", makePng(1, 1));
    writeSource(repositoryRoot, "towers", "duplicate_manual", duplicateConfig, "unused.png", makePng(1, 1));
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/enemies/duplicate_manual/unused.png"));
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/towers/duplicate_manual/unused.png"));
    expect(() => generateSpriteArtifacts({ repositoryRoot })).toThrow(/duplicate sprite sheet id/i);
  });

  it("supports manual full-image sources without copying the original PNG", () => {
    const assetPath = "assets/sprites/manual-fixtures/full-image.png";
    const sourcePath = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
    fs.writeFileSync(sourcePath, makePng(24, 18));

    writeSource(
      repositoryRoot,
      "props",
      "manual_full_image",
      {
        id: "manual_full_image",
        definitionSource: "manual",
        assetPath,
        frameWidth: 48,
        frameHeight: 36,
        sourceMode: "full-image",
        anchor: { x: 0.5, y: 0.5 },
        animations: {
          idle: {
            frameDuration: 1,
            loop: true,
            frames: { type: "rectangles", rects: [] }
          }
        }
      },
      "unused.png",
      makePng(1, 1)
    );
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/props/manual_full_image/unused.png"));

    const result = generateSpriteArtifacts({ repositoryRoot });
    const definition = result.artifacts.find((artifact) =>
      artifact.path.endsWith("manual_full_image.generated.ts")
    );

    expect(result.sheets).toHaveLength(1);
    expect(result.sheets[0]).toMatchObject({
      id: "manual_full_image",
      definitionSource: "manual",
      sourceMode: "full-image"
    });
    expect(definition?.content).toContain('"assetPath": "assets/sprites/manual-fixtures/full-image.png"');
    expect(definition?.content).toContain('"sourceMode": "full-image"');
    expect(definition?.content).toContain('"frames": []');
    expect(result.artifacts.map((artifact) => artifact.path)).not.toContain(
      "assets/sprites/generated/props/manual_full_image.atlas.png"
    );
  });

  it("writes manual artifacts deterministically and verifies them in check mode", () => {
    const assetPath = "assets/sprites/manual-fixtures/deterministic.png";
    const assetFile = path.join(repositoryRoot, assetPath);
    fs.mkdirSync(path.dirname(assetFile), { recursive: true });
    fs.writeFileSync(assetFile, makePng(32, 16));
    writeSource(
      repositoryRoot,
      "props",
      "manual_deterministic",
      {
        id: "manual_deterministic",
        definitionSource: "manual",
        assetPath,
        frameWidth: 16,
        frameHeight: 16,
        sourceMode: "frames",
        animations: {
          idle: {
            frameDuration: 0.1,
            loop: true,
            frames: { type: "row", x: 0, y: 0, w: 16, h: 16, count: 2, spacing: 16 }
          }
        }
      },
      "unused.png",
      makePng(1, 1)
    );
    fs.rmSync(path.join(repositoryRoot, "assets/sprites/sources/props/manual_deterministic/unused.png"));

    const first = generateSpriteArtifacts({ repositoryRoot });
    const second = generateSpriteArtifacts({ repositoryRoot });
    expect(second.artifacts.map((artifact) => artifact.path)).toEqual(first.artifacts.map((artifact) => artifact.path));
    expect(second.artifacts.map((artifact) => artifact.content)).toEqual(first.artifacts.map((artifact) => artifact.content));

    writeSpriteArtifacts(repositoryRoot, first);
    expect(checkSpriteArtifacts(repositoryRoot, first)).toEqual([]);
  });

});