import { BaseConfigSchema } from "@arcadekernel/core";
import { z } from "zod";
import {
  ScreenDimensionsSchema,
  TileGridSchema,
  PlayerMovementSchema,
  JumpPhysicsSchema
} from "@arcadekernel/gameplay-kit";
import stompTuningData from "../../../../assets/data/platformer-stomp.json";
import onboardingTuningData from "../../../../assets/data/platformer-onboarding.json";

export const PlatformerConfigSchema = BaseConfigSchema.extend({
  ...ScreenDimensionsSchema.shape,
  ...TileGridSchema.shape,
  ...PlayerMovementSchema.shape,
  ...JumpPhysicsSchema.shape,
  // Local override: overcomes normal-tile dynamic friction (720 px/s²) without altering shared defaults.
  PLAYER_ACCEL: z.number().gt(0).default(1600),
  STOMP_VY_THRESHOLD: z.number().min(0).max(500).default(stompTuningData.STOMP_VY_THRESHOLD),
  STOMP_BOUNCE_SPEED: z.number().lt(0).default(stompTuningData.STOMP_BOUNCE_SPEED),
  STOMP_CONTACT_SKIN: z.number().min(0).max(8).default(stompTuningData.STOMP_CONTACT_SKIN),
  STOMP_TOP_TOLERANCE: z.number().min(0).max(16).default(stompTuningData.STOMP_TOP_TOLERANCE),
  STOMP_INVULN_VY_THRESHOLD: z.number().min(0).max(600).default(stompTuningData.STOMP_INVULN_VY_THRESHOLD),
  STOMP_CONTACT_GRACE: z.number().min(0).max(1).default(stompTuningData.STOMP_CONTACT_GRACE),
  STOMP_SCORE_VALUE: z.number().int().min(1).max(1000).default(stompTuningData.STOMP_SCORE_VALUE),
  STOMP_COMBO_CAP: z.number().min(1).max(5).default(stompTuningData.STOMP_COMBO_CAP),
  CHARGER_STUN_DURATION: z.number().min(0.1).max(5).default(stompTuningData.CHARGER_STUN_DURATION),
  ONBOARDING_ENABLED: z.boolean().default(onboardingTuningData.ONBOARDING_ENABLED),
  ONBOARDING_HINT_DELAY: z.number().min(1).max(10).default(onboardingTuningData.ONBOARDING_HINT_DELAY),
  ONBOARDING_HINT_COOLDOWN: z.number().min(1).max(15).default(onboardingTuningData.ONBOARDING_HINT_COOLDOWN),
  ONBOARDING_HINT_MAX_SHOWS: z.number().int().min(1).max(10).default(onboardingTuningData.ONBOARDING_HINT_MAX_SHOWS),
  ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT: z.number().int().min(1).max(5).default(onboardingTuningData.ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT),
  ONBOARDING_LIVES_INFINITE: z.boolean().default(onboardingTuningData.ONBOARDING_LIVES_INFINITE),
  ONBOARDING_SKIP_ALLOWED: z.boolean().default(onboardingTuningData.ONBOARDING_SKIP_ALLOWED),
  ONBOARDING_CELEBRATION_DURATION: z.number().min(0.5).max(3).default(onboardingTuningData.ONBOARDING_CELEBRATION_DURATION),
  STUCK_THRESHOLD_PX: z.number().int().min(1).max(20).default(onboardingTuningData.STUCK_THRESHOLD_PX),
  ONBOARDING_SEGMENT_COUNT: z.number().int().min(5).max(15).default(onboardingTuningData.ONBOARDING_SEGMENT_COUNT)
});

export type PlatformerConfig = z.infer<typeof PlatformerConfigSchema>;

export const DEFAULT_PLATFORMER_CONFIG: PlatformerConfig = PlatformerConfigSchema.parse({});
