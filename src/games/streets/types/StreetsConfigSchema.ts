import { BaseConfigSchema } from "@arcadekernel/core";
import { z } from "zod";
import { STREET_STAGES } from "../streetsStages";

export const StreetsConfigSchema = BaseConfigSchema.extend({
  playerSpeed: z.number().positive().default(215),
  damageMult: z.number().positive().default(1),
  enemySpeed: z.number().positive().default(110),
  enemyHpMult: z.number().positive().default(1),
  timeScale: z.number().min(0.25).max(2).default(1),
  startStage: z.number().int().min(1).max(STREET_STAGES.length).default(1),
});

export type StreetsConfig = z.infer<typeof StreetsConfigSchema>;
export const DEFAULT_STREETS_CONFIG: StreetsConfig = StreetsConfigSchema.parse({});
