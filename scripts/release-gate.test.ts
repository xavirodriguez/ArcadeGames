import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { findCrossTargetImports, runReleaseGate } from "./release-gate";

const IDS = ["asteroids", "platformer", "racing"] as const;
type TargetId = (typeof IDS)[number];

const GDD_CONTENT = `# GDD\n${"contenido del GDD de prueba con texto suficiente\n".repeat(80)}`;

function targetFixture(id: TargetId): Record<string, unknown> {
  return {
    id,
    productName: id,
    entrypoint: `src/app/${id}/index.tsx`,
    gameModule: `src/games/${id}`,
    layout: `src/app/${id}/_layout.tsx`,
    gdd: `design/gdds/GDD-${id.toUpperCase()}.md`,
    gddStatus: "APPROVED",
    gddVersion: "1.0.0",
    gddLastUpdated: "2026-12-12",
    tests: [`src/games/${id}/__tests__/`],
    platforms: [{ name: "web", committed: true, verified: true, status: "VERIFIED" }],
    appIdentity: {
      name: id,
      slug: id,
      scheme: `tinyaster-${id}`,
      androidPackage: `com.ensable.${id}`,
      iosBundleIdentifier: `com.ensable.${id}`,
      easProjectId: null,
      icon: `./assets/icons/${id}.png`,
      adaptiveIcon: `./assets/icons/${id}-adaptive.png`,
      splash: `./assets/icons/${id}-splash.png`,
      favicon: `./assets/icons/${id}-favicon.png`,
      iconsExist: true,
    },
    assetPolicy: { requiredAssets: [], placeholderAllowed: false, status: "READY", notes: "fixture" },
    localization: { supportedLocales: ["en", "es"], status: "READY" },
    releaseNotes: `production/release/release-notes-${id}.md`,
    changelog: "CHANGELOG.md",
    status: "NOT RELEASED",
  };
}

interface FixtureOptions {
  createIcons?: boolean;
  crossImportTarget?: TargetId;
}

function buildFixture(
  mutate?: (manifest: { targets: Array<Record<string, unknown>> }, rootDir: string) => void,
  options: FixtureOptions = {},
): { rootDir: string; manifestPath: string; cleanup: () => void } {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "release-gate-"));
  const manifest: { targets: Array<Record<string, unknown>> } = {
    targets: IDS.map((id) => targetFixture(id)),
  };

  // Estructura mínima que leen validador + gate.
  const entryBody = (id: TargetId): string => {
    const cross =
      options.crossImportTarget === id
        ? 'import { other } from "@/games/platformer/OtherGame";\n'
        : "";
    return [
      'import { useTranslation } from "@/hooks/useTranslation";',
      `import { own } from "@/games/${id}/OwnModule";`,
      cross,
      "export default function Screen() { const { t } = useTranslation(); return null; }",
      "",
    ].join("\n");
  };

  const write = (rel: string, content: string): void => {
    const abs = path.join(rootDir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
  };

  for (const id of IDS) {
    write(`src/app/${id}/index.tsx`, entryBody(id));
    write(`src/app/${id}/_layout.tsx`, "export default function Layout() { return null; }\n");
    write(`design/gdds/GDD-${id.toUpperCase()}.md`, GDD_CONTENT);
    write(`production/release/release-notes-${id}.md`, `# Release notes ${id}\n\nCambios.\n`);
    mkdirSync(path.join(rootDir, `src/games/${id}/__tests__`), { recursive: true });
    if (options.createIcons !== false) {
      for (const suffix of ["", "-adaptive", "-splash", "-favicon"]) {
        write(`assets/icons/${id}${suffix}.png`, "png-fixture");
      }
    }
  }
  write("src/locales/en.ts", "export const en = {};\n");
  write("src/locales/es.ts", "export const es = {};\n");
  write("src/hooks/useTranslation.ts", "export function useTranslation() { return { t: {} }; }\n");

  if (mutate !== undefined) {
    mutate(manifest, rootDir);
  }

  const manifestRel = "production/release/release-targets.json";
  const manifestAbs = path.join(rootDir, manifestRel);
  mkdirSync(path.dirname(manifestAbs), { recursive: true });
  writeFileSync(manifestAbs, JSON.stringify(manifest, null, 2), "utf8");

  return {
    rootDir,
    manifestPath: manifestRel,
    cleanup: () => rmSync(rootDir, { recursive: true, force: true }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function identityOf(target: Record<string, unknown>): Record<string, unknown> {
  const value = target["appIdentity"];
  if (!isRecord(value)) {
    throw new Error("fixture appIdentity is not an object");
  }
  return value;
}

function checkOf(report: ReturnType<typeof runReleaseGate>, targetId: string, checkName: string) {
  const target = report.targets.find((entry) => entry.id === targetId);
  assert.ok(target !== undefined, `target ${targetId} present`);
  const check = target.checks.find((entry) => entry.name === checkName);
  assert.ok(check !== undefined, `check ${checkName} present on ${targetId}`);
  return check;
}

test("(a) detects a missing GDD", () => {
  const fixture = buildFixture((manifest) => {
    const asteroids = manifest.targets[0];
    assert.ok(asteroids !== undefined);
    asteroids["gdd"] = "design/gdds/GDD-NO-EXISTE.md";
  });
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const check = checkOf(report, "asteroids", "gdd");
    assert.equal(check.status, "FAIL");
    assert.match(check.detail, /GDD-NO-EXISTE/);
    assert.equal(report.targets.find((t) => t.id === "asteroids")?.status, "FAIL");
    assert.equal(report.targets.find((t) => t.id === "platformer")?.checks.find((c) => c.name === "gdd")?.status, "PASS");
  } finally {
    fixture.cleanup();
  }
});

test("(b) detects an incorrect scheme via the validator", () => {
  const fixture = buildFixture((manifest) => {
    const asteroids = manifest.targets[0];
    assert.ok(asteroids !== undefined);
    const identity = identityOf(asteroids);
    identity["scheme"] = "tinyaster-wrong";
  });
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const identity = checkOf(report, "asteroids", "identity");
    assert.equal(identity.status, "FAIL");
    assert.match(identity.detail, /appIdentity\.scheme/);
    assert.equal(checkOf(report, "asteroids", "manifest-valid").status, "FAIL");
  } finally {
    fixture.cleanup();
  }
});

test("(c) detects missing release notes", () => {
  const fixture = buildFixture((manifest) => {
    const racing = manifest.targets[2];
    assert.ok(racing !== undefined);
    racing["releaseNotes"] = "production/release/release-notes-inexistentes.md";
  });
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const check = checkOf(report, "racing", "release-notes");
    assert.equal(check.status, "FAIL");
    assert.match(check.detail, /release-notes-inexistentes/);
  } finally {
    fixture.cleanup();
  }
});

test("(d) detects a missing entrypoint", () => {
  const fixture = buildFixture((manifest) => {
    const platformer = manifest.targets[1];
    assert.ok(platformer !== undefined);
    platformer["entrypoint"] = "src/app/platformer/no-existe.tsx";
  });
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const check = checkOf(report, "platformer", "entrypoint");
    assert.equal(check.status, "FAIL");
    assert.match(check.detail, /no-existe/);
    assert.equal(checkOf(report, "platformer", "direct-start-no-cross-imports").status, "NOT VERIFIED");
  } finally {
    fixture.cleanup();
  }
});

test("(e) detects a cross-target import in the entrypoint", () => {
  const fixture = buildFixture(undefined, { crossImportTarget: "asteroids" });
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const check = checkOf(report, "asteroids", "direct-start-no-cross-imports");
    assert.equal(check.status, "FAIL");
    assert.match(check.detail, /platformer/);
    assert.equal(checkOf(report, "platformer", "direct-start-no-cross-imports").status, "PASS");
    // Unit-level guard for the detector itself.
    assert.deepEqual(
      findCrossTargetImports('import x from "../racing/RacingScreen";', "asteroids", IDS),
      ["../racing/RacingScreen"],
    );
    assert.deepEqual(
      findCrossTargetImports('import x from "@/games/asteroids/AsteroidsGame";', "asteroids", IDS),
      [],
    );
  } finally {
    fixture.cleanup();
  }
});

test("(f) detects a missing required icon", () => {
  const fixture = buildFixture(
    (manifest) => {
      const racing = manifest.targets[2];
      assert.ok(racing !== undefined);
      const identity = identityOf(racing);
      identity["icon"] = "./assets/icons/racing-icon-ausente.png";
    },
    { createIcons: true },
  );
  try {
    const report = runReleaseGate({ manifestPath: fixture.manifestPath, rootDir: fixture.rootDir });
    const check = checkOf(report, "racing", "icons");
    assert.equal(check.status, "FAIL");
    assert.match(check.detail, /racing-icon-ausente/);
    assert.match(check.detail, /B002/);
  } finally {
    fixture.cleanup();
  }
});

test("positive: real manifest passes quality checks; required-assets is honest per release status", () => {
  const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(scriptsDir, "..");
  const realManifest = path.join(repoRoot, "production", "release", "release-targets.json");
  assert.ok(existsSync(realManifest), "real manifest exists");

  const report = runReleaseGate({
    manifestPath: "production/release/release-targets.json",
    rootDir: repoRoot,
  });

  assert.deepEqual(
    report.targets.map((target) => target.id),
    ["asteroids", "platformer", "racing"],
  );
  for (const id of IDS) {
    assert.equal(checkOf(report, id, "gdd").status, "PASS", `${id} gdd PASS`);
    assert.equal(checkOf(report, id, "release-notes").status, "PASS", `${id} release-notes PASS`);
    assert.equal(checkOf(report, id, "entrypoint").status, "PASS", `${id} entrypoint PASS`);
    // B002 cerrado (2026-12-12): los iconos existen en disco para los tres targets.
    assert.equal(checkOf(report, id, "icons").status, "PASS", `${id} icons PASS`);
  }

  // asteroids: assetPolicy READY -> PASS.
  assert.equal(checkOf(report, "asteroids", "required-assets").status, "PASS");

  // platformer/racing: NOT RELEASED + assetPolicy UNKNOWN -> NOT VERIFIED
  // (informativo; NO bloquea el pipeline de calidad de código).
  for (const id of ["platformer", "racing"] as const) {
    const assets = checkOf(report, id, "required-assets");
    assert.equal(assets.status, "NOT VERIFIED", `${id} required-assets NOT VERIFIED`);
    assert.match(assets.detail, /UNKNOWN/);
  }

  // El release-gate no puede dejar FAILs de release-readiness que bloqueen la
  // calidad de código: ningún check puede estar en FAIL para este manifest.
  const anyFail = report.targets.some((target) =>
    target.checks.some((check) => check.status === "FAIL"),
  );
  assert.equal(anyFail, false, "no release-readiness FAIL blocks code quality");
  assert.notEqual(report.status, "FAIL");

  // Sanity: the fixture manifest content is the one the gate read.
  const parsed: unknown = JSON.parse(readFileSync(realManifest, "utf8"));
  assert.ok(parsed !== null && typeof parsed === "object");
});

test("required-assets: hard FAIL only for a released target missing approved assets", () => {
  // Target declarado listo para release pero sin assets aprobados -> FAIL duro.
  const released = buildFixture((manifest) => {
    const platformer = manifest.targets[1];
    assert.ok(platformer !== undefined);
    platformer["status"] = "RELEASED";
    const assetPolicy = platformer["assetPolicy"];
    assert.ok(assetPolicy !== null && typeof assetPolicy === "object");
    (assetPolicy as Record<string, unknown>)["status"] = "UNKNOWN";
  });
  try {
    const report = runReleaseGate({ manifestPath: released.manifestPath, rootDir: released.rootDir });
    const assets = checkOf(report, "platformer", "required-assets");
    assert.equal(assets.status, "FAIL");
    assert.match(assets.detail, /listo para release/);
  } finally {
    released.cleanup();
  }

  // Target aún no liberado con assets UNKNOWN -> NOT VERIFIED (no bloquea).
  const notReleased = buildFixture((manifest) => {
    const racing = manifest.targets[2];
    assert.ok(racing !== undefined);
    racing["status"] = "NOT RELEASED";
    const assetPolicy = racing["assetPolicy"];
    assert.ok(assetPolicy !== null && typeof assetPolicy === "object");
    (assetPolicy as Record<string, unknown>)["status"] = "UNKNOWN";
  });
  try {
    const report = runReleaseGate({ manifestPath: notReleased.manifestPath, rootDir: notReleased.rootDir });
    const assets = checkOf(report, "racing", "required-assets");
    assert.equal(assets.status, "NOT VERIFIED");
    assert.match(assets.detail, /no liberado/);
  } finally {
    notReleased.cleanup();
  }
});
