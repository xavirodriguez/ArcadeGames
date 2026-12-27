import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(packageRoot, "dist");
const pkgJsonPath = resolve(packageRoot, "package.json");
const require = createRequire(import.meta.url);

const forbiddenBundlePatterns = [
  { label: 'require("node:...")', pattern: /\brequire\(\s*["']node:[^"']+["']\s*\)/g },
  { label: 'import "node:..."', pattern: /\bfrom\s+["']node:[^"']+["']/g },
  { label: 'import/require "zod"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["']zod(?:\/[^"']*)?["']/g },
  { label: 'import/require "msgpackr"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["']msgpackr(?:\/[^"']*)?["']/g },
  { label: 'import/require "react-native"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["'](?:@?react-native[^"']*)["']/g },
  { label: 'import/require "expo"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["'](?:@?expo(?:\/|-)[^"']*|expo)["']/g },
  { label: 'import/require "@shopify/react-native-skia"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["']@shopify\/react-native-skia(?:\/[^"']*)?["']/g },
  { label: 'import/require "@colyseus"', pattern: /(?:from\s+|require\(\s*|import\(\s*)["']@colyseus(?:\/[^"']*)?["']/g }
];

function resolveToolPaths() {
  const tscBin = resolve(
    dirname(require.resolve("typescript/package.json", { paths: [packageRoot] })),
    "bin/tsc"
  );
  const tsupDir = dirname(require.resolve("tsup/package.json", { paths: [packageRoot] }));
  const esbuildPath = require.resolve("esbuild", { paths: [tsupDir, packageRoot] });
  return { tscBin, esbuildPath };
}

function assertBuiltArtifacts() {
  const required = ["simulation.js", "simulation.cjs", "simulation.d.ts"];
  for (const file of required) {
    const fullPath = resolve(distDir, file);
    if (!existsSync(fullPath)) {
      throw new Error(
        `[simulation-consumer] Missing build artifact ${fullPath}. Run "pnpm --filter=@arcadekernel/core build" first.`
      );
    }
  }
}

function buildCorePackage() {
  const result = spawnSync("pnpm", ["--filter=@arcadekernel/core", "build"], {
    cwd: resolve(packageRoot, "../.."),
    stdio: "inherit"
  });
  if (result.status !== 0) {
    throw new Error(`[simulation-consumer] Core build failed with exit code ${result.status ?? 1}`);
  }
}

const consumerSource = `import {
  GameLoop,
  SeededRandom,
  SnapshotRestoreSoA,
  SnapshotSerializerSoA,
  System,
  SystemPhase,
  World,
  hashSoA,
  type Component,
  type ComponentRegistry
} from "@arcadekernel/core/simulation";

interface PositionComponent extends Component {
  type: "Position";
  x: number;
  y: number;
}

interface VelocityComponent extends Component {
  type: "Velocity";
  vx: number;
  vy: number;
}

interface DemoRegistry extends ComponentRegistry {
  Position: PositionComponent;
  Velocity: VelocityComponent;
}

class DemoMoveSystem extends System<DemoRegistry> {
  public update(world: World<DemoRegistry>, deltaTime: number): void {
    const entities = world.query("Position", "Velocity");
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const pos = world.getMutableComponent(entity, "Position");
      const vel = world.getComponent(entity, "Velocity");
      if (!pos || !vel) continue;
      pos.x += vel.vx * deltaTime;
      pos.y += vel.vy * deltaTime;
    }
  }
}

function createPopulatedWorld(seed: number): World<DemoRegistry> {
  const world = new World<DemoRegistry>();
  const rng = new SeededRandom(seed);
  world.addSystem(new DemoMoveSystem(), { phase: SystemPhase.Simulation });

  for (let i = 0; i < 4; i++) {
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Position",
      x: rng.nextRange(0, 100),
      y: rng.nextRange(0, 100)
    });
    world.addComponent(entity, {
      type: "Velocity",
      vx: rng.nextRange(-30, 30),
      vy: rng.nextRange(-30, 30)
    });
  }
  return world;
}

const worldA = createPopulatedWorld(4242);
const loop = new GameLoop({
  manual: true,
  step: 1 / 60,
  scheduler: {
    now: () => 0,
    requestFrame: () => 0,
    cancelFrame: () => {}
  }
});
loop.subscribeUpdate((dt) => worldA.update(dt));
loop.start();
for (let i = 1; i <= 60; i++) {
  loop.tick(i * 20);
}
loop.stop();

if (worldA.tick === 0) {
  throw new Error("Expected GameLoop to advance worldA.tick > 0");
}

const snapMid = SnapshotSerializerSoA.snapshot(worldA);
const hashMidA = hashSoA(snapMid);

const worldB = new World<DemoRegistry>();
worldB.addSystem(new DemoMoveSystem(), { phase: SystemPhase.Simulation });
SnapshotRestoreSoA.restore(worldB, snapMid);
const hashMidB = hashSoA(SnapshotSerializerSoA.snapshot(worldB));

if (hashMidA !== hashMidB) {
  throw new Error("SoA restore mismatch: " + hashMidA + " !== " + hashMidB);
}

for (let i = 0; i < 30; i++) {
  worldA.update(1 / 60);
  worldB.update(1 / 60);
}

const finalHashA = hashSoA(SnapshotSerializerSoA.snapshot(worldA));
const finalHashB = hashSoA(SnapshotSerializerSoA.snapshot(worldB));

if (finalHashA !== finalHashB) {
  throw new Error("Post-restore determinism mismatch: " + finalHashA + " !== " + finalHashB);
}

console.log(
  JSON.stringify({
    ok: true,
    midHash: hashMidA,
    finalHash: finalHashA,
    entities: worldA.entities.length,
    tick: worldA.tick
  })
);
`;

async function main() {
  if (process.argv.includes("--build")) {
    buildCorePackage();
  }
  assertBuiltArtifacts();

  const { tscBin, esbuildPath } = resolveToolPaths();
  const esbuild = await import(esbuildPath);

  const stageDir = mkdtempSync(join(tmpdir(), "tiny-aster-sim-consumer-"));
  try {
    const coreCopyDir = join(stageDir, "node_modules", "@arcadekernel", "core");
    mkdirSync(coreCopyDir, { recursive: true });
    cpSync(pkgJsonPath, join(coreCopyDir, "package.json"));
    cpSync(distDir, join(coreCopyDir, "dist"), { recursive: true });

    writeFileSync(
      join(stageDir, "package.json"),
      JSON.stringify(
        {
          name: "tiny-aster-sim-consumer-smoke",
          version: "0.0.0",
          private: true,
          type: "module"
        },
        null,
        2
      )
    );

    writeFileSync(
      join(stageDir, "tsconfig.json"),
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            module: "Node16",
            moduleResolution: "Node16",
            lib: ["ES2022", "DOM"],
            strict: true,
            noEmit: true,
            skipLibCheck: false
          },
          include: ["consumer.ts"]
        },
        null,
        2
      )
    );

    const consumerPath = join(stageDir, "consumer.ts");
    writeFileSync(consumerPath, consumerSource);

    const tscResult = spawnSync(process.execPath, [tscBin, "-p", join(stageDir, "tsconfig.json")], {
      cwd: stageDir,
      encoding: "utf8"
    });
    if (tscResult.status !== 0) {
      throw new Error(
        `[simulation-consumer] Isolated tsc --noEmit failed:\n${tscResult.stdout}\n${tscResult.stderr}`
      );
    }

    const bundlePath = join(stageDir, "bundle.mjs");
    await esbuild.build({
      entryPoints: [consumerPath],
      bundle: true,
      platform: "browser",
      format: "esm",
      target: "es2022",
      outfile: bundlePath,
      logLevel: "silent"
    });

    const bundleBuffer = readFileSync(bundlePath);
    const bundleText = bundleBuffer.toString("utf8");
    const gzipBuffer = gzipSync(bundleBuffer);

    const bundleViolations = [];
    for (const check of forbiddenBundlePatterns) {
      if (check.pattern.test(bundleText)) {
        bundleViolations.push(check.label);
      }
    }
    if (bundleViolations.length > 0) {
      throw new Error(
        `[simulation-consumer] Forbidden reference(s) in browser bundle: ${bundleViolations.join(", ")}`
      );
    }

    const runResult = spawnSync(process.execPath, [bundlePath], {
      cwd: stageDir,
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "" }
    });
    if (runResult.status !== 0) {
      throw new Error(
        `[simulation-consumer] Isolated consumer execution failed:\n${runResult.stdout}\n${runResult.stderr}`
      );
    }

    const parsed = JSON.parse(runResult.stdout.trim());
    if (!parsed.ok) {
      throw new Error(`[simulation-consumer] Unexpected smoke output: ${runResult.stdout}`);
    }

    const rawKb = (bundleBuffer.byteLength / 1024).toFixed(2);
    const gzipKb = (gzipBuffer.byteLength / 1024).toFixed(2);
    process.stdout.write(
      `[simulation-consumer] PASS — tsc --noEmit OK; browser bundle ${rawKb} KB raw (${gzipKb} KB gzip); SoA midHash=${parsed.midHash}, finalHash=${parsed.finalHash}, tick=${parsed.tick}, entities=${parsed.entities}\n`
    );
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack || error.message : String(error)}\n`);
  process.exitCode = 1;
});
