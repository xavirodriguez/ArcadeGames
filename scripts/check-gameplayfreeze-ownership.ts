import * as fs from "fs";
import * as path from "path";

const ROOT_DIR = path.resolve(__dirname, "..");

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (file !== "node_modules" && file !== ".git" && file !== "dist" && file !== "compiled-js" && file !== ".turbo") {
        getAllFiles(fullPath, arrayOfFiles);
      }
    } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// Authorized files that may directly set/delete the `GameplayFreeze` world resource.
// All other production code must go through `enterGameplayFreeze` / `requestHitStop`.
const ALLOWLIST = [
  path.join("packages", "core", "src", "runtime", "GameplayFreezeMixin.ts"),
  path.join("packages", "gameplay-kit", "src", "juice", "HitStopSystem.ts"),
  path.join("packages", "core", "src", "ecs", "Schedule.ts")
];

function isAllowedFile(relPath: string): boolean {
  return ALLOWLIST.some((allowed) => relPath.endsWith(allowed));
}

function isTestFile(relPath: string): boolean {
  return (
    relPath.includes("__tests__") ||
    relPath.endsWith(".test.ts") ||
    relPath.endsWith(".test.tsx") ||
    relPath.endsWith(".spec.ts")
  );
}

function checkGameplayFreezeOwnership(): string[] {
  const errors: string[] = [];
  const files = getAllFiles(ROOT_DIR);

  files.forEach((filePath) => {
    const relPath = path.relative(ROOT_DIR, filePath);

    // Skip scripts directory and test files
    if (relPath.startsWith("scripts") || isTestFile(relPath)) {
      return;
    }

    // Skip allowlisted files
    if (isAllowedFile(relPath)) {
      return;
    }

    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");

    lines.forEach((line, lineIndex) => {
      const lineNum = lineIndex + 1;

      if (line.includes('setResource("GameplayFreeze"')) {
        errors.push(
          `[GameplayFreezeOwnership] Direct 'setResource("GameplayFreeze", ...)' in '${relPath}' line ${lineNum}. ` +
          `Use 'enterGameplayFreeze' from 'packages/core/src/runtime/GameplayFreezeMixin.ts' or ` +
          `'requestHitStop' from 'packages/gameplay-kit/src/juice/HitStopSystem.ts' instead.`
        );
      }

      if (line.includes('deleteResource("GameplayFreeze")')) {
        errors.push(
          `[GameplayFreezeOwnership] Direct 'deleteResource("GameplayFreeze")' in '${relPath}' line ${lineNum}. ` +
          `Use 'exitGameplayFreeze' from 'packages/core/src/runtime/GameplayFreezeMixin.ts' instead.`
        );
      }
    });
  });

  return errors;
}

function runCheck(): void {
  console.log("🔍 Checking GameplayFreeze ownership...\n");

  const errors = checkGameplayFreezeOwnership();

  if (errors.length > 0) {
    console.error("❌ GameplayFreeze ownership violations detected:");
    errors.forEach((err) => console.error(`  - ${err}`));
    console.error(
      "\nOnly GameplayFreezeMixin.ts, HitStopSystem.ts and Schedule.ts may directly " +
      "set/delete the GameplayFreeze resource. All other code must use the canonical APIs."
    );
    process.exit(1);
  } else {
    console.log("✅ GameplayFreeze ownership: no direct setResource/deleteResource outside authorized files.");
    console.log("\n🎉 GameplayFreeze ownership check passed!");
  }
}

runCheck();
