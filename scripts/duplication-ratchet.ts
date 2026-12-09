import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

/**
 * Script de Ratchet Linter para duplicación de código usando `jscpd`.
 *
 * Mide los directorios definidos en `.jscpd.json` (Core, Sound Kit y game modules),
 * excluyendo tests y artefactos según esa configuración.
 * Compara contra `scripts/duplication-baseline.json` y falla si las líneas duplicadas o
 * el porcentaje de duplicación incrementan respecto al baseline.
 */

const BASELINE_FILE = path.join(process.cwd(), "scripts", "duplication-baseline.json");
const REPORT_FILE = path.join(process.cwd(), "report", "jscpd-report.json");
const isUpdateMode = process.argv.includes("--update");

interface JSCPDReport {
  duplicates: Array<{
    format: string;
    lines: number;
    tokens: number;
    firstFile: {
      name: string;
      start: number;
      end: number;
    };
    secondFile: {
      name: string;
      start: number;
      end: number;
    };
    fragment: string;
  }>;
  statistics: {
    total: {
      clones: number;
      duplicatedLines: number;
      duplicatedTokens: number;
      lines: number;
      percentage: number;
      percentageTokens: number;
      sources: number;
      tokens: number;
    };
  };
}

interface BaselineData {
  duplicatedLines: number;
  clones: number;
  percentage: number;
  totalLines: number;
}

// Ensure report output directory exists
const reportDir = path.dirname(REPORT_FILE);
if (!fs.existsSync(reportDir)) {
  fs.mkdirSync(reportDir, { recursive: true });
}

console.log("🔍 Ejecutando jscpd para medir duplicación de código...");

try {
  execSync("pnpm exec jscpd --config .jscpd.json --output ./report", {
    stdio: "pipe",
    encoding: "utf-8"
  });
} catch (error: unknown) {
  // jscpd can return non-zero when clones are found; keep the report for evaluation.
  // Only treat it as an execution failure when no report was generated.
  if (!fs.existsSync(REPORT_FILE)) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("❌ Error ejecutando jscpd:", message);
    process.exit(1);
  }
}

if (!fs.existsSync(REPORT_FILE)) {
  console.error(`❌ Reporte no generado en '${REPORT_FILE}'.`);
  process.exit(1);
}

const rawReport = fs.readFileSync(REPORT_FILE, "utf-8");
const report: JSCPDReport = JSON.parse(rawReport);

const currentStats = report.statistics.total;
const currentData: BaselineData = {
  duplicatedLines: currentStats.duplicatedLines,
  clones: currentStats.clones,
  percentage: Number(currentStats.percentage.toFixed(2)),
  totalLines: currentStats.lines
};

function isGeneratedArtifactPath(filepath: string): boolean {
  const normalized = filepath.replace(/\\/g, "/");
  return /(^|\/)generated\//.test(normalized) || /\.generated\.ts$/i.test(normalized);
}

const leakedGeneratedClones = report.duplicates.filter(
  (clone) =>
    isGeneratedArtifactPath(clone.firstFile.name) ||
    isGeneratedArtifactPath(clone.secondFile.name)
);
if (leakedGeneratedClones.length > 0) {
  console.error(
    `❌ Se detectaron ${leakedGeneratedClones.length} clones en archivos generados (*.generated.ts o /generated/).`
  );
  console.error(
    "   Verifica que '.jscpd.json' excluya '**/generated/**' y '**/*.generated.ts' antes de evaluar duplicación."
  );
  for (const clone of leakedGeneratedClones.slice(0, 10)) {
    console.error(`  - ${clone.firstFile.name} <-> ${clone.secondFile.name} (${clone.lines} líneas)`);
  }
  process.exit(1);
}

function computeFolderBreakdown(duplicates: JSCPDReport["duplicates"]): Record<string, { lines: number; clones: number }> {
  const breakdown: Record<string, { lines: number; clones: number }> = {};

  const categorizeFile = (filepath: string): string => {
    const normalized = filepath.replace(/\\/g, "/");
    if (/(^|\/)rendering\//.test(normalized)) return "rendering/";
    if (/(^|\/)physics\//.test(normalized)) return "physics/";
    if (/(^|\/)(entities|blueprints)\//.test(normalized)) return "entities/";
    if (/(^|\/)systems\//.test(normalized)) return "systems/";
    if (/(^|\/)shared\//.test(normalized)) return "shared/";
    return "other/";
  };

  for (const dup of duplicates) {
    const folder1 = categorizeFile(dup.firstFile.name);
    const folder2 = categorizeFile(dup.secondFile.name);
    const key = folder1 === folder2 ? folder1 : `${folder1} <-> ${folder2}`;

    if (!breakdown[key]) {
      breakdown[key] = { lines: 0, clones: 0 };
    }
    breakdown[key].lines += dup.lines;
    breakdown[key].clones += 1;
  }

  return breakdown;
}

const folderBreakdown = computeFolderBreakdown(report.duplicates);

if (isUpdateMode) {
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(currentData, null, 2) + "\n", "utf-8");
  console.log(`✅ Baseline de duplicación actualizado exitosamente en '${path.relative(process.cwd(), BASELINE_FILE)}'.`);
  console.log(`   Líneas duplicadas: ${currentData.duplicatedLines} (${currentData.percentage}%)`);
  console.log(`   Clones catalogados: ${currentData.clones}`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE_FILE)) {
  console.error(`❌ Baseline file not found: '${BASELINE_FILE}'.`);
  console.error(`   Ejecuta 'pnpm run duplication:update-baseline' para generar el baseline inicial.`);
  process.exit(1);
}

const baseline: BaselineData = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf-8"));

const MAX_ALLOWED_PERCENTAGE = 1.6;
const diffLines = currentData.duplicatedLines - baseline.duplicatedLines;
const exceedsThreshold = currentData.percentage > MAX_ALLOWED_PERCENTAGE;
const isRegression = diffLines > 0 || currentData.percentage > baseline.percentage + 0.05 || exceedsThreshold;

// Output Markdown Report for GitHub Step Summary
function writeGithubSummary() {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;

  let md = `## 🤖 Reporte de Duplicación de Código (Ratchet)\n\n`;
  md += `| Métrica | Actual | Baseline | Estado |\n`;
  md += `| --- | --- | --- | --- |\n`;
  md += `| **Líneas Duplicadas** | ${currentData.duplicatedLines} | ${baseline.duplicatedLines} | ${diffLines <= 0 ? "✅" : "❌ (+" + diffLines + ")"} |\n`;
  md += `| **% Duplicación** | ${currentData.percentage}% | ${baseline.percentage}% | ${currentData.percentage <= baseline.percentage ? "✅" : "❌"} |\n`;
  md += `| **Clones Detectados** | ${currentData.clones} | ${baseline.clones} | ${currentData.clones <= baseline.clones ? "✅" : "⚠️"} |\n`;
  md += `| **Líneas Totales Escaneadas** | ${currentData.totalLines} | ${baseline.totalLines} | - |\n\n`;

  md += `### 📂 Desglose de Duplicación por Carpeta\n\n`;
  md += `| Carpeta / Categoría | Líneas Duplicadas | Clones |\n`;
  md += `| --- | --- | --- |\n`;
  for (const [folder, stats] of Object.entries(folderBreakdown).sort((a, b) => b[1].lines - a[1].lines)) {
    md += `| \`${folder}\` | ${stats.lines} | ${stats.clones} |\n`;
  }
  md += `\n`;

  // Sort clones by line count descending and pick top 10
  const topClones = [...report.duplicates]
    .sort((a, b) => b.lines - a.lines)
    .slice(0, 10);

  if (topClones.length > 0) {
    md += `### 🔝 Top 10 Clones Más Grandes\n\n`;
    md += `| Archivo 1 (Líneas) | Archivo 2 (Líneas) | Líneas Duplicadas | Tokens |\n`;
    md += `| --- | --- | --- | --- |\n`;
    for (const clone of topClones) {
      const f1 = `${clone.firstFile.name}:${clone.firstFile.start}-${clone.firstFile.end}`;
      const f2 = `${clone.secondFile.name}:${clone.secondFile.start}-${clone.secondFile.end}`;
      md += `| \`${f1}\` | \`${f2}\` | ${clone.lines} | ${clone.tokens} |\n`;
    }
  }

  fs.appendFileSync(summaryPath, md + "\n", "utf-8");
}

writeGithubSummary();

console.log(`🤖 Duplication Ratchet Results`);
console.log(`===========================================================`);
console.log(`Líneas duplicadas actuales: ${currentData.duplicatedLines} (${currentData.percentage}%)`);
console.log(`Líneas duplicadas baseline: ${baseline.duplicatedLines} (${baseline.percentage}%)`);
console.log(`Total clones: ${currentData.clones}`);
console.log(`\n📂 Desglose por carpeta:`);
for (const [folder, stats] of Object.entries(folderBreakdown).sort((a, b) => b[1].lines - a[1].lines)) {
  console.log(`   - ${folder.padEnd(20)}: ${stats.lines} líneas (${stats.clones} clones)`);
}

if (isRegression) {
  console.error(`\n❌ REGRESION DE DUPLICACION DETECTADA:`);
  if (exceedsThreshold) {
    console.error(`  - Porcentaje de duplicación (${currentData.percentage}%) supera el umbral máximo de ${MAX_ALLOWED_PERCENTAGE}%.`);
  }
  if (diffLines > 0) {
    console.error(`  - Líneas duplicadas incrementaron en +${diffLines} (de ${baseline.duplicatedLines} a ${currentData.duplicatedLines}).`);
  }
  console.error(`  - Porcentaje de duplicación: ${currentData.percentage}% vs baseline=${baseline.percentage}%.`);
  console.error(`\nFavor de evitar duplicar bloques de código o refactorizar el nuevo duplicado.`);
  const auditPaths = [
    "src/games/vertical-shmup/",
    "packages/core/src/physics/systems/BoundarySystem.ts",
    "packages/core/src/ecs/CoreComponents.ts",
    "packages/core/src/systems/TTLSystem.ts",
    "packages/gameplay-kit/src/pooling/ProjectilePoolConfig.ts"
  ];
  const auditClones = report.duplicates
    .filter((clone) => auditPaths.some((file) => clone.firstFile.name.includes(file) || clone.secondFile.name.includes(file)))
    .sort((left, right) => right.lines - left.lines)
    .slice(0, 25);
  if (auditClones.length > 0) {
    console.error("\nClones touching Vertical Shmup / shared-boundary audit paths:");
    for (const clone of auditClones) {
      const first = `${clone.firstFile.name}:${clone.firstFile.start}-${clone.firstFile.end}`;
      const second = `${clone.secondFile.name}:${clone.secondFile.start}-${clone.secondFile.end}`;
      const fragment = clone.fragment.replace(/\s+/g, " ").slice(0, 180);
      console.error(`  - ${clone.lines} lines: ${first} <-> ${second} | ${fragment}`);
    }
  }
  if (auditClones.length === 0) {
    const topClones = [...report.duplicates].sort((left, right) => right.lines - left.lines).slice(0, 15);
    console.error("\nTop detected clones (none matched the audit path filters):");
    for (const clone of topClones) {
      const first = `${clone.firstFile.name}:${clone.firstFile.start}-${clone.firstFile.end}`;
      const second = `${clone.secondFile.name}:${clone.secondFile.start}-${clone.secondFile.end}`;
      const fragment = clone.fragment.replace(/\s+/g, " ").slice(0, 140);
      console.error(`  - ${clone.lines} lines: ${first} <-> ${second} | ${fragment}`);
    }
  }
  process.exit(1);
}

console.log(`\n✅ Ratchet verification passed! La duplicación no superó el baseline.`);
if (diffLines < 0) {
  console.log(`🎉 ¡Progreso detectado! Se redujeron ${Math.abs(diffLines)} líneas duplicadas respecto al baseline.`);
  console.log(`   Ejecuta 'pnpm run duplication:update-baseline' para actualizar el baseline y consolidar el avance.`);
}

process.exit(0);
