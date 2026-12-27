import { BaseConfigSchema } from "@arcadekernel/core";
import { z } from "zod";
import {
  ScreenDimensionsSchema,
  TileGridSchema,
  PlayerMovementSchema,
  JumpPhysicsSchema
} from "@arcadekernel/gameplay-kit";

export const HitAndRunConfigSchema = BaseConfigSchema
  .merge(ScreenDimensionsSchema)
  .merge(TileGridSchema)
  .merge(PlayerMovementSchema)
  .merge(JumpPhysicsSchema)
  .extend({
    theme: z.string().default("fantasy")
  });

export type HitAndRunConfig = z.infer<typeof HitAndRunConfigSchema>;

export const DEFAULT_HIT_AND_RUN_CONFIG: HitAndRunConfig = HitAndRunConfigSchema.parse({});
