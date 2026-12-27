import { BaseConfigSchema } from "@arcadekernel/core";
import { z } from "zod";
import { applyFixedViewportDefaults, ScreenDimensionsSchema, StandardControlKeysSchema } from "@arcadekernel/gameplay-kit";

export const DEFAULT_PALETTE = {
  soil: "#0A0F1C",
  playerZone: "#0F182B",
  hairline: "#1F2D47",
  mushroomA: "#2DD4BF",
  mushroomB: "#8B7CF6",
  stem: "#1E2A3C",
  lobeOff: "#15283A",
  centipedeHead: "#FF4D5E",
  centipedeBody: "#FF8A5B",
  centipedeShine: "rgba(255, 201, 168, 0.6)",
  centipedeLegs: "#FFB38A",
  amber: "#FFC24B",
  toxin: "#FF5FA2",
  player: "#E6FBFF",
  playerAccent: "#7CF3FF",
  hudText: "#E8F1F2",
  hudMuted: "#6F819E",
};

export const DEFAULT_PALETTE_COLORBLIND = {
  soil: "#05070E",
  playerZone: "#0B1120",
  hairline: "#2A3B5C",
  mushroomA: "#418078",
  mushroomB: "#5B4A9E",
  stem: "#1A2433",
  lobeOff: "#0D1A26",
  centipedeHead: "#FFF0F0",
  centipedeBody: "#FFE8D6",
  centipedeShine: "rgba(255, 255, 255, 0.8)",
  centipedeLegs: "#FFD0B0",
  amber: "#FFF5C0",
  toxin: "#FFB0D0",
  player: "#FFFFFF",
  playerAccent: "#A0F5FF",
  hudText: "#FFFFFF",
  hudMuted: "#92A5C0",
};

export const CentipedePaletteSchema = z.object({
  soil: z.string().default("#0A0F1C"),
  playerZone: z.string().default("#0F182B"),
  hairline: z.string().default("#1F2D47"),
  mushroomA: z.string().default("#2DD4BF"),
  mushroomB: z.string().default("#8B7CF6"),
  stem: z.string().default("#1E2A3C"),
  lobeOff: z.string().default("#15283A"),
  centipedeHead: z.string().default("#FF4D5E"),
  centipedeBody: z.string().default("#FF8A5B"),
  centipedeShine: z.string().default("rgba(255, 201, 168, 0.6)"),
  centipedeLegs: z.string().default("#FFB38A"),
  amber: z.string().default("#FFC24B"),
  toxin: z.string().default("#FF5FA2"),
  player: z.string().default("#E6FBFF"),
  playerAccent: z.string().default("#7CF3FF"),
  hudText: z.string().default("#E8F1F2"),
  hudMuted: z.string().default("#6F819E"),
});

export type CentipedePalette = z.infer<typeof CentipedePaletteSchema>;

export const CentipedeVisualConfigSchema = z.object({
  quality: z.enum(["high", "low"]).default("high"),
  colorblindMode: z.boolean().default(false),
  springStiffness: z.number().default(180),
  springDamping: z.number().default(16),
  segmentRadiusHead: z.number().default(0.55),
  segmentRadiusTail: z.number().default(0.30),
  times: z.object({
    popMs: z.number().default(120),
    flashMs: z.number().default(120),
    disintegrateMs: z.number().default(280),
    sproutMs: z.number().default(300),
    poisonPulsePeriodMs: z.number().default(1200),
  }).default({
    popMs: 120,
    flashMs: 120,
    disintegrateMs: 280,
    sproutMs: 300,
    poisonPulsePeriodMs: 1200,
  }),
  palette: CentipedePaletteSchema.default(DEFAULT_PALETTE),
  paletteColorblind: CentipedePaletteSchema.default(DEFAULT_PALETTE_COLORBLIND),
});

export const CentipedeConfigSchema = BaseConfigSchema.extend({
  ...ScreenDimensionsSchema.shape,
  ...StandardControlKeysSchema.shape,

  GRID_COLS: z.number().int().default(30),
  GRID_ROWS: z.number().int().default(32),
  CELL_SIZE: z.number().default(10),
  PLAYER_ZONE_ROWS: z.number().int().default(5),

  PLAYER_SPEED: z.number().default(180),
  /** DIP SW1 D2-D3: 2-5 lives, default 3. */
  PLAYER_INITIAL_LIVES: z.number().int().min(1).max(6).default(3),

  DART_SPEED: z.number().default(500),
  DART_COOLDOWN_MS: z.number().default(120),
  MAX_ACTIVE_DARTS: z.number().int().min(1).default(1),

  MUSHROOM_HP: z.number().int().min(1).default(4),
  /** Points awarded per restored (damaged/poisoned) mushroom on respawn (arcade RESTOR). */
  MUSHROOM_RESTORE_BONUS: z.number().int().min(0).default(5),

  // --- Arcade wave model (rev4 ROM) ---
  /** Total centipede segments per wave (NCENT). */
  CENTIPEDE_TOTAL_SEGMENTS: z.number().int().min(1).max(12).default(12),
  /** Chain speed in cells/s: 1 px/frame on 8px tiles @60Hz = 7.5 cells/s. */
  CENTIPEDE_SPEED_SLOW: z.number().default(7.5),
  /** 2 px/frame = 15 cells/s. */
  CENTIPEDE_SPEED_FAST: z.number().default(15),
  /** Frames between "wave cleared" and the next wave spawning (arcade DELAY=0x40). */
  WAVE_TRANSITION_FRAMES: z.number().default(64),
  /** Frames the player explosion/freeze lasts before respawn (arcade DELAY=0x30). */
  DEATH_DELAY_FRAMES: z.number().default(48),
  /** NEWHD: initial loose-head delay in frames (192), min (96), per-head decrement (8), per-10k-points decrement (2). */
  LOOSE_HEAD_INITIAL_DELAY_FRAMES: z.number().default(192),
  LOOSE_HEAD_MIN_DELAY_FRAMES: z.number().default(96),
  LOOSE_HEAD_DELAY_DECREMENT_FRAMES: z.number().default(8),
  LOOSE_HEAD_SCORE_STEP: z.number().default(10000),
  LOOSE_HEAD_SCORE_DECREMENT_FRAMES: z.number().default(2),

  // --- Scoring / bonus life (DIP SW1 D4-D5: 10000/12000/15000/20000, default 12000; max 6 lives) ---
  BONUS_LIFE_THRESHOLD: z.number().int().min(0).default(12000),
  MAX_LIVES: z.number().int().min(1).default(6),

  // --- Initial mushroom field (arcade INITSC: 2 per row, rows 2..27 from bottom = rows 4..29 top-down) ---
  INITIAL_MUSHROOM_FIRST_ROW: z.number().int().min(0).default(4),
  INITIAL_MUSHROOM_LAST_ROW: z.number().int().default(29),
  INITIAL_MUSHROOMS_PER_ROW: z.number().int().min(0).default(2),

  // --- Spider (arcade BUGMV/BUGOFF) ---
  /** First spider appears this many frames after a wave starts (96 ≈ 1.6s). */
  SPIDER_FIRST_SPAWN_FRAMES: z.number().default(96),
  /** Cooldown after a spider is killed (128 ≈ 2.1s). */
  SPIDER_RESPAWN_FRAMES: z.number().default(128),
  /** Frames between direction changes (48); probability configurable. */
  SPIDER_DIRECTION_CHANGE_FRAMES: z.number().default(48),
  SPIDER_DIRECTION_CHANGE_CHANCE: z.number().min(0).max(1).default(0.5),
  /** Spider speed: 1 px/frame until this score (5000 easy / 1000 hard), then 2 px/frame. */
  SPIDER_SPEED_THRESHOLD_SCORE: z.number().default(5000),
  SPIDER_HARD_MODE: z.boolean().default(false),
  /** Score by vertical distance in cells: >= MID cells -> FAR, >= CLOSE cells -> MID, else CLOSE. */
  SPIDER_SCORE_CLOSE_CELLS: z.number().int().min(0).default(2),
  SPIDER_SCORE_MID_CELLS: z.number().int().min(0).default(5),
  SPIDER_SCORE_FAR: z.number().default(300),
  SPIDER_SCORE_MID: z.number().default(600),
  SPIDER_SCORE_CLOSE: z.number().default(900),

  // --- Flea (arcade ANTMV/ANTPC) ---
  FLEA_HP: z.number().int().min(1).default(2),
  /** Mushrooms counted in the lower N rows (from bottom) for the spawn threshold (arcade rows 1..11). */
  FLEA_COUNT_ROWS_FROM_BOTTOM: z.number().int().min(1).default(12),
  /** Mushroom-drop check runs every N frames with this chance (arcade: every 4 frames, 25%). */
  FLEA_DROP_CHECK_FRAMES: z.number().int().min(1).default(4),
  FLEA_MUSHROOM_DROP_CHANCE: z.number().min(0).max(1).default(0.25),
  /** At/above this score the flea base speed rises 2 -> 3 px/frame (arcade 60k). */
  FLEA_SPEED_SCORE_THRESHOLD: z.number().default(60000),

  // --- Scorpion (arcade SCORP) ---
  /** Spawn attempt every N frames (arcade FRAME==0, i.e. every 256) with this chance. */
  SCORPION_CHECK_FRAMES: z.number().default(256),
  SCORPION_SPAWN_CHANCE: z.number().min(0).max(1).default(0.25),
  /** At/above this score there is a 75% chance of the fast speed (arcade 20k). */
  SCORPION_SPEED_SCORE_THRESHOLD: z.number().default(20000),
  SCORPION_FAST_CHANCE: z.number().min(0).max(1).default(0.75),

  visual: CentipedeVisualConfigSchema.default({
    quality: "high",
    colorblindMode: false,
    springStiffness: 180,
    springDamping: 16,
    segmentRadiusHead: 0.55,
    segmentRadiusTail: 0.30,
    times: {
      popMs: 120,
      flashMs: 120,
      disintegrateMs: 280,
      sproutMs: 300,
      poisonPulsePeriodMs: 1200,
    },
    palette: DEFAULT_PALETTE,
    paletteColorblind: DEFAULT_PALETTE_COLORBLIND,
  }),
}).transform((config) => applyFixedViewportDefaults(config));

export type CentipedeConfig = z.infer<typeof CentipedeConfigSchema>;

export const DEFAULT_CENTIPEDE_CONFIG: CentipedeConfig = CentipedeConfigSchema.parse({});
