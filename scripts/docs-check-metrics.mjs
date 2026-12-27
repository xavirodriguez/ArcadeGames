/** Pure, testable summaries for the committed typecast ratchet baseline. */
export function summarizeTypecastBaseline(baseline) {
  if (baseline === null || typeof baseline !== "object" || Array.isArray(baseline)) {
    throw new TypeError("Typecast baseline must be a file-to-counts object.");
  }
  const totals = { any: 0, unknown: 0, never: 0, anyUnknown: 0, all: 0, filesWithAnyUnknown: 0, filesWithNever: 0 };
  for (const [file, counts] of Object.entries(baseline)) {
    if (counts === null || typeof counts !== "object" || Array.isArray(counts)) {
      throw new TypeError(`Typecast baseline entry must be an object: ${file}`);
    }
    for (const key of ["anyCount", "unknownCount", "neverCount", "total"]) {
      if (!Number.isSafeInteger(counts[key]) || counts[key] < 0) {
        throw new TypeError(`Invalid ${key} in typecast baseline entry: ${file}`);
      }
    }
    const expectedTotal = counts.anyCount + counts.unknownCount + counts.neverCount;
    if (counts.total !== expectedTotal) {
      throw new Error(`Typecast baseline total mismatch for ${file}: expected ${expectedTotal}, received ${counts.total}.`);
    }
    totals.any += counts.anyCount;
    totals.unknown += counts.unknownCount;
    totals.never += counts.neverCount;
    totals.all += counts.total;
    if (counts.anyCount > 0 || counts.unknownCount > 0) totals.filesWithAnyUnknown += 1;
    if (counts.neverCount > 0) totals.filesWithNever += 1;
  }
  totals.anyUnknown = totals.any + totals.unknown;
  return totals;
}

export function calculateTenPercentTarget(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError("A reduction target must be a non-negative safe integer.");
  }
  return Math.floor(value * 0.9);
}

export const REQUIRED_JSCPD_IGNORES = [
  "**/generated/**",
  "**/*.generated.ts",
  "**/dist/**",
  "**/__tests__/**",
  "**/*.test.ts",
];

export const ASSET_MANIFEST_STATUSES = ["Needed", "In Progress", "Placeholder Created", "Done"];

/**
 * Validates design/assets/asset-manifest.md against itself:
 * - exactly one row per Asset ID (duplicates are reported);
 * - only known statuses are used;
 * - the Progress Summary table must equal a recount of the unique
 *   Asset IDs by status (Total = unique IDs across all statuses).
 */
export function validateAssetManifestConsistency(markdown) {
  if (typeof markdown !== "string") {
    return ["Asset manifest must be provided as markdown text."];
  }
  const issues = [];
  const lines = markdown.split(/\r?\n/);
  const rowPattern = /^\|\s*(ASSET-\d+)\s*\|[^|]*\|[^|]*\|\s*([^|]+?)\s*\|/;
  const countsById = new Map();
  const statusById = new Map();
  for (const line of lines) {
    const match = line.match(rowPattern);
    if (!match) continue;
    const [, assetId, rawStatus] = match;
    const status = rawStatus.trim();
    countsById.set(assetId, (countsById.get(assetId) ?? 0) + 1);
    if (!statusById.has(assetId)) statusById.set(assetId, status);
    if (!ASSET_MANIFEST_STATUSES.includes(status)) {
      issues.push(`Asset manifest row ${assetId} uses unknown status '${status}'.`);
    }
  }
  for (const [assetId, count] of countsById) {
    if (count > 1) {
      issues.push(`Asset manifest lists ${assetId} ${count} times; keep a single row per Asset ID.`);
    }
  }
  const recount = { Total: statusById.size, Needed: 0, "In Progress": 0, "Placeholder Created": 0, Done: 0 };
  for (const status of statusById.values()) {
    if (status in recount) recount[status] += 1;
  }
  const headerIndex = lines.findIndex((line) => {
    const cells = line.split("|").map((cell) => cell.trim());
    return cells.includes("Total") && cells.includes("Needed");
  });
  if (headerIndex < 0) {
    issues.push("Asset manifest is missing the Progress Summary table (Total / Needed / …).");
    return issues;
  }
  const headers = lines[headerIndex].split("|").map((cell) => cell.trim()).filter(Boolean);
  const required = ["Total", "Needed", "In Progress", "Placeholder Created", "Done"];
  const missing = required.filter((name) => !headers.includes(name));
  if (missing.length > 0) {
    issues.push(`Asset manifest Progress Summary is missing required column(s): ${missing.join(", ")}.`);
    return issues;
  }
  const valuesLine = lines
    .slice(headerIndex + 1, headerIndex + 4)
    .find((line) => /^\|[\s\d|(]+$/.test(line.trim()) && /^\|\s*\d/.test(line.trim()));
  if (!valuesLine) {
    issues.push("Asset manifest Progress Summary has no numeric values row.");
    return issues;
  }
  const values = valuesLine.split("|").map((cell) => cell.trim()).filter(Boolean);
  headers.forEach((header, index) => {
    if (!(header in recount)) return;
    const raw = values[index];
    if (!/^\d+$/.test(raw ?? "")) {
      issues.push(`Asset manifest Progress Summary '${header}' must be a plain integer, received '${raw}'.`);
      return;
    }
    const recorded = Number(raw);
    if (recorded !== recount[header]) {
      issues.push(
        `Asset manifest Progress Summary '${header}' is stale: recorded ${recorded}, recount from rows is ${recount[header]}.`,
      );
    }
  });
  return issues;
}

/** Validates that .jscpd.json excludes generated, build, and test artifacts as documented. */
export function validateJscpdConfig(config) {
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    return [".jscpd.json must be a JSON object."];
  }
  if (!Array.isArray(config.ignore)) {
    return [".jscpd.json must define an 'ignore' array."];
  }
  const ignoreSet = new Set(config.ignore);
  const missing = REQUIRED_JSCPD_IGNORES.filter((pattern) => !ignoreSet.has(pattern));
  return missing.map(
    (pattern) =>
      `.jscpd.json is missing required ignore pattern '${pattern}' (generated, build, and test files must be excluded from duplication scans).`,
  );
}

const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

/**
 * Validates that every `workspace:` dependency in workspace package manifests
 * resolves to a declared package name in the workspace.
 */
export function validateWorkspaceDependencies(workspaceManifests) {
  if (!Array.isArray(workspaceManifests)) {
    return ["Workspace manifests must be provided as an array."];
  }
  const issues = [];
  const knownPackages = new Set();
  for (const entry of workspaceManifests) {
    if (typeof entry?.manifest?.name === "string" && entry.manifest.name.length > 0) {
      knownPackages.add(entry.manifest.name);
    }
  }
  for (const entry of workspaceManifests) {
    const manifestPath = entry?.path ?? "<unknown>";
    const pkgManifest = entry?.manifest;
    if (!pkgManifest || typeof pkgManifest !== "object") continue;
    for (const section of DEPENDENCY_SECTIONS) {
      const deps = pkgManifest[section];
      if (!deps || typeof deps !== "object" || Array.isArray(deps)) continue;
      for (const [depName, specifier] of Object.entries(deps)) {
        if (typeof specifier === "string" && specifier.startsWith("workspace:") && !knownPackages.has(depName)) {
          issues.push(
            `${manifestPath} declares ${section} "${depName}": "${specifier}", but no workspace package is named "${depName}".`,
          );
        }
      }
    }
  }
  return issues;
}
