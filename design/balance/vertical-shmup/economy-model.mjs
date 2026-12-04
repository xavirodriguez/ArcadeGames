/**
 * Vertical Shmup resource economy — reference-run model.
 *
 * M0-06 evidence. Not part of the game runtime.
 *
 * Decisions (2026-12-04):
 * - Power comes from authored carriers: 36–40 units per Stage 1, no random 15% drop.
 * - Bombs have no graze reward in v1.0; boss capture still grants +1.
 * - L4 is 38 so the authored budget keeps L4 reachable (media 38, expert 40).
 *
 * Run: node design/balance/vertical-shmup/economy-model.mjs
 */

const CONFIG = {
  startLives: 3,
  maxLives: 5,
  startBombs: 3,
  maxBombs: 3,
  startPower: 0,
  thresholds: { L2: 8, L3: 24, L4: 38 },
  largePValue: 5,
  smallPValue: 1,
  missBombFloor: 2,
  bossBombReward: 1,
  extends: [500000, 1200000, 2500000],
  overflowPerUnit: 1000
};

const PROFILES = {
  conservative: {
    label: "Conservadora",
    authoredPowerUnits: 36,
    authoredRoute: "7 grandes + 1 pequeño",
    kills: 100,
    grazes: 400,
    deaths: 2,
    bombsSpent: 2,
    bossCaptured: true,
    score: 475930
  },
  average: {
    label: "Media",
    authoredPowerUnits: 38,
    authoredRoute: "7 grandes + 3 pequeños",
    kills: 220,
    grazes: 1200,
    deaths: 0,
    bombsSpent: 1,
    bossCaptured: true,
    score: 800000
  },
  expert: {
    label: "Experta",
    authoredPowerUnits: 40,
    authoredRoute: "7 grandes + 5 pequeños",
    kills: 300,
    grazes: 2500,
    deaths: 0,
    bombsSpent: 0,
    bossCaptured: true,
    score: 1216150
  }
};

function powerLevel(units, thresholds) {
  if (units >= thresholds.L4) return 4;
  if (units >= thresholds.L3) return 3;
  if (units >= thresholds.L2) return 2;
  return 1;
}

function compute(profile) {
  const powerUnits = profile.authoredPowerUnits;
  const overflowUnits = Math.max(0, powerUnits - CONFIG.thresholds.L4);
  const levelAtBoss = powerLevel(powerUnits, CONFIG.thresholds);

  const bossBombs = profile.bossCaptured ? CONFIG.bossBombReward : 0;
  const earnedBombs = bossBombs;

  let bombs = CONFIG.startBombs;
  bombs = Math.max(0, bombs - profile.bombsSpent);
  for (let death = 0; death < profile.deaths; death += 1) {
    bombs = Math.max(bombs, CONFIG.missBombFloor);
  }
  bombs = Math.min(CONFIG.maxBombs, bombs + bossBombs);

  const wastedBombs = Math.max(
    0,
    CONFIG.startBombs + earnedBombs - profile.bombsSpent - bombs
  );

  const extendsReached = CONFIG.extends.filter(
    (threshold) => profile.score >= threshold
  ).length;

  return {
    powerUnits,
    levelAtBoss,
    overflowUnits,
    overflowScore: overflowUnits * CONFIG.overflowPerUnit,
    bossBombs,
    earnedBombs,
    bombs,
    wastedBombs,
    extendsReached
  };
}

function format(value) {
  return value.toLocaleString("en-US");
}

console.log("## Power autorado (sin drop aleatorio)\n");
console.log(
  "| Perfil | P unidades | Composición | Nivel al boss | Overflow |"
);
console.log("|---|---:|---|---:|---:|");
for (const profile of Object.values(PROFILES)) {
  const result = compute(profile);
  console.log(
    `| ${profile.label} | ${result.powerUnits} | ${profile.authoredRoute} | L${result.levelAtBoss} | ${format(result.overflowScore)} |`
  );
}

console.log("\n## Bombas sin recompensa por graze (solo boss +1)\n");
console.log(
  "| Perfil | Inicio | Gastadas | Misses | Boss +1 | Final | Desperdicio | Extends |"
);
console.log("|---|---:|---:|---:|---:|---:|---:|---:|");
for (const profile of Object.values(PROFILES)) {
  const result = compute(profile);
  console.log(
    `| ${profile.label} | ${CONFIG.startBombs} | ${profile.bombsSpent} | ${profile.deaths} | ${result.bossBombs} | ${result.bombs} | ${result.wastedBombs} | ${result.extendsReached} |`
  );
}

console.log("\n## Transiciones de power al morir\n");
console.log("| Nivel | Unidades antes | Al morir (umbral nuevo) | +2 P grandes | Resultado |");
console.log("|---|---:|---:|---:|---:|");
for (const level of [4, 3, 2]) {
  const before = CONFIG.thresholds[`L${level}`];
  if (level === 2) {
    console.log(
      `| L2 | ${before}+ | L2 (${CONFIG.thresholds.L2}) | 0 (sin pérdida de nivel) | ${CONFIG.thresholds.L2} (L2) |`
    );
    continue;
  }
  const nextLevel = level - 1;
  const newThreshold = CONFIG.thresholds[`L${nextLevel}`];
  const afterDrop = newThreshold + 2 * CONFIG.largePValue;
  console.log(
    `| L${level} | ${before}+ | L${nextLevel} (${newThreshold}) | +10 | ${afterDrop} (L${powerLevel(afterDrop, CONFIG.thresholds)}) |`
  );
}
