import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_AUDIO_PRESETS, SHARED_AUDIO_MANIFEST } from "../AudioEventMap";

/**
 * Nombres de eventos PlaySFX emitidos por los sistemas de cada juego.
 * Mantener sincronizado con los sistemas correspondientes.
 */
const GAME_SFX_NAMES: Record<string, string[]> = {
  Asteroids: [
    "shoot",
    "thrust_loop",
    "wrap",
    "hit_critical",
    "explosion_large",
    "explosion_small",
    "pickup_generic",
  ],
  Arkanoid: [
    "explosion",
    "game_over",
    "hit",
    "launch",
    "level_up",
  ],
  "Echo Runner": [
    "pulse",
    "explosion",
  ],
  Frogger: [
    "jump",
    "drown",
    "goal",
  ],
  "Hit & Run": [
    "explosion_large",
    "explosion_small",
    "game_over",
    "hit",
    "item_pickup",
    "shoot",
    "shoot_enemy",
    "wave_clear",
    "wave_start",
  ],
  "Space Invaders": [
    "combo_up",
    "emp_blast",
    "explosion_large",
    "explosion_small",
    "game_over",
    "hit",
    "menu_confirm",
    "shield_break",
    "shield_hit",
    "shoot",
    "shoot_enemy",
    "wave_start",
  ],
  Racing: [
    "car_crash",
    "car_explosion",
    "car_hit_car",
    "car_hit_wall",
    "car_scrape",
    "car_scrape_wall",
    "checkpoint",
    "countdown_beep",
    "engine_idle",
    "engine_rev",
    "engine_start",
    "engine_stop",
    "gear_shift",
    "nitro_boost",
    "off_track_grass",
    "position_down",
    "position_up",
    "race_countdown",
    "race_finished",
    "race_go",
    "skid_loop",
    "surface_change",
    "turbo_activate",
    "ai_crash",
    "ai_overtake",
    "best_lap",
    "final_lap",
    "lap_complete",
  ],
  "Vertical Shmup": [
    "shmup_bomb",
    "shmup_deathbomb",
    "shmup_extend",
    "shmup_graze",
    "shmup_shot",
    "shmup_stage_clear",
    "shmup_warning",
  ],
};

/**
 * Resolves the monorepo root from this test file instead of `process.cwd()`:
 * the suite runs both from the repository root and from `packages/core`
 * (turbo/pnpm --filter), and only the former would otherwise resolve `public/`.
 */
function findWorkspaceRoot(startDir: string): string {
  let dir = startDir;
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = join(dir, "..");
    if (parent === dir) {
      throw new Error(`Workspace root not found from ${startDir}`);
    }
    dir = parent;
  }
}

const PUBLIC_DIR = join(findWorkspaceRoot(__dirname), "public");

function wavPathFor(id: string): string {
  const entry = SHARED_AUDIO_MANIFEST.find((e) => e.id === id);
  if (!entry) throw new Error(`manifest entry missing for ${id}`);
  return join(PUBLIC_DIR, entry.path.replace(/^\//, ""));
}

describe.each(Object.entries(GAME_SFX_NAMES))(
  "Audio coverage for %s PlaySFX events",
  (_game, sfxNames) => {
    it("every emitted SFX name has a preset, manifest entry and a valid WAV on disk", () => {
      for (const name of sfxNames) {
        expect(Object.keys(DEFAULT_AUDIO_PRESETS).includes(name)).toBe(true);

        const entry = SHARED_AUDIO_MANIFEST.find((e) => e.id === name);
        expect(entry !== undefined).toBe(true);

        const diskPath = wavPathFor(name);
        expect(existsSync(diskPath)).toBe(true);
        const head = readFileSync(diskPath, { encoding: "latin1" }).slice(0, 4);
        expect(head).toBe("RIFF");
      }
    });
  }
);
