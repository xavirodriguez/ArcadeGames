import { BaseConfigSchema } from "@arcadekernel/core";
import { ScreenDimensionsSchema } from "@arcadekernel/gameplay-kit";
import { z } from "zod";

export const FlappyBirdConfigSchema = BaseConfigSchema.extend({
  ...ScreenDimensionsSchema.shape,

  /** Logical render viewport; defaults to the configured world dimensions. */
  viewportWidth: z.number().positive().optional(),
  viewportHeight: z.number().positive().optional(),

  BIRD_X: z.number().default(100),
  BIRD_START_Y: z.number().default(300),
  BIRD_RADIUS: z.number().default(15),

  GRAVITY: z.number().default(800),
  FLAP_STRENGTH: z.number().default(-300),
  FLAP_COOLDOWN: z.number().default(200),
  /** Duration (ms) a buffered flap remains available. */
  FLAP_BUFFER_DURATION: z.number().default(120),

  PIPE_WIDTH: z.number().default(60),
  PIPE_SPEED: z.number().default(150),
  PIPE_SPAWN_INTERVAL: z.number().default(2400),
  GAP_SIZE: z.number().default(140),

  GROUND_Y: z.number().default(580),

  GRACE_PERIOD_SECONDS: z.number().default(3),
  /** Max Y the bird may fall to during the start-of-round grace period. Default = BIRD_START_Y + 120. */
  GRACE_MAX_FALL_Y: z.number().default(420),

  NEAR_MISS_THRESHOLD: z.number().default(12),
  PIPE_SPAWN_MARGIN: z.number().default(100),
  COYOTE_TIME: z.number().default(0.05),
  MAX_NEAR_MISS_POINTS: z.number().default(80),
  /** Glide energy restored by a near-miss at full closeness. */
  NEAR_MISS_GLIDE_ENERGY: z.number().min(0).default(25),

  KEYS: z.object({
    FLAP: z.string().default("Space"),
    PAUSE: z.string().default("KeyP"),
    RESTART: z.string().default("KeyR")
  }).default({
    FLAP: "Space",
    PAUSE: "KeyP",
    RESTART: "KeyR"
  }),

  SCENARIO_ROTATION_ENABLED: z.boolean().default(true),
  PIPES_PER_SCENARIO: z.number().min(1).default(5),

  DIFFICULTY_RAMP_ENABLED: z.boolean().default(true),
  DIFFICULTY_SPEED_INCREMENT_PER_LAP: z.number().min(0).default(0.05),
  DIFFICULTY_GAP_REDUCTION_PER_LAP: z.number().min(0).max(1).default(0.03),
  MAX_DIFFICULTY_SPEED_MULTIPLIER: z.number().min(1).default(1.2),
  MIN_GAP_SIZE: z.number().min(1).default(90)
}).transform((config) => ({
  ...config,
  viewportWidth: config.viewportWidth ?? config.worldWidth,
  viewportHeight: config.viewportHeight ?? config.worldHeight
}));

export type FlappyBirdConfig = z.infer<typeof FlappyBirdConfigSchema>;

export const DEFAULT_FLAPPY_BIRD_CONFIG: FlappyBirdConfig = FlappyBirdConfigSchema.parse({});
