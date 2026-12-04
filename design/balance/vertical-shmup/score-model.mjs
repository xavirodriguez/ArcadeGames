/**
 * Vertical Shmup scoring v2 — reference-run model.
 *
 * Reproducible evidence for M0-05. Not part of the game runtime.
 * Model B is the provisional choice (2026-12-04); A/C remain references.
 * Run: node design/balance/vertical-shmup/score-model.mjs
 */

const KILL_VALUES = {
  drone: 100,
  interceptor: 200,
  turret: 300,
  spinner: 250,
  kamikaze: 500
};

const PROFILES = {
  conservative: {
    label: "Conservadora",
    kills: { drone: 70, interceptor: 20, turret: 8, spinner: 2, kamikaze: 0 },
    grazes: 400,
    averageMultiplier: 1.2,
    boss: { phases: 3, noMiss: false, noBomb: false, secondsRemaining: [5, 0, 0] },
    captured: true
  },
  average: {
    label: "Media",
    kills: { drone: 140, interceptor: 50, turret: 20, spinner: 10, kamikaze: 0 },
    grazes: 1200,
    averageMultiplier: 1.5,
    boss: { phases: 3, noMiss: true, noBomb: false, secondsRemaining: [20, 15, 10] },
    captured: true
  },
  expert: {
    label: "Experta",
    kills: { drone: 180, interceptor: 70, turret: 30, spinner: 20, kamikaze: 0 },
    grazes: 2500,
    averageMultiplier: 1.9,
    boss: { phases: 3, noMiss: true, noBomb: true, secondsRemaining: [30, 25, 20] },
    captured: true
  }
};

const MODELS = {
  A: {
    label: "A — GDD literal",
    grazeBase: 100,
    phaseBonus: 50000,
    noMissPerPhase: 200000,
    noBombPerPhase: 100000,
    timePerSecond: 1000,
    stageClear: 1000000,
    midBoss: 10000
  },
  B: {
    label: "B — Graze-forward (provisional)",
    grazeBase: 100,
    phaseBonus: 25000,
    noMissPerPhase: 50000,
    noBombPerPhase: 25000,
    timePerSecond: 250,
    stageClear: 250000,
    midBoss: 10000
  },
  C: {
    label: "C — High-score",
    grazeBase: 300,
    phaseBonus: 50000,
    noMissPerPhase: 200000,
    noBombPerPhase: 100000,
    timePerSecond: 1000,
    stageClear: 1000000,
    midBoss: 10000
  }
};

function sumKills(kills) {
  return Object.entries(kills).reduce(
    (total, [type, count]) => total + (KILL_VALUES[type] ?? 0) * count,
    0
  );
}

function compute(profile, model) {
  const killBase = sumKills(profile.kills);
  const killScore = Math.floor(killBase * profile.averageMultiplier);
  const grazeScore = Math.floor(
    profile.grazes * model.grazeBase * profile.averageMultiplier
  );

  const phaseNumbers = Array.from(
    { length: profile.boss.phases },
    (_, index) => index + 1
  );
  const phaseBonus =
    phaseNumbers.reduce((total, phase) => total + phase, 0) * model.phaseBonus;
  const noMiss = profile.boss.noMiss
    ? profile.boss.phases * model.noMissPerPhase
    : 0;
  const noBomb = profile.boss.noBomb
    ? profile.boss.phases * model.noBombPerPhase
    : 0;
  const remaining = profile.boss.secondsRemaining.reduce(
    (total, seconds) => total + Math.max(0, seconds),
    0
  );
  const timeBonus = remaining * model.timePerSecond;
  const bossTotal = phaseBonus + noMiss + noBomb + timeBonus;
  const stageClear = profile.captured ? model.stageClear : 0;

  const total =
    killScore + grazeScore + model.midBoss + bossTotal + stageClear;

  return {
    killBase,
    killScore,
    grazeScore,
    midBoss: model.midBoss,
    bossTotal,
    bossBreakdown: { phaseBonus, noMiss, noBomb, timeBonus },
    stageClear,
    total,
    shares: {
      kills: pct(killScore, total),
      graze: pct(grazeScore, total),
      boss: pct(bossTotal, total),
      stageClear: pct(stageClear, total),
      midBoss: pct(model.midBoss, total)
    }
  };
}

function pct(value, total) {
  if (total === 0) return 0;
  return Math.round((value / total) * 1000) / 10;
}

function format(value) {
  return value.toLocaleString("en-US");
}

function printComparison() {
  console.log("## Comparación de modelos\n");
  console.log(
    "| Perfil | Modelo | Kills | Graze | Mid-boss | Boss | Stage clear | Total | Graze % |"
  );
  console.log("|---|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const [profileKey, profile] of Object.entries(PROFILES)) {
    for (const [modelKey, model] of Object.entries(MODELS)) {
      const result = compute(profile, model);
      console.log(
        `| ${profile.label} | ${modelKey} | ${format(result.killScore)} | ${format(
          result.grazeScore
        )} | ${format(result.midBoss)} | ${format(result.bossTotal)} | ${format(
          result.stageClear
        )} | ${format(result.total)} | ${result.shares.graze}% |`
      );
    }
  }
}

function printDetail(modelKey) {
  const model = MODELS[modelKey];
  console.log(`\n## Detalle del modelo ${model.label}\n`);
  for (const [profileKey, profile] of Object.entries(PROFILES)) {
    const result = compute(profile, model);
    console.log(`### ${profile.label}\n`);
    console.log(`- Kills base: ${format(result.killBase)}`);
    console.log(`- Kills × multiplicador: ${format(result.killScore)}`);
    console.log(`- Graze: ${format(result.grazeScore)} (${profile.grazes} grazes × ${model.grazeBase} × ${profile.averageMultiplier})`);
    console.log(`- Mid-boss: ${format(result.midBoss)}`);
    console.log(
      `- Boss: ${format(result.bossTotal)} (fases ${format(
        result.bossBreakdown.phaseBonus
      )} + no-miss ${format(result.bossBreakdown.noMiss)} + no-bomb ${format(
        result.bossBreakdown.noBomb
      )} + tiempo ${format(result.bossBreakdown.timeBonus)})`
    );
    console.log(`- Stage clear: ${format(result.stageClear)}`);
    console.log(`- **Total: ${format(result.total)}**`);
    console.log(
      `- Reparto: kills ${result.shares.kills}%, graze ${result.shares.graze}%, boss ${result.shares.boss}%, clear ${result.shares.stageClear}%, mid ${result.shares.midBoss}%\n`
    );
  }
}

function printSensitivity() {
  console.log("\n## Sensibilidad del modelo B (graze vs multiplicador)\n");
  console.log("| Grazes | x1.2 | x1.5 | x1.9 |");
  console.log("|---:|---:|---:|---:|");
  for (const grazes of [400, 800, 1200, 2000, 2500]) {
    const cells = [1.2, 1.5, 1.9].map((multiplier) =>
      format(Math.floor(grazes * 100 * multiplier))
    );
    console.log(`| ${format(grazes)} | ${cells.join(" | ")} |`);
  }
}

printComparison();
printDetail("B");
printSensitivity();
