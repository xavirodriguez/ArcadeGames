import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export interface WorkspacePackage {
  directory: string;
  name: string;
  dependencies: string[];
}

export interface AffectedTargets {
  fullRegression: boolean;
  packages: string[];
  games: string[];
  checks: string[];
  reasons: string[];
  unknownPaths: string[];
}

const ROOT_WIDE_PATHS = new Set([
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "turbo.json",
  "tsconfig.json",
  "jest.config.js",
  "jest.config.ts",
  "babel.config.js",
  "babel.config.cjs",
  "eslint.config.js",
  "eslint.config.mjs",
]);

function readWorkspacePackages(rootDir: string): WorkspacePackage[] {
  const packageDirs = ["packages", "server"];
  const entries: WorkspacePackage[] = [];

  for (const packageDir of packageDirs) {
    const absoluteDir = path.join(rootDir, packageDir);
    let children: string[];
    try {
      children = readdirSync(absoluteDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch {
      continue;
    }

    for (const child of children) {
      const directory = path.posix.join(packageDir, child);
      const manifestPath = path.join(rootDir, directory, "package.json");
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
          name?: string;
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
          peerDependencies?: Record<string, string>;
        };
        if (!manifest.name) continue;
        entries.push({
          directory,
          name: manifest.name,
          dependencies: [
            ...Object.keys(manifest.dependencies ?? {}),
            ...Object.keys(manifest.devDependencies ?? {}),
            ...Object.keys(manifest.peerDependencies ?? {}),
          ],
        });
      } catch {
        // A directory without a readable package manifest is not a workspace.
      }
    }
  }

  return entries;
}

export function resolveAffectedTargets(
  changedPaths: readonly string[],
  workspaces: readonly WorkspacePackage[],
  gameNames: readonly string[],
): AffectedTargets {
  const packages = new Set<string>();
  const games = new Set<string>();
  const checks = new Set<string>();
  const reasons = new Set<string>();
  const unknownPaths: string[] = [];
  let fullRegression = changedPaths.length === 0;

  if (changedPaths.length === 0) reasons.add("No changed paths supplied; use full regression.");

  const packageByDirectory = new Map(workspaces.map((item) => [item.directory, item]));
  const knownGames = new Set(gameNames);

  for (const rawPath of changedPaths) {
    const filePath = rawPath.replaceAll("\\", "/").replace(/^\.\//, "");
    if (!filePath || filePath.startsWith("/") || filePath.split("/").includes("..")) {
      fullRegression = true;
      unknownPaths.push(rawPath);
      reasons.add("Invalid or non-repository path.");
      continue;
    }

    if (ROOT_WIDE_PATHS.has(filePath) || filePath.startsWith(".github/")) {
      fullRegression = true;
      reasons.add(`Repository/CI configuration changed: ${filePath}`);
      continue;
    }

    if (filePath.startsWith("packages/")) {
      const directory = filePath.split("/").slice(0, 2).join("/");
      const workspace = packageByDirectory.get(directory);
      if (workspace) packages.add(workspace.name);
      else {
        fullRegression = true;
        unknownPaths.push(filePath);
        reasons.add(`Unknown workspace package: ${directory}`);
      }
      continue;
    }

    if (filePath.startsWith("server/")) {
      const server = workspaces.find((item) => item.directory === "server");
      if (server) packages.add(server.name);
      else {
        fullRegression = true;
        unknownPaths.push(filePath);
        reasons.add("Server workspace not present in the workspace manifest.");
      }
      continue;
    }

    if (filePath.startsWith("src/games/shared/")) {
      for (const game of knownGames) games.add(game);
      reasons.add("Shared game runtime changed; all games are affected.");
      continue;
    }

    if (filePath.startsWith("src/games/")) {
      const game = filePath.split("/")[2];
      if (game && knownGames.has(game)) games.add(game);
      else {
        fullRegression = true;
        unknownPaths.push(filePath);
        reasons.add(`Unknown game target: ${game ?? "(missing)"}`);
      }
      continue;
    }

    if (filePath.startsWith("src/")) {
      fullRegression = true;
      reasons.add(`Application/shared source changed: ${filePath}`);
      continue;
    }

    if (filePath.startsWith("scripts/")) {
      fullRegression = true;
      reasons.add(`CI/tooling script changed: ${filePath}`);
      continue;
    }

    if (filePath.startsWith("docs/") || filePath.endsWith(".md")) {
      checks.add("docs");
      continue;
    }

    if (filePath.startsWith(".github/")) {
      fullRegression = true;
      reasons.add(`Workflow configuration changed: ${filePath}`);
      continue;
    }

    fullRegression = true;
    unknownPaths.push(filePath);
    reasons.add(`Unclassified path: ${filePath}`);
  }

  // Include all reverse workspace dependants: changing a library affects every
  // workspace that consumes it, not just the package containing the diff.
  const reverseDependencies = new Map<string, string[]>();
  for (const workspace of workspaces) {
    for (const dependency of workspace.dependencies) {
      const dependants = reverseDependencies.get(dependency) ?? [];
      dependants.push(workspace.name);
      reverseDependencies.set(dependency, dependants);
    }
  }
  const queue = [...packages];
  while (queue.length > 0) {
    const changedPackage = queue.shift();
    if (!changedPackage) continue;
    for (const dependant of reverseDependencies.get(changedPackage) ?? []) {
      if (!packages.has(dependant)) {
        packages.add(dependant);
        queue.push(dependant);
      }
    }
  }

  return {
    fullRegression,
    packages: [...packages].sort(),
    games: [...games].sort(),
    checks: [...checks].sort(),
    reasons: [...reasons].sort(),
    unknownPaths: [...new Set(unknownPaths)].sort(),
  };
}

export function discoverRepositoryTargets(rootDir = process.cwd()): {
  workspaces: WorkspacePackage[];
  games: string[];
} {
  const gamesDir = path.join(rootDir, "src", "games");
  const games = readdirSync(gamesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "shared")
    .map((entry) => entry.name)
    .sort();
  return { workspaces: readWorkspacePackages(rootDir), games };
}

export function getChangedPaths(base: string, head: string, rootDir = process.cwd()): string[] {
  if (!base || !head) throw new Error("Both base and head git refs are required.");
  const output = execFileSync(
    "git",
    ["diff", "--name-only", "-z", `${base}...${head}`],
    { cwd: rootDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  return output.split("\0").filter(Boolean);
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  const [base, head = "HEAD"] = process.argv.slice(2);
  if (!base) {
    process.stderr.write("Usage: tsx scripts/ci/affected-targets.ts <base-ref> [head-ref]\n");
    process.exitCode = 2;
  } else {
    const { workspaces, games } = discoverRepositoryTargets();
    const result = resolveAffectedTargets(getChangedPaths(base, head), workspaces, games);
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (result.fullRegression) process.exitCode = 10;
  }
}
