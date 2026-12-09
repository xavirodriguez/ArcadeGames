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
