/**
 * Release gate (Fase 4) — verificación estática por target del manifest
 * production/release/release-targets.json.
 *
 * Delega la validación de manifest/identidad en scripts/validate-release-targets.ts
 * (AGENT 1) ejecutándolo como subproceso: ese script no exporta funciones
 * reutilizables (ejecuta main() al importarse), así que se reutiliza su
 * contrato CLI sin duplicar sus reglas.
 *
 * Uso: node --import tsx scripts/release-gate.ts [--manifest <ruta>] [--out <ruta-json>] [--strict]
 * Exit 1 si algún target FAIL (también con --strict); --strict además
 * falla si algún check queda NOT VERIFIED. Exit 0 en caso contrario.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type CheckStatus = "PASS" | "FAIL" | "NOT VERIFIED";
export type TargetStatus = "PASS" | "FAIL" | "NOT VERIFIED";

export interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
}

export interface TargetReport {
  id: string;
  status: TargetStatus;
  checks: CheckResult[];
}

export interface GateReport {
  manifest: string;
  generatedAt: string;
  status: TargetStatus;
  targets: TargetReport[];
  errors: string[];
}

export interface RunReleaseGateOptions {
  manifestPath: string;
  rootDir: string;
  validatorScript?: string;
}

// Umbral alineado con scripts/validate-release-targets.ts (GDD_MIN_*).
const GDD_MIN_LINES = 50;
const GDD_MIN_BYTES = 2048;
const ICON_FIELDS = ["icon", "adaptiveIcon", "splash", "favicon"] as const;
const READY_ASSET_STATUSES = new Set(["READY", "APPROVED", "COMPLETE", "COMPLETED", "PASS", "VERIFIED"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function resolveFrom(rootDir: string, relPath: string): string {
  return path.isAbsolute(relPath) ? relPath : path.resolve(rootDir, relPath);
}

function fileNonEmpty(rootDir: string, relPath: string | undefined): { ok: boolean; detail: string } {
  if (relPath === undefined || relPath.trim() === "") {
    return { ok: false, detail: "ruta ausente o vacía en el manifest" };
  }
  const abs = resolveFrom(rootDir, relPath);
  if (!existsSync(abs)) {
    return { ok: false, detail: `no existe en disco: ${relPath}` };
  }
  try {
    if (!statSync(abs).isFile()) {
      return { ok: false, detail: `no es un fichero: ${relPath}` };
    }
  } catch {
    return { ok: false, detail: `no existe en disco: ${relPath}` };
  }
  return { ok: true, detail: relPath };
}

interface ValidatorOutcome {
  runnable: boolean;
  errorsByTarget: Map<string, string[]>;
  globalErrors: string[];
  raw: string;
}

function runValidator(manifestAbs: string, rootDir: string, validatorScript: string): ValidatorOutcome {
  // Loader tsx absoluto (junto al validador): con cwd=rootDir (p. ej. tmp en
  // tests) `--import tsx` no resolvería sin node_modules en ese directorio.
  const scriptDir = path.dirname(validatorScript);
  const tsxLoader = path.join(scriptDir, "..", "node_modules", "tsx", "dist", "loader.mjs");
  const importArg = existsSync(tsxLoader) ? tsxLoader : "tsx";
  const result = spawnSync(process.execPath, ["--import", importArg, validatorScript, manifestAbs], {
    cwd: rootDir,
    encoding: "utf8",
  });
  if (result.error !== undefined || result.status === null) {
    return {
      runnable: false,
      errorsByTarget: new Map(),
      globalErrors: [result.error !== undefined ? result.error.message : "validator sin estado de salida"],
      raw: "",
    };
  }
  const raw = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (!raw.includes("release-targets:")) {
    // El validador no llegó a ejecutarse (p. ej. loader no resoluble): su
    // ausencia de errores parseados NO es un PASS.
    return {
      runnable: false,
      errorsByTarget: new Map(),
      globalErrors: [raw.trim() || `validator exited ${String(result.status)} without output`],
      raw,
    };
  }
  const errorsByTarget = new Map<string, string[]>();
  const globalErrors: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*-\s+\[([^\]]+)\]\s+(.*)$/.exec(line);
    if (match !== null) {
      const targetId = match[1] ?? "";
      const message = match[2] ?? line.trim();
      const existing = errorsByTarget.get(targetId);
      if (existing === undefined) {
        errorsByTarget.set(targetId, [message]);
      } else {
        existing.push(message);
      }
    } else if (/release-targets:/.test(line) && /error|inválid|no existe|debe ser|raíz/.test(line)) {
      globalErrors.push(line.trim());
    }
  }
  if (result.status === 1 && errorsByTarget.size === 0 && globalErrors.length === 0) {
    globalErrors.push(raw.trim() || "validator exited 1 without parseable errors");
  }
  return { runnable: true, errorsByTarget, globalErrors, raw };
}

export function extractImportSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+(?:\(\s*)?["']([^"']+)["']/g,
    /\brequire\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (specifier !== undefined) {
        specifiers.push(specifier);
      }
    }
  }
  return specifiers;
}

export function findCrossTargetImports(source: string, ownId: string, allIds: readonly string[]): string[] {
  const offenders: string[] = [];
  for (const specifier of extractImportSpecifiers(source)) {
    const segments = specifier.split("/").filter((segment) => segment !== "");
    const hasAppOrGamesSegment = segments.some((segment) => segment === "app" || segment === "games");
    const isRelative = specifier.startsWith(".");
    for (const otherId of allIds) {
      if (otherId === ownId) {
        continue;
      }
      if (segments.includes(otherId) && (hasAppOrGamesSegment || isRelative)) {
        offenders.push(specifier);
        break;
      }
    }
  }
  return offenders;
}

function targetStatus(checks: readonly CheckResult[]): TargetStatus {
  if (checks.some((check) => check.status === "FAIL")) {
    return "FAIL";
  }
  if (checks.some((check) => check.status === "NOT VERIFIED")) {
    return "NOT VERIFIED";
  }
  return "PASS";
}

function evaluateTarget(
  rawTarget: Record<string, unknown>,
  idLabel: string,
  allIds: readonly string[],
  rootDir: string,
  validator: ValidatorOutcome,
): TargetReport {
  const checks: CheckResult[] = [];
  const validatorErrors = [
    ...(validator.errorsByTarget.get(idLabel) ?? []),
    ...(idLabel !== "unknown" ? (validator.errorsByTarget.get("unknown") ?? []) : []),
  ];

  // 1. Manifest válido (delegado en el validador de AGENT 1).
  if (!validator.runnable) {
    checks.push({
      name: "manifest-valid",
      status: "NOT VERIFIED",
      detail: `no se pudo ejecutar el validador: ${validator.globalErrors.join("; ")}`,
    });
  } else if (validatorErrors.length > 0 || validator.globalErrors.length > 0) {
    const all = [...validatorErrors, ...validator.globalErrors];
    checks.push({ name: "manifest-valid", status: "FAIL", detail: all.join(" | ") });
  } else {
    checks.push({ name: "manifest-valid", status: "PASS", detail: "validator OK" });
  }

  // 2. GDD existe y no vacío (umbral alineado con el validador).
  const gddPath = getString(rawTarget, "gdd");
  if (gddPath === undefined || gddPath.trim() === "") {
    checks.push({ name: "gdd", status: "FAIL", detail: "ruta de GDD ausente o vacía en el manifest" });
  } else {
    const absGdd = resolveFrom(rootDir, gddPath);
    if (!existsSync(absGdd)) {
      checks.push({ name: "gdd", status: "FAIL", detail: `no existe en disco: ${gddPath}` });
    } else {
      const content = readFileSync(absGdd, "utf8");
      const lineCount = content.split(/\r?\n/).length;
      const byteCount = statSync(absGdd).size;
      if (lineCount <= GDD_MIN_LINES || byteCount <= GDD_MIN_BYTES) {
        checks.push({
          name: "gdd",
          status: "FAIL",
          detail: `GDD demasiado pequeño (${gddPath}: ${lineCount} líneas, ${byteCount} bytes; mínimo >${GDD_MIN_LINES} líneas y >${GDD_MIN_BYTES} bytes)`,
        });
      } else {
        checks.push({ name: "gdd", status: "PASS", detail: `${gddPath} (${lineCount} líneas, ${byteCount} bytes)` });
      }
    }
  }

  // 3. Release notes existe y no vacía.
  const releaseNotesPath = getString(rawTarget, "releaseNotes");
  const releaseNotes = fileNonEmpty(rootDir, releaseNotesPath);
  if (!releaseNotes.ok) {
    checks.push({ name: "release-notes", status: "FAIL", detail: releaseNotes.detail });
  } else {
    const content = readFileSync(resolveFrom(rootDir, releaseNotesPath ?? ""), "utf8");
    if (content.trim() === "") {
      checks.push({ name: "release-notes", status: "FAIL", detail: `fichero vacío: ${releaseNotesPath}` });
    } else {
      checks.push({ name: "release-notes", status: "PASS", detail: releaseNotesPath ?? "" });
    }
  }

  // 4. Identidad vía validador (scheme/package/bundle).
  const identityRaw = rawTarget["appIdentity"];
  const identityErrors = validatorErrors.filter((message) => message.startsWith("appIdentity"));
  if (!isRecord(identityRaw)) {
    checks.push({ name: "identity", status: "FAIL", detail: "appIdentity ausente o no es un objeto" });
  } else if (!validator.runnable) {
    checks.push({ name: "identity", status: "NOT VERIFIED", detail: "validador no ejecutable" });
  } else if (identityErrors.length > 0) {
    checks.push({ name: "identity", status: "FAIL", detail: identityErrors.join(" | ") });
  } else {
    checks.push({
      name: "identity",
      status: "PASS",
      detail: `scheme=${getString(identityRaw, "scheme") ?? "?"} androidPackage=${getString(identityRaw, "androidPackage") ?? "?"} iosBundleIdentifier=${getString(identityRaw, "iosBundleIdentifier") ?? "?"}`,
    });
  }

  // 5. Entrypoint existe.
  const entrypointPath = getString(rawTarget, "entrypoint");
  const entrypoint = fileNonEmpty(rootDir, entrypointPath);
  checks.push({
    name: "entrypoint",
    status: entrypoint.ok ? "PASS" : "FAIL",
    detail: entrypoint.detail,
  });

  // 6. Iconos declarados existen en disco (B002: hoy ausentes -> FAIL honesto).
  if (!isRecord(identityRaw)) {
    checks.push({ name: "icons", status: "FAIL", detail: "appIdentity ausente: no se pueden comprobar iconos" });
  } else {
    const declared: Array<{ field: string; relPath: string }> = [];
    for (const field of ICON_FIELDS) {
      const value = identityRaw[field];
      if (typeof value === "string" && value.trim() !== "") {
        declared.push({ field, relPath: value });
      }
    }
    if (declared.length === 0) {
      checks.push({ name: "icons", status: "NOT VERIFIED", detail: "ninguna ruta de icono declarada en appIdentity" });
    } else {
      const missing = declared.filter((entry) => !existsSync(resolveFrom(rootDir, entry.relPath)));
      if (missing.length > 0) {
        checks.push({
          name: "icons",
          status: "FAIL",
          detail: `iconos ausentes (B002): ${missing.map((entry) => `${entry.field}=${entry.relPath}`).join(", ")}`,
        });
      } else {
        checks.push({
          name: "icons",
          status: "PASS",
          detail: declared.map((entry) => entry.relPath).join(", "),
        });
      }
    }
  }

  // 7. Assets obligatorios según assetPolicy.status real del manifest.
  const assetPolicyRaw = rawTarget["assetPolicy"];
  if (!isRecord(assetPolicyRaw)) {
    checks.push({ name: "required-assets", status: "FAIL", detail: "assetPolicy ausente o no es un objeto" });
  } else {
    const status = getString(assetPolicyRaw, "status") ?? "UNKNOWN";
    if (READY_ASSET_STATUSES.has(status.toUpperCase())) {
      checks.push({ name: "required-assets", status: "PASS", detail: `assetPolicy.status=${status}` });
    } else {
      // Release-readiness vs code-quality: un target aún no liberado (status
      // "NOT RELEASED") con assets no verificados (UNKNOWN) NO bloquea el
      // pipeline de calidad; se reporta como NOT VERIFIED (informativo).
      // Solo es FAIL duro cuando el target se declara listo para release y
      // carece de assets aprobados.
      const releaseStatus = getString(rawTarget, "status") ?? "";
      const isReleased = /released|ready/i.test(releaseStatus) && !/not/i.test(releaseStatus);
      if (isReleased) {
        checks.push({
          name: "required-assets",
          status: "FAIL",
          detail: `assetPolicy.status=${status} (target declarado listo para release pero sin assets aprobados)`,
        });
      } else {
        checks.push({
          name: "required-assets",
          status: "NOT VERIFIED",
          detail: `assetPolicy.status=${status} (target no liberado: informativo, no bloquea calidad)`,
        });
      }
    }
  }

  // 8. Arranque directo: sin imports cruzados entre targets en el entrypoint.
  if (!entrypoint.ok || entrypointPath === undefined) {
    checks.push({
      name: "direct-start-no-cross-imports",
      status: "NOT VERIFIED",
      detail: `entrypoint no legible (${entrypoint.detail})`,
    });
  } else {
    const source = readFileSync(resolveFrom(rootDir, entrypointPath), "utf8");
    const offenders = findCrossTargetImports(source, idLabel, allIds);
    if (offenders.length > 0) {
      checks.push({
        name: "direct-start-no-cross-imports",
        status: "FAIL",
        detail: `imports de otros targets: ${offenders.join(", ")}`,
      });
    } else {
      checks.push({
        name: "direct-start-no-cross-imports",
        status: "PASS",
        detail: "sin imports cruzados src/app/<otro> ni src/games/<otro>",
      });
    }
  }

  // 9. i18n: solo si existe infraestructura real (src/locales + useTranslation).
  const localesExist =
    existsSync(path.join(rootDir, "src", "locales", "en.ts")) &&
    existsSync(path.join(rootDir, "src", "locales", "es.ts")) &&
    existsSync(path.join(rootDir, "src", "hooks", "useTranslation.ts"));
  if (!localesExist) {
    checks.push({
      name: "i18n",
      status: "NOT VERIFIED",
      detail: "sin infraestructura i18n real en el repo (src/locales/en|es + useTranslation); no se inventa un sistema i18n",
    });
  } else if (!entrypoint.ok || entrypointPath === undefined) {
    checks.push({ name: "i18n", status: "NOT VERIFIED", detail: "entrypoint no legible" });
  } else {
    const source = readFileSync(resolveFrom(rootDir, entrypointPath), "utf8");
    if (source.includes("useTranslation")) {
      checks.push({ name: "i18n", status: "PASS", detail: "usa useTranslation sobre src/locales/{en,es}" });
    } else {
      checks.push({
        name: "i18n",
        status: "FAIL",
        detail: "infraestructura i18n presente pero el entrypoint no usa useTranslation",
      });
    }
  }

  return { id: idLabel, status: targetStatus(checks), checks };
}

export function runReleaseGate(options: RunReleaseGateOptions): GateReport {
  const { manifestPath, rootDir } = options;
  const manifestAbs = resolveFrom(rootDir, manifestPath);
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const validatorScript = options.validatorScript ?? path.join(scriptDir, "validate-release-targets.ts");
  const errors: string[] = [];

  if (!existsSync(manifestAbs)) {
    return {
      manifest: manifestPath,
      generatedAt: new Date().toISOString(),
      status: "FAIL",
      targets: [],
      errors: [`manifest no existe: ${manifestPath} (${manifestAbs})`],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(manifestAbs, "utf8"));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      manifest: manifestPath,
      generatedAt: new Date().toISOString(),
      status: "FAIL",
      targets: [],
      errors: [`JSON inválido en ${manifestPath}: ${detail}`],
    };
  }

  if (!isRecord(parsed) || !Array.isArray(parsed["targets"]) || parsed["targets"].length === 0) {
    return {
      manifest: manifestPath,
      generatedAt: new Date().toISOString(),
      status: "FAIL",
      targets: [],
      errors: [`targets debe ser un array no vacío en ${manifestPath}`],
    };
  }

  const rawTargets = parsed["targets"];
  const allIds: string[] = [];
  for (const raw of rawTargets) {
    if (isRecord(raw)) {
      const id = getString(raw, "id");
      if (id !== undefined) {
        allIds.push(id);
      }
    }
  }
  const fallbackIds = allIds.length > 0 ? allIds : ["asteroids", "platformer", "racing"];

  const validator = runValidator(manifestAbs, rootDir, validatorScript);
  const targets: TargetReport[] = rawTargets.map((raw, index) => {
    if (!isRecord(raw)) {
      const badCheck: CheckResult = {
        name: "manifest-valid",
        status: "FAIL",
        detail: "la entrada de targets no es un objeto",
      };
      const badTarget: TargetReport = { id: `targets[${index}]`, status: "FAIL", checks: [badCheck] };
      return badTarget;
    }
    const idLabel = getString(raw, "id") ?? `targets[${index}]`;
    return evaluateTarget(raw, idLabel, fallbackIds, rootDir, validator);
  });

  return {
    manifest: manifestPath,
    generatedAt: new Date().toISOString(),
    status: targetStatus(targets.flatMap((target) => target.checks)),
    targets,
    errors,
  };
}

export function formatReport(report: GateReport): string {
  const lines: string[] = [
    `release-gate: ${report.status} — ${report.manifest} (${report.generatedAt})`,
  ];
  for (const error of report.errors) {
    lines.push(`  ERROR ${error}`);
  }
  for (const target of report.targets) {
    lines.push(`[${target.id}] ${target.status}`);
    for (const check of target.checks) {
      lines.push(`  ${check.status.padEnd(12)} ${check.name}: ${check.detail}`);
    }
  }
  return lines.join("\n");
}

interface CliArgs {
  manifest: string;
  out?: string;
  strict: boolean;
}

function parseArgs(argv: readonly string[]): CliArgs {
  let manifest = "production/release/release-targets.json";
  let out: string | undefined;
  let strict = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--") {
      // Separador convencional: `pnpm run release:gate -- --out ...` lo pasa literal.
      continue;
    } else if (arg === "--manifest") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("--manifest requires a path");
      }
      manifest = value;
      index += 1;
    } else if (arg === "--out") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("--out requires a path");
      }
      out = value;
      index += 1;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg.startsWith("--manifest=")) {
      manifest = arg.slice("--manifest=".length);
    } else if (arg.startsWith("--out=")) {
      out = arg.slice("--out=".length);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return { manifest, out, strict };
}

function main(): void {
  let args: CliArgs;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`release-gate: ${detail}`);
    process.exitCode = 1;
    return;
  }
  const rootDir = process.cwd();
  const report = runReleaseGate({ manifestPath: args.manifest, rootDir });
  console.log(formatReport(report));

  if (args.out !== undefined) {
    const outAbs = path.resolve(rootDir, args.out);
    mkdirSync(path.dirname(outAbs), { recursive: true });
    writeFileSync(outAbs, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`release-gate: report written to ${args.out}`);
  }

  const hasFail = report.status === "FAIL";
  const hasNotVerified = report.targets.some((target) =>
    target.checks.some((check) => check.status === "NOT VERIFIED"),
  );
  if (hasFail || (args.strict && hasNotVerified)) {
    process.exitCode = 1;
  }
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
