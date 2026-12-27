#!/usr/bin/env node
/**
 * Color-literals ratchet. Prohibits hex/rgb outside src/theme and allowlist.
 * Baseline pattern like jscpd. pnpm run colors:update-baseline / check:color-literals.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BASELINE_FILE = path.join(ROOT, "scripts", "color-literals-baseline.json");
const isUpdate = process.argv.includes("--update");
// Paths with intentional literals that are currently outside the shared theme-token layer.
export const COLOR_LITERAL_ALLOWLIST = [
  { path: "src/games/outrun/config/visualDefaults.ts", reason: "OutRun visual defaults" },
  { path: "src/games/racing/rendering/RacingPalette.ts", reason: "Racing palette" },
  { path: "src/games/frogger/rendering/FroggerVisualTokens.ts", reason: "Frogger tokens" },
  { path: "src/games/centipede/types/CentipedeConfigSchema.ts", reason: "Centipede schema" },
  { path: "src/games/centipede/rendering/CentipedeCanvasVisuals.ts", reason: "Centipede canvas" },
  { path: "src/games/centipede/rendering/CentipedeSkiaVisuals.ts", reason: "Centipede skia" },
  { path: "src/games/centipede/rendering/CentipedeVisualTokens.ts", reason: "Centipede tokens" },
  { path: "src/games/tower-defense/rendering/TowerDefenseCanvasVisuals.ts", reason: "TD canvas" },
  { path: "src/games/tower-defense/rendering/TowerDefenseSkiaVisuals.ts", reason: "TD skia" },
  { path: "src/games/tower-defense/presentation/TowerDefenseVisualTokens.ts", reason: "TD tokens" },
  { path: "src/games/echorunner/rendering/EchoRunnerPalette.ts", reason: "Echo Runner palette" },
  { path: "src/games/vertical-shmup/rendering/ShmupColorTokens.ts", reason: "Shmup tokens" },
  { path: "src/games/vertical-shmup/rendering/ShmupVisualHelpers.ts", reason: "Shmup helpers" },
  { path: "src/games/flappybird/mods/officePaper/OfficePaperCanvasVisuals.ts", reason: "Flappy office canvas" },
  { path: "src/games/flappybird/mods/officePaper/OfficePaperSkiaVisuals.ts", reason: "Flappy office skia" },
  { path: "src/games/hitandrun/fantasy/FantasyPalette.ts", reason: "Hit&Run fantasy" },
  { path: "src/games/hitandrun/rendering/HitAndRunPalette.ts", reason: "Hit&Run palette" },
  { path: "src/games/hitandrun/rendering/HitRunCanvasVisuals.ts", reason: "Hit&Run canvas" },
  { path: "src/games/hitandrun/rendering/HitRunPlaceholderVisuals.ts", reason: "Hit&Run placeholders" },
  { path: "src/games/hitandrun/rendering/theme/sumi-e/SumiETheme.ts", reason: "SumiETheme live" },
  { path: "src/games/asteroids/mods/iceberg/IcebergPalette.ts", reason: "Iceberg palette" },
  { path: "src/games/asteroids/campaign20/presentation/AsteroidsVisualTokens.ts", reason: "Asteroids campaign20 visual tokens" },
  { path: "src/games/shared/sprites/LanceroSpriteVisuals.ts", reason: "Lancero sprite canvas and skia fallback visual tokens" },
  { path: "src/games/shared/procedural/colors/ProceduralPalettes.ts", reason: "Procedural palettes" },
  { path: "src/games/shared/rendering/sumi-e/SumiEPalette.ts", reason: "Shared SumiE palette" },
  { path: "src/games/space-invaders/config/EnemyBlueprints.ts", reason: "SI enemy blueprints" },
  { path: "src/games/space-invaders/systems/ComboHUDRenderSystem.ts", reason: "SI combo HUD" },
  { path: "src/games/space-invaders/systems/SpaceInvadersCollisionSystem.ts", reason: "SI collisions" },
  { path: "src/games/space-invaders/systems/BossSystem.ts", reason: "SI boss" },
  { path: "src/games/arkanoid/systems/ArkanoidCollisionSystem.ts", reason: "Arkanoid collisions" },
  { path: "src/theme/conceptPacks/aquiHayDragonesConceptPack.ts", reason: "Aqui hay dragones pack" },
  { path: "src/theme/conceptPacks/inkWorldEchoRunnerConceptPack.ts", reason: "inkWorld Echo pack" },
  { path: "src/theme/conceptPacks/paperDuskConceptPack.ts", reason: "paperDusk pack" },
  { path: "src/theme/conceptPacks/siegeShieldWallConceptPack.ts", reason: "siege pack" },
  { path: "src/theme/conceptPacks/ww2DogfightConceptPack.ts", reason: "WW2 pack" },
  { path: "src/theme/conceptPacks/zombieSurvivalConceptPack.ts", reason: "zombie pack" },
  { path: "src/components/debug/DebugOverlay.tsx", reason: "Debug overlay" },
  { path: "src/components/GameErrorBoundary.tsx", reason: "Error boundary" },
  { path: "src/app/sound-lab/index.tsx", reason: "Sound lab" },
  { path: "src/ui/narrative/NarrativeDashboard.tsx", reason: "Narrative dashboard" },
  { path: "src/services/PaletteService.ts", reason: "Palette service" },
  { path: "src/story-ui/config/evidenceConfig.ts", reason: "Evidence config" },
  { path: "src/app/echorunner/index.tsx", reason: "Echo shell" },
  { path: "src/app/frogger/index.tsx", reason: "Frogger shell" },
  { path: "src/app/vertical-shmup/index.tsx", reason: "Shmup shell" },
  { path: "src/app/flappybird/index.tsx", reason: "Flappy shell" },
  { path: "src/app/racing/index.tsx", reason: "Racing shell" },
  { path: "src/app/outrun/index.tsx", reason: "OutRun shell" },
  { path: "src/app/tower-defense/index.tsx", reason: "TD shell" },
  { path: "src/app/galaxian/index.tsx", reason: "Galaxian shell" },
  { path: "src/app/platformer/index.tsx", reason: "Platformer shell" },
  { path: "src/app/hitandrun/index.tsx", reason: "Hit&Run shell" },
  { path: "src/games/hitandrun/systems/HitRunScoreSystem.ts", reason: "Hit&Run score popup colors" },
  { path: "src/games/hitandrun/waves/HitRunEnemyArchetypes.ts", reason: "Hit&Run enemy archetype colors" },
  { path: "src/games/hitandrun/waves/HitRunEnemyPool.ts", reason: "Hit&Run enemy pool fallback color" },
  { path: "src/games/outrun/rendering/OutrunRoadArtwork.ts", reason: "Outrun road artwork water stripe color" },
  { path: "src/games/shared/rendering/sumi-e/SumiEAtmosphere.ts", reason: "Sumi-E atmosphere particle colors" },
  { path: "src/games/galaxian/EntityPool.ts", reason: "Galaxian bullet pool colors" },
  { path: "src/games/galaxian/rendering/GalaxianCanvasVisuals.ts", reason: "Galaxian canvas visuals" },
  { path: "src/games/galaxian/rendering/GalaxianSkiaVisuals.ts", reason: "Galaxian skia visuals" },
  { path: "src/games/outrun/rendering/OutrunVehicleArtwork.ts", reason: "Outrun vehicle artwork palettes" },
  { path: "src/games/platformer/PlatformerGame.ts", reason: "Platformer ceiling tile color" },
  { path: "src/games/hitandrun/rendering/theme/TemplateTheme.ts", reason: "Hit&Run template theme" },
  { path: "src/games/hitandrun/rendering/theme/fantasy/FantasyTheme.ts", reason: "Hit&Run fantasy theme" },
  { path: "src/games/vertical-shmup/rendering/ShmupCanvasVisuals.ts", reason: "Vertical shmup canvas visuals" },
  { path: "src/games/vertical-shmup/rendering/ShmupSkiaVisuals.ts", reason: "Vertical shmup skia visuals" },
  { path: "src/games/asteroids/systems/AsteroidInputSystem.ts", reason: "Asteroid thruster particle colors" },
  { path: "src/games/flappybird/FlappyBirdGame.ts", reason: "Flappy bird sky and pipe colors" },
  { path: "src/games/hitandrun/systems/HitRunFeedbackSystem.ts", reason: "Hit&Run feedback vfx colors" },
  { path: "src/games/platformer/systems/PlatformerDamageSystem.ts", reason: "Platformer damage vfx color" },
  { path: "src/games/pong/systems/PongCollisionSystem.ts", reason: "Pong paddle collision particle colors" },
  { path: "src/games/shared/pixelfx/PixelFXPaletteAdapter.ts", reason: "PixelFX palette ramp definitions" },
  { path: "src/games/shared/rendering/VFXVisualLabModel.ts", reason: "VFX visual lab preview palette" },
  { path: "src/app/vfx-lab/index.tsx", reason: "VFX Visual Lab screen shell" },
  { path: "src/games/galaxian/EntityFactory.ts", reason: "Galaxian player ship color token" },
  { path: "src/games/outrun/OutrunGame.ts", reason: "Outrun player car default color" },
  { path: "src/games/outrun/rendering/OutrunRoadsideArtwork.ts", reason: "Outrun roadside trunk color" },
  { path: "src/games/hitandrun/rendering/theme/HitRunThemeUtils.ts", reason: "Hit&Run hitflash white color" },
  { path: "src/games/racing/EntityFactory.ts", reason: "Racing entity factory effect colors" },
  { path: "src/games/shared/sprites/LanceroSpriteVisuals.ts", reason: "Lancero fallback colors" },
  { path: "src/games/streets/rendering/StreetPalette.ts", reason: "Streets 10-stage palettes and neon signs" },
  { path: "src/games/streets/rendering/StreetDrawers.ts", reason: "Streets canvas 2D procedural art" },
  { path: "src/games/shogun/rendering/ShogunPalette.ts", reason: "Shogun 4-biome color palettes" },
  { path: "src/games/shogun/rendering/ShogunDrawers.ts", reason: "Shogun canvas 2D procedural art" },
  { path: "src/games/shogun/rendering/shogunArtCache.ts", reason: "Shogun offscreen backdrop/washi cache" },
];
const ALLOWED_PREFIXES = ["src/theme/"];
const HEX_RE = /#([0-9a-fA-F]{3,8})\b/g;
const RGB_RE = /rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/gi;
function isAllowed(relPath) {
  const norm = relPath.replace(/\\/g, "/");
  if (ALLOWED_PREFIXES.some((p) => norm.startsWith(p))) return true;
  if (norm.includes("/theme/") && norm.startsWith("packages/")) return true;
  return COLOR_LITERAL_ALLOWLIST.some((e) => e.path === norm);
}
function findFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (["node_modules","dist",".git","test","__tests__","tests","coverage"].includes(e.name)) continue;
      findFiles(full, results);
    } else if (/\.(ts|tsx|js|jsx)$/.test(e.name) && !e.name.includes(".test.") && !e.name.includes(".spec.")) results.push(full);
  }
  return results;
}
/** Returns the line-independent ratchet key for a scanned color literal. */
export function keyOf(h) {
  return `${h.file}:${h.raw.toLowerCase()}`;
}

/** Scans source text lines for non-comment hex and rgb/rgba literals. */
export function scanContent(relPath, content) {
  const hits = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue;
    HEX_RE.lastIndex = 0;
    let m;
    while ((m = HEX_RE.exec(line))) hits.push({ file: relPath, line: i + 1, raw: m[0] });
    RGB_RE.lastIndex = 0;
    while ((m = RGB_RE.exec(line))) hits.push({ file: relPath, line: i + 1, raw: m[0] });
  }
  return hits;
}

function scan() {
  const roots = [path.join(ROOT, "src"), path.join(ROOT, "components")];
  const packagesDir = path.join(ROOT, "packages");
  if (fs.existsSync(packagesDir)) {
    for (const pkg of fs.readdirSync(packagesDir)) {
      const src = path.join(packagesDir, pkg, "src");
      if (fs.existsSync(src)) roots.push(src);
    }
  }
  const hits = [];
  for (const file of roots.flatMap((d) => findFiles(d))) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    if (isAllowed(rel)) continue;
    let content;
    try {
      content = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    hits.push(...scanContent(rel, content));
  }
  return hits;
}

/** Builds a sorted, line-independent baseline snapshot from scanned hits. */
export function buildBaseline(hits, generatedAt = new Date().toISOString()) {
  const currentKeys = new Set(hits.map(keyOf));
  const byFile = {};
  for (const h of hits) {
    byFile[h.file] = (byFile[h.file] || 0) + 1;
  }
  const sortedByFile = {};
  for (const file of Object.keys(byFile).sort()) {
    sortedByFile[file] = byFile[file];
  }
  return {
    generatedAt,
    count: hits.length,
    keys: [...currentKeys].sort(),
    byFile: sortedByFile,
  };
}

/** Evaluates scanned hits against a committed baseline without line-number coupling. */
export function evaluateRatchet(hits, baseline) {
  const baselineKeys = new Set(baseline.keys || []);
  const baselineByFile = baseline.byFile || {};
  const currentByFile = {};
  for (const hit of hits) {
    currentByFile[hit.file] = (currentByFile[hit.file] || 0) + 1;
  }

  const newHits = hits.filter((hit) => !baselineKeys.has(keyOf(hit)));
  // Per-file occurrence ceilings catch added duplicates of an already-baselined color literal.
  const fileRegressions = Object.entries(currentByFile)
    .filter(([file, count]) => count > (baselineByFile[file] || 0))
    .sort(([left], [right]) => left.localeCompare(right));

  return {
    totalHits: hits.length,
    baselineCount: baseline.count,
    newHits,
    fileRegressions,
    ok: newHits.length === 0 && fileRegressions.length === 0,
  };
}

function main() {
  const hits = scan();
  if (isUpdate) {
    const baseline = buildBaseline(hits);
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(baseline, null, 2) + "\n");
    console.log(`Updated baseline: ${hits.length}`);
    process.exit(0);
  }
  if (!fs.existsSync(BASELINE_FILE)) {
    console.error("No baseline. Run colors:update-baseline");
    process.exit(1);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8"));
  const result = evaluateRatchet(hits, baseline);

  console.log(`Color literals: ${result.totalHits} (baseline ${result.baselineCount})`);
  console.log(`Files above baseline occurrence count: ${result.fileRegressions.length}`);

  if (result.newHits.length) {
    console.error("New color-literal locations:");
    for (const hit of result.newHits.slice(0, 40)) {
      console.error(`  ${hit.file}:${hit.line} ${hit.raw}`);
    }
  }

  if (result.fileRegressions.length) {
    console.error("Color-literal occurrence count increased in existing files:");
    for (const [file, count] of result.fileRegressions) {
      const baselineCount = baseline.byFile?.[file] || 0;
      console.error(`  ${file}: ${count} (baseline ${baselineCount}, +${count - baselineCount})`);
    }
  }

  if (!result.ok) process.exit(1);
  console.log("OK");
  process.exit(0);
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
