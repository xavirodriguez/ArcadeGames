import { z } from "zod";
import {
  ENEMY_BULLET_CAP as DEFAULT_ENEMY_BULLET_CAP,
  ENEMY_BULLET_POOL_IDLE as DEFAULT_ENEMY_BULLET_POOL_IDLE,
  PLAYER_BULLET_CAP as DEFAULT_PLAYER_BULLET_CAP,
  PLAYER_BULLET_POOL_IDLE as DEFAULT_PLAYER_BULLET_POOL_IDLE
} from "../bullets/ShmupBulletBudget";

export const ShmupConfigSchema = z.object({
  WORLD_WIDTH: z.number().positive().default(480),
  WORLD_HEIGHT: z.number().positive().default(854),
  PLAYER_SPEED: z.number().positive().default(300),
  PLAYER_SIZE: z.number().positive().default(22),
  PLAYER_COLLIDER_RADIUS: z.number().positive().default(2.5),
  PLAYER_SHOOT_COOLDOWN: z.number().nonnegative().default(120),
  PLAYER_BULLET_SPEED: z.number().positive().default(650),
  PLAYER_BULLET_SIZE: z.number().positive().default(4),
  PLAYER_BULLET_TTL: z.number().positive().default(2),
  ENEMY_SPEED: z.number().positive().default(90),
  ENEMY_SIZE: z.number().positive().default(24),
  ENEMY_COLLIDER_RADIUS: z.number().positive().default(12),
  ENEMY_HP: z.number().positive().default(1),
  ENEMY_SCORE: z.number().nonnegative().default(100),
  ENEMY_BULLET_SPEED: z.number().positive().default(220),
  ENEMY_BULLET_SIZE: z.number().positive().default(4),
  ENEMY_BULLET_TTL: z.number().positive().default(5),
  /** ADR-011 §1 (ST-094A): hard cap on simultaneously active enemy bullets. */
  ENEMY_BULLET_CAP: z.number().int().positive().default(DEFAULT_ENEMY_BULLET_CAP),
  /** ADR-011 §1 (ST-094A): hard cap on simultaneously active player bullets. */
  PLAYER_BULLET_CAP: z.number().int().positive().default(DEFAULT_PLAYER_BULLET_CAP),
  /** ADR-011 §1/§6 (ST-094A): idle retention cap (`maxSize`) of the enemy bullet pool. */
  ENEMY_BULLET_POOL_IDLE: z.number().int().positive().default(DEFAULT_ENEMY_BULLET_POOL_IDLE),
  /** ADR-011 §1/§6 (ST-094A): idle retention cap (`maxSize`) of the player bullet pool. */
  PLAYER_BULLET_POOL_IDLE: z.number().int().positive().default(DEFAULT_PLAYER_BULLET_POOL_IDLE),
  SPAWN_INTERVAL: z.number().positive().default(0.8),
  SCROLL_SPEED: z.number().nonnegative().default(80),
  OFFSCREEN_MARGIN: z.number().positive().default(80),
  MUZZLE_FLASH_FRAMES: z.number().int().nonnegative().default(3),
  RETROCOIL_PX: z.number().nonnegative().default(10),
  STAR_COUNT: z.number().int().positive().default(80),
  STAR_SPEED: z.number().nonnegative().default(35),
  COUNTDOWN: z.number().nonnegative().default(2),
  /** Outer graze annulus = PLAYER_COLLIDER_RADIUS + GRAZE_MARGIN (AUD-P2-01). */
  GRAZE_MARGIN: z.number().nonnegative().default(12),
  /** Score granted once per enemy bullet that enters the graze annulus. */
  GRAZE_SCORE: z.number().nonnegative().default(10),
  /** Starting bomb stock (AUD-P2-01). */
  BOMB_STOCK_INITIAL: z.number().int().nonnegative().default(3),
  /** Maximum bomb inventory. Rewards never exceed this value. */
  BOMB_STOCK_MAX: z.number().int().positive().default(5),
  /** Bomb stock granted on every completed boss kill. */
  BOSS_KILL_BOMB_REWARD: z.number().int().nonnegative().default(1),
  /** Accumulated grazes required to earn one extra bomb. */
  GRAZE_BOMB_THRESHOLD: z.number().int().positive().default(40),
  /** Player invulnerability seconds after detonating a bomb (slice spec §3: 3 s). */
  BOMB_INVULN_DURATION: z.number().nonnegative().default(3),
  /** Deathbomb window in fixed ticks: bomb input within this many ticks after a
   *  lethal hit cancels the death (slice spec §3: 12 ticks). */
  DEATHBOMB_WINDOW_TICKS: z.number().int().positive().default(12),
  /** Damage applied to non-boss enemies on bomb. */
  BOMB_ENEMY_DAMAGE: z.number().nonnegative().default(2),
  /** Damage applied to boss on bomb (usually lower). */
  BOMB_BOSS_DAMAGE: z.number().nonnegative().default(1),
  /** Boss base health before wave scaling. */
  BOSS_HP_BASE: z.number().positive().default(250),
  /** First wave whose boss uses the scaled health curve. */
  BOSS_HP_SCALING_START_WAVE: z.number().int().positive().default(5),
  /** Extra boss health per wave beyond `BOSS_HP_SCALING_START_WAVE`. */
  BOSS_HP_PER_EXTRA_WAVE: z.number().nonnegative().default(4),
  /** Boss hover altitude as a fraction of world height. */
  BOSS_HOVER_Y_RATIO: z.number().positive().max(1).default(0.22),
  /** Seconds the boss takes to ease from its entry point to the hover altitude. */
  BOSS_HOVER_ENTRY_DURATION: z.number().positive().default(1.8),
  /** Vertical bob amplitude in world units while hovering. */
  BOSS_HOVER_BOB_AMPLITUDE: z.number().nonnegative().default(18),
  /** Vertical bob angular frequency (rad/s) while hovering. */
  BOSS_HOVER_BOB_FREQUENCY: z.number().nonnegative().default(1.6),
  /** Horizontal sway amplitude in world units while hovering. */
  BOSS_HOVER_SWAY_AMPLITUDE: z.number().nonnegative().default(90),
  /** Horizontal sway angular frequency (rad/s) while hovering. */
  BOSS_HOVER_SWAY_FREQUENCY: z.number().nonnegative().default(0.9),
  /** Seconds a wave banner stays on screen. */
  WAVE_ANNOUNCEMENT_DURATION: z.number().positive().default(2),
  /** Precision-move speed while focus is held (ST-092A; normal speed is PLAYER_SPEED). */
  PLAYER_FOCUS_SPEED: z.number().positive().default(100),
  /** Radius of the focus hitbox DOT visual; collision radius stays PLAYER_COLLIDER_RADIUS (2.5). */
  PLAYER_HITBOX_VISUAL_RADIUS: z.number().positive().default(2),
  /** Lives at run start (ST-092A; AC-05). */
  PLAYER_START_LIVES: z.number().int().positive().default(3),
  /** Hard cap on lives; extends never exceed it (ST-092A; extends arrive in ST-096A). */
  PLAYER_MAX_LIVES: z.number().int().positive().default(5),
  /** Invulnerability seconds granted on respawn (ST-097A owns the respawn flow). */
  RESPAWN_IFRAME_SECONDS: z.number().nonnegative().default(2),
  /** Power count where level 2 starts (locked slice threshold). */
  POWER_THRESHOLD_L2: z.number().int().positive().default(8),
  /** Power count where level 3 starts (locked slice threshold). */
  POWER_THRESHOLD_L3: z.number().int().positive().default(24),
  /** Power count where level 4 starts and power caps (locked slice threshold). */
  POWER_THRESHOLD_L4: z.number().int().positive().default(38),
  /** Score per excess power point beyond the L4 cap (overflow seam for ST-096A). */
  POWER_OVERFLOW_SCORE: z.number().int().nonnegative().default(1000),
  /** Base points per graze (Model B). ScoringSystem applies the graze multiplier on top. */
  GRAZE_BASE: z.number().int().nonnegative().default(100),
  /** Boss phase clear bonus: 25000 × phase. */
  PHASE_BONUS: z.number().int().nonnegative().default(25000),
  /** No-miss bonus per completed phase: 50000 × phase. */
  NO_MISS_BONUS_PER_PHASE: z.number().int().nonnegative().default(50000),
  /** No-bomb bonus per completed phase: 25000 × phase. */
  NO_BOMB_BONUS_PER_PHASE: z.number().int().nonnegative().default(25000),
  /** Time bonus per remaining second: 250 × seconds. */
  TIME_BONUS_PER_SECOND: z.number().int().nonnegative().default(250),
  /** Stage clear bonus, paid only when the stage ends CAPTURED. */
  STAGE_CLEAR_CAPTURED: z.number().int().nonnegative().default(250000),
  /** Mid-boss kill value (no graze multiplier). */
  MID_BOSS_SCORE: z.number().int().nonnegative().default(10000),
  /** Extend thresholds: 500k / 1.2M / 2.5M, then every STEP. */
  EXTEND_THRESHOLD_1: z.number().int().positive().default(500000),
  EXTEND_THRESHOLD_2: z.number().int().positive().default(1200000),
  EXTEND_THRESHOLD_3: z.number().int().positive().default(2500000),
  EXTEND_THRESHOLD_STEP: z.number().int().positive().default(3000000),
  /** Score awarded when an extend is granted at max lives (no life to give). */
  EXTEND_AT_MAX_BONUS: z.number().int().nonnegative().default(100000),
  /** Option orbit radius in world units around the player. */
  OPTION_ORBIT_RADIUS: z.number().positive().default(44),
  /** Option orbit angle advance per fixed tick (radians; one revolution per 120 ticks by default). */
  OPTION_ORBIT_ANGLE_PER_TICK: z.number().nonnegative().default(Math.PI / 60),
  /** Option render size. */
  OPTION_SIZE: z.number().positive().default(14),
  /** Shot-density table L1 (ST-092A): main streams per volley. */
  POWER_L1_MAIN_STREAMS: z.number().int().nonnegative().default(1),
  /** Shot-density table L1: option streams per option per volley (0 keeps L1 options silent). */
  POWER_L1_OPTION_STREAMS: z.number().int().nonnegative().default(0),
  /** Shot-density table L1: fixed ticks between option volleys. */
  POWER_L1_OPTION_COOLDOWN_TICKS: z.number().int().positive().default(12),
  /** Shot-density table L2: main streams per volley. */
  POWER_L2_MAIN_STREAMS: z.number().int().nonnegative().default(2),
  /** Shot-density table L2: option streams per option per volley. */
  POWER_L2_OPTION_STREAMS: z.number().int().nonnegative().default(1),
  /** Shot-density table L2: fixed ticks between option volleys. */
  POWER_L2_OPTION_COOLDOWN_TICKS: z.number().int().positive().default(10),
  /** Shot-density table L3: main streams per volley. */
  POWER_L3_MAIN_STREAMS: z.number().int().nonnegative().default(3),
  /** Shot-density table L3: option streams per option per volley. */
  POWER_L3_OPTION_STREAMS: z.number().int().nonnegative().default(2),
  /** Shot-density table L3: fixed ticks between option volleys. */
  POWER_L3_OPTION_COOLDOWN_TICKS: z.number().int().positive().default(10),
  /** Shot-density table L4: main streams per volley. */
  POWER_L4_MAIN_STREAMS: z.number().int().nonnegative().default(5),
  /** Shot-density table L4: option streams per option per volley. */
  POWER_L4_OPTION_STREAMS: z.number().int().nonnegative().default(2),
  /** Shot-density table L4: fixed ticks between option volleys. */
  POWER_L4_OPTION_COOLDOWN_TICKS: z.number().int().positive().default(8),
  KEY_LEFT: z.string().default("ArrowLeft"),
  KEY_RIGHT: z.string().default("ArrowRight"),
  KEY_UP: z.string().default("ArrowUp"),
  KEY_DOWN: z.string().default("ArrowDown"),
  KEY_SHOOT: z.string().default("Space"),
  KEY_BOMB: z.string().default("KeyB")
});

export type ShmupConfig = z.infer<typeof ShmupConfigSchema>;
export const DEFAULT_SHMUP_CONFIG = ShmupConfigSchema.parse({});
