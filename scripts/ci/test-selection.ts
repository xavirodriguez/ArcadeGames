import type { AffectedTargets } from "./affected-targets";

export interface TestSelection {
  mode: "full" | "targeted";
  commands: string[];
  selectedPackages: string[];
  selectedGames: string[];
  reasons: string[];
}

const FULL_REGRESSION_COMMANDS = [
  "pnpm exec turbo run build",
  "pnpm exec turbo run lint",
  "pnpm exec turbo run typecheck",
  "pnpm exec turbo run test --continue",
  "pnpm run check:agent-guardrails",
  "pnpm run docs:check",
  "pnpm run test:games:ci",
  "pnpm run typecheck:app",
];

export function selectTests(targets: AffectedTargets): TestSelection {
  if (targets.fullRegression) {
    return {
      mode: "full",
      commands: [...FULL_REGRESSION_COMMANDS],
      selectedPackages: [],
      selectedGames: [],
      reasons: targets.reasons.length
        ? [...targets.reasons]
        : ["Full regression explicitly requested."],
    };
  }

  const commands: string[] = [];
  const selectedPackages = [...targets.packages].sort();
  const selectedGames = [...targets.games].sort();

  if (selectedPackages.length > 0) {
    commands.push(
      `pnpm exec turbo run build lint typecheck test --continue ${selectedPackages
        .map((name) => `--filter=${name}`)
        .join(" ")}`,
    );
  }
  for (const game of selectedGames) {
    commands.push(`pnpm exec jest --runInBand src/games/${game}`);
  }
  if (targets.checks.includes("docs")) commands.push("pnpm run docs:check");

  // A genuinely empty diff or a classifier regression must never become a green,
  // zero-test result. Empty target sets therefore fall back to the full suite.
  if (commands.length === 0) {
    return {
      mode: "full",
      commands: [...FULL_REGRESSION_COMMANDS],
      selectedPackages: [],
      selectedGames: [],
      reasons: ["No targeted validation command was selected; conservative full fallback."],
    };
  }

  return {
    mode: "targeted",
    commands,
    selectedPackages,
    selectedGames,
    reasons: [...targets.reasons],
  };
}

export function renderSelection(selection: TestSelection): string {
  return [
    `mode=${selection.mode}`,
    `packages=${selection.selectedPackages.join(",") || "(all via full regression)"}`,
    `games=${selection.selectedGames.join(",") || "(none)"}`,
    ...selection.commands.map((command) => `run=${command}`),
    ...selection.reasons.map((reason) => `reason=${reason}`),
  ].join("\n");
}
