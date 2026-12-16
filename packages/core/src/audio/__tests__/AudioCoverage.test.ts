import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_AUDIO_PRESETS, SHARED_AUDIO_MANIFEST } from "../AudioEventMap";

/**
 * Nombres de eventos PlaySFX emitidos por los sistemas de Asteroids.
 * Mantener sincronizado con:
 *   - packages/games/src/asteroids/systems/AsteroidInputSystem.ts   (shoot, thrust_loop, wrap)
 *   - packages/games/src/asteroids/systems/AsteroidCollisionSystem.ts (hit_critical, explosion_large, explosion_small)
 *   - packages/games/src/asteroids/systems/ResourceCollectionSystem.ts (pickup_generic)
 */
const ASTEROIDS_SFX_NAMES = [
  "shoot",
  "thrust_loop",
  "wrap",
  "hit_critical",
  "explosion_large",
  "explosion_small",
  "pickup_generic",
];

const PUBLIC_DIR = join(process.cwd(), "public");

function wavPathFor(id: string): string {
  const entry = SHARED_AUDIO_MANIFEST.find((e) => e.id === id);
  if (!entry) throw new Error(`manifest entry missing for ${id}`);
  return join(PUBLIC_DIR, entry.path.replace(/^\//, ""));
}

describe("Audio coverage for Asteroids PlaySFX events", () => {
  it("every emitted Asteroids SFX name has a preset, manifest entry and a valid WAV on disk", () => {
    for (const name of ASTEROIDS_SFX_NAMES) {
      // Preset (game-feel options) present.
      expect(Object.keys(DEFAULT_AUDIO_PRESETS).includes(name)).toBe(true);

      // Manifest entry present.
      const entry = SHARED_AUDIO_MANIFEST.find((e) => e.id === name);
      expect(entry !== undefined).toBe(true);

      // WAV file on disk and a valid RIFF/WAVE container.
      const diskPath = wavPathFor(name);
      expect(existsSync(diskPath)).toBe(true);
      const head = readFileSync(diskPath, { encoding: "latin1" }).slice(0, 4);
      expect(head).toBe("RIFF");
    }
  });
});
