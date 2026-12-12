/**
 * Valida production/release/release-targets.json contra el contrato en
 * schemas/release-targets.schema.json (draft 2020-12).
 *
 * ajv NO es dependencia directa del repo (solo aparece transitivo en
 * pnpm-lock.yaml), así que la validación estructural se implementa a mano
 * aquí, sin casts, reflejando el schema. Además comprueba lo que JSON
 * Schema no puede expresar:
 *  - unicidad de `id` y que id ∈ {asteroids, platformer, racing}
 *  - existencia en disco de entrypoint, gameModule, layout (si está
 *    declarado), gdd y cada ruta de tests[] (resueltas desde cwd)
 *  - GDD no vacío: > 50 líneas Y > 2048 bytes (umbral documentado)
 *  - identidad derivada del id: scheme = "tinyaster-<id>" y
 *    androidPackage / iosBundleIdentifier = "com.ensable.<id>"
 *    (nombres de campo reales del manifest; si aparecieran las formas
 *    anidadas android.package / ios.bundleIdentifier también se validan)
 *  - platforms no vacío y assetPolicy presente
 *
 * Uso: node --import tsx scripts/validate-release-targets.ts [ruta-al-manifest]
 * Exit 0 si todo OK; exit 1 con mensajes accionables (target + campo + ruta).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ALLOWED_IDS = ["asteroids", "platformer", "racing"] as const;
type TargetId = (typeof ALLOWED_IDS)[number];

const GDD_MIN_LINES = 50;
const GDD_MIN_BYTES = 2048;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

const errors: string[] = [];

function fail(target: string, field: string, message: string): void {
  errors.push(`[${target}] ${field}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function isAllowedId(value: string | undefined): value is TargetId {
  return value !== undefined && ALLOWED_IDS.some((allowed) => allowed === value);
}

function checkPathExists(target: string, field: string, relPath: string | undefined): void {
  if (relPath === undefined || relPath.trim() === "") {
    fail(target, field, "ruta ausente o vacía en el manifest");
    return;
  }
  if (!existsSync(path.resolve(process.cwd(), relPath))) {
    fail(target, field, `ruta no existe en disco: ${relPath}`);
  }
}

function validateTarget(raw: unknown, index: number, seenIds: Set<string>): void {
  const idLabel = isRecord(raw) ? (getString(raw, "id") ?? `targets[${index}]`) : `targets[${index}]`;
  if (!isRecord(raw)) {
    fail(idLabel, "target", "la entrada de targets no es un objeto");
    return;
  }

  const id = getString(raw, "id");
  if (!isAllowedId(id)) {
    fail(idLabel, "id", `id debe ser uno de ${ALLOWED_IDS.join(", ")}; recibido: ${String(id)}`);
  } else if (seenIds.has(id)) {
    fail(id, "id", `id duplicado: ${id}`);
  } else {
    seenIds.add(id);
  }

  const productName = getString(raw, "productName");
  if (productName === undefined || productName.trim() === "") {
    fail(idLabel, "productName", "productName ausente o vacío");
  }

  checkPathExists(idLabel, "entrypoint", getString(raw, "entrypoint"));
  checkPathExists(idLabel, "gameModule", getString(raw, "gameModule"));
  if ("layout" in raw) {
    checkPathExists(idLabel, "layout", getString(raw, "layout"));
  }

  const gddPath = getString(raw, "gdd");
  if (gddPath === undefined || gddPath.trim() === "") {
    fail(idLabel, "gdd", "ruta de GDD ausente o vacía");
  } else {
    const absGdd = path.resolve(process.cwd(), gddPath);
    if (!existsSync(absGdd)) {
      fail(idLabel, "gdd", `ruta no existe en disco: ${gddPath}`);
    } else {
      const content = readFileSync(absGdd, "utf8");
      const lineCount = content.split(/\r?\n/).length;
      const byteCount = statSync(absGdd).size;
      if (lineCount <= GDD_MIN_LINES || byteCount <= GDD_MIN_BYTES) {
        fail(
          idLabel,
          "gdd",
          `GDD demasiado pequeño (${gddPath}: ${lineCount} líneas, ${byteCount} bytes; mínimo >${GDD_MIN_LINES} líneas y >${GDD_MIN_BYTES} bytes)`,
        );
      }
    }
  }

  const gddVersion = raw["gddVersion"];
  if (gddVersion !== undefined && gddVersion !== null) {
    if (typeof gddVersion !== "string" || !VERSION_PATTERN.test(gddVersion)) {
      fail(idLabel, "gddVersion", `gddVersion debe ser semver (x.y.z) o null; recibido: ${String(gddVersion)}`);
    }
  }
  const gddLastUpdated = raw["gddLastUpdated"];
  if (gddLastUpdated !== undefined && gddLastUpdated !== null) {
    if (typeof gddLastUpdated !== "string" || !DATE_PATTERN.test(gddLastUpdated)) {
      fail(idLabel, "gddLastUpdated", `gddLastUpdated debe ser fecha YYYY-MM-DD o null; recibido: ${String(gddLastUpdated)}`);
    }
  }

  const tests = raw["tests"];
  if (!Array.isArray(tests)) {
    fail(idLabel, "tests", "tests debe ser un array de rutas");
  } else {
    for (const testPath of tests) {
      if (typeof testPath !== "string") {
        fail(idLabel, "tests", `cada ruta de tests debe ser string; recibido: ${String(testPath)}`);
      } else {
        checkPathExists(idLabel, "tests", testPath);
      }
    }
  }

  const platforms = raw["platforms"];
  if (!Array.isArray(platforms) || platforms.length === 0) {
    fail(idLabel, "platforms", "platforms debe ser un array no vacío");
  }

  if (!isRecord(raw["assetPolicy"])) {
    fail(idLabel, "assetPolicy", "assetPolicy ausente o no es un objeto");
  }

  const identity = raw["appIdentity"];
  if (!isRecord(identity)) {
    fail(idLabel, "appIdentity", "appIdentity ausente o no es un objeto");
    return;
  }
  if (isAllowedId(id)) {
    const expectedPackage = `com.ensable.${id}`;
    const expectedScheme = `tinyaster-${id}`;

    const iosBundle = getString(identity, "iosBundleIdentifier");
    if (iosBundle !== expectedPackage) {
      fail(idLabel, "appIdentity.iosBundleIdentifier", `debe ser ${expectedPackage}; recibido: ${String(iosBundle)}`);
    }
    const androidPackage = getString(identity, "androidPackage");
    if (androidPackage !== expectedPackage) {
      fail(idLabel, "appIdentity.androidPackage", `debe ser ${expectedPackage}; recibido: ${String(androidPackage)}`);
    }
    const scheme = getString(identity, "scheme");
    if (scheme !== expectedScheme) {
      fail(idLabel, "appIdentity.scheme", `debe ser ${expectedScheme}; recibido: ${String(scheme)}`);
    }

    const nestedIos = identity["ios"];
    if (isRecord(nestedIos)) {
      const nestedBundle = getString(nestedIos, "bundleIdentifier");
      if (nestedBundle !== undefined && nestedBundle !== expectedPackage) {
        fail(idLabel, "appIdentity.ios.bundleIdentifier", `debe ser ${expectedPackage}; recibido: ${nestedBundle}`);
      }
    }
    const nestedAndroid = identity["android"];
    if (isRecord(nestedAndroid)) {
      const nestedPackage = getString(nestedAndroid, "package");
      if (nestedPackage !== undefined && nestedPackage !== expectedPackage) {
        fail(idLabel, "appIdentity.android.package", `debe ser ${expectedPackage}; recibido: ${nestedPackage}`);
      }
    }
  }
}

function main(): void {
  const manifestArg = process.argv[2];
  const manifestPath = manifestArg ?? "production/release/release-targets.json";
  const absManifest = path.resolve(process.cwd(), manifestPath);

  if (!existsSync(absManifest)) {
    console.error(`release-targets: manifest no existe: ${manifestPath} (${absManifest})`);
    process.exitCode = 1;
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(absManifest, "utf8"));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`release-targets: JSON inválido en ${manifestPath}: ${detail}`);
    process.exitCode = 1;
    return;
  }

  if (!isRecord(parsed)) {
    console.error(`release-targets: la raíz de ${manifestPath} no es un objeto`);
    process.exitCode = 1;
    return;
  }

  const targets = parsed["targets"];
  if (!Array.isArray(targets) || targets.length === 0) {
    console.error(`release-targets: [manifest] targets: debe ser un array no vacío en ${manifestPath}`);
    process.exitCode = 1;
    return;
  }

  const seenIds = new Set<string>();
  targets.forEach((target, index) => validateTarget(target, index, seenIds));

  if (errors.length > 0) {
    console.error(`release-targets: ${errors.length} error(es) en ${manifestPath}:`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `release-targets: OK (${targets.length} targets: ${[...seenIds].join(", ")}) — ${manifestPath}`,
  );
}

main();
